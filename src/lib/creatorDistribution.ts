import { instants } from './planClock';
import { Pool } from 'pg';
import { createHash, createCipheriv, createDecipheriv, randomBytes, createHmac } from 'node:crypto';
import { z } from 'zod';
import { clientId, blockedOrgHash } from './creatorClient';
const hash = (s: string | Buffer) => createHash('sha256').update(s).digest('hex');
const redirect = 'https://mpdee-creative.co.uk/api/creator/buffer/callback';
const authScope = 'account:read assets:write posts:write';
const id = z.string().regex(/^[0-9a-zA-Z_-]{1,100}$/);
const channel = z.object({
  id,
  name: z.string().max(220),
  service: z.string(),
  isLocked: z.boolean(),
  isDisconnected: z.boolean(),
  isQueuePaused: z.boolean(),
});
type Channel = z.infer<typeof channel>;
const plan = z
  .object({
    targets: z.array(id).min(1).max(4),
    project: z.string().uuid(),
    revision: z.number().int().positive(),
    ack: z.literal('draft-only'),
    ai: z.boolean(),
    digest: z.string().regex(/^[a-f0-9]{64}$/),
  })
  .strict();
const names: Record<string, string> = {
  youtube: 'YouTube',
  instagram: 'Instagram',
  facebook: 'Facebook',
  tiktok: 'TikTok',
};
const schedule = z.discriminatedUnion('action', [
  z.object({ action: z.literal('list') }).strict(),
  z.object({ action: z.enum(['cancel', 'forget']), id: z.string().uuid() }).strict(),
  z
    .object({
      action: z.literal('plan'),
      project: z.string().uuid(),
      revision: z.number().int().positive(),
      zone: z.string().min(1).max(80),
      local: z.string().length(16),
      utc: z.number().int().positive(),
      ack: z.literal('plan-only'),
      targets: z
        .array(
          z
            .object({
              service: z.enum(['facebook', 'instagram', 'youtube', 'tiktok']),
              channel: id.nullable(),
              name: z.string().max(220),
              rule: z.strictObject({
                mode: z.enum(['draft','manual','semi','auto']),
                override: z.enum(['draft','manual','semi']).optional(),
              }).refine(r => !r.override || ['draft','manual','semi','auto'].indexOf(r.override)
                < ['draft','manual','semi','auto'].indexOf(r.mode)).optional(),
              text: z.string().trim().min(1).max(600),
            })
            .strict(),
        )
        .min(1)
        .max(4),
    })
    .strict(),
]);
const reply = (value: object, status = 200) =>
  Response.json(value, { status, headers: { 'cache-control': 'private, no-store' } });
