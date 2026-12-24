import { session, deny } from "@/lib/studio";

// Only the signed-in owner on MPDEE-SERVER can complete a pending desktop flow.
// No access token, refresh token or PKCE verifier is sent through this route.
export async function reportingCallback(
  request: Request,
  provider: "buffer" | "meta" | "tiktok",
) {
  const { searchParams } = new URL(request.url);
  const state = searchParams.get("state");
  const code = searchParams.get("code");
  // TikTok Login Kit also uses ! and * in its opaque authorisation codes.
  const codePattern =
    provider === "tiktok" ? /^[A-Za-z0-9._~!*-]+$/ : /^[A-Za-z0-9._~-]+$/;
  if (
    !state ||
    !/^[A-Za-z0-9_-]{43}$/.test(state) ||
    !code ||
    code.length > 2048 ||
    !codePattern.test(code) ||
    !(await session())
  )
    return deny();
  const target = new URL("http://127.0.0.1:47139/" + provider);
  target.searchParams.set("code", code);
  target.searchParams.set("state", state);
  return new Response(null, {
    status: 303,
    headers: {
      Location: target.href,
      "Cache-Control": "private, no-store",
      "Referrer-Policy": "no-referrer",
    },
  });
}
