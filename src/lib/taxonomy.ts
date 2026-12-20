/** Job categories (ordered: first match on title wins). */
export const CATEGORIES: { slug: string; name: string; match: RegExp }[] = [
  { slug: "ai-ml", name: "AI & Machine Learning", match: /\b(machine learning|ml |ml engineer|ai engineer|ai researcher|applied scientist|research scientist|deep learning|llm|nlp|computer vision|mlops|artificial intelligence|ai\/ml)\b/i },
  { slug: "data", name: "Data", match: /\b(data (scientist|engineer|analyst|architect)|analytics engineer|business intelligence|bi analyst|data science|statistician)\b/i },
  { slug: "devops", name: "DevOps & Infrastructure", match: /\b(devops|site reliability|sre|platform engineer|infrastructure|cloud engineer|systems engineer|network engineer|devsecops)\b/i },
  { slug: "security", name: "Security", match: /\b(security|appsec|infosec|penetration|soc analyst|cybersecurity|threat)\b/i },
  { slug: "mobile", name: "Mobile", match: /\b(ios|android|mobile engineer|mobile developer|react native|flutter)\b/i },
  { slug: "frontend", name: "Frontend", match: /\b(front[- ]?end|frontend|ui engineer|web developer)\b/i },
  { slug: "backend", name: "Backend", match: /\b(back[- ]?end|backend|api engineer)\b/i },
  { slug: "fullstack", name: "Full-stack", match: /\b(full[- ]?stack|fullstack)\b/i },
  { slug: "engineering", name: "Software Engineering", match: /\b(software|engineer|developer|programmer|swe|sde|coder|technical lead|tech lead|qa|quality assurance|test automation)\b/i },
  { slug: "design", name: "Design", match: /\b(designer|design|ux|ui\/ux|user experience|user research|illustrator|art director|brand)\b/i },
  { slug: "product", name: "Product", match: /\b(product manager|product owner|product lead|head of product|product operations|program manager|technical program|tpm|project manager)\b/i },
  { slug: "marketing", name: "Marketing", match: /\b(marketing|growth|seo|content|copywriter|social media|communications|pr manager|demand gen|community)\b/i },
  { slug: "sales", name: "Sales", match: /\b(sales|account executive|business development|bdr|sdr|account manager|partnerships|revenue)\b/i },
  { slug: "customer-success", name: "Customer Success & Support", match: /\b(customer (success|support|experience|service)|support (engineer|specialist)|solutions engineer|implementation|onboarding|technical account)\b/i },
  { slug: "operations", name: "Operations", match: /\b(operations|ops manager|chief of staff|strategy|bizops|supply chain|logistics|office manager|executive assistant)\b/i },
  { slug: "finance", name: "Finance & Legal", match: /\b(finance|accountant|accounting|controller|fp&a|tax|treasury|legal|counsel|paralegal|compliance|attorney)\b/i },
  { slug: "people", name: "People & HR", match: /\b(recruiter|recruiting|talent|people (partner|operations|ops)|hr |human resources|hrbp)\b/i },
  { slug: "writing", name: "Writing & Education", match: /\b(writer|editor|technical writer|instructor|teacher|tutor|curriculum)\b/i },
];

export const CATEGORY_BY_SLUG = new Map([...CATEGORIES, { slug: "other", name: "Other", match: /$^/ }].map((c) => [c.slug, c]));

export const LEVELS = [
  { slug: "intern", name: "Internship" },
  { slug: "junior", name: "Junior" },
  { slug: "mid", name: "Mid-level" },
  { slug: "senior", name: "Senior" },
  { slug: "lead", name: "Lead / Staff" },
  { slug: "executive", name: "Director+" },
];

export const EMPLOYMENT_TYPES = [
  { slug: "full_time", name: "Full-time" },
  { slug: "part_time", name: "Part-time" },
  { slug: "contract", name: "Contract" },
  { slug: "internship", name: "Internship" },
  { slug: "temporary", name: "Temporary" },
];

export const SKILL_LABELS: Record<string, string> = {
  javascript: "JavaScript", typescript: "TypeScript", react: "React", "react-native": "React Native", nextjs: "Next.js", vue: "Vue",
  angular: "Angular", svelte: "Svelte", nodejs: "Node.js", deno: "Deno", python: "Python", django: "Django", fastapi: "FastAPI",
  flask: "Flask", ruby: "Ruby", rails: "Rails", go: "Go", rust: "Rust", java: "Java", kotlin: "Kotlin", scala: "Scala", swift: "Swift",
  "objective-c": "Objective-C", csharp: "C# / .NET", cpp: "C++", php: "PHP", laravel: "Laravel", elixir: "Elixir", haskell: "Haskell",
  clojure: "Clojure", solidity: "Solidity", graphql: "GraphQL", postgresql: "PostgreSQL", mysql: "MySQL", mongodb: "MongoDB",
  redis: "Redis", elasticsearch: "Elasticsearch", kafka: "Kafka", spark: "Spark", airflow: "Airflow", dbt: "dbt", snowflake: "Snowflake",
  bigquery: "BigQuery", sql: "SQL", aws: "AWS", gcp: "GCP", azure: "Azure", kubernetes: "Kubernetes", docker: "Docker",
  terraform: "Terraform", linux: "Linux", "ci-cd": "CI/CD", pytorch: "PyTorch", tensorflow: "TensorFlow", llm: "LLMs",
  "machine-learning": "Machine Learning", "computer-vision": "Computer Vision", nlp: "NLP", figma: "Figma", tailwind: "Tailwind",
  ios: "iOS", android: "Android", flutter: "Flutter", salesforce: "Salesforce", hubspot: "HubSpot", seo: "SEO", webflow: "Webflow",
  redux: "Redux", jest: "Jest", playwright: "Playwright", cypress: "Cypress", storybook: "Storybook", accessibility: "Accessibility",
};

