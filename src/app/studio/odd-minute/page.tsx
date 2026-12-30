import { oddMinuteSession } from "@/lib/studio";
import OddMinuteStudio from "./OddMinuteStudio";
import "../studio.css";
import "./tracking.css";

export const preferredRegion = "lhr1";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Odd Minute Studio · MPDEE Creative",
  robots: { index: false, follow: false },
  alternates: { canonical: "/studio/odd-minute" },
};

export default async function Page() {
  const signed = !!(await oddMinuteSession());
  return <OddMinuteStudio signed={signed} />;
}
