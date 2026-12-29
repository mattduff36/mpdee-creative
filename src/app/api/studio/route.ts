import { session, pool, channel, defaults, origin, deny } from "@/lib/studio";
import {bound} from "./privateDesk";
import {withCards} from "./cards";
import {options,privateDraft,ownerRow} from "./research";
import { z } from "zod";
export const preferredRegion = "lhr1";
export async function GET() {
  if (!(await session())) return deny();
  const q = async (sql: string) => (await pool().query(sql, [channel])).rows;
  const [[row], jobs, events, history] = await Promise.all([
    q("select snapshot,settings-'publishing' as settings,settings->'publishing' as publishing,seen from studio_channel where id=$1"),
    q(
      withCards+" order by j.created desc limit 100",
    ),
    q("select * from studio_events where channel=$1 order by at desc limit 40"),
    q(
      "select day::text,metrics from studio_history where channel=$1 order by day desc limit 90",
    ),
  ]);
  return Response.json(
    {
      ...row,
      settings: { ...defaults, ...row.settings, approval:"manual" },
      jobs: jobs.map(j=>ownerRow(j,channel)),
      events,
      history: history.reverse(),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
const rule=z.strictObject({
  mode:z.enum(["draft","manual","semi","auto"]),
  day:z.enum(["None","Mon","Tue","Wed","Thu","Fri","Sat","Sun"]),
  time:z.string().regex(/^([01][0-9]|2[0-3]):[0-5][0-9]$/),
  zone:z.string().min(1).max(80).refine(zone=>{
    try { new Intl.DateTimeFormat("en",{timeZone:zone}); return true; } catch { return false; }
  })
});
const change = z.union([
  z.strictObject({kind:z.literal("publishing-preferences"),ack:z.literal("plan-only"),
    revision:z.number().int().min(0).max(2147483646),
    rules:z.strictObject({YouTube:rule,Facebook:rule,Instagram:rule,TikTok:rule})}),
  z.strictObject({kind:z.literal("request-owner-film"),id:z.uuid(),revision:z.string().regex(/^[a-f0-9]{64}$/)}),
  z.strictObject({kind:z.literal("research-film"),researchId:z.uuid(),choice:z.number().int().min(1).max(5),revision:z.string().regex(/^[a-f0-9]{64}$/)}),
  z.object({
    kind: z.literal("settings"),
    settings: z.strictObject({
      rateGBP: z.number().min(0).max(100000).optional(),
      costGBP: z.number().min(0).max(1e9).optional(),
      revenueGBP: z.number().min(0).max(1e9).optional(),
      eligibleHours: z.number().min(0).max(1e9).optional(),
      paused: z.boolean(),
      approval: z.literal("manual"),
      frequency: z.enum(["both", "Tuesday", "Friday"]),
      duration: z.number().int().min(8).max(15),
      narrator: z.enum(["bf_emma", "bf_isabella", "bm_george"]),
      telegram: z.boolean(),
      email: z.boolean(),
    }),
  }),
  z.object({
    kind: z.literal("research"), payload:z.string().trim().min(4).max(500), id:z.uuid(),
  }),
  z.object({
    kind: z.enum(["idea", "create"]),
    payload: z.string().trim().min(4).max(200),
    id: z.uuid(),
  }),
  z.object({ kind: z.literal("retry"), payload: z.uuid(), id: z.uuid() }),
]);
export async function POST(r: Request) {
  if (
    r.headers.get("origin") !== origin ||
    !r.headers.get("content-type")?.startsWith("application/json") ||
    !(await session())
  )
    return deny();
  const parsed = change.safeParse(await r.json().catch(() => null));
  if (!parsed.success)
    return Response.json(
      { error: "Check the submitted fields" },
      { status: 400 },
    );
  const x = parsed.data,
    db = await pool().connect();
  try {
    await db.query("BEGIN");
    await db.query("select id from studio_channel where id=$1 for update", [
      channel,
    ]);
    let msg = "Production preferences saved";
    if(x.kind==="request-owner-film"){
      const match=await bound(db,x.id,x.revision);
      if(!match || match.row.status!=="private-review")return deny();
      const changed=await db.query("update studio_jobs set status='private-requested',updated=now() where id=$1 and channel=$2 and status='private-review' and exists(select 1 from studio_channel where id=$2 and coalesce(settings->>'paused','false')='false')",[x.id,channel]);
      if(!changed.rowCount)return deny();
      msg="Requested private production for "+match.story.brief.title+". Awaiting operator checks.";
    } else if (x.kind === "research-film") {
      const row=(await db.query(withCards+" and j.id=$2 for update of j",[channel,x.researchId])).rows[0];
      const story=row && options(row)?.[x.choice-1];
      if (!story || story.revision!==x.revision) return deny();
      const draft=privateDraft(channel,story);
      const added=await db.query(
        "insert into studio_jobs(id,channel,kind,payload,status) values($1,$2,'research-film',$3,'private-review') on conflict do nothing",
        [draft.id,channel,draft.payload]);
      if (!added.rowCount) {
        const prior=(await db.query("select * from studio_jobs where id=$1 and channel=$2",[draft.id,channel])).rows[0];
        if(!prior || !ownerRow(prior,channel).draft || prior.status!=="private-review") return deny();
        return Response.json({message:"Private brief already saved. No duplicate created."});
      }
      msg="Private brief saved for review · "+story.brief.title+". No render or publication queued.";
    } else if (x.kind === "publishing-preferences") {
      const saved=await db.query(
        `update studio_channel set settings=jsonb_set(coalesce(settings,'{}'::jsonb),'{publishing}',$1::jsonb)
         where id=$2 and coalesce((settings#>>'{publishing,revision}')::int,0)=$3`,
        [{revision:x.revision+1,rules:x.rules},channel,x.revision]);
      if(!saved.rowCount) return Response.json({error:"Preferences changed. Refresh before editing."},{status:409});
      msg="Publishing preferences saved · revision "+(x.revision+1)+" · sending disabled";
    } else if (x.kind === "settings") {
      await db.query("update studio_channel set settings=(coalesce(settings,'{}'::jsonb) - array['costGBP','revenueGBP','eligibleHours','rateGBP']) || $1::jsonb where id=$2", [
        x.settings,
        channel,
      ]);
      msg += x.settings.paused
        ? " · paused"
        : " · " + x.settings.frequency + " · " + x.settings.approval;
    } else {
      let kind: string = x.kind,
        payload = x.payload;
      if (kind === "retry") {
        const prev = (
          await db.query(
            "select kind,payload from studio_jobs where channel=$1 and id=$2 and status='failed'",
            [channel, payload],
          )
        ).rows[0];
        if (!prev || !["create","research","idea"].includes(prev.kind)) return deny();
        kind = prev.kind;
        payload = prev.payload;
      }
      const add = await db.query(
        `insert into studio_jobs(id,channel,kind,payload,status) select $1,$2,$3,$4,$5 where not exists (select 1 from studio_jobs where channel=$2 and kind=$3 and payload=$4 and status in ('queued','received','running','saved')) on conflict do nothing`,
        [x.id, channel, kind, payload, kind === "idea" ? "saved" : "queued"],
      );
      msg = add.rowCount
        ? (kind === "idea" ? "Idea saved" : "Queued " + kind) + " · " + payload
        : "Already recorded";
    }
    await db.query("insert into studio_events(channel,message) values($1,$2)", [
      channel,
      msg,
    ]);
    await db.query("COMMIT");
    return Response.json({ message: msg });
  } finally {
    await db.query("ROLLBACK").catch(() => {});
    db.release();
  }
}
