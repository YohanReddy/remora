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
export type Hub = { slug: string; title: string; h1: string; blurb: string; query: { category?: string; skill?: string; q?: string; level?: string } };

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
