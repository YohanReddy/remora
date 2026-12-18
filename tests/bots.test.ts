import { describe, expect, it } from "vitest";
import { isAutomated, isBlockedClient } from "@/lib/bots";

const CHROME = "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36";
const h = (ua: string, lang: string | null = "en-US") => new Headers({ "user-agent": ua, ...(lang ? { "accept-language": lang } : {}) });

describe("isAutomated", () => {
  it("lets a normal browser count", () => expect(isAutomated(h(CHROME))).toBe(false));
  it("does not count the welcome bots, even though they may render pages", () => {
    const google = "Mozilla/5.0 (compatible; Googlebot/2.1; +http://www.google.com/bot.html)";
    expect(isBlockedClient(h(google))).toBe(false);
    expect(isAutomated(h(google))).toBe(true);
    expect(isAutomated(h("Slackbot-LinkExpanding 1.0"))).toBe(true);
  });
  it("does not count headless browsers, scripts or a browser user-agent without Accept-Language", () => {
    expect(isAutomated(h(CHROME.replace("Chrome/", "HeadlessChrome/")))).toBe(true);
    expect(isAutomated(h("python-requests/2.32"))).toBe(true);
    expect(isAutomated(h(CHROME, null))).toBe(true);
    expect(isAutomated(h(""))).toBe(true);
  });
});
