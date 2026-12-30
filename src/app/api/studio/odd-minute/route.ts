import { oddMinuteSession, pool, deny, oddMinuteChannel } from "@/lib/studio";
export const preferredRegion = "lhr1";

export async function GET() {
  if (!(await oddMinuteSession())) return deny();
  const channelId = oddMinuteChannel;
  const q = async (sql: string) => (await pool().query(sql, [channelId])).rows;
  const [[row], history] = await Promise.all([
    q("select snapshot, seen from studio_channel where id=$1"),
    q("select day::text, metrics from studio_history where channel=$1 order by day desc limit 90"),
  ]);
  return Response.json(
    {
      ...row,
      history: history.reverse(),
    },
    { headers: { "Cache-Control": "private, no-store" } },
  );
}