/**
 * Programmatic SEO hubs: /jobs/{slug}. Each maps to a structured query.
 * Pages are only indexed when they have >= MIN_INDEXABLE live jobs.
 */
export type Hub = { slug: string; title: string; h1: string; blurb: string; query: { category?: string; skill?: string; q?: string; level?: string; region?: string; segment?: string; worldwide?: boolean } };

/**
 * Regions a job can be open to, as landing-page facets ("remote React jobs in Europe"). A job matches when it is
 * open worldwide or to any country in the region (src/lib/geo.ts REGION_COUNTRIES; region-scoped jobs have their
 * countries expanded at ingest). `in` is the phrase after "jobs": "in Europe", "in the EU".
 */
export const REGIONS: { slug: string; name: string; in: string }[] = [
  { slug: "europe", name: "Europe", in: "in Europe" },
  { slug: "eu", name: "EU", in: "in the EU" },
  { slug: "emea", name: "EMEA", in: "in EMEA" },
  { slug: "north-america", name: "North America", in: "in North America" },
  { slug: "latam", name: "Latin America", in: "in Latin America" },
  { slug: "apac", name: "APAC", in: "in APAC" },
  { slug: "asia", name: "Asia", in: "in Asia" },
  { slug: "africa", name: "Africa", in: "in Africa" },
  { slug: "middle-east", name: "Middle East", in: "in the Middle East" },
  { slug: "oceania", name: "Australia & NZ", in: "in Australia & New Zealand" },
];
export const REGION_BY_SLUG = new Map(REGIONS.map((r) => [r.slug, r]));

/**
 * Kinds of company, as landing-page facets ("remote Python jobs at YC startups"). Only what the companies table
 * actually knows: YC batch, stage, industry and team size. There's no funding-round data, so no "Series A" pages.
 * The SQL for each lives in src/lib/jobs.ts (segmentWhere): this file is imported by client components.
 */
export type Segment = { slug: string; name: string; at: string; match: { yc: true } | { stage: string } | { industry: string } | { maxTeam: number } };
export const SEGMENTS: Segment[] = [
  { slug: "yc-startups", name: "YC startups", at: "at YC startups", match: { yc: true } },
  { slug: "early-stage-startups", name: "Early-stage startups", at: "at early-stage startups", match: { stage: "Early" } },
  { slug: "growth-stage-startups", name: "Growth-stage startups", at: "at growth-stage startups", match: { stage: "Growth" } },
  { slug: "small-startups", name: "Startups under 50 people", at: "at startups under 50 people", match: { maxTeam: 50 } },
  { slug: "b2b-saas", name: "B2B / SaaS startups", at: "at B2B and SaaS startups", match: { industry: "B2B" } },
  { slug: "fintech", name: "Fintech startups", at: "at fintech startups", match: { industry: "Fintech" } },
  { slug: "healthcare", name: "Healthcare startups", at: "at healthcare startups", match: { industry: "Healthcare" } },
  { slug: "consumer", name: "Consumer startups", at: "at consumer startups", match: { industry: "Consumer" } },
  { slug: "industrials", name: "Industrials startups", at: "at industrials startups", match: { industry: "Industrials" } },
];
export const SEGMENT_BY_SLUG = new Map(SEGMENTS.map((s) => [s.slug, s]));

/** A combination page (/jobs/{hub}/{facet}) needs this many live jobs to be indexed or linked: thin combos stay out. */
export const MIN_COMBO = 10;

/** Hubs that combine with a region or segment: the plain category and skill hubs. */
export const comboHub = (h: Hub) => !!(h.query.category || h.query.skill) && !h.query.q && !h.query.level;

/** A combination's facet: a region or a company segment. */
export type Facet = { kind: "region"; slug: string; name: string; phrase: string } | { kind: "segment"; slug: string; name: string; phrase: string };
export function facetBySlug(slug: string): Facet | null {
  const r = REGION_BY_SLUG.get(slug);
  if (r) return { kind: "region", slug, name: r.name, phrase: r.in };
  const s = SEGMENT_BY_SLUG.get(slug);
  if (s) return { kind: "segment", slug, name: s.name, phrase: s.at };
  return null;
}
export const FACETS: Facet[] = [...REGIONS.map((r) => facetBySlug(r.slug)!), ...SEGMENTS.map((s) => facetBySlug(s.slug)!)];

