import { z } from "zod";

const count = z.number().int().nonnegative().nullable();
const stats = (id: RegExp) => z.strictObject({
  id: z.string().regex(id), views: count, likes: count, comments: count,
}).nullable();

export const syncSchema = z.strictObject({
  asof: z.iso.datetime(),
  youtubeChannelId: z.string().regex(/^UC[\w-]{22}$/).refine(v => v !== "UC164fBTC5cPGU3bjyEcFbPA").nullable(),
  tiktokHandle: z.string().regex(/^[A-Za-z0-9_.]{2,24}$/).refine(v => v.toLowerCase() !== "mpdeestudio").nullable(),
  videos: z.array(z.strictObject({
    number: z.enum(["01","02","03","04","05"]),
    title: z.string().trim().min(1).max(120),
    youtube: stats(/^[\w-]{11}$/),
    tiktok: stats(/^\d{1,22}$/),
  })).length(5),
}).refine(({videos,youtubeChannelId,tiktokHandle}) => {
  if (new Set(videos.map(v => v.number)).size !== 5) return false;
  for (const platform of ["youtube","tiktok"] as const) {
    const ids = videos.flatMap(v => v[platform] ? [v[platform].id] : []);
    if (new Set(ids).size !== ids.length) return false;
    if (ids.length && !(platform === "youtube" ? youtubeChannelId : tiktokHandle)) return false;
  }
  return true;
});
