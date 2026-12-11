import { OG_SIZE, OG_TYPE, ogImage } from "@/lib/og";

export const size = OG_SIZE;
export const contentType = OG_TYPE;
export const alt = "What's your resume worth? on Remora";

export default function Image() {
  return ogImage({ eyebrow: "Free tool", title: "What's your resume worth?", subtitle: "A yearly price for your resume, from the pay live job posts advertise.", facts: ["PDF or DOCX", "No sign-up", "Leaderboard"] });
}
