import { OG_SIZE, OG_TYPE, ogImage } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = "Remora - remote jobs and startups, from the source";

export default function Image() {
  return ogImage({ title: "Remote jobs, the hour they’re posted.", subtitle: "Straight from company career pages. No reposts.", facts: ["Startup map", "Founders", "Resume checker", "Free to search"] });
}