export const MIN_INDEXABLE = 5;

export const JOB_HUBS: Hub[] = [
  ...CATEGORIES.map((c) => ({
    slug: `remote-${c.slug}`,
    title: `Remote ${c.name} Jobs`,
    h1: `Remote ${c.name.toLowerCase()} jobs`,
    blurb: `Open remote ${c.name.toLowerCase()} roles, pulled directly from company career pages and checked daily.`,
    query: { category: c.slug },
  })),
  { slug: "remote-software-engineer", title: "Remote Software Engineer Jobs", h1: "Remote software engineer jobs", blurb: "Remote software engineering roles at startups and tech companies, verified against each company's own job board.", query: { q: "software engineer" } },
  { slug: "remote-ai-engineer", title: "Remote AI Engineer Jobs", h1: "Remote AI engineer jobs", blurb: "Remote AI, ML and LLM engineering roles from companies building with machine learning.", query: { category: "ai-ml" } },
  { slug: "remote-design", title: "Remote Design Jobs", h1: "Remote design jobs", blurb: "Remote product, UX, UI and brand design roles.", query: { category: "design" } },
  { slug: "remote-internships", title: "Remote Internships", h1: "Remote internships", blurb: "Remote internships and working-student roles.", query: { level: "intern" } },
  ...Object.entries(SKILL_LABELS).map(([slug, label]) => ({
    slug: `remote-${slug}`,
    title: `Remote ${label} Jobs`,
    h1: `Remote ${label} jobs`,
    blurb: `Remote roles that mention ${label}, extracted from the original job description.`,
    query: { skill: slug },
  })),
  ...REGIONS.map((r) => ({
    slug: `remote-jobs-${r.slug}`,
    title: `Remote Jobs ${r.in}`,
    h1: `Remote jobs ${r.in}`,
    blurb: `Remote roles open to people based ${r.in}: jobs open to the region, a country in it, or worldwide.`,
    query: { region: r.slug },
  })),
  { slug: "remote-jobs-worldwide", title: "Remote Jobs Worldwide", h1: "Remote jobs open worldwide", blurb: "Remote roles that hire from anywhere, with no country restriction.", query: { worldwide: true } },
  ...SEGMENTS.map((s) => ({
    slug: `remote-jobs-${s.slug}`,
    title: `Remote Jobs ${s.at}`,
    h1: `Remote jobs ${s.at}`,
    blurb: `Open remote roles ${s.at}, from each company's own job board.`,
    query: { segment: s.slug },
  })),
  { slug: "remote-senior-jobs", title: "Remote Senior Jobs", h1: "Remote senior jobs", blurb: "Remote senior-level roles across engineering, product, design, sales and more.", query: { level: "senior" } },
  { slug: "remote-staff-jobs", title: "Remote Staff & Lead Jobs", h1: "Remote staff and lead jobs", blurb: "Remote staff, principal and lead roles.", query: { level: "lead" } },
  { slug: "remote-entry-level-jobs", title: "Remote Entry-Level Jobs", h1: "Remote entry-level jobs", blurb: "Remote junior and entry-level roles for people early in their career.", query: { level: "junior" } },
  { slug: "remote-executive-jobs", title: "Remote Executive Jobs", h1: "Remote executive jobs", blurb: "Remote director, VP and C-level roles.", query: { level: "executive" } },
];

export const HUB_BY_SLUG = new Map(JOB_HUBS.map((h) => [h.slug, h]));

export const STARTUP_INDUSTRIES = [
  { slug: "ai", name: "AI", match: ["Artificial Intelligence", "AI", "Generative AI", "Machine Learning", "AI Assistant"] },
  { slug: "fintech", name: "Fintech", match: ["Fintech"] },
  { slug: "b2b", name: "B2B / SaaS", match: ["B2B"] },
  { slug: "healthcare", name: "Healthcare", match: ["Healthcare"] },
  { slug: "consumer", name: "Consumer", match: ["Consumer"] },
  { slug: "education", name: "Education", match: ["Education"] },
  { slug: "industrials", name: "Industrials", match: ["Industrials"] },
  { slug: "real-estate", name: "Real Estate & Construction", match: ["Real Estate and Construction"] },
  { slug: "government", name: "Government", match: ["Government"] },
  { slug: "developer-tools", name: "Developer Tools", match: ["Developer Tools"] },
  { slug: "climate", name: "Climate", match: ["Climate"] },
  { slug: "crypto", name: "Crypto / Web3", match: ["Crypto / Web3"] },
];

export const STAGES = ["Early", "Growth", "Public", "Acquired"];
export const TEAM_SIZES = [
  { slug: "1-10", name: "1–10", min: 1, max: 10 },
  { slug: "11-50", name: "11–50", min: 11, max: 50 },
  { slug: "51-200", name: "51–200", min: 51, max: 200 },
  { slug: "201-1000", name: "201–1,000", min: 201, max: 1000 },
  { slug: "1000+", name: "1,000+", min: 1001, max: 10_000_000 },
];
