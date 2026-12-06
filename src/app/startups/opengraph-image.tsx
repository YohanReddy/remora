import { OG_SIZE, OG_TYPE, ogImage } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = "Startups on Remora";

export default function Image() {
  return ogImage({ eyebrow: "Startups", title: "Explore startups worldwide.", subtitle: "Team size, stage, industry, founders, and who is hiring remotely right now.", facts: ["By country", "By industry", "Founders"] });
}
