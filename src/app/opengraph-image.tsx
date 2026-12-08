import { OG_SIZE, OG_TYPE, ogImage } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = "Remora - remote jobs and startups, from the source";

export default function Image() {
  return ogImage({ title: "Remote jobs, the hour companies post them.", subtitle: "Read straight from company career pages and re-checked several times a day.", facts: ["Remote jobs", "Startup map", "Founders", "Resume checker"] });
}