export function distribution(db: Pool, secret: string, request: typeof fetch = fetch) {
  const key = createHmac('sha256', secret).update('creator.buffer.link.v1').digest();
  function seal(data: object, aad: string) {
    const iv = randomBytes(12),
      c = createCipheriv('aes-256-gcm', key, iv);
    c.setAAD(Buffer.from(aad));
    const ciphertext = Buffer.concat([c.update(JSON.stringify(data)), c.final()]);
    return Buffer.concat([iv, c.getAuthTag(), ciphertext]).toString('base64');
  }
  function read(value: string, aad: string) {
    const b = Buffer.from(value, 'base64'),
      c = createDecipheriv('aes-256-gcm', key, b.subarray(0, 12));
    c.setAAD(Buffer.from(aad));
    c.setAuthTag(b.subarray(12, 28));
    return JSON.parse(Buffer.concat([c.update(b.subarray(28)), c.final()]).toString());
  }
  return async function handle(
    r: Request,
    actor: string,
    sid: string,
    allow: (k: string, n: number, s: number) => Promise<boolean>,
  ) {
    const url = new URL(r.url),
      callback = r.method === 'GET';
    const exit = (message: string) =>
      new Response(null, {
        status: 303,
        headers: {
          Location: '/create?buffer=' + message,
          'Cache-Control': 'no-store',
          'Referrer-Policy': 'no-referrer',
        },
      });
    if (url.origin !== 'https://mpdee-creative.co.uk')
      return reply({ reason: 'Production only' }, 403);
    const op = r.headers.get('x-action');
    if (!callback && (!op || !['connect','disconnect','status','calendar','draft'].includes(op))) return reply({}, 400);
    const ids = [actor, sid],
      aad = JSON.stringify(ids);
    const version = (sealed: string) =>
      createHmac('sha256', secret).update(JSON.stringify(['creator-link-version', actor, sid, sealed])).digest('hex');
    const outstanding = new Map<string, string>();
    let providerStatus = 0,
      activeSeal = '';
    async function call(target: string, init: RequestInit, delivery?: string) {
      if (!(await allow('social-total', 60, 86400)) || !(await allow('social-burst', 15, 900))) {
        providerStatus = 429;
        throw Error('capacity');
      }
      // Rate checks may have yielded while a creator disconnected or replaced access.
      if (delivery !== undefined) {
        const digest = outstanding.get(delivery);
        if (!digest || !activeSeal) throw Error('Missing reservation');
        // Serialize the final decision with replacement or disconnect. Never hold a lock over HTTP.
        const claimed = await db.query(
          "with current_link as (select 1 from creator_link where owner_id=$1 and session_id=$2 and sealed=$3 and state_hash is null and expires>now() for update) " +
          "update creator_delivery set result='Unconfirmed - check Buffer' where owner_id=$1 and channel=$4 and digest=$5 and result='Reserved' and exists(select 1 from current_link)",
          [...ids, activeSeal, delivery, digest],
        );
        if (claimed.rowCount !== 1) {
          providerStatus = 401;
          throw Error('Draft permission changed');
        }
        outstanding.delete(delivery);
      } else if (activeSeal && !(await db.query(
        'select 1 from creator_link where owner_id=$1 and session_id=$2 and sealed=$3 and state_hash is null and expires>now()',
        [...ids, activeSeal],
      )).rowCount) {
        providerStatus = 401;
        throw Error('Connection changed');
      }
      const result = await request(target, {
        ...init,
        method: 'POST',
        redirect: 'error',
        cache: 'no-store',
        signal: AbortSignal.timeout(14000),
      });
      if (!result.ok) providerStatus = result.status;
      if (result.status === 401 || result.status === 403)
        await db.query(
          'delete from creator_link where owner_id=$1 and session_id=$2 and sealed=$3',
          [...ids, activeSeal],
        );
      if (!result.ok) throw Error('provider');
      return result.json();
    }
    async function graphql(token: string, query: string, variables: object = {}, delivery?: string) {
      const result = await call('https://api.buffer.com', {
        headers: { Authorization: 'Bearer ' + token, 'Content-Type': 'application/json' },
        body: JSON.stringify({ query, variables }),
      }, delivery);
      if (result.errors?.length || !result.data) throw Error('provider');
      return result.data;
    }
    async function channels(token: string) {
      const orgs = (await graphql(token, '{account{organizations{id ownerEmail}}}')).account
        .organizations;
      if (
        orgs.length !== 1 ||
        typeof orgs[0].ownerEmail !== 'string' ||
        orgs[0].ownerEmail.toLowerCase() === 'admin@mpdee.co.uk' ||
        hash(orgs[0].id) === blockedOrgHash
      )
        throw Error('unsupported');
      const org = id.parse(orgs[0].id);
      const rows = (
        await graphql(
          token,
          '{channels(input:{organizationId:' +
            JSON.stringify(org) +
            '}){id name service isLocked isDisconnected isQueuePaused}}',
        )
      ).channels;
      return {
        org,
        channels: z
          .array(channel)
          .parse(rows)
          .filter(
            (c) =>
              Object.prototype.hasOwnProperty.call(names, c.service) &&
              !c.isLocked &&
              !c.isDisconnected &&
              !c.isQueuePaused,
          ),
      };
    }
    try {
      if (callback) {
        const state = url.searchParams.get('state') || '';
        if (!/^[\w-]{43}$/.test(state)) return exit('denied');
        // Consume the callback once, retaining a cancellable row during the exchange.
        // Disconnect, expiry and a newer connection must each win over a late result.
        const exchange = 'exchange:' + randomBytes(32).toString('hex');
        const pending = (
          await db.query(
            'update creator_link set state_hash=$4 where owner_id=$1 and session_id=$2 and state_hash=$3 and expires>now() returning sealed',
            [...ids, hash(state), exchange],
          )
        ).rows[0];
        const code = url.searchParams.get('code') || '';
        if (!pending || url.searchParams.has('error') || !code || code.length > 2048)
          return exit('denied');
        const { verifier } = read(pending.sealed, aad);
        const result = await call('https://auth.buffer.com/token', {
          body: new URLSearchParams({
            client_id: clientId,
            grant_type: 'authorization_code',
            redirect_uri: redirect,
            code,
            code_verifier: verifier,
          }),
        });
        if (
          result.scope !== undefined &&
          (typeof result.scope !== 'string' ||
            !authScope.split(' ').every((s) => result.scope.split(/\s+/).includes(s)))
        )
          return exit('scope');
        if (result.token_type && String(result.token_type).toLowerCase() !== 'bearer')
          return exit('scope');
        const token = z.string().min(10).parse(result.access_token);
        const seconds = Math.min(3600, z.number().int().positive().parse(result.expires_in));
        const current = await db.query(
          'select 1 from creator_link where owner_id=$1 and session_id=$2 and state_hash=$3 and expires>now()',
          [...ids, exchange],
        );
        if (!current.rowCount) return exit('denied');
        const account = await channels(token);
        const connected = await db.query(
          "update creator_link set sealed=$3,expires=now()+$4*interval '1 second',state_hash=null where owner_id=$1 and session_id=$2 and state_hash=$5 and expires>now() returning owner_id",
          [...ids, seal({ token, ...account }, aad), seconds, exchange],
        );
        return exit(connected.rowCount ? 'connected' : 'denied');
      }
      if (op === 'disconnect') {
        const expected = r.headers.get('x-link-version');
        if (!expected || !/^[a-f0-9]{64}$/.test(expected)) return reply({}, 412);
        const current = (await db.query(
          'select sealed from creator_link where owner_id=$1 and session_id=$2 and state_hash is null',
          ids,
        )).rows[0];
        if (!current || version(current.sealed) !== expected) return reply({}, 412);
        const removed = await db.query(
          'delete from creator_link where owner_id=$1 and session_id=$2 and state_hash is null and sealed=$3',
          [...ids, current.sealed],
        );
        if (removed.rowCount !== 1) return reply({}, 412);
        return reply({ connected: false });
      }
      await db.query('delete from creator_link where expires<=now()');
      if (op === 'connect') {
        if (!(await allow('connect:' + actor, 4, 3600))) return reply({}, 429);
        const state = randomBytes(32).toString('base64url'),
          verifier = randomBytes(32).toString('base64url');
        const challenge = createHash('sha256').update(verifier).digest('base64url');
        await db.query(
          "insert into creator_link(owner_id,session_id,sealed,state_hash,expires) values($1,$2,$3,$4,now()+interval '10 minutes') on conflict(owner_id) do update set session_id=$2,sealed=$3,state_hash=$4,expires=excluded.expires",
          [...ids, seal({ verifier }, aad), hash(state)],
        );
        return reply({
          url:
            'https://auth.buffer.com/auth?' +
            new URLSearchParams({
              prompt: 'consent',
              client_id: clientId,
              redirect_uri: redirect,
              response_type: 'code',
              scope: authScope,
              state,
              code_challenge_method: 'S256',
              code_challenge: challenge,
            }),
        });
      }
      const link = (
        await db.query(
          'select sealed,expires from creator_link where owner_id=$1 and session_id=$2 and state_hash is null and expires>now()',
          ids,
        )
      ).rows[0];
      if (op === 'calendar') {
        const bytes = Number(r.headers.get('content-length'));
        if (
          r.headers.get('content-type') !== 'application/json' ||
          !Number.isInteger(bytes) ||
          bytes <= 0 ||
          bytes > 16384
        )
          return reply({}, 400);
        const parsed = schedule.safeParse(await r.json().catch(() => null));
        if (!parsed.success) return reply({}, 400);
        const p = parsed.data;
        const connection = link ? read(link.sealed, aad) : null;
        const choices: Channel[] = connection?.channels || [];
        const org = connection ? hash(connection.org) : null;
        if (p.action === 'cancel' || p.action === 'forget') {
          const q =
            p.action === 'cancel'
              ? 'update creator_intent set cancelled=coalesce(cancelled,now()) where id=$1 and owner_id=$2'
              : 'delete from creator_intent where id=$1 and owner_id=$2 and cancelled is not null';
          if (!(await db.query(q, [p.id, actor])).rowCount) return reply({}, 404);
        }
        if (p.action === 'plan') {
          if (
            !instants(p.local, p.zone).includes(p.utc) ||
            p.utc <= Date.now() ||
            p.utc > Date.now() + 366 * 86400000
          )
            return reply({}, 400);
          if (new Set(p.targets.map((t) => t.service)).size !== p.targets.length)
            return reply({}, 400);
          for (const t of p.targets) {
            if (
              t.channel
                ? !choices.some(
                    (c) => c.id === t.channel && c.service === t.service && c.name === t.name,
                  )
                : t.name !== 'Manual'
            )
              return reply({}, 409);
          }
          const client = await db.connect();
          try {
            await client.query('begin');
            await client.query('select id from creator_user where id=$1 for update', [actor]);
            const row = (
              await client.query(
                'select data from creator_project where id=$1 and owner_id=$2 and revision=$3 for share',
                [p.project, actor, p.revision],
              )
            ).rows[0];
            if (!row || !row.data.title?.trim()) {
              await client.query('rollback');
              return reply({}, 409);
            }
            if (
              p.targets.some((t) => t.channel) &&
              !(
                await client.query(
                  'select 1 from creator_link where owner_id=$1 and session_id=$2 and sealed=$3 and expires>now() for share',
                  [actor, sid, link.sealed],
                )
              ).rowCount
            ) {
              await client.query('rollback');
              return reply({}, 409);
            }
            const payload = {
              title: row.data.title,
              zone: p.zone,
              local: p.local,
              targets: p.targets,
              org: p.targets.some((t) => t.channel) ? org : null,
            };
            const fingerprint = hash(
              JSON.stringify([
                actor,
                p.project,
                p.utc, p.revision, p.local, p.zone,
                payload.org,
                [...p.targets].sort((a, b) => a.service.localeCompare(b.service)),
                payload.title,
              ]),
            );
            const rows = (
              await client.query(
                'select due,payload,cancelled,fingerprint from creator_intent where owner_id=$1',
                [actor],
              )
            ).rows;
            const existing = rows.find((r) => r.fingerprint === fingerprint);
            if (
              existing?.cancelled ||
              (!existing &&
                (rows.length >= 20 ||
                  rows.some(
                    (r) =>
                      !r.cancelled &&
                      r.due.getTime() === p.utc &&
                      p.targets.some((t) =>
                        r.payload.targets.some(
                          (x: { channel: string | null; service: string }) =>
                            x.channel === t.channel && x.service === t.service,
                        ),
                      ),
                  )))
            ) {
              await client.query('rollback');
              return reply({}, 409);
            }
            if (!existing)
              await client.query(
                'insert into creator_intent(id,owner_id,project,revision,due,payload,fingerprint) values(gen_random_uuid(),$1,$2,$3,$4,$5,$6)',
                [actor, p.project, p.revision, new Date(p.utc), payload, fingerprint],
              );
            await client.query('commit');
          } catch (e) {
            await client.query('rollback');
            throw e;
          } finally {
            client.release();
          }
        }
        const items = (
          await db.query(
            'select id,project,revision,due,payload,cancelled from creator_intent where owner_id=$1 order by due limit 20',
            [actor],
          )
        ).rows;
        return reply({
          choices,
          items: items.map((r) => ({
            ...r,
            payload: {
              ...r.payload,
              org: undefined,
              targets: r.payload.targets.map((t: Channel & { channel: string | null }) => ({
                ...t,
                linked:
                  !!t.channel &&
                  org === r.payload.org &&
                  choices.some(
                    (c) => c.id === t.channel && c.name === t.name && c.service === t.service,
                  ),
              })),
            },
          })),
        });
      }
      if (op === 'status') {
        const recent = await db.query(
          'select channel,result,receipt,created from creator_delivery where owner_id=$1 order by created desc limit 40',
          [actor],
        );
        if (!link) return reply({ connected: false, channels: [], history: recent.rows });
        const info = read(link.sealed, aad);
        return reply({
          connected: true,
          linkVersion: version(link.sealed),
          expires: link.expires,
          channels: info.channels,
          history: recent.rows,
        });
      }
      if (!link) return reply({ connected: false }, 401);
      if (r.headers.get('x-link-version') !== version(link.sealed)) return reply({}, 412);
      activeSeal = link.sealed;
      const account = read(link.sealed, aad);
      if (op !== 'draft' || r.headers.get('content-type') !== 'video/mp4') return reply({}, 400);
      const size = Number(r.headers.get('content-length'));
      if (!Number.isInteger(size) || size < 100 || size > 3670016) return reply({}, 413);
      const parsed = plan.safeParse(JSON.parse(r.headers.get('x-plan') || '{}'));
      if (!parsed.success) return reply({}, 400);
      const p = parsed.data;
      if (new Set(p.targets).size !== p.targets.length) return reply({}, 400);
      const row = (
        await db.query(
          'select data from creator_project where owner_id=$1 and id=$2 and revision=$3',
          [actor, p.project, p.revision],
        )
      ).rows[0];
      if (!row) return reply({}, 409);
      const data = Buffer.from(await r.arrayBuffer());
      if (
        data.length !== size ||
        data.toString('ascii', 4, 8) !== 'ftyp' ||
        hash(data) !== p.digest
      )
        return reply({}, 400);
      if (!(await allow('draft:' + actor, 3, 86400))) return reply({}, 429);
      const current = await channels(account.token);
      const targets = current.channels.filter(
        (c) =>
          p.targets.includes(c.id) &&
          account.channels.some(
            (old: Channel) => old.id === c.id && old.name === c.name && old.service === c.service,
          ),
      );
      if (current.org !== account.org || targets.length !== p.targets.length) return reply({}, 409);
      targets.sort((a, b) => p.targets.indexOf(a.id) - p.targets.indexOf(b.id));
      const draft = row.data;
      if (!draft.title.trim() || targets.some((c) => !draft.notes[names[c.service]]?.trim()))
        return reply({}, 400);
      const reserved: string[] = [];
      for (const c of targets) {
        const added = await db.query(
          "insert into creator_delivery(owner_id,channel,digest,result) values($1,$2,$3,'Reserved') on conflict(owner_id,channel,digest) do update set result='Reserved',created=now() where creator_delivery.result='Not sent - safe to retry' returning channel",
          [actor, c.id, p.digest],
        );
        if (added.rowCount) {
          reserved.push(c.id);
          outstanding.set(c.id, p.digest);
        }
      }
      if (!reserved.length) return reply({}, 409);
      if (
        !(
          await db.query(
            'select 1 from creator_link where owner_id=$1 and session_id=$2 and sealed=$3 and expires>now()',
            [...ids, link.sealed],
          )
        ).rowCount
      )
        return reply({}, 401);
      const enc = (s: string) => Buffer.from(s).toString('base64');
      const asset = await call('https://uploads.buffer.com/uploads', {
        headers: {
          Authorization: 'Bearer ' + account.token,
          'Tus-Resumable': '1.0.0',
          'Upload-Length': String(size),
          'Upload-Metadata':
            'filename ' + enc('studio.mp4') + ',organizationId ' + enc(account.org),
          'Content-Type': 'application/offset+octet-stream',
        },
        body: new Uint8Array(data),
      });
      if (
        asset.status !== 'ready' ||
        asset.size !== size ||
        asset.type !== 'video' ||
        !(asset.video?.durationMs >= 900 && asset.video.durationMs <= 61000) ||
        !(
          asset.video.width > 0 &&
          asset.video.height > 0 &&
          asset.video.width * asset.video.height <= 2073600
        )
      )
        throw Error('asset');
      const accepted: string[] = [];
      for (const c of targets.filter((c) => reserved.includes(c.id))) {
        if (
          !(
            await db.query(
              'select 1 from creator_link where owner_id=$1 and session_id=$2 and sealed=$3 and expires>now()',
              [...ids, link.sealed],
            )
          ).rowCount
        )
          break;
        const meta =
          c.service === 'youtube'
            ? { type: 'short', title: draft.title, privacy: 'private' }
            : c.service === 'instagram'
              ? { type: 'reel', shouldShareToFeed: true }
              : c.service === 'facebook'
                ? { type: 'reel' }
                : { isAiGenerated: p.ai };
        const input = {
          channelId: c.id,
          mode: 'addToQueue',
          schedulingType: 'automatic',
          saveToDraft: true,
          text: draft.notes[names[c.service]],
          assets: [{ video: { id: id.parse(asset.id) } }],
          metadata: { [c.service]: meta },
        };
        const result = await graphql(
          account.token,
          'mutation Draft($input:CreatePostInput!){createPost(input:$input){... on PostActionSuccess{post{id status}} ... on MutationError{message}}}',
          { input },
          c.id,
        );
        const post = result.createPost?.post;
        if (!post || post.status !== 'draft') continue;
        await db.query(
          "update creator_delivery set result='Draft saved',receipt=$4 where owner_id=$1 and channel=$2 and digest=$3",
          [actor, c.id, p.digest, id.parse(post.id)],
        );
        accepted.push(c.id);
      }
      return reply({ accepted, total: p.targets.length });
    } catch {
      if (!callback && (providerStatus === 401 || providerStatus === 403))
        return reply({ reason: 'Reconnect' }, 401);
      if (!callback && providerStatus === 429)
        return reply({ reason: 'Wait before retrying' }, 429);
      return callback
        ? exit('denied')
        : reply({ reason: 'Check Buffer before another attempt' }, 503);
    } finally {
      for (const [channelId, digest] of outstanding) {
        await db.query(
          "update creator_delivery set result='Not sent - safe to retry' where owner_id=$1 and channel=$2 and digest=$3 and result='Reserved'",
          [actor, channelId, digest],
        );
      }
    }
  };
}
