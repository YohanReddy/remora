import { OG_SIZE, OG_TYPE, ogImage } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = "Remora pricing";

export default function Image() {
  return ogImage({ eyebrow: "Pricing", title: "Full access to every job and founder.", subtitle: "Apply links, full descriptions, founder profiles and alerts.", facts: ["Free to browse", "Premium"] });
}
