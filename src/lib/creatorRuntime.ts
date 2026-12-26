import { distribution } from './creatorDistribution';
import { Pool } from 'pg';
import { creatorService, pilotPolicy } from './creator';
let handler: ReturnType<typeof creatorService> | undefined;
let check: Promise<boolean> | undefined;
let until = 0;
const timeout = () => AbortSignal.timeout(6000);
export async function creator(r: Request) {
  try {
    if (!handler) {
      const {
        DATABASE_URL: url,
        BETTER_AUTH_SECRET: secret,
        EMAIL_FROM: from,
        RESEND_API_KEY: key,
      } = process.env;
      if (!url || !secret || secret.length < 32 || !new URL(url).hostname.endsWith('.neon.tech'))
        throw Error();
      const origin =
        process.env.VERCEL_ENV === 'preview'
          ? 'https://' + process.env.VERCEL_URL
          : 'https://mpdee-creative.co.uk';
      const pool = new Pool({
        connectionString: url,
        max: 2,
        idleTimeoutMillis: 5000,
        connectionTimeoutMillis: 6000,
      });
      pool.on('error', () => console.error('Creator database connection interrupted'));
      const auth = { Authorization: 'Bearer ' + key };
      async function free() {
        if (!from || !key) return false;
        const result = await fetch('https://api.resend.com/domains?limit=1', {
          cache: 'no-store',
          headers: auth,
          signal: timeout(),
        });
        const day = result.headers.get('x-resend-daily-quota'),
          month = result.headers.get('x-resend-monthly-quota');
        await result.body?.cancel();
        return (
          !!day &&
          !!month &&
          /^\d+$/.test(day) &&
          /^\d+$/.test(month) &&
          Number(day) < 75 &&
          Number(month) < 2600
        );
      }
      handler = creatorService(
        pool,
        origin,
        secret,
        () => {
          if (!check || Date.now() > until) {
            until = Date.now() + 60000;
            check = free().catch(() => false);
          }
          return check;
        },
        async (email, otp) => {
          if (!(await free())) throw Error('Email unavailable');
          const sent = await fetch('https://api.resend.com/emails', {
            method: 'POST',
            headers: { ...auth, 'Content-Type': 'application/json' },
            signal: timeout(),
            body: JSON.stringify({
              from,
              to: [email],
              subject: 'Your MPDEE Creative code',
              text:
                'Your five-minute sign-in code is ' +
                otp +
                '. Never share it. If you did not request it, ignore this email.',
            }),
          });
          if (!sent.ok) throw Error('Email unavailable');
        },
        distribution(pool, secret),
        {
          ...pilotPolicy(process.env.CREATOR_PILOT, process.env.CREATOR_INVITE_HASHES),
          films: process.env.CREATOR_TEAM === 'reviewed-five',
          transfers: process.env.CREATOR_TRANSFERS === 'draft-only',
        },
      );
    }
    return await handler(r);
  } catch {
    return Response.json({ ok: false }, { status: 503, headers: { 'Cache-Control': 'no-store' } });
  }
}
