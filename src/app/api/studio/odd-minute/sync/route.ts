import { pool, deny, oddMinuteChannel } from "@/lib/studio";
import { createHmac, timingSafeEqual } from "crypto";
import { syncSchema } from "@/lib/oddMinute";

export const preferredRegion = "lhr1";

export async function POST(r: Request) {
  const secret = process.env.STUDIO_SYNC_SECRET;
  if (!secret) return deny();

  const expectedToken = createHmac("sha256", secret)
    .update("odd-minute-sync-v1")
    .digest("hex");

  const authHeader = r.headers.get("authorization") || "";
  const a = Buffer.from(authHeader);
  const b = Buffer.from("Bearer " + expectedToken);
  if (a.length !== b.length || !timingSafeEqual(a, b)) return deny();

  const raw = await r.json().catch(() => null);
  const parsed = syncSchema.safeParse(raw);
  if (!parsed.success) {
    return Response.json({ error: "Invalid snapshot schema", details: parsed.error.format() }, { status: 400 });
  }

  const snapshot = parsed.data;
  const channelId = oddMinuteChannel;
  const ukDate = new Intl.DateTimeFormat("sv-SE", { timeZone: "Europe/London" }).format(new Date(snapshot.asof));

  const db = await pool().connect();
  try {
    await db.query("BEGIN");
    const saved = await db.query(
      "update studio_channel set seen=now(), snapshot=$2 where id=$1 and (snapshot is null or (snapshot->>'asof')::timestamptz <= $3::timestamptz)",
      [channelId, snapshot, snapshot.asof]
    );
    if (saved.rowCount !== 1) {
      await db.query("ROLLBACK");
      return Response.json({error:"Channel unavailable or stale snapshot"}, {status:409});
    }
    await db.query(
      "insert into studio_history(channel, day, metrics) values ($1, $2, $3) on conflict(channel, day) do update set metrics=excluded.metrics",
      [channelId, ukDate, snapshot]
    );
    await db.query("COMMIT");
    return Response.json({ success: true, asof: snapshot.asof });
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    db.release();
  }
}
