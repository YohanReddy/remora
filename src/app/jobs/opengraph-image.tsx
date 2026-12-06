import { OG_SIZE, OG_TYPE, ogImage } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = "Remote jobs on Remora";

export default function Image() {
  return ogImage({ eyebrow: "Remote jobs", title: "Remote jobs, straight from the company.", subtitle: "Every listing links to the company's own job board. Expired roles disappear within hours.", facts: ["Filter by country", "Salary", "Level", "Stack"] });
}
