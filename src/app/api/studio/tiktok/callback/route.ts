import { reportingCallback } from "@/lib/reportingCallback";
export const preferredRegion = "lhr1";

export function GET(request: Request) {
  return reportingCallback(request, "tiktok");
}
