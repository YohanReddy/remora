import { extractSkills } from "@/ingest/normalize";
import { SKILL_LABELS } from "./taxonomy";

export type Check = { id: string; label: string; status: "pass" | "warn" | "fail"; detail: string };
export type ResumeAnalysis = {
  score: number;
  atsScore: number;
  wordCount: number;
  pages: number;
  sections: Record<string, boolean>;
  contact: { email: boolean; phone: boolean; linkedin: boolean; github: boolean };
  skills: string[];
  checks: Check[];
  match: null | { score: number; matched: string[]; missing: string[]; keywordsMissing: string[] };
  suggestions: string[];
  ai?: { summary: string; strengths: string[]; improvements: string[]; rewrittenBullets: { before: string; after: string }[] } | null;
};

const SECTION_RE: Record<string, RegExp> = {
  summary: /^\s*(summary|profile|about( me)?|objective|professional summary)\b/im,
  experience: /^\s*(work |professional )?(experience|employment( history)?|work history|career history)\b/im,
  education: /^\s*(education|academic background|qualifications)\b/im,
  skills: /^\s*(technical |core |key )?(skills|technologies|tech stack|competencies|tools)\b/im,
  projects: /^\s*(projects|selected projects|personal projects|open source)\b/im,
  certifications: /^\s*(certifications?|licenses|courses)\b/im,
};

const ACTION_VERBS = /\b(led|built|rebuilt|launched|designed|shipped|created|developed|improved|reduced|increased|grew|owned|drove|managed|architected|implemented|automated|delivered|scaled|optimized|migrated|mentored|negotiated|founded|introduced|integrated|spearheaded|streamlined|accelerated|established|engineered|redesigned)\b/gi;

const GLYPH_BULLET = /^[•\-–▪●*◦]\s?|^\d+\.\s/;
/** A line that opens with a verb: "Rebuilt…", "Led…", "Build…". Many PDF exporters draw list bullets as shapes, so the text has no glyph. */
const VERB_LED = /^(?:[A-Z][a-z]{2,}(?:ed|ised|ized)|Led|Built|Rebuilt|Ran|Won|Grew|Drove|Made|Wrote|Set|Cut|Sold|Taught|Brought|Began|Own|Lead|Build|Design|Develop|Manage|Drive|Ship|Create|Deliver|Scale|Mentor|Run)\b/;

