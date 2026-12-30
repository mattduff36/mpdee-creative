import { auth, origin, owner, oddMinuteOwner, deny } from "@/lib/studio";
export const preferredRegion = "lhr1";
export async function GET(r: Request) {
  if (new URL(r.url).pathname !== "/api/auth/callback/google") return deny();
  return auth().handler(r);
}
export async function POST(r: Request) {
  const path = new URL(r.url).pathname;
  if (
    r.headers.get("origin") !== origin ||
    !r.headers.get("content-type")?.startsWith("application/json")
  )
    return deny();
  const b = await r.json().catch(() => null);
  if (!b || typeof b !== "object" || Array.isArray(b)) return deny();
  if ("email" in b || "type" in b || ("workspace" in b && b.workspace !== "odd-minute")) return deny();
  const recipient = b.workspace === "odd-minute" ? oddMinuteOwner : owner;
  let body;
  switch (path) {
    case "/api/auth/email-otp/send-verification-otp":
      body = { email: recipient, type: "sign-in" };
      break;
    case "/api/auth/sign-in/email-otp":
      if (typeof b.otp !== "string" || !/^\d{6}$/.test(b.otp))
        return deny();
      body = { email: recipient, otp: b.otp };
      break;
    case "/api/auth/sign-in/social":
      body = {
        provider: "google",
        callbackURL: origin + "/studio",
        errorCallbackURL: origin + "/studio?error=google",
      };
      break;
    case "/api/auth/sign-out":
    case "/api/auth/revoke-other-sessions":
      body = {};
      break;
    default:
      return deny();
  }
  const headers = new Headers(r.headers);
  headers.delete("content-length");
  return auth().handler(
    new Request(r.url, { method: "POST", headers, body: JSON.stringify(body) }),
  );
}
