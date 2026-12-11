import { countryName } from "@/lib/geo";
import { OG_SIZE, OG_TYPE, ogImage } from "@/lib/og";
import { usdK } from "@/lib/resume-worth";
import { getValuation } from "./data";

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = "A resume, priced on Remora";

export default async function Image({ params }: { params: Promise<{ id: string }> }) {
  const v = await getValuation((await params).id);
  if (!v) return ogImage({ eyebrow: "Resume worth", title: "What's your resume worth?", subtitle: "Price yours against live salaries on Remora." });
  return ogImage({
    eyebrow: "Resume worth",
    badge: v.onBoard ? v.displayName : null,
    title: `${usdK(v.valueUsd)} a year`,
    subtitle: `${v.onBoard && v.displayName ? `${v.displayName}, ` : ""}${v.headline}`,
    facts: [v.years != null && `${v.years} yrs`, v.country && countryName(v.country), `Score ${v.score}/100`],
  });
}
