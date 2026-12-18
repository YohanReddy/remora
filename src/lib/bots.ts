/**
 * Who may make the server render a page. Crawlers walking ~200K job pages used up the hosting plan's
 * function CPU, so most automated clients are turned away before rendering: anything that names itself a
 * bot, crawler or script, or that doesn't send the headers every browser sends.
 *
 * Three kinds of bot are let through, because each one brings people back:
 * - Answer and search bots: ChatGPT, Claude and Perplexity fetching a page to answer someone's question right
 *   now, OpenAI's and Claude's search indexers, and Google, Bing and DuckDuckGo. Training crawlers (GPTBot,
 *   ClaudeBot, CCBot…) stay out: they read everything and send no one.
 * - Link previews (WhatsApp, Slack, X, LinkedIn…): they only come when someone shares a link.
 * - OAI-AdsBot, which reviews the landing pages of Remora's ChatGPT ads; ads fail review when it's blocked.
 */
const ANSWER_AND_SEARCH = /googlebot|bingbot|duckduckbot|oai-searchbot|chatgpt-user|claude-searchbot|claude-user|perplexity-user/i;

const LINK_PREVIEW = /oai-adsbot|whatsapp|slackbot|twitterbot|linkedinbot|discordbot|telegrambot|facebookexternalhit|redditbot|pinterest|skypeuripreview|iframely|embedly/i;

const AUTOMATED =
  /bot\b|bot\/|crawl|spider|slurp|scrap|archiver|fetcher|indexer|python|curl\/|wget|httpie|go-http|java\/|okhttp|axios|node-fetch|undici|aiohttp|httpx|libwww|guzzle|headless|phantomjs|puppeteer|playwright|selenium|lighthouse|pagespeed|gtmetrix|pingdom|uptime|monitor|gptbot|claudebot|claude-web|anthropic-ai|perplexitybot|ccbot|bytespider|amazonbot|applebot|meta-externalagent|google-extended|googleother|mediapartners|adsbot|yandex|baidu|seznam|sogou|petalbot|semrush|ahrefs|mj12|dotbot|dataforseo|blexbot|serpstat|barkrowler|zoominfo|diffbot|cohere|youbot|imagesift|timpibot/i;

/** True for the answer and search bots that are welcome to read every public page. */
export const isAnswerOrSearchBot = (ua: string) => ANSWER_AND_SEARCH.test(ua);

/** True when the request should not be allowed to render a page. */
export function isBlockedClient(headers: Headers): boolean {
  const ua = headers.get("user-agent") ?? "";
  if (isAnswerOrSearchBot(ua) || LINK_PREVIEW.test(ua)) return false;
  if (!ua || !ua.includes("Mozilla/")) return true;
  if (AUTOMATED.test(ua)) return true;
  // Every browser sends Accept-Language on page loads and in-app navigation; most scripts don't.
  return !headers.get("accept-language");
}

/** True for any automated client, the welcome ones included: never counted as a visitor or a view. */
export function isAutomated(headers: Headers): boolean {
  const ua = headers.get("user-agent") ?? "";
  return isAnswerOrSearchBot(ua) || LINK_PREVIEW.test(ua) || isBlockedClient(headers);
}
