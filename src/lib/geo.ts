/**
 * Compact geography reference used by ingestion (location parsing) and the UI.
 * Centroids are approximate and only used as a map fallback when a city can't be geocoded.
 */
export type Country = { code: string; name: string; slug: string; aliases?: string[]; lat: number; lng: number; region: Region };
export type Region = "north-america" | "latam" | "europe" | "africa" | "middle-east" | "asia" | "oceania";

const C = (code: string, name: string, region: Region, lat: number, lng: number, aliases: string[] = []): Country => ({
  code,
  name,
  slug: name.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/(^-|-$)/g, ""),
  aliases,
  lat,
  lng,
  region,
});

export const COUNTRIES: Country[] = [
  C("US", "United States", "north-america", 39.8, -98.6, ["usa", "u.s.", "u.s.a.", "united states of america", "us", "america"]),
  C("CA", "Canada", "north-america", 56.1, -106.3),
  C("MX", "Mexico", "latam", 23.6, -102.5, ["méxico"]),
  C("BR", "Brazil", "latam", -14.2, -51.9, ["brasil"]),
  C("AR", "Argentina", "latam", -38.4, -63.6),
  C("CL", "Chile", "latam", -35.7, -71.5),
  C("CO", "Colombia", "latam", 4.6, -74.3),
  C("PE", "Peru", "latam", -9.2, -75.0),
  C("UY", "Uruguay", "latam", -32.5, -55.8),
  C("CR", "Costa Rica", "latam", 9.7, -83.8),
  C("EC", "Ecuador", "latam", -1.8, -78.2),
  C("VE", "Venezuela", "latam", 6.4, -66.6),
  C("GT", "Guatemala", "latam", 15.8, -90.2),
  C("DO", "Dominican Republic", "latam", 18.7, -70.2),
  C("PR", "Puerto Rico", "latam", 18.2, -66.6),
  C("GB", "United Kingdom", "europe", 54.0, -2.5, ["uk", "u.k.", "england", "scotland", "wales", "great britain", "britain", "northern ireland"]),
  C("IE", "Ireland", "europe", 53.4, -8.2),
  C("DE", "Germany", "europe", 51.2, 10.4, ["deutschland"]),
  C("FR", "France", "europe", 46.2, 2.2),
  C("ES", "Spain", "europe", 40.5, -3.7, ["españa"]),
  C("PT", "Portugal", "europe", 39.4, -8.2),
  C("IT", "Italy", "europe", 41.9, 12.6, ["italia"]),
  C("NL", "Netherlands", "europe", 52.1, 5.3, ["the netherlands", "holland"]),
  C("BE", "Belgium", "europe", 50.5, 4.5),
  C("LU", "Luxembourg", "europe", 49.8, 6.1),
  C("CH", "Switzerland", "europe", 46.8, 8.2),
  C("AT", "Austria", "europe", 47.5, 14.6),
  C("DK", "Denmark", "europe", 56.3, 9.5),
  C("SE", "Sweden", "europe", 60.1, 18.6),
  C("NO", "Norway", "europe", 60.5, 8.5),
  C("FI", "Finland", "europe", 61.9, 25.7),
  C("IS", "Iceland", "europe", 64.9, -19.0),
  C("PL", "Poland", "europe", 51.9, 19.1, ["polska"]),
  C("CZ", "Czechia", "europe", 49.8, 15.5, ["czech republic"]),
  C("SK", "Slovakia", "europe", 48.7, 19.7),
  C("HU", "Hungary", "europe", 47.2, 19.5),
  C("RO", "Romania", "europe", 45.9, 25.0),
  C("BG", "Bulgaria", "europe", 42.7, 25.5),
  C("GR", "Greece", "europe", 39.1, 21.8),
  C("HR", "Croatia", "europe", 45.1, 15.2),
  C("SI", "Slovenia", "europe", 46.2, 15.0),
  C("RS", "Serbia", "europe", 44.0, 21.0),
  C("BA", "Bosnia and Herzegovina", "europe", 43.9, 17.7),
  C("MK", "North Macedonia", "europe", 41.6, 21.7),
  C("AL", "Albania", "europe", 41.2, 20.2),
  C("MD", "Moldova", "europe", 47.4, 28.4),
  C("UA", "Ukraine", "europe", 48.4, 31.2),
  C("BY", "Belarus", "europe", 53.7, 28.0),
  C("LT", "Lithuania", "europe", 55.2, 23.9),
  C("LV", "Latvia", "europe", 56.9, 24.6),
  C("EE", "Estonia", "europe", 58.6, 25.0),
  C("CY", "Cyprus", "europe", 35.1, 33.4),
  C("MT", "Malta", "europe", 35.9, 14.4),
  C("GE", "Georgia", "europe", 42.3, 43.4),
  C("AM", "Armenia", "europe", 40.1, 45.0),
  C("TR", "Turkey", "middle-east", 39.0, 35.2, ["türkiye", "turkiye"]),
  C("IL", "Israel", "middle-east", 31.0, 34.9),
  C("AE", "United Arab Emirates", "middle-east", 23.4, 53.8, ["uae", "u.a.e."]),
  C("SA", "Saudi Arabia", "middle-east", 23.9, 45.1, ["ksa"]),
  C("QA", "Qatar", "middle-east", 25.4, 51.2),
  C("BH", "Bahrain", "middle-east", 26.0, 50.6),
  C("KW", "Kuwait", "middle-east", 29.3, 47.5),
  C("OM", "Oman", "middle-east", 21.5, 55.9),
  C("JO", "Jordan", "middle-east", 30.6, 36.2),
  C("LB", "Lebanon", "middle-east", 33.9, 35.9),
  C("EG", "Egypt", "africa", 26.8, 30.8),
  C("MA", "Morocco", "africa", 31.8, -7.1),
  C("TN", "Tunisia", "africa", 33.9, 9.5),
  C("DZ", "Algeria", "africa", 28.0, 1.7),
  C("NG", "Nigeria", "africa", 9.1, 8.7),
  C("GH", "Ghana", "africa", 7.9, -1.0),
  C("KE", "Kenya", "africa", -0.0, 37.9),
  C("UG", "Uganda", "africa", 1.4, 32.3),
  C("TZ", "Tanzania", "africa", -6.4, 34.9),
  C("RW", "Rwanda", "africa", -1.9, 29.9),
  C("ET", "Ethiopia", "africa", 9.1, 40.5),
  C("ZA", "South Africa", "africa", -30.6, 22.9),
  C("SN", "Senegal", "africa", 14.5, -14.5),
  C("CI", "Côte d'Ivoire", "africa", 7.5, -5.5, ["ivory coast", "cote d'ivoire"]),
  C("CM", "Cameroon", "africa", 7.4, 12.4),
  C("ZW", "Zimbabwe", "africa", -19.0, 29.2),
  C("ZM", "Zambia", "africa", -13.1, 27.8),
  C("MU", "Mauritius", "africa", -20.3, 57.6),
  C("IN", "India", "asia", 20.6, 79.0, ["bharat"]),
  C("PK", "Pakistan", "asia", 30.4, 69.3),
  C("BD", "Bangladesh", "asia", 23.7, 90.4),
  C("LK", "Sri Lanka", "asia", 7.9, 80.8),
  C("NP", "Nepal", "asia", 28.4, 84.1),
  C("CN", "China", "asia", 35.9, 104.2),
  C("HK", "Hong Kong", "asia", 22.3, 114.2),
  C("TW", "Taiwan", "asia", 23.7, 121.0),
  C("JP", "Japan", "asia", 36.2, 138.3),
  C("KR", "South Korea", "asia", 35.9, 127.8, ["korea", "republic of korea"]),
  C("SG", "Singapore", "asia", 1.35, 103.8),
  C("MY", "Malaysia", "asia", 4.2, 101.9),
  C("ID", "Indonesia", "asia", -0.8, 113.9),
  C("TH", "Thailand", "asia", 15.9, 100.9),
  C("VN", "Vietnam", "asia", 14.1, 108.3, ["viet nam"]),
  C("PH", "Philippines", "asia", 12.9, 121.8),
  C("KZ", "Kazakhstan", "asia", 48.0, 66.9),
  C("UZ", "Uzbekistan", "asia", 41.4, 64.6),
  C("AU", "Australia", "oceania", -25.3, 133.8),
  C("NZ", "New Zealand", "oceania", -40.9, 174.9),
];

