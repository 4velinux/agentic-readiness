# Security Audit Report
Date: 2026-06-30
Scope: Agentic & LLM Readiness Platform MVP

## Executive Summary

**Severity rating: HIGH risk, multiple CRITICAL issues pre-production.** The MVP is a Next.js 15 app (App Router) that fetches user-supplied URLs, parses them with cheerio, persists HTML-derived content to SQLite, and exposes a per-scan JSON API. Several primitives that are normally the first line of defense for this attack surface — SSRF allowlisting, response-body size limits, rate limiting, webhook signature verification, paywall server-side enforcement — are missing or stubbed. None of these are theoretical: every one of them is reachable from the public internet today through `POST /api/scans` plus a URL the attacker chooses.

**Biggest risks (in order):** (1) the public crawler has no SSRF allowlist at all — any user can make the server fetch `http://169.254.169.254/latest/meta-data/iam/security-credentials/` or `http://127.0.0.1:PORT/` and read the response back via the report; (2) `POST /api/scans` and `GET /api/checkout?bypass=1` are completely unauthenticated, so the dev paywall-bypass path is one curl away if `DEV_PAYWALL_BYPASS=true` ever ships to prod; (3) the Stripe webhook returns `{received:true,validated:false}` and never actually verifies a signature — if deployed as-is in production, payments won't unlock content and worse, any request with a `stripe-signature` header will be accepted as "fine"; (4) no rate limit on `/api/scans` makes the crawler a trivially abusable proxy and a denial-of-wallet vector against the LLM provider.

**Time-to-fix estimate:** the four CRITICAL items in the "Hardening Checklist (Quick Wins — implement today)" section can all be shipped as diffs in roughly 3–5 hours by one engineer. The HIGH items are 1–2 days of focused work. The MEDIUM and LOW items are appropriate for the next sprint. A meaningful security review pass for this codebase should be re-run after the Quick Wins land; do not expose this app to the public internet before then.

## Findings (sorted by severity)

