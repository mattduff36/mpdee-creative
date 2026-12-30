import { expect, test } from "@jest/globals";
import { syncSchema } from "@/lib/oddMinute";

const videos = ["01","02","03","04","05"].map(number => ({ number, title:"Film "+number, youtube:null, tiktok:null }));
const base = {asof:"2026-12-30T19:29:24.612Z", youtubeChannelId:null, tiktokHandle:null, videos};
const youtube = {id:"abcdefghi01",views:0,likes:null,comments:3};
const channel = "UC"+"x".repeat(22);
const withVideo = [{...videos[0],youtube},...videos.slice(1)];
test("pending and published pilots", () => {
  expect(syncSchema.parse(base)).toEqual(base);
  expect(syncSchema.parse({...base,youtubeChannelId:channel,videos:withVideo}).videos[0].youtube).toEqual(youtube);
});
test.each([
  {youtubeChannelId:"UC164fBTC5cPGU3bjyEcFbPA"}, {tiktokHandle:"MPDEEStudio"}, {tiktokHandle:"@mpdeestudio"},
  {channel:"other"}, {videos:videos.slice(1)}, {videos:Array(5).fill(videos[0])}, {videos:withVideo},
  {youtubeChannelId:channel,videos:videos.map(v => ({...v,youtube}))},
  {youtubeChannelId:channel,videos:[{...videos[0],youtube:{...youtube,likes:-1}},...videos.slice(1)]},
])("rejects misbound or invalid snapshot %#", bad => {
  expect(syncSchema.safeParse({...base,...bad}).success).toBe(false);
});
