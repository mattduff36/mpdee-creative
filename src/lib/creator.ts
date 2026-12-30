import { passkey } from '@better-auth/passkey';
import { Pool } from 'pg';
import { betterAuth } from 'better-auth';
import { emailOTP } from 'better-auth/plugins';
import { AsyncLocalStorage } from 'node:async_hooks';
import { createHash, createHmac, randomUUID } from 'node:crypto';
import { z } from 'zod';
const platform = z.enum(['YouTube', 'Facebook', 'Instagram', 'TikTok']);
const text = z.string().max(64);
const project = z
  .object({
    title: text,
    idea: z.string().max(44),
    kind: z.enum(['Tutorial', 'Before and after', 'Announcement']),
    colour: z.string().regex(/^#[0-9a-f]{6}$/i),
    secondary: z
      .string()
      .regex(/^#[0-9a-f]{6}$/i)
      .optional(),
    style: z.enum([
      'Sunset',
      'Orbit',
      'Pulse',
      'Explainer',
      'Showcase',
      'Dispatch',
      'Shopfront',
      'Dressing',
      'Detour',
      'Task lamp',
      'Quarters',
      'Brand',
      'Brand photos',
    ]),
    words: z.array(text).length(3),
    ratio: z.enum(['Vertical', 'Square', 'Landscape']),
    fit: z.enum(['Fit', 'Fill']),
    start: z.number().min(0),
    end: z.number().max(60),
    notes: z.record(platform, z.string().max(600)),
    network: platform,
    source: z.boolean(),
  })
  .strict()
  .refine((d) => d.end - d.start >= 1);
const actor = z.string().min(1).max(128);
const mail = z
  .string()
  .trim()
  .toLowerCase()
  .max(200)
  .email()
  .refine((x) => x !== 'admin@mpdee.co.uk' && !x.endsWith('.invalid'));
const day = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/)
  .refine((v) => Number.isFinite(Date.parse(v)) && new Date(v).toISOString().slice(0, 10) === v);
const counter = z.number().int().min(0).max(99999999999).nullable();
const journalRow = z
  .object({
    network: platform,
    status: z.enum(['Planned', 'Drafted', 'Published']),
    date: day,
    url: z.string().max(320),
    observed: z.union([day, z.literal('')]),
    views: counter,
    reach: counter,
    engagement: counter,
    clicks: counter,
    currency: z.enum(['GBP', 'USD', 'EUR']),
    settled: counter,
    refunds: counter,
    costs: counter,
    paidOn: z.union([day, z.literal('')]),
    reference: z
      .string()
      .trim()
      .max(64)
      .regex(/^[a-zA-Z0-9._ -]*$/),
    confirmed: z.boolean(),
  })
  .strict()
  .refine((row) => {
    const today = new Date().toISOString().slice(0, 10);
    const metrics = [row.views, row.reach, row.engagement, row.clicks].some((n) => n !== null);
    if (row.status !== 'Published')
      return (
        !row.url &&
        !metrics &&
        !row.observed &&
        !row.paidOn &&
        row.settled === null &&
        row.refunds === null &&
        !row.reference &&
        !row.confirmed
      );
    if (
      row.date > today ||
      (metrics && !row.observed) ||
      (row.observed && (row.observed < row.date || row.observed > today))
    )
      return false;
    if (row.settled !== null) {
      if (
        !row.confirmed ||
        !row.reference ||
        !row.paidOn ||
        row.paidOn < row.date ||
        row.paidOn > today ||
        row.refunds === null ||
        row.costs === null
      )
        return false;
    } else if (row.confirmed || row.reference || row.paidOn || row.refunds !== null) return false;
    return Boolean(publicationKey(row));
  });
function publicationKey(r: { url: string; network: string }) {
  if (!r.url) return '';
  const patterns: Record<string, RegExp> = {
    YouTube:
      /^https:\/\/(?:(?:www\.)?youtube\.com\/(?:watch\?v=|shorts\/)|youtu\.be\/)([\w-]{11})\/?$/,
    TikTok: /^https:\/\/(?:www\.)?tiktok\.com\/@[\w.]+\/video\/(\d{5,24})\/?$/,
    Instagram: /^https:\/\/(?:www\.)?instagram\.com\/(?:p|reel|reels)\/([\w-]+)\/?$/,
    Facebook:
      /^https:\/\/(?:www\.)?facebook\.com\/(?:reel\/|[\w.-]+\/(?:videos|posts)\/)?([a-zA-Z0-9_]+)\/?$/,
  };
  const id = patterns[r.network]?.exec(r.url)?.[1];
  if (
    r.network === 'Facebook' &&
    !r.url.includes('/reel/') &&
    !/\/(?:posts|videos)\//.test(r.url) &&
    !/^https:\/\/(?:www\.)?facebook\.com\/\d+_\d+\/?$/.test(r.url)
  )
    return '';
  return id ? r.network + ':' + id : '';
}
const input = z.discriminatedUnion('op', [
  z
    .object({
      op: z.literal('originalFilm'), requestVersion: z.string().uuid(),
      replacement: z.literal(true).optional(),
      actor,
      subject: z.literal('original'),
      idea: z
        .string()
        .trim()
        .min(12)
        .max(300)
        .regex(/^[^\p{Cc}\p{Cf}<>@]+$/u)
        .refine((s) => !/(?:https?:|www\.|\d[\d ()+-]{7,}\d)/i.test(s)),
      consent: z.literal(true),
      review: z.literal('ai-v1'),
    })
    .strict(),
  z
    .object({
      op: z.literal('film'), requestVersion: z.string().uuid(),
      replacement: z.literal(true).optional(),
      actor,
      subject: z.enum(['canal', 'car', 'wind']),
      consent: z.literal(true),
      review: z.literal('ai-v1'),
    })
    .strict(),
  z.object({ op: z.literal('withdrawFilm'), actor, requestVersion: z.string().uuid(), replacement: z.literal(true).optional() }).strict(),
  z
    .object({
      op: z.literal('filmPart'),
      actor,
      part: z.number().int().min(0).max(31),
      digest: z.string().regex(/^[a-f0-9]{64}$/),
    })
    .strict(),
  z.object({ op: z.literal('device'), actor, id: z.string().uuid() }).strict(),
  z
    .object({
      op: z.literal('journal'),
      actor,
      id: z.string().uuid(),
      revision: z.number().int().positive(),
      journal: z.array(journalRow).max(8),
    })
    .strict(),
  z
    .object({
      op: z.enum(['register', 'login', 'backup']),
      invitation: z.string().max(64).optional(),
      actor: z.string().optional(),
      credential: z.record(z.string(), z.unknown()).optional(),
    })
    .strict(),
  z.object({ op: z.literal('code'), email: mail }).strict(),
  z.object({ op: z.literal('verify'), email: mail, otp: z.string().regex(/^\d{8}$/) }).strict(),
  z
    .object({
      op: z.literal('save'),
      actor,
      data: project,
      id: z.string().uuid().optional(),
      revision: z.number().int().min(1).optional(),
    })
    .strict(),
  z
    .object({
      op: z.literal('remove'),
      actor,
      id: z.string().uuid(),
      revision: z.number().int().min(1),
    })
    .strict(),
  z.object({ op: z.enum(['logout', 'revoke', 'delete', 'export']), actor }).strict(),
]);
const response = (data: object, status = 200) =>
  Response.json(data, {
    status,
    headers: { 'Cache-Control': 'private, no-store', 'X-Robots-Tag': 'noindex' },
  });
const reject = (status: number) => response({ ok: false }, status);
type PilotLimit = 5 | 10 | 25;

type PilotPolicy = { enrol: boolean; limit?: PilotLimit; invites?: string[] };

export function pilotPolicy(mode?: string, hashes?: string): PilotPolicy {
  if (mode === 'open-25') return { enrol: true, limit: 25 };
  if (mode !== 'invite-5' && mode !== 'invite-10') return { enrol: false };
  const limit = mode === 'invite-5' ? 5 : 10;
  const invites = hashes?.split(',') ?? [];
  if (
    !invites.length ||
    invites.length > limit ||
    new Set(invites).size !== invites.length ||
    invites.some((v) => !/^[a-f0-9]{64}$/.test(v))
  )
    return { enrol: false };
  return { enrol: true, limit, invites };
}

async function pilotAvailable(pool: Pool, { limit = 25, invites }: PilotPolicy) {
  const seats = await pool.query(
    `select (select count(*) from creator_user)<$1::int and
     not exists(select 1 from creator_budget where key='pilot-v1' and hits>=$1::int)
     and ($2::text[] is null or exists(
       select 1 from unnest($2::text[]) as allowed(digest)
       where not exists(select 1 from creator_budget where key='invite:'||allowed.digest)
     )) as open`,
    [limit, invites ?? null],
  );
  return seats.rows[0].open === true;
}

// One permanent counter for the whole pilot, independent of key rotation.
// Existing accounts count. Failed final writes and deletions never release a seat.
export async function takePilotSeat(pool: Pool, limit: PilotLimit = 25, digest?: string) {
  if (limit !== 25 && !digest) return false;
  const client = await pool.connect();
  try {
    await client.query('begin');
    if (digest) {
      const claim = await client.query(
        "insert into creator_budget(key,hits,expires) values($1,1,'infinity') on conflict do nothing",
        ['invite:' + digest],
      );
      if (!claim.rowCount) {
        await client.query('rollback');
        return false;
      }
    }
    const result = await client.query(
      `insert into creator_budget(key,hits,expires)
     select 'pilot-v1',count(*)::integer+1,'infinity'::timestamptz from creator_user
     having count(*) < $1::int
     on conflict(key) do update
     set hits=greatest(creator_budget.hits+1,excluded.hits)
     where creator_budget.hits < $1::int returning hits`,
      [limit],
    );
    await client.query(result.rowCount ? 'commit' : 'rollback');
    return result.rowCount === 1;
  } catch (error) {
    await client.query('rollback');
    throw error;
  } finally {
    client.release();
  }
}

export function creatorService(
  pool: Pool,
  origin: string,
  secret: string,
  available: () => Promise<boolean>,
  send: (email: string, otp: string) => Promise<void>,
  social?: (
    r: Request,
    actor: string,
    sid: string,
    limit: (id: string, max: number, seconds: number) => Promise<boolean>,
  ) => Promise<Response>,
  policy?: PilotPolicy & { transfers: boolean; films?: boolean },
) {
  const invitation = new AsyncLocalStorage<{ digest?: string; created?: string }>();
  const hash = (s: string) => createHmac('sha256', secret).update(s).digest('hex');
  const auth = betterAuth({
    database: pool,
    // Keep provider errors and authentication payloads out of runtime logs.
    logger: { disabled: true },
    secret: hash('mpdee.creator.auth.v1'),
    baseURL: origin,
    basePath: '/api/creator',
    trustedOrigins: [origin],
    user: { modelName: 'creator_user' },
    session: { modelName: 'creator_session', expiresIn: 86400, disableSessionRefresh: true },
    verification: { modelName: 'creator_verification' },
    account: { modelName: 'creator_account' },
    advanced: {
      cookiePrefix: 'mpdee-creator',
      useSecureCookies: true,
      ipAddress: { disableIpTracking: true },
    },
    rateLimit: { enabled: false },
    plugins: [
      passkey({
        rpID: new URL(origin).hostname,
        rpName: 'MPDEE Creative',
        origin,
        schema: { passkey: { modelName: 'creator_key' } },
        authenticatorSelection: { residentKey: 'required', userVerification: 'required' },
        registration: {
          requireSession: false,
          async resolveUser() {
            const id = randomUUID();
            return { id, name: 'Creator ' + id.slice(0, 8) };
          },
          async afterVerification({ ctx, user }) {
            if (ctx.context.session?.user?.id) {
              if (ctx.context.session.user.id !== user.id) throw Error('Wrong account');
              return { userId: user.id };
            }
            if (!z.string().uuid().safeParse(user.id).success) throw Error('Registration expired');
            if (
              policy &&
              (!policy.enrol ||
                !(await takePilotSeat(pool, policy.limit, invitation.getStore()?.digest)))
            )
              throw Error('Pilot closed');
            const created = await ctx.context.internalAdapter.createUser(
              {
                name: user.name,
                email: 'key-' + user.id + '@creator.invalid',
                emailVerified: false,
              },
              { method: 'passkey' },
            );
            const claim = invitation.getStore();
            if (claim?.digest) claim.created = created.id;
            return { userId: created.id };
          },
        },
      }),
      emailOTP({
        otpLength: 8,
        storeOTP: 'hashed',
        allowedAttempts: 4,
        expiresIn: 300,
        async sendVerificationOTP({ email, otp, type }) {
          if (type !== 'sign-in' || !mail.safeParse(email).success) throw Error('Invalid request');
          await send(email, otp);
        },
      }),
    ],
  });
  async function allow(id: string, max: number, seconds: number) {
    const result = await pool.query(
      `insert into creator_budget(key,hits,expires) values($1,1,now()+$2*interval '1 second')
 on conflict(key) do update set hits=case when creator_budget.expires<=now() then 1 else creator_budget.hits+1 end,
 expires=case when creator_budget.expires<=now() then excluded.expires else creator_budget.expires end
 where creator_budget.expires<=now() or creator_budget.hits<$3 returning hits`,
      [hash(id), seconds, max],
    );
    return result.rowCount === 1;
  }
  async function handle(r: Request) {
    const path = new URL(r.url).pathname;
    const callback = path === '/api/creator/buffer/callback' && r.method === 'GET';
    if (
      new URL(r.url).origin !== origin ||
      (!callback &&
        r.headers.get('sec-fetch-site') &&
        !['same-origin', 'none'].includes(r.headers.get('sec-fetch-site')!))
    )
      return reject(403);
    const ip =
      r.headers.get('x-vercel-forwarded-for')?.split(',')[0] ||
      r.headers.get('x-real-ip') ||
      'shared';
    const headers = new Headers({
      cookie: r.headers.get('cookie') || '',
      origin,
      'content-type': 'application/json',
    });
    if (path === '/api/creator/buffer' || callback) {
      if (!social || (!callback && (r.method !== 'POST' || r.headers.get('origin') !== origin)))
        return reject(403);
      if (
        policy &&
        !policy.transfers &&
        (callback ||
          !['calendar', 'disconnect', 'status'].includes(r.headers.get('x-action') || ''))
      )
        return reject(503);
      const account = await auth.api.getSession({ headers });
      if (
        !account ||
        (!account.user.emailVerified && !account.user.email.endsWith('@creator.invalid'))
      )
        return reject(401);
      if (!callback && r.headers.get('x-creator') !== account.user.id) return reject(403);
      if (!(await allow('social:' + account.user.id, 25, 900))) {
        // An exhausted calendar quota must not strand a connection. This action
        // only removes this session's local link. Provider requests stay capped.
        if (callback || r.headers.get('x-action') !== 'disconnect' ||
            !(await allow('unlink:' + account.user.id, 4, 900))) return reject(429);
      }
      return social(r, account.user.id, account.session.id, allow);
    }
    let body: z.infer<typeof input> | undefined;
    if (r.method === 'POST') {
      if (
        r.headers.get('origin') !== origin ||
        r.headers.get('content-type') !== 'application/json'
      )
        return reject(403);
      const size = Number(r.headers.get('content-length'));
      if (!Number.isInteger(size) || size <= 0 || size > 16384) return reject(413);
      const parsed = input.safeParse(await r.json().catch(() => null));
      if (!parsed.success) return reject(400);
      body = parsed.data;
      if (
        policy &&
        (body.op === 'code' || body.op === 'verify' || (body.op === 'register' && !policy.enrol))
      )
        return reject(503);
      if (!(await allow('ip' + ip, 50, 60))) return reject(429);
      if (body.op === 'login' || body.op === 'register' || body.op === 'backup') {
        const current = await auth.api.getSession({ headers });
        if (body.op === 'backup') {
          if (
            !current ||
            body.actor !== current.user.id ||
            Date.now() - current.session.createdAt.getTime() > 300000
          )
            return reject(401);
          const count = await pool.query('select id from creator_key where "userId"=$1', [
            current.user.id,
          ]);
          if (count.rows.length >= 3) return reject(409);
        } else if (current) return reject(409);
        let digest: string | undefined;
        if (body.op === 'register' && policy?.invites) {
          digest = createHash('sha256')
            .update(body.invitation ?? '')
            .digest('hex');
          if (!policy.invites.includes(digest)) return reject(403);
          if (!(await pilotAvailable(pool, { ...policy, invites: [digest] }))) return reject(503);
        }
        // A stale registration page must not issue challenges when full.
        // Final admission still uses the atomic counter after verification.
        if (policy && !digest && body.op === 'register' && !(await pilotAvailable(pool, policy)))
          return reject(503);
        const verify = !!body.credential;
        const register = body.op !== 'login';
        if (!(await allow('key' + ip, 24, 900))) return reject(429);
        if (!verify) {
          if (
            !(await allow(
              policy && body.op === 'register' ? 'pilotOptions' : 'keyOptions',
              policy ? (body.op === 'register' ? 60 : 250) : 2000,
              86400,
            ))
          )
            return reject(429);
          await pool.query('delete from creator_verification where "expiresAt"<now()');
          await pool.query('delete from creator_session where "expiresAt"<now()');
          await pool.query('delete from creator_budget where expires<now()');
        }
        if (
          verify &&
          body.op === 'register' &&
          !(await allow('registrations', policy ? 30 : 100, 86400))
        )
          return reject(429);
        const path = register
          ? verify
            ? 'verify-registration'
            : 'generate-register-options'
          : verify
            ? 'verify-authentication'
            : 'generate-authenticate-options';
        const passkeyRequest = new Request(origin + '/api/creator/passkey/' + path, {
          method: verify ? 'POST' : 'GET',
          headers,
          body: verify
            ? JSON.stringify({
                response: body.credential,
                ...(register ? { createSession: true } : {}),
              })
            : undefined,
        });
        const claim: { digest?: string; created?: string } = { digest };
        const result = await invitation.run(claim, () => auth.handler(passkeyRequest));
        // The passkey transaction must commit before its account is visible to the pool.
        if (
          result.ok &&
          verify &&
          body.op === 'register' &&
          policy?.films &&
          policy.invites &&
          policy.limit === 5 &&
          claim.digest &&
          claim.created
        ) {
          await pool.query(
            'insert into creator_film(owner_id,job) values($1,$2) on conflict(owner_id) do nothing',
            [claim.created, randomUUID()],
          );
        }
        if (!result.ok) return reject(401);
        const res = response(verify ? { ok: true } : { options: await result.json() });
        for (const cookie of result.headers.getSetCookie())
          res.headers.append('Set-Cookie', cookie);
        return res;
      }
      if (body.op === 'code' || body.op === 'verify') {
        const code = body.op === 'code';
        if (
          !(await allow(body.op + ip, code ? 4 : 12, 900)) ||
          !(await allow(body.op + ':' + body.email, code ? 2 : 8, 900))
        )
          return reject(429);
        if (code) {
          if (!(await available())) return reject(503);
          if (!(await allow('daily', 15, 86400))) return reject(429);
          await pool.query('delete from creator_budget where expires<now()');
          await pool.query('delete from creator_session where "expiresAt"<now()');
          await pool.query('delete from creator_verification where "expiresAt"<now()');
        }
        const path = code ? '/email-otp/send-verification-otp' : '/sign-in/email-otp';
        const result = await auth.handler(
          new Request(origin + '/api/creator' + path, {
            method: 'POST',
            headers,
            body: JSON.stringify(
              body.op === 'code'
                ? { email: body.email, type: 'sign-in' }
                : { email: body.email, otp: body.otp },
            ),
          }),
        );
        if (!result.ok) return reject(code ? 503 : 401);
        const res = response({ ok: true });
        if (!code)
          for (const c of result.headers.getSetCookie()) res.headers.append('Set-Cookie', c);
        return res;
      }
    } else if (r.method !== 'GET') return reject(405);
    const session = await auth.api.getSession({ headers });
    if (
      !session ||
      (!session.user.emailVerified && !session.user.email.endsWith('@creator.invalid'))
    ) {
      if (!body) {
        let enrol = !policy;
        if (policy?.enrol) enrol = await pilotAvailable(pool, policy);
        return response({
          signed: false,
          available: policy ? false : await available(),
          enrol,
          invitation: enrol && !!policy?.invites,
        });
      }
      return reject(401);
    }
    const who = session.user.id;
    if (body && (!('actor' in body) || body.actor !== who)) return reject(403);
    if (
      body &&
      (body.op === 'film' ||
        body.op === 'originalFilm' ||
        body.op === 'withdrawFilm' ||
        body.op === 'filmPart')
    ) {
      if (!policy?.films) return reject(503);
      if (body.op === 'film' || body.op === 'originalFilm') {
        if (!policy.invites || policy.limit !== 5 || !policy.enrol) return reject(503);
        const result = await pool.query(
          "update creator_film set state='queued',request_version=gen_random_uuid(),review_optin='ai-v1',subject=$2,idea=$3,requested=now() where owner_id=$1 and state='eligible' and debited_at is null and (replaced_job is not null)=$4::boolean and request_version=$5::uuid returning job",
          [who, body.subject, body.subject === 'original' ? body.idea : null, body.replacement === true, body.requestVersion],
        );
        if (!result.rowCount) return reject(409);
      } else if (body.op === 'withdrawFilm') {
        const result = await pool.query(
          "update creator_film set state='withdrawn',request_version=gen_random_uuid(),review_optin=null,subject=null,idea=null,credits=null,movie=null,digest=null,requested=null where owner_id=$1 and state not in ('eligible','withdrawn') and (replaced_job is not null)=$2::boolean and request_version=$3::uuid",
          [who, body.replacement === true, body.requestVersion],
        );
        if (!result.rowCount) return reject(409);
      } else {
        const result = await pool.query(
          `update creator_film set reads=reads+1 where owner_id=$1 and state='ready' and digest=$2 and reads<96 and octet_length(movie)>$3::int
           returning substring(movie from ($3::int + 1) for 1048576) as part`,
          [who, body.digest, body.part * 1048576],
        );
        if (!result.rowCount) return reject(404);
        return new Response(new Uint8Array(result.rows[0].part), {
          headers: {
            'Content-Type': 'application/octet-stream',
            'Cache-Control': 'private, no-store',
            'X-Content-Type-Options': 'nosniff',
          },
        });
      }
    }
    if (body?.op === 'device') {
      const match = await pool.query('select id from creator_project where owner_id=$1 and id=$2', [
        who,
        body.id,
      ]);
      if (!match.rowCount) return reject(404);
      return response({
        key: hash('creator.device.v1.' + JSON.stringify([who, match.rows[0].id])),
      });
    }
    if (body?.op === 'delete') {
      if (Date.now() - session.session.createdAt.getTime() > 300000) return reject(401);
      await pool.query(
        `with forget as (delete from creator_verification where identifier=$2)
 delete from creator_user where id=$1`,
        [who, 'sign-in-otp-' + session.user.email],
      );
      return response({ deleted: true });
    }
    if (body?.op === 'logout' || body?.op === 'revoke') {
      await pool.query(
        'delete from creator_session where "userId"=$1' +
          (body.op === 'logout' ? ' and id=$2' : ''),
        body.op === 'logout' ? [who, session.session.id] : [who],
      );
      return response({ signed: false });
    }
    if (body?.op === 'journal') {
      const c = await pool.connect();
      try {
        await c.query('begin');
        await c.query('select id from creator_user where id=$1 for update', [who]);
        const others = await c.query(
          'select journal from creator_project where owner_id=$1 and id<>$2',
          [who, body.id],
        );
        const seen = new Set<string>();
        for (const item of [...body.journal, ...others.rows.flatMap((r) => r.journal)]) {
          for (const key of [
            publicationKey(item),
            item.reference && 'ref:' + item.reference.toLowerCase(),
          ]) {
            if (!key) continue;
            if (seen.has(key)) {
              await c.query('rollback');
              return reject(422);
            }
            seen.add(key);
          }
        }
        const saved = await c.query(
          'update creator_project set journal=$1,revision=revision+1,updated=now() where owner_id=$2 and id=$3 and revision=$4 returning id',
          [JSON.stringify(body.journal), who, body.id, body.revision],
        );
        await c.query('commit');
        if (!saved.rowCount) return reject(409);
      } catch (e) {
        await c.query('rollback');
        throw e;
      } finally {
        c.release();
      }
    }
    if (body?.op === 'save') {
      if (body.id) {
        if (!body.revision) return reject(400);
        const result = await pool.query(
          'update creator_project set data=$1,revision=revision+1,updated=now() where owner_id=$2 and id=$3 and revision=$4 returning id',
          [body.data, who, body.id, body.revision],
        );
        if (!result.rowCount) return reject(409);
      } else {
        if (body.revision) return reject(400);
        const c = await pool.connect();
        try {
          await c.query('begin');
          await c.query('select id from creator_user where id=$1 for update', [who]);
          const added = await c.query(
            'insert into creator_project(id,owner_id,data) select $1,$2,$3 where (select count(*) from creator_project where owner_id=$2)<5 returning id',
            [randomUUID(), who, body.data],
          );
          await c.query('commit');
          if (!added.rowCount) return reject(409);
        } catch (e) {
          await c.query('rollback');
          throw e;
        } finally {
          c.release();
        }
      }
    }
    if (body?.op === 'remove') {
      const removed = await pool.query(
        'delete from creator_project where owner_id=$1 and id=$2 and revision=$3',
        [who, body.id, body.revision],
      );
      if (!removed.rowCount) return reject(409);
    }
    const saved = await pool.query(
      'select id,data,updated,revision,journal from creator_project where owner_id=$1 order by updated desc limit 5',
      [who],
    );
    return response({
      signed: true,
      actor: who,
      email: session.user.emailVerified ? session.user.email : session.user.name,
      projects: saved.rows,
      ...(policy?.films
        ? {
            film: (
              await pool.query(
                'select state,request_version as "requestVersion",(replaced_job is not null) as replacement,subject,idea,requested,case when requested<=statement_timestamp() then floor(extract(epoch from (statement_timestamp()-requested))/60)::int end as "requestAgeMinutes",review_optin,credits,digest,octet_length(movie) as bytes,reads from creator_film where owner_id=$1',
                [who],
              )
            ).rows[0],
          }
        : {}),
      ...(body?.op === 'export'
        ? {
            plans: (
              await pool.query(
                'select id,project,revision,due,payload,created,cancelled from creator_intent where owner_id=$1 order by due',
                [who],
              )
            ).rows,
            deliveries: (
              await pool.query(
                'select channel,result,receipt,created from creator_delivery where owner_id=$1',
                [who],
              )
            ).rows,
          }
        : {}),
    });
  }
  return handle;
}