export const COUNTRY_BY_CODE = new Map(COUNTRIES.map((c) => [c.code, c]));
export const COUNTRY_BY_SLUG = new Map(COUNTRIES.map((c) => [c.slug, c]));

const EU_EEA = ["AT", "BE", "BG", "HR", "CY", "CZ", "DK", "EE", "FI", "FR", "DE", "GR", "HU", "IE", "IT", "LV", "LT", "LU", "MT", "NL", "PL", "PT", "RO", "SK", "SI", "ES", "SE", "IS", "NO"];

export const REGION_COUNTRIES: Record<string, string[]> = {
  europe: COUNTRIES.filter((c) => c.region === "europe").map((c) => c.code),
  eu: EU_EEA,
  emea: COUNTRIES.filter((c) => ["europe", "africa", "middle-east"].includes(c.region)).map((c) => c.code),
  "north-america": ["US", "CA", "MX"],
  americas: COUNTRIES.filter((c) => ["north-america", "latam"].includes(c.region)).map((c) => c.code),
  latam: COUNTRIES.filter((c) => c.region === "latam").map((c) => c.code),
  apac: COUNTRIES.filter((c) => ["asia", "oceania"].includes(c.region)).map((c) => c.code),
  asia: COUNTRIES.filter((c) => c.region === "asia").map((c) => c.code),
  africa: COUNTRIES.filter((c) => c.region === "africa").map((c) => c.code),
  "middle-east": COUNTRIES.filter((c) => c.region === "middle-east").map((c) => c.code),
  oceania: ["AU", "NZ"],
};

