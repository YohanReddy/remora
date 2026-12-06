import { OG_SIZE, OG_TYPE, ogImage } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = "Remora resume checker";

export default function Image() {
  return ogImage({ eyebrow: "Free tool", title: "Check your resume against a real job.", subtitle: "See what a recruiter's screen will flag before you apply.", facts: ["ATS check", "Keyword match", "Free"] });
}