/** Bullet points, with lines wrapped by the PDF joined back on. Glyph bullets win; verb-led lines are the fallback. */
export function bulletPoints(lines: string[]): string[] {
  const collect = (isStart: (l: string) => boolean) => {
    const out: string[] = [];
    let open = false;
    for (const l of lines) {
      if (isStart(l)) {
        out.push(l);
        open = !/[.!?]$/.test(l);
      } else if (open && out.length && /^[a-z0-9$%(]/.test(l)) {
        out[out.length - 1] += " " + l;
        open = !/[.!?]$/.test(l);
      } else open = false;
    }
    return out;
  };
  const glyph = collect((l) => GLYPH_BULLET.test(l));
  if (glyph.length >= 3) return glyph;
  const verbLed = collect((l) => VERB_LED.test(l) && l.split(/\s+/).length >= 4);
  return verbLed.length > glyph.length ? verbLed : glyph;
}
const WEAK = /\b(responsible for|duties included|worked on|helped with|tasked with)\b/gi;
const STOP = new Set("the and for with you our are will this that from have your team work who what about their they all can has been more able into such across within strong experience years using including other must should etc ability skills role job new also well both than help make hiring looking join nice plus senior junior engineer engineers candidate ideal preferred required requirements bonus great good like want need needs working".split(" "));

function keywords(text: string) {
  const words = text.toLowerCase().match(/[a-z][a-z+#.\-]{2,}/g) ?? [];
  // A short job description names each requirement once; only a long one can afford to ignore one-off words.
  const minCount = words.length < 400 ? 1 : 2;
  const freq = new Map<string, number>();
  for (const raw of words) {
    const w = raw.replace(/[.\-]+$/, "");
    if (!STOP.has(w)) freq.set(w, (freq.get(w) ?? 0) + 1);
  }
  return [...freq.entries()].filter(([w, n]) => n >= minCount && w.length >= 4).sort((a, b) => b[1] - a[1]).slice(0, 40).map(([w]) => w);
}

/** How much each check counts toward the overall score (out of their sum). */
export const CHECK_WEIGHTS: Record<string, number> = { text: 16, length: 8, contact: 8, experience: 10, education: 4, skills: 6, bullets: 8, impact: 10, verbs: 8, pronouns: 4, chars: 6, layout: 6, dates: 6 };

/** Deterministic, zero-cost analysis. AI review (if any) is layered on top. */
export function analyzeResume(text: string, pages: number, jobDescription?: string | null): ResumeAnalysis {
  const clean = text.replace(/\u0000/g, "").trim();
  const words = clean.split(/\s+/).filter(Boolean);
  const wordCount = words.length;
  const lines = clean.split(/\n/).map((l) => l.trim()).filter(Boolean);
  const sections = Object.fromEntries(Object.entries(SECTION_RE).map(([k, re]) => [k, re.test(clean)]));
  const contact = {
    email: /[\w.+-]+@[\w-]+\.[\w.]+/.test(clean),
    phone: /(\+?\d[\d\s().-]{8,}\d)/.test(clean),
    linkedin: /linkedin\.com\/in\//i.test(clean),
    github: /github\.com\//i.test(clean),
  };
  const skills = extractSkills("", clean);
  const bullets = bulletPoints(lines);
  const quantified = bullets.filter((b) => /\d+%|\$\s?\d|\d+[kKmMx]\b|\b\d{2,}\b/.test(b));
  const actions = clean.match(ACTION_VERBS)?.length ?? 0;
  const weak = clean.match(WEAK)?.length ?? 0;
  const pronouns = clean.match(/\b(I|me|my)\b/g)?.length ?? 0;
  const oddChars = (clean.match(/[^\x00-\x7F€£₹–—•’‘“”…·]/g) ?? []).length;
  const longLines = lines.filter((l) => l.length > 220).length;
  const dates = clean.match(/\b(19|20)\d{2}\b/g)?.length ?? 0;

  const checks: Check[] = [];
  const add = (id: string, label: string, ok: boolean | "warn", detail: string) => checks.push({ id, label, status: ok === true ? "pass" : ok === "warn" ? "warn" : "fail", detail });

  const readable = wordCount >= 150;
  add("text", "Text is machine-readable", readable, readable ? "ATS software can extract your text." : "Very little text could be extracted - the PDF may be a scanned image. Export it from a word processor instead.");
  add("length", "Length", wordCount >= 350 && wordCount <= 1100 ? true : wordCount < 250 || wordCount > 1500 ? false : "warn", `${wordCount} words across ${pages} page${pages > 1 ? "s" : ""}. Aim for 400–900 words (1–2 pages).`);
  add("contact", "Contact details", contact.email && contact.phone ? true : contact.email ? "warn" : false, [contact.email ? "email ✓" : "no email", contact.phone ? "phone ✓" : "no phone", contact.linkedin ? "LinkedIn ✓" : "no LinkedIn URL"].join(" · "));
  add("experience", "Experience section", sections.experience, sections.experience ? "Found a clearly labelled experience section." : "Add a section titled “Experience” so ATS parsers can find your work history.");
  add("education", "Education section", sections.education ? true : "warn", sections.education ? "Found an education section." : "No “Education” heading found.");
  add("skills", "Skills section", sections.skills ? true : "warn", sections.skills ? "Found a skills section." : "Add a “Skills” section listing tools and technologies explicitly.");
  add("bullets", "Bullet points", bullets.length >= 6 ? true : bullets.length >= 3 ? "warn" : false, `${bullets.length} bullet points detected. Use concise bullets to describe impact.`);
  add("impact", "Quantified impact", bullets.length && quantified.length / bullets.length >= 0.3 ? true : quantified.length >= 2 ? "warn" : false, `${quantified.length} of ${bullets.length} bullets include numbers. Aim for at least a third.`);
  add("verbs", "Strong action verbs", actions >= 8 && weak <= 2 ? true : actions >= 4 ? "warn" : false, `${actions} action verbs, ${weak} weak phrases (“responsible for”, “worked on”).`);
  add("pronouns", "No first-person pronouns", pronouns <= 2 ? true : pronouns <= 6 ? "warn" : false, pronouns ? `${pronouns} uses of I/me/my.` : "Good - written in implied first person.");
  add("chars", "Clean characters", oddChars <= 15 ? true : oddChars <= 60 ? "warn" : false, oddChars ? `${oddChars} unusual symbols or icons, which some ATS can't read.` : "No problematic symbols.");
  add("layout", "Simple layout", longLines <= 2 ? true : "warn", longLines ? `${longLines} very long lines - may indicate multi-column layout or tables that ATS read out of order.` : "Single-column text order looks fine.");
  add("dates", "Dates on roles", dates >= 4 ? true : dates >= 2 ? "warn" : false, `${dates} years detected. Include start/end dates for every role.`);

  const weight = CHECK_WEIGHTS;
  const val = (c: Check) => (c.status === "pass" ? 1 : c.status === "warn" ? 0.5 : 0);
  const total = Object.values(weight).reduce((a, b) => a + b, 0);
  let score = Math.round((checks.reduce((s, c) => s + val(c) * (weight[c.id] ?? 0), 0) / total) * 100);
  const atsIds = ["text", "experience", "education", "skills", "chars", "layout", "contact"];
  const atsScore = Math.round((checks.filter((c) => atsIds.includes(c.id)).reduce((s, c) => s + val(c) * weight[c.id], 0) / atsIds.reduce((s, i) => s + weight[i], 0)) * 100);
  if (!readable) score = Math.min(score, 25);

  let match: ResumeAnalysis["match"] = null;
  if (jobDescription && jobDescription.trim().length > 80) {
    const jdSkills = extractSkills("", jobDescription);
    const matched = jdSkills.filter((s) => skills.includes(s));
    const missing = jdSkills.filter((s) => !skills.includes(s));
    const resumeLower = clean.toLowerCase();
    const kw = keywords(jobDescription).filter((k) => !SKILL_LABELS[k]);
    // Match on a stem, so "mentoring" finds "mentored" and "systems" finds "system".
    const notFound = kw.filter((k) => !resumeLower.includes(k.length > 6 ? k.slice(0, Math.max(5, k.length - 3)) : k));
    const keywordsMissing = notFound.slice(0, 12);
    const skillRatio = jdSkills.length ? matched.length / jdSkills.length : 1;
    const kwRatio = kw.length ? 1 - notFound.length / kw.length : 1;
    match = { score: Math.round((skillRatio * 0.7 + kwRatio * 0.3) * 100), matched, missing, keywordsMissing };
  }

  const suggestions = checks
    .filter((c) => c.status !== "pass")
    .sort((a, b) => (weight[b.id] ?? 0) - (weight[a.id] ?? 0))
    .map((c) => `${c.label}: ${c.detail}`)
    .slice(0, 6);
  if (match?.missing.length) suggestions.unshift(`If you have experience with ${match.missing.slice(0, 5).map((s) => SKILL_LABELS[s] ?? s).join(", ")}, mention it - the job asks for it.`);

  return { score, atsScore, wordCount, pages, sections, contact, skills, checks, match, suggestions };
}
