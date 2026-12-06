import { OG_SIZE, OG_TYPE, ogImage } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = "About Remora";

export default function Image() {
  return ogImage({ eyebrow: "About", title: "Jobs from the source, not from aggregators.", subtitle: "How Remora reads company job boards and keeps every listing fresh.", facts: ["Company boards", "Re-checked daily"] });
}
