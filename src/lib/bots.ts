/**
 * Who may make the server render a page. Crawlers walking ~200K job pages used up the hosting plan's
 * function CPU, so pages are for people: anything that names itself a bot, crawler or script, or that
 * doesn't send the headers every browser sends, is turned away before rendering.
 *
 * Link previews (WhatsApp, Slack, X, LinkedIn…) stay allowed: they only come when someone shares a link.
 * So does OAI-AdsBot, which reviews the landing pages of Remora's ChatGPT ads and only visits those.
 */
const LINK_PREVIEW = /oai-adsbot|whatsapp|slackbot|twitterbot|linkedinbot|discordbot|telegrambot|facebookexternalhit|redditbot|pinterest|skypeuripreview|iframely|embedly/i;

const AUTOMATED =
  /bot\b|bot\/|crawl|spider|slurp|scrap|archiver|fetcher|indexer|python|curl\/|wget|httpie|go-http|java\/|okhttp|axios|node-fetch|undici|aiohttp|httpx|libwww|guzzle|headless|phantomjs|puppeteer|playwright|selenium|lighthouse|pagespeed|gtmetrix|pingdom|uptime|monitor|gptbot|chatgpt-user|oai-searchbot|claudebot|claude-user|claude-searchbot|claude-web|anthropic-ai|perplexity|ccbot|bytespider|amazonbot|applebot|meta-externalagent|google-extended|googleother|mediapartners|adsbot|yandex|baidu|seznam|sogou|petalbot|semrush|ahrefs|mj12|dotbot|dataforseo|blexbot|serpstat|barkrowler|zoominfo|diffbot|cohere|youbot|imagesift|timpibot/i;

/** True when the request should not be allowed to render a page. */
export function isBlockedClient(headers: Headers): boolean {
  const ua = headers.get("user-agent") ?? "";
  if (LINK_PREVIEW.test(ua)) return false;
  if (!ua || !ua.includes("Mozilla/")) return true;
  if (AUTOMATED.test(ua)) return true;
  // Every browser sends Accept-Language on page loads and in-app navigation; most scripts don't.
  return !headers.get("accept-language");
}
