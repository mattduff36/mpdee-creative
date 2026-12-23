import { session, google } from "@/lib/studio";
import Studio from "./Studio";
import "./studio.css";
export const preferredRegion = "lhr1";
export const dynamic = "force-dynamic";
export const metadata = {
  title: "Studio · MPDEE Creative",
  robots: { index: false, follow: false },
  alternates: { canonical: "/studio" },
};
export default async function Page() {
  return <Studio signed={!!(await session())} google={google} />;
}