const REGION_PATTERNS: [RegExp, string][] = [
  [/\bemea\b/i, "emea"],
  [/\b(eu|european union)\b/i, "eu"],
  [/\beurope(an)?\b/i, "europe"],
  [/\b(latam|latin america|south america|central america)\b/i, "latam"],
  [/\bnorth america\b/i, "north-america"],
  [/\bamericas\b/i, "americas"],
  [/\b(apac|asia[- ]pacific)\b/i, "apac"],
  [/\basia\b/i, "asia"],
  [/\bafrica\b/i, "africa"],
  [/\b(middle east|mena|gcc)\b/i, "middle-east"],
  [/\b(oceania|anz)\b/i, "oceania"],
];

const US_STATES = "AL AK AZ AR CA CO CT DE FL GA HI ID IL IN IA KS KY LA ME MD MA MI MN MS MO MT NE NV NH NJ NM NY NC ND OH OK OR PA RI SC SD TN TX UT VT VA WA WV WI WY DC".split(" ");
const US_STATE_NAMES = ["alabama", "alaska", "arizona", "arkansas", "california", "colorado", "connecticut", "delaware", "florida", "hawaii", "idaho", "illinois", "indiana", "iowa", "kansas", "kentucky", "louisiana", "maine", "maryland", "massachusetts", "michigan", "minnesota", "mississippi", "missouri", "montana", "nebraska", "nevada", "new hampshire", "new jersey", "new mexico", "north carolina", "north dakota", "ohio", "oklahoma", "oregon", "pennsylvania", "rhode island", "south carolina", "south dakota", "tennessee", "texas", "utah", "vermont", "virginia", "washington", "west virginia", "wisconsin", "wyoming"];
const CA_PROVINCES = ["ontario", "quebec", "british columbia", "alberta", "manitoba", "saskatchewan", "nova scotia", "new brunswick", "newfoundland", "prince edward island", " on", " bc", " qc", " ab"];