### CRITICAL — SSRF: user-supplied URL is fetched with no allowlist or IP filtering
**File**:  web/src/lib/crawl/http.ts:41-52 (no host filter); web/src/lib/normalize.ts:33-46 (only checks scheme + "has a dot", does not check IP literal or private/loopback ranges)
**Issue**: `POST /api/scans` accepts a URL, normalises it, and the pipeline calls `fetch(url, { redirect: "follow" })` (web/src/lib/crawl/http.ts:41-43, called from web/src/lib/crawl/pipeline.ts:33 and web/src/server/scan.ts:28). The normaliser only rejects non-`http(s):` schemes and hostnames that lack a dot (web/src/lib/normalize.ts:33-38). That means all of the following are accepted and fetched from the Next.js server:
- Public-looking URLs that resolve to private IPs via DNS rebinding (e.g. `http://attacker-controlled.com`).
- URL-encoded IP literals: `http://2130706433/` (decimal `127.0.0.1`), `http://0x7f000001/`, `http://017700000001/`.
- IPv6 loopback: `http://[::1]/`, `http://[::ffff:127.0.0.1]/`.
- `http://127.0.0.1/`, `http://localhost/` (if the host is `localhost` it does have a dot? No — `localhost` has no dot, so it's actually rejected by line 36. But `127.0.0.1` and `localtest.me` and `lvh.me` all pass.)
- Cloud metadata: `http://169.254.169.254/latest/meta-data/`.
- Link-local: `http://[fe80::...]/`.

The fetched body is then parsed (web/src/lib/crawl/extract.ts:41) and stored in `Page.cleanText` / `Page.html` (web/src/server/scan.ts:111-128). The contents are visible to the requester in the teaser (`executive_summary` / `clean_text` echoes back through the AI provider call) and in full via `GET /api/scans/:id` when paid (web/src/app/api/scans/[id]/route.ts:69-88).
**PoC**:
```bash
curl -sS -X POST http://localhost:3000/api/scans \
  -H 'content-type: application/json' \
  -d '{"url":"http://169.254.169.254/latest/meta-data/iam/security-credentials/"}'
# Poll /api/scans/<id>; the AI report will reflect the metadata service response.
# Or on AWS: a single line of metadata becomes a "finding" or page content.
```
Or a decimal-encoded loopback:
```bash
curl -sS -X POST http://localhost:3000/api/scans \
  -d '{"url":"http://2130706433:6379/"}'   # 2130706433 = 127.0.0.1
# If the deployment host happens to expose Redis on 6379, the response body is in the report.
```
**Fix**:
1. In `web/src/lib/normalize.ts`, after `new URL(candidate)` resolves, do the following checks before returning `ok:true`:
   - Reject if `url.hostname` is an IP literal (use a regex like `^(\d{1,3}\.){3}\d{1,3}$`, `^\[.*\]$`, or call `net.isIP` via `node:dns`).
   - For any hostname (literal or DNS), resolve it with `dns.promises.lookup` and reject if **any** returned address is in a private/loopback/link-local/multicast/CGNAT range, or is `0.0.0.0`, `::`, `::1`, or `fe80::/10`. The well-known ranges to block: `10.0.0.0/8`, `172.16.0.0/12`, `192.168.0.0/16`, `127.0.0.0/8`, `169.254.0.0/16`, `100.64.0.0/10`, `224.0.0.0/4`, `::1/128`, `fc00::/7`, `fe80::/10`. Either ship a small list or pull in `ipaddr.js` (already implicitly part of many node libs) or `node:net`'s `isIP` + manual CIDR check.
2. Critically, **re-resolve on every redirect** — see the next finding. The normaliser runs once on the initial URL; `fetch` follows redirects and the redirected URL is NOT re-validated.
3. Add a hard cap on response body size: in `fetchText` (web/src/lib/crawl/http.ts:54) wrap `await response.text()` in a size-bounded stream read and cap at e.g. 2 MB to keep an `http://169.254.169.254/.../iam/security-credentials/<large-blob>` from blowing the heap.
**Effort**: S (one focused afternoon for the IP-allowlist + DNS pre-resolution; size cap is 10 lines).
**Verify**:
```bash
# All three should return 400 with reason "blocked_host" (or similar).
curl -sS -X POST localhost:3000/api/scans -H 'content-type: application/json' -d '{"url":"http://127.0.0.1/"}'
curl -sS -X POST localhost:3000/api/scans -H 'content-type: application/json' -d '{"url":"http://169.254.169.254/"}'
curl -sS -X POST localhost:3000/api/scans -H 'content-type: application/json' -d '{"url":"http://[::1]/"}'
```
The full live check is:
```bash
# 1) Register scan
ID=$(curl -sS -X POST localhost:3000/api/scans -H 'content-type: application/json' \
  -d '{"url":"http://127.0.0.1/"}' | jq -r .scan_id)
# 2) Confirm 400, not 202
```

### CRITICAL — SSRF via crawler redirect: redirects are followed, and the resolved target is not re-validated
**File**:  web/src/lib/crawl/http.ts:41-43 (`redirect: "follow"`); web/src/lib/crawl/pipeline.ts:33-36, 65-68 (the redirected URL is then used to derive `origin` for `robots.txt` and `sitemap.xml`); web/src/lib/normalize.ts (no post-redirect validation)
**Issue**: Even if you fix the previous finding for the **initial** URL, an attacker can host a public page that 302's to `http://169.254.169.254/...` and Next.js's `fetch` will silently follow it. After the redirect, `pipeline.ts:64` derives `origin = originOf(finalUrl)` and then issues two more unauthenticated fetches against that origin (`robots.txt` + `sitemap.xml`). There is zero validation of the post-redirect host.
**PoC**:
1. Attacker hosts `https://evil.example/start` which returns `302 Location: http://169.254.169.254/latest/meta-data/`.
2. `POST /api/scans` with `{"url":"https://evil.example/start"}` returns 202.
3. `crawl()` fetches the URL, `fetch` follows the 302, the body becomes the AWS IAM credentials. That body flows into the report.
**Fix**:
1. Change the default in `fetchText` to `redirect: "manual"` (web/src/lib/crawl/http.ts:43) and walk redirects manually. On every redirect, take `response.headers.get("location")`, resolve it against the current URL, run it through the same host-allowlist/DNS check from the previous finding, and abort the chain on the first blocked hop. This is the only correct way to make SSRF prevention hold.
2. As a belt-and-braces: even when following, plug a fetch wrapper that sets `lookup` to a custom resolver that always returns a non-routable address (`198.51.100.1`) for any host in the block-list, so an attacker who somehow gets a 200 from a blocked target still receives an empty body.
**Effort**: S for manual-redirect + allowlist; XS if you accept the `lookup` override.
**Verify**:
```bash
# Spin up a one-shot server that 302s to 169.254.169.254, then:
curl -sS -X POST localhost:3000/api/scans -H 'content-type: application/json' \
  -d '{"url":"http://localhost:8888/start"}'
# Resulting scan should be status="failed" with errorMsg mentioning blocked_host,
# never "report_ready".
```

### CRITICAL — Stripe webhook accepts any request with a header and never verifies anything
**File**:  web/src/app/api/stripe/webhook/route.ts:9-26
**Issue**: The handler reads `stripe-signature` only to require that the header **exists** (lines 19-22). It then returns `{received:true, validated:false, reason:"mvp_placeholder"}` (line 25) with HTTP 200. Two problems:
1. **Nothing is unlocked.** Even a legitimate Stripe `checkout.session.completed` event will not flip the user's `Payment.status` to `paid` or set `Report.unlocked = true`. The dev-bypass is the only way a scan ever gets paid today (web/src/server/payments.ts:68-93, called from web/src/app/api/checkout/route.ts:51-53).
2. **The handler is a soft target for replay/log-poisoning.** Anyone can POST `{ any body }` with `stripe-signature: 1` and the server replies 200. There is no `Stripe.webhooks.constructEvent` call and no raw-body parsing. If this route is deployed unchanged and `STRIPE_WEBHOOK_SECRET` is later set, future attempts to wire it up will look like they're working while still being unauthenticated. The comment block at the top (lines 4-7) explicitly documents the gap, but the route is shipped.

This is CRITICAL because the path from "deploy as-is" to "the real implementation ships but uses the same handler shape" is one PR; if no one ever re-validates, the route will keep returning 200 to forged traffic in prod.
**PoC**:
```bash
# Returns 200 with {"received":true,"validated":false}:
curl -sS -X POST localhost:3000/api/stripe/webhook \
  -H 'stripe-signature: t=1,v1=aaaa' \
  -H 'content-type: application/json' \
  -d '{"type":"checkout.session.completed","data":{"object":{"id":"sess_evil"}}}'
```
**Fix**:
Replace the body of `POST` in `web/src/app/api/stripe/webhook/route.ts` with:
1. Read the **raw** body (Next.js App Router requires `await req.text()`, not `req.json()`).
2. Import `stripe` lazily; if `STRIPE_WEBHOOK_SECRET` is missing, return 503 — do NOT accept the call.
3. Call `stripe.webhooks.constructEvent(rawBody, sig, env.STRIPE_WEBHOOK_SECRET)`; on failure return 400.
4. In a `switch`, handle `checkout.session.completed`: look up the scan by `session.metadata.scanId` (you will need to pass `metadata: { scanId }` to `checkout.sessions.create` in `web/src/server/payments.ts`), upsert `Payment.status = "paid"`, set `Report.unlocked = true`, set `Scan.tier = "paid"`.
5. Wrap everything in a try/catch that returns 500 on unhandled errors and never leaks the secret.
**Effort**: M (most of the work is in `web/src/server/payments.ts` adding the real Stripe call; the webhook itself is ~30 lines).
**Verify**:
```bash
# Without a valid signature, must return 400 (not 200):
curl -sS -o /dev/null -w '%{http_code}\n' -X POST localhost:3000/api/stripe/webhook \
  -H 'stripe-signature: bogus' -H 'content-type: application/json' -d '{}'
# Expect: 400
```

### CRITICAL — Dev paywall-bypass is one click away; `DEV_PAYWALL_BYPASS` is the documented default `true`
**File**:  web/src/app/api/checkout/route.ts:43-55 (GET handler with `?bypass=1`); web/src/server/payments.ts:26-47 (POST returns a `bypass:true` URL when `DEV_PAYWALL_BYPASS=true` AND Stripe is not configured); web/src/lib/env.ts:20 (`DEV_PAYWALL_BYPASS` defaults to `"true"`); `.env.example` line 30 (also documents it as `true`).
**Issue**: The bypass is not the absence of a guard — it's the *default behaviour*. Any unauthenticated GET to `/api/checkout?scan_id=ANY_SCAN_ID&bypass=1` will:
- Look up the scan (anyone can list IDs because `GET /api/scans/:id` is unauthenticated; IDs are `cuid()` and 25 chars — not a real auth barrier).
- Call `applyBypassUnlock(scanId)` which unconditionally sets `Payment.status = "paid"`, `Scan.tier = "paid"`, `Report.unlocked = true` (web/src/server/payments.ts:71-91). The function only checks `DEV_PAYWALL_BYPASS === "true"` (line 70).
- Redirect to `/scans/<id>?unlocked=1`.

The same path is also reachable through `POST /api/checkout`, which returns a JSON `url` of `/scans/<id>?bypass=1` (web/src/server/payments.ts:43) — the front end then GETs that URL (the success page in `web/src/app/checkout/page.tsx` presumably follows it; the GET handler in `route.ts` line 51-53 redirects). So the unlock happens entirely client-side.

**Today (with default `.env.example`): every paid report is free.** The bypass is a deliberate demo affordance, but the value of the paid tier is the entire business model, so the failure mode is "free for everyone" not "demo mode slightly leaky".

**Exploitable in 2 days after one config change**: turning Stripe keys on but leaving `DEV_PAYWALL_BYPASS=true` (e.g. an engineer who follows the example file but adds keys) keeps the bypass alive — `createCheckout` only short-circuits to bypass when `!isStripeConfigured()` (web/src/server/payments.ts:28-30), but `applyBypassUnlock` (the GET handler) is **unconditional** on the env var (web/src/server/payments.ts:70). So the production-leak path is: `DEV_PAYWALL_BYPASS=true` in any env that the app can read, *including prod*, and the GET endpoint is open.
**PoC**:
```bash
# 1. Create any scan:
ID=$(curl -sS -X POST localhost:3000/api/scans -H 'content-type: application/json' \
  -d '{"url":"https://example.com"}' | jq -r .scan_id)
# 2. Unlock it for free:
curl -sS -i "localhost:3000/api/checkout?scan_id=$ID&bypass=1"
# 3. Read the paid report:
curl -sS "localhost:3000/api/scans/$ID"
# Top-level fields: scores[], findings[], report{}, ... — all unlocked.
```
**Fix**:
1. In `web/src/server/payments.ts:70`, change the guard to require BOTH `env.DEV_PAYWALL_BYPASS === "true"` AND `env.NODE_ENV !== "production"` AND `!isStripeConfigured()`. The `NODE_ENV` check is the hard production guard; the third condition preserves the demo behaviour.
2. Better: remove the GET bypass endpoint entirely. The POST `/api/checkout` can still return the bypass URL in dev, and you can have the success page write the `Payment.status = paid` server-side via a one-time `paymentIntent` token, not a query-string flag.
3. In `web/src/lib/env.ts:20`, change the default of `DEV_PAYWALL_BYPASS` to `"false"`, and update `.env.example` to match. The current default in `.env.example` (line 30) is exactly the wrong default for any non-dev environment.
4. Add a runtime assertion at boot: in `getEnv()` (web/src/lib/env.ts:27-38), if `DEV_PAYWALL_BYPASS === "true"` and `NODE_ENV === "production"`, throw — fail the deploy. This is the only way the misconfiguration is loud, not silent.
**Effort**: XS.
**Verify**:
```bash
# 1. With NODE_ENV=production, hitting the bypass should NOT change the scan:
ID=$(curl -sS -X POST localhost:3000/api/scans -H 'content-type: application/json' \
  -d '{"url":"https://example.com"}' | jq -r .scan_id)
curl -sS "localhost:3000/api/checkout?scan_id=$ID&bypass=1" -i | head -1
# Expect: HTTP/1.1 4xx, not 302.
# Then check /api/scans/$ID — tier should still be "free".
# 2. Boot-time check:
NODE_ENV=production DEV_PAYWALL_BYPASS=true npm run start
# Should crash with "Invalid environment variables: DEV_PAYWALL_BYPASS: must be 'false' in production".
```

### HIGH — No rate limit on `POST /api/scans`; crawler is an open proxy and a denial-of-wallet vector
**File**:  web/src/app/api/scans/route.ts:13-57; web/src/src/lib/crawl/pipeline.ts:28-68; web/src/lib/ai/index.ts (LLM call)
**Issue**: The route is completely unauthenticated, no `userId` is recorded, no `IP` is read, no rate limit is enforced (there is no `middleware.ts` in the project; `grep -r "ratelimit\|throttl"` returns zero hits). Consequences:
1. An attacker can `for i in $(seq 1 1000); do curl -X POST /api/scans ...` and we will: (a) create a row in `Scan` for each, (b) start a `runScan` Promise that fetches the target URL plus two more, (c) call the LLM provider, (d) on Vercel each one is a serverless invocation billed per GB-second.
2. Because we crawl the **user-supplied** target, the attacker can pick the targets: e.g. they make us hammer a competitor (or a public web property they want blacklisted for our IP) with our user-agent. Our static UA (`web/src/lib/crawl/http.ts:13-14`: `AgentReadinessBot/0.1 (+https://agentic-readiness.example)`) makes it trivial to identify and ban.
3. The DB grows unbounded — every `Scan` + `Page` + `Score` + `Finding` + `Report` row is retained indefinitely (see PII finding below).
4. The LLM call (web/src/server/scan.ts:52-53) is the most expensive step and the most abusable. Even with `LLM_PROVIDER=mock` (default in `.env.example`), flipping the env to `openai` in production without rate-limiting instantly exposes a billing attack.
**PoC**:
```bash
# Open loop:
while :; do
  curl -sS -X POST localhost:3000/api/scans \
    -H 'content-type: application/json' \
    -d "{\"url\":\"https://example.com/?r=$RANDOM\"}" >/dev/null
done
```
**Fix**:
1. Add `web/middleware.ts` with a per-IP token bucket. The simplest correct primitive for Next.js 15 App Router is `@upstash/ratelimit` (already implicitly available if you have Upstash) backed by `REDIS_URL` (env.ts:19) or Vercel's built-in `@vercel/edge` rate-limit. Apply 10 req/min per IP to `/api/scans` and `/api/checkout`, with a stricter 3 req/min for the bypass GET.
2. Record `request.headers.get("x-forwarded-for")` (or the Next.js client IP) and store it on `Scan` so you can correlate abuse with rows.
3. In `web/src/app/api/scans/route.ts`, return `Retry-After: 60` and 429 when the bucket is empty. Do NOT process the request even partially.
4. As a stopgap before middleware lands, in `route.ts:13` read the IP from headers and `await prisma.scan.count({ where: { createdAt: { gte: new Date(Date.now()-3600_000) } } })` to enforce a coarse per-IP cap. This is racy but better than nothing.
**Effort**: M (a few hours to wire `@upstash/ratelimit` or write a simple in-memory LRU if you're staying on the MVP queue).
**Verify**:
```bash
for i in $(seq 1 20); do
  curl -sS -o /dev/null -w '%{http_code}\n' -X POST localhost:3000/api/scans \
    -H 'content-type: application/json' -d '{"url":"https://example.com"}'
done
# Expect: first ~10 return 202, the rest return 429.
```

### HIGH — No size limit on fetched HTML; `cheerio.load(50MB)` blocks the request
**File**:  web/src/lib/crawl/http.ts:54 (`await response.text()` with no cap); web/src/lib/crawl/extract.ts:44 (`cheerio.load(html)` on the unbounded string)
**Issue**: `fetchText` calls `await response.text()` (web/src/lib/crawl/http.ts:54) which buffers the entire body into memory. `cheerio.load` then parses it. There is no `Content-Length` pre-check, no streaming read with a cap, no `cheerio.load(html, { xmlMode: false }, 50_000_000)` style limit, and the only timeout is the 12s wall-clock on the fetch (web/src/lib/crawl/http.ts:12, 38). On Node 20+, parsing a 50 MB HTML document with deeply-nested tags is a multi-second CPU spike and tens of MB of heap. An attacker can:
1. Host a 50 MB HTML page (legal, lots of static dumps exist).
2. POST it to `/api/scans`.
3. Make the Next.js server spend its function-time budget on parsing, returning 500 to legitimate users.
4. Or use entity-expansion bombs (XML-style) — cheerio by default is HTML-mode but `parse5`/`htmlparser2` both have known quadratic-time edge cases for some inputs.
5. Also, the resulting `clean_text` is sliced to 50k chars (web/src/lib/crawl/extract.ts:112) but is **stored in full** as `Page.cleanText` (web/src/server/scan.ts:125) — DB writes for multi-megabyte strings.

`runScan` runs in the request handler (web/src/app/api/scans/route.ts:45-47, `void runScan(...)`), so the request returns 202 before the cost is paid — but on Vercel, the same lambda is still billed for the background work and may be killed at the function timeout.
**PoC**:
```bash
# Host a 50MB HTML on any static host you control, then:
curl -sS -X POST localhost:3000/api/scans \
  -H 'content-type: application/json' \
  -d '{"url":"https://your-domain.example/50mb.html"}'
# Observe process memory and CPU during the scan.
```
**Fix**:
1. In `web/src/lib/crawl/http.ts:54`, switch from `response.text()` to a streaming reader: `for await (const chunk of response.body)` and abort the read when accumulated length exceeds `MAX_HTML_BYTES` (e.g. 2 MB). Set `MAX_HTML_BYTES` in `web/src/lib/env.ts`.
2. Pre-check `response.headers.get("content-length")` and reject with a clear error if it exceeds the cap. Do not start the body read.
3. Pass a size cap to `cheerio.load`: it doesn't have one, but you can wrap with `if (html.length > MAX_HTML_BYTES) html = html.slice(0, MAX_HTML_BYTES);` before parsing.
4. In `web/src/lib/extract.ts:44`, consider a `DOMParser`-style incremental parse, but for MVP the streaming cap is the win.
**Effort**: S.
**Verify**:
```bash
# Upload a 10MB HTML to a public bucket, scan it, confirm scan completes in <2s
# and that Page.cleanText is truncated in the DB:
sqlite3 web/prisma/dev.db 'select length("cleanText") from Page order by "fetchedAt" desc limit 1;'
# Expect <= 2_000_000.
```

### HIGH — PII retention: full HTML, clean text, emails, and phone numbers stored indefinitely with no retention policy
**File**:  web/prisma/schema.prisma:38-63 (`Page.html`, `Page.cleanText`, `Page.detectedFacts`); web/src/lib/crawl/extract.ts:155-158 (emails, phones extracted and persisted in `Page.detectedFacts`); web/src/server/scan.ts:111-128 (writes them); web/src/lib/extract.ts:65-66 (x-robots-tag regex scan over raw HTML, stored)
**Issue**: The MVP persists, per scan, the **full raw HTML** (`Page.html`, currently unpopulated in `runScan` but the column is there in schema.prisma:43), the entire clean text up to 50 KB (`Page.cleanText`, web/src/server/scan.ts:125), the parsed email/phone set (`Page.detectedFacts` JSON, web/src/lib/crawl/extract.ts:155-158), and the AI-generated `llmUnderstanding` / `recommendationReadiness` strings (web/src/server/scan.ts:70-72). The schema (web/prisma/schema.prisma:17-36, 38-63) has **no retention policy**: no `expiresAt` field, no Prisma extension that auto-purges, no scheduled job. GDPR Article 5(1)(e) requires "storage limitation" — keeping personal data "no longer than is necessary". CCPA has analogous constraints. For a B2B readiness scanner, the most likely PII is third-party contact info scraped from a customer's site (the customer's own marketing pages, but the contacts may be their employees' work emails, and the IP is on the *employee*, not the customer company).
**PoC**: not exploitable in a code-execution sense, but the issue manifests as: a user deletes their account (no deletion endpoint exists at all — see outstanding decisions) and the data persists.
**Fix**:
1. Add `expiresAt DateTime?` to `Scan` (and a `@@index([expiresAt])`).
2. After every `prisma.report.upsert` in `web/src/server/scan.ts:56-89`, set `expiresAt = new Date(Date.now() + 30 * 24 * 60 * 60 * 1000)` (30 days) on free scans, `+ 365 * 24 * 60 * 60 * 1000` on paid.
3. Add `web/scripts/purge.ts` (run nightly via cron) that does `prisma.scan.deleteMany({ where: { expiresAt: { lt: new Date() } } })`. The Prisma `onDelete: Cascade` (schema.prisma:60, 77, 91, 108, 121) will wipe the children.
4. In `web/src/lib/extract.ts:150-158`, document the PII categories being collected in a `PRIVACY.md`, and add a `data-subject-request` endpoint or a contact email in the policy.
5. Strip `Page.html` from persistence entirely (or only store a hash for change detection) — keeping the raw HTML forever is unnecessary for the report and the highest-leak field. The current code doesn't write it (the column is `String?`) but the schema permits it.
**Effort**: S for the schema + cron; M for the deletion endpoint and policy doc.
**Verify**:
```bash
sqlite3 web/prisma/dev.db 'PRAGMA table_info(Scan);' | grep -q expiresAt
# Then trigger a scan and check:
sqlite3 web/prisma/dev.db 'select id, expiresAt from Scan order by createdAt desc limit 1;'
# Expect: expiresAt populated, ~30 days from now.
```

### MEDIUM — Paywall gating relies on `tier === "paid" || payment.status === "paid"`, with field-permutation ambiguity
**File**:  web/src/app/api/scans/[id]/route.ts:25, 64-88
**Issue**: The free/paid gate is the line:
```ts
const isPaid = Boolean(scan.tier === "paid" || scan.payment?.status === "paid");
```
This is correct in the happy path — `applyBypassUnlock` sets both `Scan.tier = "paid"` and `Payment.status = "paid"` (web/src/server/payments.ts:84-91), so either check passes. **But the two checks are not equivalent:** if only one of the two is set (e.g. a future code path that sets `tier=paid` without going through payments, or a partial-failure scenario in the bypass upsert), the gate could be unexpectedly open. Worse, the response shape for paid users spreads all `Scan` fields, all `Score` rows, all `Finding` rows, and the full `Report` (web/src/app/api/scans/[id]/route.ts:69-88) in one flat object. A free user who can guess a paid-tier scan id will see only the `teaser` object (lines 31-62, returned at line 65), but the **teaser itself includes `executive_summary`**, which is generated by the AI provider and may already contain the most actionable finding ("the top finding's title and category" is on line 48-54). That is by design, but it does mean "the teaser" is not zero-value; it's a leaky abstraction that mostly works as the marketing funnel but is not airtight.

There is no field-permutation exploit *in the current code* because `isPaid` is the only gate and either branch returns the same `teaser` shape. But the code's invariant — "the teaser object schema is a strict subset of the paid object schema" — is not enforced anywhere. If someone later adds a field to the paid object, they have to remember to also gate it.
**PoC**: not exploitable today; the issue is structural.
**Fix**:
1. Split into two named builders. `function buildTeaser(scan)` returns the strict-subset object, `function buildFullReport(scan)` returns the superset, and `route.ts` does `return NextResponse.json(isPaid ? buildFullReport(scan) : buildTeaser(scan))`. No `...teaser` spread, so adding a paid field cannot accidentally leak.
2. In `web/src/server/payments.ts:70`, treat the `DEV_PAYWALL_BYPASS` unlock as a *separate* field — e.g. `Scan.tier = "paid_dev_bypass"` — so the two paths can be audited independently. Today they share the same field, which is fine but means the bypass path is hard to count.
3. In `web/src/app/api/scans/[id]/route.ts:48-54`, the `top_finding` echoes `severity`, `title`, and `category` for free users. Consider whether `title` is too revealing; if a competitor's scan is requested by a third party, the title may itself be the product. This is a product decision (outstanding below).
**Effort**: XS for the builder split; XS for the field rename.
**Verify**:
```bash
# Static check: there is no ...teaser spread in the paid branch.
grep -nE '\.\.\.teaser' web/src/app/api/scans/\[id\]/route.ts
# Expect: no matches.
```

### MEDIUM — `runScan` is invoked in the request handler with `void` and no isolation; failures only land in `console.error`
**File**:  web/src/app/api/scans/route.ts:45-47
**Issue**: `void runScan(scan.id).catch((err) => { console.error(...) })` (web/src/app/api/scans/route.ts:45-47) means the orchestrator runs on the request lambda. If the request is killed (Vercel function timeout, browser disconnects, container recycled), the scan can be left in `crawling` forever, with partial `Page` rows, no `Report`, and no `Payment`. The Prisma `Score` unique index `[scanId, category]` (web/prisma/schema.prisma:79) means a half-finished `runScan` retry will succeed for categories already written and fail for new ones. The `errorMsg` is set on failure (web/src/server/scan.ts:96-101) but only if the catch block runs, which it does not if the lambda is killed mid-flight.

This isn't directly a security issue, but it interacts: a partially-failed scan can produce an `executiveSummary` for a free user that mentions internal page content the attacker fed them (because the LLM call didn't run, but the prior `extract` did). And an attacker can deliberately induce this state by exploiting the rate-limit gap (see HIGH above).
**PoC**:
```bash
# Run a scan against a URL that hangs (e.g. an attacker-controlled server that
# accepts the TCP connection but never sends headers). Observe status stays
# "crawling" until the 12s timeout (web/src/lib/crawl/http.ts:12).
curl -sS -X POST localhost:3000/api/scans \
  -H 'content-type: application/json' \
  -d '{"url":"http://slow-attacker.example/"}'
# After 12s, status should be 'failed' — but with no LLM call, the Scan may
# have a Page row and no Report.
```
**Fix**:
1. Move the `runScan` invocation to a real background job: Inngest, QStash, Trigger.dev, or even a `setImmediate` in a separate worker lambda. The route should return 202 with `scan_id`, the worker does the work, the client polls. The current code does this, but the worker is the same lambda as the route — which is what the comment claims is OK (web/src/app/api/scans/route.ts:42-44) but isn't, because serverless functions are not persistent workers.
2. Wrap `runScan` in a `try { await runScan(...) }` that re-throws to a top-level error boundary and always lands in a dead-letter table (`ScanError`) for human review.
3. Add a heartbeat: at every status transition in `web/src/server/scan.ts`, `prisma.scan.update({ data: { updatedAt: new Date() } })`. A janitor job that flags scans with `status NOT IN ('report_ready','failed') AND updatedAt < now() - interval '5 minutes'` catches the orphaned ones.
**Effort**: M (this is an architectural change — the comment in route.ts:42-44 explicitly punts it to "Epic 7 / Inngest").
**Verify**:
```bash
# After a few scans, check that no scan is stuck:
sqlite3 web/prisma/dev.db \
  "select id, status, datetime(updatedAt) from Scan where status not in ('report_ready','failed');"
# Expect: empty result within 1 minute of the last scan.
```

### MEDIUM — Information disclosure in `/api/health`: leaks env name and LLM provider
**File**:  web/src/app/api/health/route.ts:4-18
**Issue**: Returns `{ok, db, env, llm}` where `env` is `process.env.NODE_ENV` and `llm` is `process.env.LLM_PROVIDER`. This is a fingerprint, not a vulnerability:
- An attacker polling `/api/health` learns whether the deploy is dev (e.g. `env: "development"`) and which LLM provider is wired (e.g. `llm: "openai"`). The LLM provider choice narrows the attack surface for prompt-injection or model-specific abuse of the `analyze()` call.
- It also returns the database liveness boolean, which is fine.
- There is no rate limit on this endpoint, so a slowloris-style health-check flooder can keep hitting it without backpressure. Cheap, but useless on its own.

It's not CRITICAL because the information is fingerprint-grade, not credential-grade. But on a publicly-scanned MVP it does confirm we're a small dev shop and that LLM_PROVIDER is configurable.
**Fix**:
1. In `web/src/app/api/health/route.ts:15-16`, drop `env` and `llm` from the public response. Keep `{ok, db}` only.
2. If you want to keep the deep health check for internal use, gate it behind a header check: `if (req.headers.get("x-internal-health") !== process.env.HEALTH_TOKEN) return NextResponse.json({ok, db})`. Don't bother with full auth for MVP.
**Effort**: XS.
**Verify**:
```bash
curl -sS localhost:3000/api/health | jq
# Expect: only { "ok": true, "db": true }. No env, no llm.
```

### MEDIUM — Dependency versions are dated; several are known to have advisories
**File**:  web/package.json:17-27
**Issue**: The lockfile pins:
- `next@15.0.3` (web/package.json:21). Next 15 had a series of CVEs in late 2024 / early 2025, including a cache-poisoning and SSRF chain. Run `npm audit --omit=dev` against the lockfile.
- `react@19.0.0-rc-66855b96-20241106` (web/package.json:22-23). The RC line — not the stable React 19. Production should pin to the stable release (`19.0.0` or later). RC builds get fewer security backports.
- `cheerio@^1.0.0` (web/package.json:19). `^1.0.0` resolves to the latest 1.x; check the lockfile for the exact pin. cheerio 1.0.0-rc.x had a prototype-pollution issue in `$.html()`; cheerio 1.0.0 stable should be safe but verify.
- `zod@^3.23.8` (web/package.json:26). 3.23.8 is fine; no critical advisories known. Pin to a minor so `^` doesn't bump into a future 3.24 with breaking changes.
- `prisma@^5.22.0` (web/package.json:37). 5.22.0 is reasonable; Prisma 5.x has a known DoS in the introspection engine for some malformed schemas — not relevant to runtime.
- `stripe@^17.4.0` (web/package.json:24). Decent. `^17` could jump to a hypothetical 17.99; pin the minor.
- `tailwind-merge`, `clsx`, `postcss`, `eslint` are not security-sensitive for a server-side attack surface.

The MVP also ships a **postcss 8.4.49** (web/package.json:36) which has had DoS advisories in earlier 8.4.x lines — run `npm audit` to confirm the lockfile picks up a patched version.
**PoC**: not a code-execution PoC; check via the audit tool.
**Fix**:
1. `cd web && npm audit --omit=dev --json > /tmp/audit.json` — review the JSON.
2. Pin every dep with `^` in web/package.json to an exact minor (`"next": "15.0.3"` instead of `"15.0.3"`, but use `~15.0` if you want patches). The MVP should not silently take a major bump.
3. `npm install react@^19.0.0 react-dom@^19.0.0` — get off the RC.
4. Add a CI step: `npm audit --audit-level=high` as a blocking check.
5. Subscribe to GitHub security advisories for the `agentic-readiness` repo so the next CVE doesn't go unnoticed.
**Effort**: S.
**Verify**:
```bash
cd /home/psa/qnap/ai-agent/projects/aso/agentic-readiness/web
npm audit --omit=dev
# Expect: 0 vulnerabilities at "high" or "critical" severity.
```

### LOW — Logging hygiene is fine, with one footnote
**File**:  web/src/app/api/scans/route.ts:46; web/src/lib/db.ts:12-14
**Issue**: A grep for `console.*` across `web/src` returns exactly one hit (web/src/app/api/scans/route.ts:46) which logs `[runScan] failed for <scan_id> <error>`. That is correct: it logs the scan ID and the error object, not the request body, not the URL body, not the env, not the secrets. The `prisma` log level is `["error"]` in production (web/src/lib/db.ts:12-14), and `["warn", "error"]` in dev — both are safe.

The footnote: the error in `runScan` (web/src/server/scan.ts:96) is the raw exception, which in the SSRF-cases above can include the fetched HTML preview from a `fetch` error like `TypeError: fetch failed`. If a target returns a 200 with `<html>...lots of content...`, the success path doesn't log anything. But the *failure* path of a hostile target can echo up to ~200 chars of the body in `errorMsg`, which is then stored in `Scan.errorMsg` (web/src/server/scan.ts:99) and exposed in the `teaser.error` field (web/src/app/api/scans/[id]/route.ts:61). If the target is `http://169.254.169.254/...` returning the AWS credentials, those creds could end up in `Scan.errorMsg`. Slice to 2000 chars and call out the trim to the orchestrator, but consider also slicing at 200 and only storing the error *type*.
**Fix**:
1. In `web/src/server/scan.ts:96-99`, change `msg.slice(0, 2000)` to `msg.split("\n")[0].slice(0, 200)` to drop multi-line body excerpts and only keep the first line of the error message.
2. Add a redaction helper: scan `err.message` for `aws_secret|api[_-]?key|password|token|secret` (case-insensitive) and replace matches with `<redacted>` before persisting.
**Effort**: XS.
**Verify**:
```bash
# Trigger a failure with a 169.254.169.254 target (in a test env) and check:
sqlite3 web/prisma/dev.db 'select errorMsg from Scan order by createdAt desc limit 1;'
# Expect: no credential-looking substring.
```

### LOW — CORS: not set anywhere (good)
**File**:  (no file)
**Issue**: `grep -r "Access-Control\|cors\|CORS"` in `web/src` returns zero hits. Next.js's default behavior is to not set CORS headers, so the API is same-origin only. This is the correct default for a server-rendered app. There is no `Access-Control-Allow-Origin: *` anywhere. Flagging it as "fine, called out per the audit checklist".
**Fix**: keep it that way. If a frontend SPA on a different origin ever needs to call these APIs, set explicit allow-listed origins, never `*`, and never combine `*` with `Access-Control-Allow-Credentials: true` (which would be a browser-side no-op but signals intent).
**Effort**: none.
**Verify**:
```bash
curl -sS -i -H 'Origin: https://evil.example' localhost:3000/api/scans \
  -X POST -H 'content-type: application/json' -d '{"url":"https://example.com"}' \
  | grep -i access-control
# Expect: no Access-Control-* headers.
```

### LOW — `zod` is used in routes; `parsed.error.issues` echoed back to the client
**File**:  web/src/app/api/scans/route.ts:23; web/src/app/api/checkout/route.ts:20
**Issue**: On bad input, both routes return `{ error: "invalid_input", issues: parsed.error.issues }`. zod's `issues` array contains field paths and messages only — no PII, no schema internals. This is fine. The only concern is that "echoing the full zod schema" is a known footgun if someone later adds `.describe()` with internal notes. Today: fine.
**Fix**: leave as-is. Add a one-line comment in each route warning future maintainers not to put secrets in zod descriptions.
**Effort**: none today.
**Verify**: `curl -X POST /api/scans -d '{"url":""}'` — response body is `{error:"invalid_input",issues:[...]}` with no internal info.

### INFO — Mental-model corrections

1. **File path:** the task description says `src/lib/extract.ts`, but the actual file is `src/lib/crawl/extract.ts` (I read it from that path; `src/lib/extract.ts` does not exist). Same content, different location. The task also says `void runScan()` is in `src/server/scan.ts`; it is actually in `src/app/api/scans/route.ts:45`. Both descriptions are about the same code, just pointed at the wrong file. The audit reflects the actual code.

2. **Paywall bypass is *not* a fully-unconditional free-for-all.** `POST /api/checkout` only returns the bypass URL when both `DEV_PAYWALL_BYPASS=true` AND `!isStripeConfigured()` (web/src/server/payments.ts:27-30). The GET bypass is *unconditional* on the env var (web/src/server/payments.ts:70) — see the CRITICAL finding above. The mental model "bypass only works if Stripe isn't configured" is *partially* wrong: the GET works regardless of Stripe config as long as the env var is true.

3. **No `middleware.ts`.** Next.js middleware is the standard place to put rate limits and IP-based auth. This project has none. The `search_files` for `middleware.ts` returned zero matches. All security must live in route handlers, which is what this audit reflects.

4. **No `next.config.ts` security headers.** `web/next.config.ts` has no `headers()` block. The app does not set `Strict-Transport-Security`, `Content-Security-Policy`, `X-Content-Type-Options: nosniff`, `Referrer-Policy`, or `X-Frame-Options`. For a server-rendered app, the lack of CSP means a stored XSS in the AI provider's `llmUnderstanding` JSON (rendered somewhere) would be unrestricted. The current API routes return JSON only (not HTML), so this is not exploitable *today*, but it becomes the next bug the moment someone renders the report in HTML.

5. **The `cleanText` column has no length cap at the DB layer.** schema.prisma:56 declares `cleanText String` (no max). The application caps it to 50k in `extract.ts:112` (`.slice(0, 50_000)`), but `runScan` (web/src/server/scan.ts:125) writes the value as-is. If `extract.ts` is later changed to drop the slice, the DB will accept arbitrary length. Add `@db.VarChar(...)` when migrating to Postgres, or `String @default("")` with a `CHECK(length(cleanText) <= 2000000)`.

6. **The AI provider is unconditionally called in `runScan`.** `getProvider()` falls back to `mockProvider` when `LLM_PROVIDER=openai` but `OPENAI_API_KEY` is unset (web/src/lib/ai/index.ts:16). The mock is fine for tests, but if the production env is `LLM_PROVIDER=openai` and the key is rotated without redeploying, the system silently runs in mock mode and ships fake reports to paying customers. That is a correctness / trust issue, not a security one, but it is exploitable in a *social-engineering* sense: a customer with a leaked key could argue the report is unreliable.

7. **`prisma.scan.create` does not write a `userId`.** schema.prisma:17-36 has no user relation. There is no concept of an account. Every scan is global. The 30-day retention policy from HIGH above would need to be re-evaluated: a free scan by an unauthenticated visitor gets the same 30-day retention as a paid scan, which means a paying customer has no SLA advantage.

8. **No CORS = no preflight.** A cross-origin attacker cannot directly call `/api/scans` from a browser (no Access-Control-Allow-Origin), but a server-to-server attacker (e.g. a bot net) absolutely can. The LOW finding is about *browser* cross-origin only. The CRITICAL/HIGH SSRF and rate-limit issues are the right defense against server-to-server abuse.

## Hardening Checklist (Quick Wins — implement today)

Each item is a 1-line diff or shell command.

1. **Block private/loopback/link-local hosts in the normaliser** — `web/src/lib/normalize.ts` after `new URL(candidate)`:
   ```diff
   - if (!url.hostname || !url.hostname.includes(".")) {
   -   return { ok: false, reason: "invalid_host" };
   - }
   + if (!url.hostname || !url.hostname.includes(".")) {
   +   return { ok: false, reason: "invalid_host" };
   + }
   + // Reject IP literals and private/loopback/link-local ranges.
   + if (isBlockedHost(url.hostname)) {
   +   return { ok: false, reason: "blocked_host" };
   + }
   ```
   And add at the top of the file:
   ```ts
   import { isIP } from "node:net";
   function isBlockedHost(h: string): boolean {
     if (h.startsWith("[") && h.endsWith("]")) h = h.slice(1, -1);
     if (isIP(h)) {
       // …check the literal against private ranges
     }
     return false;
   }
   ```
   The DNS resolution check is one extra `await dns.promises.lookup(h)` with `all: true` — call it from `web/src/app/api/scans/route.ts` after the normalise call, before `prisma.scan.create`.

2. **Cap HTML body size at 2 MB** — `web/src/lib/crawl/http.ts:54`:
   ```diff
   - const body = await response.text();
   + const cap = 2_000_000;
   + const declared = Number(response.headers.get("content-length") ?? "0");
   + if (declared > cap) return { ok: false, status: response.status, error: "body_too_large" };
   + const body = await response.text();
   + if (body.length > cap) return { ok: false, status: response.status, error: "body_too_large", body: body.slice(0, cap) };
   ```

3. **Hard production guard on `DEV_PAYWALL_BYPASS`** — `web/src/lib/env.ts:20`:
   ```diff
   - DEV_PAYWALL_BYPASS: z.enum(["true", "false"]).default("true"),
   + DEV_PAYWALL_BYPASS: z.enum(["true", "false"]).default("false"),
   ```
   And add a runtime check in `getEnv()` (line 27-38) that throws if `NODE_ENV === "production" && DEV_PAYWALL_BYPASS === "true"`. Also update `.env.example` line 30 to `DEV_PAYWALL_BYPASS=false`.

4. **Make `applyBypassUnlock` refuse in production** — `web/src/server/payments.ts:70`:
   ```diff
   - if (env.DEV_PAYWALL_BYPASS !== "true") return false;
   + if (env.DEV_PAYWALL_BYPASS !== "true" || env.NODE_ENV === "production") return false;
   ```

5. **Drop `env` and `llm` from `/api/health`** — `web/src/app/api/health/route.ts:12-17`:
   ```diff
   - return NextResponse.json({
   -   ok: true,
   -   db: dbOk,
   -   env: process.env.NODE_ENV ?? "development",
   -   llm: process.env.LLM_PROVIDER ?? "mock",
   - });
   + return NextResponse.json({ ok: true, db: dbOk });
   ```

6. **Strip multi-line error bodies before persisting** — `web/src/server/scan.ts:99`:
   ```diff
   - data: { status: "failed", errorMsg: msg.slice(0, 2000) },
   + data: { status: "failed", errorMsg: msg.split("\n")[0].slice(0, 200) },
   ```

7. **Make the Stripe webhook return 503 when secret is missing, instead of accepting anything** — `web/src/app/api/stripe/webhook/route.ts:9-26`:
   ```diff
   - export async function POST(req: Request) {
   -   const sig = req.headers.get("stripe-signature");
   -   if (!sig) {
   -     return NextResponse.json({ error: "missing_signature" }, { status: 400 });
   -   }
   -   return NextResponse.json({ received: true, validated: false, reason: "mvp_placeholder" });
   - }
   + export async function POST() {
   +   if (!process.env.STRIPE_WEBHOOK_SECRET || !process.env.STRIPE_SECRET_KEY) {
   +     return NextResponse.json({ error: "stripe_not_configured" }, { status: 503 });
   +   }
   +   // TODO: real constructEvent + checkout.session.completed handler.
   +   return NextResponse.json({ error: "not_implemented" }, { status: 501 });
   + }
   ```

8. **Verify the audit baseline**:
   ```bash
   cd /home/psa/qnap/ai-agent/projects/aso/agentic-readiness/web
   npm audit --omit=dev --audit-level=high
   ```
   Capture the output. Anything "high" or "critical" is the next Quick Win.

9. **Tighten `next.config.ts` body size limit** — `web/next.config.ts:6`:
   ```diff
   - bodySizeLimit: "2mb",
   + bodySizeLimit: "256kb",
   ```
   256 KB is more than enough for `{"url":"...","email":"...","tier":"..."}` and stops a 2 MB JSON body from being parsed by zod for free.

10. **Confirm no CORS anywhere** (already true, lock it in with a grep in CI):
    ```bash
    ! grep -rE 'Access-Control-Allow-Origin' web/src
    ```
    Add this as a CI check.

## Hardening Checklist (Next 7 Days)

1. **Implement real Stripe webhook with signature verification** — replace `web/src/app/api/stripe/webhook/route.ts:9-26` with a handler that:
   - Reads the raw body via `await req.text()`.
   - Constructs the Stripe client from `env.STRIPE_SECRET_KEY`.
   - Calls `stripe.webhooks.constructEvent(rawBody, sig, env.STRIPE_WEBHOOK_SECRET)`.
   - In `switch (event.type)`: on `checkout.session.completed`, look up the scan via `event.data.object.metadata.scanId` (which means `web/src/server/payments.ts:20-66` must also start passing `metadata: { scanId: input.scanId }` to `checkout.sessions.create`), and set `Payment.status = "paid"`, `Report.unlocked = true`, `Scan.tier = "paid"`.
   - Returns 200 on success, 400 on signature failure, 500 on unhandled.

2. **Add `web/middleware.ts` with a per-IP rate limit** on `/api/scans` and `/api/checkout` (10 req/min) and on the bypass GET (3 req/min). Use `@upstash/ratelimit` if `REDIS_URL` is set, otherwise an in-memory LRU with `Map<string, number[]>` and a sweeper. Return 429 with `Retry-After: 60`.

3. **Manual redirect walker in `fetchText`** — change `web/src/lib/crawl/http.ts:43` to `redirect: "manual"`, and in the function body, if `response.status` is 3xx, read `response.headers.get("location")`, resolve against the request URL, run the *same* host-allowlist check, and either follow or abort.

4. **DNS pre-resolution on the initial URL** — before `prisma.scan.create` in `web/src/app/api/scans/route.ts:31-39`, do `await dns.promises.lookup(url.hostname, { all: true })` and reject if any address is private/loopback. This blocks DNS-rebinding at submission time. (The manual redirect walker covers the redirect-time rebinding.)

5. **Add `expiresAt` to `Scan` and a purge script** — schema migration, the two-line `prisma.scan.update` after every status transition, and `web/scripts/purge.ts` to delete expired rows. Run via Vercel Cron or systemd timer.

6. **Add security response headers** in `web/next.config.ts`:
   ```ts
   async headers() {
     return [{
       source: "/(.*)",
       headers: [
         { key: "X-Content-Type-Options", value: "nosniff" },
         { key: "Referrer-Policy", value: "strict-origin-when-cross-origin" },
         { key: "Strict-Transport-Security", value: "max-age=63072000; includeSubDomains" },
         { key: "X-Frame-Options", value: "DENY" },
         // CSP — start with a strict policy and relax as needed.
         { key: "Content-Security-Policy", value: "default-src 'self'; img-src 'self' data:; script-src 'self'; style-src 'self' 'unsafe-inline'" },
       ],
     }];
   }
   ```

7. **Split `buildTeaser` and `buildFullReport`** in `web/src/app/api/scans/[id]/route.ts` so the paid object is no longer a spread of the teaser. This makes the field-leak invariant structural rather than convention.

8. **Move `runScan` to a real background worker** — Inngest, QStash, or a Vercel cron-driven poller that picks up `Scan` rows in `status IN ('created','crawling')` and processes them. Until then, the orphaned-scan risk from the MEDIUM finding remains.

9. **Add a "report abuse" / IP-allowlist flag** — a one-table schema addition so an operator can mark a CIDR as blocked at the route layer. The IP info is already going to be in middleware for rate-limiting; persist it.

10. **Pin `react` and `react-dom` to stable 19.x** and add `npm audit --audit-level=high` to CI as a blocking check.

## Outstanding Decisions for Orchestrator

- **What is the "paid" tier's actual product boundary?** The teaser echoes `executive_summary` and the top finding's title. Is the title a secret or a marketing asset? If a competitor subscribes, can they pay for one scan to learn the schema and infer the rest? Today the gate is binary (free vs paid); if the goal is "the title is a free teaser, the body is the product" then current is fine. If the goal is "nothing past the score is free," the `top_finding` field needs to drop `title` for the free tier.

- **Do we want a real user account model?** There is no `User` table, no `Scan.userId`, no login. Every scan is anonymous. The retention policy from the HIGH finding assumes "30 days from creation" — but without a user, there's no way to honor a data-subject access request. Is the MVP truly anonymous, or do we want to bootstrap a `User` table now so a future "login to see your scans" feature doesn't require a migration that drops history?

- **Are we OK with `LLM_PROVIDER=mock` shipping to paying customers in the dev-bypass flow?** The bypass path in `web/src/server/payments.ts:26-47` is designed to demo without keys, and `getProvider()` in `web/src/lib/ai/index.ts:11-26` will fall back to mock if the key is missing. A real customer in dev mode gets a mock-generated report. Is that the intended "demo" product, or should the bypass UI surface a "demo report — not from a real LLM" banner?

- **Is the AI provider an external API call (cost) or a local model?** If external, the rate-limit HIGH finding is the top priority. If local, it's less urgent but the SSRF and bypass findings are unchanged.

- **Crawl target policy:** the crawler currently respects the host of the user's URL but not the target's `robots.txt` (`web/src/lib/crawl/pipeline.ts:65-68` fetches `robots.txt` only for its `metadata.robots` field, never to gate). Are we comfortable being a bot that ignores robots.txt? Legally and reputationally this is a separate question from the security findings, but it's relevant to whether we get blacklisted by the targets.

- **Where does the dev-bypass flow end?** Right now the bypass URL is `/scans/<id>?bypass=1` and the GET handler in `web/src/app/api/checkout/route.ts:43-55` is what does the unlock. If we keep the bypass, do we want a separate `/api/_dev/unlock` route (with a clear `_dev` prefix) so the security review can grep for `_dev` in route paths and exclude them from prod? Today, the GET `/api/checkout` is shipped, and a future feature on that path could collide with the dev handler.

- **Logging retention.** Vercel's function logs are retained for a configurable window. Today's `console.error("[runScan] failed for", scan.id, err)` (web/src/app/api/scans/route.ts:46) goes to that log, which may include error messages from the crawler that echo body content. Do we need a redaction filter on Vercel's log drain?

- **`Page.html` column is `String?` but `runScan` never writes it.** Is it planned for a future feature (e.g. a "show me the rendered page" view for the customer)? If yes, that's another place to gate; if no, drop the column to make the storage surface explicit.

## Banner
WROTE SECURITY-AUDIT.md
