import { OG_SIZE, OG_TYPE, ogImage } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = "The Remora startup map";

export default function Image() {
  return ogImage({ eyebrow: "Map", title: "Every startup, on one map.", subtitle: "Pan the world and see who is building where, and who is hiring remotely.", facts: ["Global map", "Hiring now", "Founders"] });
}
