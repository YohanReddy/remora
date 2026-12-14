# Cloudflare rules (free plan)

www.remora.works runs through Cloudflare in front of Vercel. A request Cloudflare blocks never reaches Vercel: it
costs no Active CPU, no function invocation and no CDN request. These rules keep scrapers and abuse from spending
the Vercel Hobby allowance (4 h Active CPU a month) while leaving search engines, AI answer crawlers and MCP
clients alone.

All of this is in the Cloudflare dashboard for the remora.works zone, on the free plan.

## Leave these off

- **Bot Fight Mode** (Security → Bots). On the free plan it can't be skipped per path, and it challenges
  non-browser clients. That would break `/mcp`, `/api/mcp`, `llms.txt`, the Markdown pages and the agent
  discovery files, which are meant for agents.
- **Block AI bots** (Security → Bots). `robots.txt` says `ai-train=yes`. Turn this on only if you change that.

## 1. Rate limiting rule (the free plan allows one)

Security → WAF → Rate limiting rules → Create rule.

- **Rule name:** `Per-IP flood guard`
- **If incoming requests match** → Edit expression, paste:

  ```
  (not cf.client.bot) and (
    starts_with(http.request.uri.path, "/api/") or
    starts_with(http.request.uri.path, "/job") or
    starts_with(http.request.uri.path, "/startups") or
    starts_with(http.request.uri.path, "/mcp")
  )
  ```

- **With the same characteristics:** IP (the free plan's only choice)
- **When rate exceeds:** `50` requests per `10 seconds`
- **Then take action:** Block, for `10 seconds` (the free plan's duration)

Why these numbers: a person browsing jobs makes a few requests a second at most, including the page's own data
requests. A scraper looping through job pages or calling the résumé APIs makes dozens. Verified search engine bots
(`cf.client.bot`) are left out so Google and Bing can crawl at their own pace; `robots.txt` asks the rest for a
2-second delay.

If real users ever report "blocked", raise 50 to 100.

If the editor rejects a field or function on the free plan, build the same thing with the visual builder instead:
*URI Path* · *starts with* · `/api/`, then **Or** for `/job`, `/startups` and `/mcp`, and if *Verified Bot* is
offered add **And** *Verified Bot* · *equals* · off. Without the bot condition the rule still works; Google
rarely sends 50 requests in 10 seconds from one IP.

## 2. Custom rules (the free plan allows five)

Security → WAF → Custom rules → Create rule. One rule each.

### Block SEO and dataset scrapers

These crawl hard and bring no search traffic. `robots.txt` already asks them to stay out; this enforces it.

- **Rule name:** `Block heavy scrapers`
- **Expression:**

  ```
  (http.user_agent contains "AhrefsBot") or (http.user_agent contains "SemrushBot") or
  (http.user_agent contains "MJ12bot") or (http.user_agent contains "DotBot") or
  (http.user_agent contains "PetalBot") or (http.user_agent contains "Bytespider") or
  (http.user_agent contains "DataForSeoBot") or (http.user_agent contains "BLEXBot") or
  (http.user_agent contains "serpstatbot") or (http.user_agent contains "Barkrowler")
  ```

- **Action:** Block

### Block requests with no User-Agent

Every browser, search engine and real agent sends one; empty ones are almost always scripts.

- **Rule name:** `Block empty user agent`
- **Expression:** `(http.user_agent eq "")`
- **Action:** Block

### Block exploit probes

Bots try WordPress and PHP paths on every site. None of them exist here; stopping them at Cloudflare saves the
round trip to Vercel.

- **Rule name:** `Block exploit probes`
- **Expression:**

  ```
  (http.request.uri.path contains "/wp-") or (http.request.uri.path contains ".php") or
  (http.request.uri.path contains "/.env") or (http.request.uri.path contains "/.git") or
  (http.request.uri.path contains "xmlrpc")
  ```

- **Action:** Block

## If usage spikes anyway

- **Security → Settings → Security level → I'm Under Attack** puts a browser check in front of every visitor
  until you turn it off. It also blocks agents and MCP clients, so use it only during an attack.
- **Security → Events** shows what was blocked and why, to tune the rules above.
- On Vercel, **Usage → Fluid Active CPU** divided by the days so far should stay under about 8 minutes a day.