/** Major cities → [country, lat, lng]. Used for both job location parsing and instant map placement. */
export const CITIES: Record<string, [string, number, number]> = {
  "san francisco": ["US", 37.7749, -122.4194], "new york": ["US", 40.7128, -74.006], "nyc": ["US", 40.7128, -74.006],
  "new york city": ["US", 40.7128, -74.006], "brooklyn": ["US", 40.6782, -73.9442], "los angeles": ["US", 34.0522, -118.2437],
  "seattle": ["US", 47.6062, -122.3321], "austin": ["US", 30.2672, -97.7431], "boston": ["US", 42.3601, -71.0589],
  "chicago": ["US", 41.8781, -87.6298], "denver": ["US", 39.7392, -104.9903], "miami": ["US", 25.7617, -80.1918],
  "palo alto": ["US", 37.4419, -122.143], "mountain view": ["US", 37.3861, -122.0839], "menlo park": ["US", 37.453, -122.1817],
  "san jose": ["US", 37.3382, -121.8863], "oakland": ["US", 37.8044, -122.2712], "berkeley": ["US", 37.8715, -122.273],
  "redwood city": ["US", 37.4852, -122.2364], "san mateo": ["US", 37.563, -122.3255], "cambridge, ma": ["US", 42.3736, -71.1097],
  "washington, dc": ["US", 38.9072, -77.0369], "atlanta": ["US", 33.749, -84.388], "dallas": ["US", 32.7767, -96.797],
  "houston": ["US", 29.7604, -95.3698], "san diego": ["US", 32.7157, -117.1611], "portland": ["US", 45.5152, -122.6784],
  "philadelphia": ["US", 39.9526, -75.1652], "pittsburgh": ["US", 40.4406, -79.9959], "salt lake city": ["US", 40.7608, -111.891],
  "toronto": ["CA", 43.6532, -79.3832], "vancouver": ["CA", 49.2827, -123.1207], "montreal": ["CA", 45.5017, -73.5673],
  "waterloo": ["CA", 43.4643, -80.5204], "ottawa": ["CA", 45.4215, -75.6972], "calgary": ["CA", 51.0447, -114.0719],
  "london": ["GB", 51.5074, -0.1278], "manchester": ["GB", 53.4808, -2.2426], "edinburgh": ["GB", 55.9533, -3.1883],
  "cambridge, uk": ["GB", 52.2053, 0.1218], "oxford": ["GB", 51.752, -1.2577], "bristol": ["GB", 51.4545, -2.5879],
  "dublin": ["IE", 53.3498, -6.2603], "berlin": ["DE", 52.52, 13.405], "munich": ["DE", 48.1351, 11.582], "münchen": ["DE", 48.1351, 11.582],
  "hamburg": ["DE", 53.5511, 9.9937], "frankfurt": ["DE", 50.1109, 8.6821], "cologne": ["DE", 50.9375, 6.9603],
  "paris": ["FR", 48.8566, 2.3522], "lyon": ["FR", 45.764, 4.8357], "amsterdam": ["NL", 52.3676, 4.9041],
  "rotterdam": ["NL", 51.9244, 4.4777], "madrid": ["ES", 40.4168, -3.7038], "barcelona": ["ES", 41.3851, 2.1734],
  "lisbon": ["PT", 38.7223, -9.1393], "porto": ["PT", 41.1579, -8.6291], "milan": ["IT", 45.4642, 9.19], "rome": ["IT", 41.9028, 12.4964],
  "zurich": ["CH", 47.3769, 8.5417], "zürich": ["CH", 47.3769, 8.5417], "geneva": ["CH", 46.2044, 6.1432], "vienna": ["AT", 48.2082, 16.3738],
  "copenhagen": ["DK", 55.6761, 12.5683], "stockholm": ["SE", 59.3293, 18.0686], "oslo": ["NO", 59.9139, 10.7522],
  "helsinki": ["FI", 60.1699, 24.9384], "warsaw": ["PL", 52.2297, 21.0122], "krakow": ["PL", 50.0647, 19.945], "kraków": ["PL", 50.0647, 19.945],
  "prague": ["CZ", 50.0755, 14.4378], "budapest": ["HU", 47.4979, 19.0402], "bucharest": ["RO", 44.4268, 26.1025],
  "sofia": ["BG", 42.6977, 23.3219], "athens": ["GR", 37.9838, 23.7275], "tallinn": ["EE", 59.437, 24.7536],
  "vilnius": ["LT", 54.6872, 25.2797], "riga": ["LV", 56.9496, 24.1052], "kyiv": ["UA", 50.4501, 30.5234], "kiev": ["UA", 50.4501, 30.5234],
  "brussels": ["BE", 50.8503, 4.3517], "belgrade": ["RS", 44.7866, 20.4489], "zagreb": ["HR", 45.815, 15.9819],
  "istanbul": ["TR", 41.0082, 28.9784], "tel aviv": ["IL", 32.0853, 34.7818], "dubai": ["AE", 25.2048, 55.2708],
  "abu dhabi": ["AE", 24.4539, 54.3773], "riyadh": ["SA", 24.7136, 46.6753], "cairo": ["EG", 30.0444, 31.2357],
  "lagos": ["NG", 6.5244, 3.3792], "nairobi": ["KE", -1.2921, 36.8219], "cape town": ["ZA", -33.9249, 18.4241],
  "johannesburg": ["ZA", -26.2041, 28.0473], "accra": ["GH", 5.6037, -0.187], "kigali": ["RW", -1.9441, 30.0619],
  "bangalore": ["IN", 12.9716, 77.5946], "bengaluru": ["IN", 12.9716, 77.5946], "mumbai": ["IN", 19.076, 72.8777],
  "delhi": ["IN", 28.7041, 77.1025], "new delhi": ["IN", 28.6139, 77.209], "gurgaon": ["IN", 28.4595, 77.0266], "gurugram": ["IN", 28.4595, 77.0266],
  "noida": ["IN", 28.5355, 77.391], "hyderabad": ["IN", 17.385, 78.4867], "pune": ["IN", 18.5204, 73.8567], "chennai": ["IN", 13.0827, 80.2707],
  "kolkata": ["IN", 22.5726, 88.3639], "ahmedabad": ["IN", 23.0225, 72.5714], "karachi": ["PK", 24.8607, 67.0011], "lahore": ["PK", 31.5204, 74.3587],
  "dhaka": ["BD", 23.8103, 90.4125], "singapore": ["SG", 1.3521, 103.8198], "jakarta": ["ID", -6.2088, 106.8456],
  "kuala lumpur": ["MY", 3.139, 101.6869], "bangkok": ["TH", 13.7563, 100.5018], "ho chi minh city": ["VN", 10.8231, 106.6297],
  "hanoi": ["VN", 21.0278, 105.8342], "manila": ["PH", 14.5995, 120.9842], "tokyo": ["JP", 35.6762, 139.6503],
  "seoul": ["KR", 37.5665, 126.978], "beijing": ["CN", 39.9042, 116.4074], "shanghai": ["CN", 31.2304, 121.4737],
  "shenzhen": ["CN", 22.5431, 114.0579], "hong kong": ["HK", 22.3193, 114.1694], "taipei": ["TW", 25.033, 121.5654],
  "sydney": ["AU", -33.8688, 151.2093], "melbourne": ["AU", -37.8136, 144.9631], "brisbane": ["AU", -27.4698, 153.0251],
  "auckland": ["NZ", -36.8485, 174.7633], "mexico city": ["MX", 19.4326, -99.1332], "guadalajara": ["MX", 20.6597, -103.3496],
  "são paulo": ["BR", -23.5505, -46.6333], "sao paulo": ["BR", -23.5505, -46.6333], "rio de janeiro": ["BR", -22.9068, -43.1729],
  "buenos aires": ["AR", -34.6037, -58.3816], "santiago": ["CL", -33.4489, -70.6693], "bogota": ["CO", 4.711, -74.0721],
  "bogotá": ["CO", 4.711, -74.0721], "medellin": ["CO", 6.2442, -75.5812], "medellín": ["CO", 6.2442, -75.5812],
  "lima": ["PE", -12.0464, -77.0428], "montevideo": ["UY", -34.9011, -56.1645],
};

