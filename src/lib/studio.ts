import { Pool } from "pg";
import { betterAuth } from "better-auth";
import { emailOTP } from "better-auth/plugins";
import { headers } from "next/headers";
export const owner = "admin@mpdee.co.uk",
  channel = "UC164fBTC5cPGU3bjyEcFbPA",
  oddMinuteOwner = "oddminute@mpdee.co.uk",
  oddMinuteChannel = "odd-minute";
export const origin =
  process.env.VERCEL_ENV === "preview"
    ? "https://" + process.env.VERCEL_URL
    : process.env.BETTER_AUTH_URL || "https://creative.mpdee.co.uk";
const db = new Pool({
  connectionString: process.env.DATABASE_URL,
  max: 4,
  idleTimeoutMillis: 5000,
  connectionTimeoutMillis: 10000,
});
export function pool() {
  if (!process.env.DATABASE_URL?.includes(".neon.tech/"))
    throw Error("Studio offline");
  return db;
}
export const google = !!(
  process.env.GOOGLE_CLIENT_ID && process.env.GOOGLE_CLIENT_SECRET
);
function configure() {
  return betterAuth({
    baseURL: origin,
    secret: process.env.BETTER_AUTH_SECRET,
    database: pool(),
    trustedOrigins: [origin],
    advanced: {
      useSecureCookies: origin.startsWith("https"),
      cookiePrefix: "mpdee-studio",
      ipAddress: { ipAddressHeaders: ["x-vercel-forwarded-for", "x-real-ip"] },
    },
    rateLimit: {
      enabled: true,
      window: 60,
      max: 30,
      storage: "database",
      customRules: {
        "/email-otp/send-verification-otp": { window: 300, max: 3 },
        "/sign-in/email-otp": { window: 300, max: 6 },
      },
    },
    session: { expiresIn: 30 * 86400, updateAge: 86400 },
    databaseHooks: {
      user: { create: { before: async () => false as const } },
      account: {
        create: {
          before: async (data) => ({
            data: {
              ...data,
              accessToken: null,
              refreshToken: null,
              idToken: null,
            },
          }),
        },
      },
    },
    socialProviders: google
      ? {
          google: {
            clientId: process.env.GOOGLE_CLIENT_ID!,
            clientSecret: process.env.GOOGLE_CLIENT_SECRET!,
            disableSignUp: true,
            scope: ["openid", "email", "profile"],
            prompt: "select_account",
          },
        }
      : {},
    plugins: [
      emailOTP({
        disableSignUp: true,
        storeOTP: "hashed",
        allowedAttempts: 3,
        expiresIn: 300,
        async sendVerificationOTP({ email, otp, type }) {
          if ((email !== owner && email !== oddMinuteOwner) || type !== "sign-in") throw Error("Forbidden");
          const target = email === oddMinuteOwner ? oddMinuteOwner : owner;
          const subject = email === oddMinuteOwner ? "Odd Minute Studio sign-in code" : "MPDEE Studio sign-in code";
          const r = await fetch("https://api.resend.com/emails", {
            method: "POST",
            headers: {
              Authorization: "Bearer " + process.env.RESEND_API_KEY,
              "Content-Type": "application/json",
            },
            body: JSON.stringify({
              from: process.env.EMAIL_FROM,
              to: [target],
              subject,
              text:
                "Your " + (email === oddMinuteOwner ? "Odd Minute Studio" : "MPDEE Studio") + " code is " +
                otp +
                ". It expires in five minutes. If you did not request this, ignore this email.",
            }),
          });
          if (!r.ok) throw Error("Unable to deliver sign-in code");
        },
      }),
    ],
  });
}
let instance: ReturnType<typeof configure>;
export function auth() {
  return (instance ??= configure());
}
export async function session() {
  const s = await auth().api.getSession({ headers: await headers() });
  return s?.user.email === owner && s.user.emailVerified ? s : null;
}
export async function oddMinuteSession() {
  const s = await auth().api.getSession({ headers: await headers() });
  return s?.user.email === oddMinuteOwner && s.user.emailVerified ? s : null;
}
export const deny = () =>
  Response.json({ error: "Access denied" }, { status: 403 });
export const defaults = {
  paused: false,
  approval: "manual",
  frequency: "both",
  duration: 11,
  narrator: "bf_emma",
  telegram: false,
  email: false,
};
