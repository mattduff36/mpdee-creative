import {operate} from "../privateDesk";
import { channel, defaults, deny, pool } from "@/lib/studio";
import { timingSafeEqual } from "crypto";
import { z } from "zod";
export const preferredRegion = "lhr1";
const input = z.object({
  snapshot: z
    .object({
      channel: z.literal(channel),
      videos: z.array(
        z
          .object({
            video: z.string().regex(/^[\w-]{11}$/),
            title: z.string(),
            number: z.string(),
            publicViews: z.number().nullable(),
          })
          .passthrough(),
      ),
      asof: z.string(),
    })
    .passthrough()
    .optional(),
  acks: z
    .array(
      z.object({
        id: z.uuid(),
        status: z.enum(["received", "running", "completed", "failed"]),
        message: z.string().max(300),
      }),
    )
    .max(100)
    .default([]),
});
export async function POST(r: Request) {
  const secret = process.env.STUDIO_SYNC_SECRET;
  const a = Buffer.from(r.headers.get("authorization") || ""),
    b = Buffer.from("Bearer " + secret);
  if (!secret || a.length !== b.length || !timingSafeEqual(a, b)) return deny();
  const raw=await r.json().catch(()=>null);
  if(raw && typeof raw==="object" && "owner" in raw)
    return Object.keys(raw).length===1 ? operate(raw.owner) : deny();
  const body = input.safeParse(raw);
  if (!body.success)
    return Response.json({ error: "Invalid snapshot" }, { status: 400 });
  const { snapshot, acks } = body.data;
  const db = await pool().connect();
  try {
    await db.query("BEGIN");
    const {
      rows: [{ settings }],
    } = await db.query(
      "update studio_channel set seen=now(),snapshot=coalesce($2,snapshot) where id=$1 returning settings-'publishing' as settings",
      [channel, snapshot],
    );
    if (snapshot) {
      const small = {
        ...snapshot,
        videos: snapshot.videos.map((v) => ({
          ...v,
          thumbs: undefined,
          script: undefined,
          description: undefined,
        })),
      };
      await db.query(
        "insert into studio_history values ($1,current_date,$2) on conflict(channel,day) do update set metrics=excluded.metrics",
        [channel, small],
      );
    }
    for (const a of acks) {
      const change = await db.query(
        "update studio_jobs set status=$2,message=$3,updated=now() where id=$1 and channel=$4 and kind in ('create','research','idea') and status in ('queued','received','running') and not exists (select 1 from studio_jobs e where e.channel=$4 and e.kind='research-evidence' and e.message=studio_jobs.id::text and e.status='reserved') and (status,message) is distinct from ($2,$3) returning kind",
        [a.id, a.status, a.message, channel],
      );
      if (change.rowCount)
        await db.query(
          "insert into studio_events(channel,message) values($1,$2)",
          [channel, change.rows[0].kind + " · " + a.status + " · " + a.message],
        );
    }
    const collect = process.env.CREATOR_TEAM === "reviewed-five" && !snapshot;
    const result = await db.query(
      collect
        ? `select
             (select coalesce(json_agg(j), '[]'::json) from (
               select id,kind,payload from studio_jobs where channel=$1 and status='queued' and kind in ('create','research','idea') order by created limit 25
             ) j) as jobs,
             array(select job::text from creator_film where state='queued' order by requested limit 5) as signals`
        : "select id,kind,payload from studio_jobs where channel=$1 and status='queued' and kind in ('create','research','idea') order by created limit 25",
      [channel],
    );
    await db.query("COMMIT");
    const jobs = collect ? result.rows[0].jobs : result.rows;
    return Response.json({
      settings: { ...defaults, ...settings, approval:"manual" }, jobs,
      ...(collect ? {filmSignals:result.rows[0].signals} : {})
    });
  } catch (e) {
    await db.query("ROLLBACK");
    throw e;
  } finally {
    db.release();
  }
}