export type ParsedLocation = {
  countries: string[];
  regions: string[];
  worldwide: boolean;
  remoteMention: boolean;
  hybridMention: boolean;
};

const WORLDWIDE = /\b(anywhere|worldwide|world[- ]wide|global(ly)?|remote[- ]first|work from anywhere|any location|international)\b/i;
const REMOTE = /\b(remote|distributed|work from home|wfh|home[- ]based|telecommute|virtual)\b/i;
const HYBRID = /\bhybrid\b/i;

function escapeRe(s: string) {
  return s.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
}

const COUNTRY_MATCHERS: [RegExp, string][] = COUNTRIES.flatMap((c) =>
  [c.name, ...(c.aliases ?? [])]
    .filter((n) => n.length > 2 || ["uk", "us"].includes(n)) // "us" handled carefully below
    .map((n): [RegExp, string] => [
      n === "us" ? /(^|[\s,(/-])US($|[\s,)/-])/ : new RegExp(`(^|[^a-z])${escapeRe(n.toLowerCase())}($|[^a-z])`, "i"),
      c.code,
    ]),
);

/** Parse a free-text location ("Remote - US", "Berlin, Germany", "Remote (EMEA)") into structured data. */
export function parseLocation(raw: string | null | undefined): ParsedLocation {
  const s = (raw ?? "").trim();
  const lower = s.toLowerCase();
  const countries = new Set<string>();
  const regions = new Set<string>();

  for (const [re, code] of COUNTRY_MATCHERS) if (re.test(s)) countries.add(code);
  for (const [re, region] of REGION_PATTERNS) if (re.test(s)) regions.add(region);

  // "City, ST" US state abbreviations & names, Canadian provinces
  const stateMatch = s.match(/,\s*([A-Z]{2})\b/g);
  if (stateMatch?.some((m) => US_STATES.includes(m.replace(/[,\s]/g, "")))) countries.add("US");
  if (US_STATE_NAMES.some((n) => new RegExp(`(^|[^a-z])${n}($|[^a-z])`).test(lower)) && !/washington,?\s*(dc|d\.c\.)/.test(lower)) {
    // "Georgia" is ambiguous with the country; only treat as US state if "USA"/state context appears
    if (!/\bgeorgia\b/.test(lower) || /\b(usa|us|atlanta)\b/i.test(s)) countries.add("US");
  }
  if (/washington,?\s*(dc|d\.c\.)/.test(lower)) countries.add("US");
  if (CA_PROVINCES.some((p) => lower.includes(p.trim()) && p.trim().length > 3)) countries.add("CA");

  for (const [city, [code]] of Object.entries(CITIES)) {
    if (city.includes(",")) {
      if (lower.includes(city)) countries.add(code);
    } else if (new RegExp(`(^|[^a-z])${escapeRe(city)}($|[^a-z])`).test(lower)) {
      if (city === "cambridge" || city === "portland") continue;
      countries.add(code);
    }
  }
  // Georgia (country) false positive when US state context present
  if (countries.has("GE") && countries.has("US")) countries.delete("GE");

  return {
    countries: [...countries],
    regions: [...regions],
    worldwide: WORLDWIDE.test(s),
    remoteMention: REMOTE.test(s),
    hybridMention: HYBRID.test(s),
  };
}

export function countryName(code: string | null | undefined) {
  return code ? (COUNTRY_BY_CODE.get(code)?.name ?? code) : "";
}

export function flag(code: string | null | undefined) {
  if (!code || code.length !== 2) return "";
  return String.fromCodePoint(...[...code.toUpperCase()].map((c) => 0x1f1e6 + c.charCodeAt(0) - 65));
}

/**
 * Can someone based in `code` take this job? Remote roles only: "yes" when it is worldwide or lists the
 * country (regions are expanded to countries at ingest), "no" when it names other places, "unknown"
 * when the posting doesn't say. Hybrid and on-site roles return null; they depend on relocation.
 */
export function eligibility(job: { remoteType: string; remoteScope: string | null; countries: string[] }, code: string | null | undefined): "yes" | "no" | "unknown" | null {
  if (!code || job.remoteType !== "remote") return null;
  if (job.remoteScope === "worldwide" || job.countries.includes(code)) return "yes";
  return job.countries.length ? "no" : "unknown";
}
