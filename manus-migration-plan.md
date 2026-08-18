# Epicardz Consignment Form — Migration Plan

**From:** Manus-hosted app (React/Vite + Express/tRPC + MySQL + Manus storage/OAuth proxies)
**To:** Self-hosted AWS app (same frontend/backend code, DynamoDB + S3 + Lambda + Cognito)

This document is the full plan, end to end. Phase 1 is complete and validated;
Phases 2–5 are the roadmap for the rest of the work, with enough detail to
execute each one without re-deriving the design decisions.

---

## 0. Why this migration, in one paragraph

The current app runs on Manus's platform: file uploads go through a Manus
storage proxy, admin login goes through Manus's OAuth server, and the
database is a MySQL instance you don't directly control. None of that is
inherently broken, but it means Epicardz's own customer data (names,
addresses, payment info, card details, signatures) lives on infrastructure
outside your account. This migration moves the data layer to DynamoDB and S3
in your own AWS account, and admin auth to Cognito, while keeping ~90% of the
existing frontend and backend code unchanged.

---

## 1. Current architecture (as exported from Manus)

```
Browser
  └─ React 19 + Vite SPA (client/)
       routes: / , /buyer , /seller , /fanatics , /success
       tRPC client → /api/trpc/*
  └─ Express server (server/_core/index.ts), single process
       ├─ tRPC router (server/routers.ts)
       │    form.submit          → formSubmissions table   (buyer)
       │    form.submitSeller    → sellerSubmissions table (seller)
       │    fanatics.submitFanatics → fanaticsSubmissions table
       │    auth.me / auth.logout   (Manus OAuth session)
       ├─ MySQL via Drizzle ORM (server/db.ts, drizzle/schema.ts)
       ├─ PDF generation, pdfkit (server/pdfGenerator.ts + 2 variants)
       ├─ Email via SMTP/nodemailer (server/emailService.ts)
       ├─ File storage via Manus's storage proxy (server/storage.ts)
       └─ Manus OAuth (server/_core/oauth.ts, sdk.ts) — admin login,
          currently unused in any actual UI (dead code, kept functional)
```

Three data tables today, each roughly:

| Table | Key fields | Notes |
|---|---|---|
| `formSubmissions` (buyer) | name, address, contact, insurance/customs options, `items` (JSON), `signature` (base64), `pdfUrl` | |
| `sellerSubmissions` | name, optional address, payout method, `items` (JSON), `itemPhotos` (JSON array of base64, `longtext`), `signature` (base64, `longtext`) | photos/signature already had to be widened to `longtext` once — a sign the data doesn't really belong inline |
| `fanaticsSubmissions` | name, `cardDetails` (JSON array: cardName, gradingCompany, grade, certNumber), `totalEstimatedValue`, `itemPhotos` (JSON array of base64, `longtext`), shipping tracking #, payout method | |

Every submission, regardless of form: insert row → generate PDF → upload PDF
to storage → email PDF to admin → return success to the browser.

---

## 2. Target architecture

```
Browser
  └─ React 19 + Vite SPA, unchanged, built to /frontend/dist
  └─ Served via CloudFront ← S3 (private bucket, Origin Access Control)
  └─ tRPC client → API Gateway HTTP API

API Gateway (HTTP API)
  ├─ /api/{proxy+}        → Lambda (public: form submissions)
  └─ /api/admin/{proxy+}  → Lambda (Cognito JWT authorizer required)
           │
           ▼
  Single Lambda function running the same Express/tRPC app,
  wrapped via serverless-http
     ├─ DynamoDB (3 tables: BuyerSubmissions, SellerSubmissions,
     │   FanaticsSubmissions) via AWS SDK v3
     ├─ S3 (files bucket: pdfs/, photos/, signatures/ prefixes)
     ├─ PDF generation — unchanged (pdfkit)
     ├─ Email — Amazon SES via @aws-sdk/client-sesv2 (no SMTP creds;
     │   Lambda execution role gets ses:SendEmail)
     └─ Cognito JWT verification for admin-only procedures

Cognito User Pool (admin accounts only, no self sign-up)
```

Everything in this diagram except the DynamoDB/S3/Cognito/Lambda wiring
already exists in the repo from Phase 1.

---

## 3. Phase 1 — Scaffold ✅ Done

Reorganized the Manus export into `/frontend`, `/backend`, `/shared`,
`/infra` workspaces. Removed confirmed-dead Manus platform code (LLM/maps/
image-gen/voice-transcription proxies, unused components, a duplicate dead
server entry, the Manus analytics tag). Wrote the CDK app for all target
infrastructure and validated it:

- `cdk synth` succeeds for all 5 stacks (`Epicardz-Data`, `Epicardz-Storage`,
  `Epicardz-Auth`, `Epicardz-Api`, `Epicardz-Frontend`)
- Fixed a real cross-stack dependency cycle (frontend bucket ↔ CloudFront
  distribution needed to be in the same stack)
- Backend and frontend both type-check and build cleanly

**Update:** all 5 stacks are now deployed to account `533848567886`
(`us-east-1`), `cdk bootstrap` done, and the API Gateway → Lambda placeholder
verified live end-to-end. Resources now exist for Phase 2 to build against:

| Resource | Value |
|---|---|
| DynamoDB tables | `Epicardz-BuyerSubmissions`, `Epicardz-SellerSubmissions`, `Epicardz-FanaticsSubmissions` |
| Cognito User Pool | `us-east-1_8APUNBZWh` (client `7cp86e3knh2s2jf4uco6oetvev`) |
| API Gateway URL | `https://1wubbuw5e8.execute-api.us-east-1.amazonaws.com` |
| CloudFront domain | `d2dkyds7myw7a3.cloudfront.net` |

None of these need to be hardcoded anywhere — `infra/lib/api-stack.ts` already
wires table names/pool IDs into the Lambda's environment vars, which is what
Phase 2's `db.ts`/`storage.ts` read from `process.env`.

---

## 3.6. DNS migration to Route 53 (discovered mid-Phase-1, now underway)

The plan assumed `epicardz.com`'s DNS was already on Route 53 — it isn't.
Checked via `aws route53 list-hosted-zones` (empty) and a direct NS lookup:
the domain's actual nameservers are Google Cloud DNS
(`ns-cloud-b{1..4}.googledomains.com`). Every "fully CDK-automated, no
manual DNS" claim elsewhere in this doc (§4.6 SES DKIM, §7 cutover) depended
on that assumption, so this had to be fixed before the §3.5 demo below or
Phase 5 could actually work as written.

**Fix:** migrate DNS management into this AWS account.

- `infra/lib/dns-stack.ts` (new stack, `Epicardz-Dns`) creates a Route 53
  public hosted zone for `epicardz.com` and mirrors the records that are
  live today via Google Cloud DNS, so the nameserver cutover is a no-op for
  existing traffic:
  - apex `epicardz.com` → A `104.18.26.246`, `104.18.27.246`
  - `www.epicardz.com` → CNAME to `epicardz.com`
  - `form.epicardz.com` → CNAME to `cname.manus.space` (the **live Manus
    app** — kept as-is here; Phase 5 replaces this record with the
    CloudFront alias once the AWS app is verified working)
  - No MX/TXT records were found on the apex via public lookup, but that's
    best-effort — worth confirming directly in whatever console manages the
    Google Cloud DNS zone before relying on this being complete.
- **Deployed.** Hosted zone `Z09924832K4LA6LK8LPWF`, nameservers:
  `ns-2.awsdns-00.com`, `ns-579.awsdns-08.net`, `ns-1055.awsdns-03.org`,
  `ns-1589.awsdns-06.co.uk`.
- **Done.** Nameservers updated at the registrar (Squarespace Domains) and
  verified propagated — confirmed both via a public resolver and directly
  against the authoritative `.com` registry servers (`a.gtld-servers.net`),
  so the delegation itself has updated, not just a cache. Apex, `www`, and
  `form.epicardz.com` all still resolve exactly as before (form still hits
  Manus) — zero visible change to site visitors. Safe to retire the old
  Google Cloud DNS zone once you're comfortable, no rush.

Once nameservers have cut over, `route53.HostedZone.fromLookup()` in CDK can
target this zone for the §3.5 demo cert, Phase 2's SES identity, and Phase
5's cutover — restoring the original "fully automated" plan, just one layer
removed from where this doc first assumed it.

---

## 3.5. Infra validation milestone — demo deployment (recommended before Phase 2)

Before sinking time into Phase 2's backend rewrite, prove the deployment
pipeline itself works end-to-end: a real ACM cert, CloudFront, S3, and Route
53 automation, all under the real `epicardz.com` domain. This is a
throwaway dummy page (same rough layout/button as `https://form.epicardz.com/`,
no real functionality) — its only job is to de-risk the infra wiring that
Phase 4/5 both depend on, before it's load-bearing for the real app.

**Why a new subdomain, not a path on `form.epicardz.com`:** reaching the
demo at that exact hostname would require pointing `form.epicardz.com`'s
DNS at the new CloudFront distribution now, with a passthrough behavior
reverse-proxying every other path back to the live Manus app so production
traffic doesn't break. That's real extra infra work and real risk to a live
site, for no additional validation value — a fresh subdomain validates the
identical ACM/CloudFront/S3/Route53 mechanics with zero risk to Manus.

**Target URL:** `https://v2-demo.epicardz.com/` (easy to rename if you'd
prefer something else — it's throwaway either way).

Steps:
1. Add a small standalone CDK construct (separate from `Epicardz-Frontend`,
   so it can be torn down independently) — S3 bucket + CloudFront
   distribution + Origin Access Control, same pattern already validated in
   `infra/lib/frontend-stack.ts`
2. Request an ACM cert for `v2-demo.epicardz.com` in `us-east-1`, validated
   automatically against the existing Route 53 hosted zone (same mechanism
   Phase 5 §7 uses for `form.epicardz.com`)
3. Upload a single dummy static page (`index.html` — layout roughly
   mirroring the real form's shell, one button that does something
   trivially visible client-side, e.g. a counter or alert) to the bucket
4. CDK creates the Route 53 record for `v2-demo.epicardz.com` → the new
   CloudFront distribution

**Exit criteria:** `https://v2-demo.epicardz.com/` loads over HTTPS with a
valid cert, serves the dummy page from S3 via CloudFront, and the button
works. Once confirmed, either `cdk destroy` this demo stack or leave it
running as a cheap standing sanity-check — your call, cost is negligible
(§9).

**✅ Done.** `infra/lib/demo-stack.ts` (stack `Epicardz-Demo`) deployed
clean: ACM cert for `v2-demo.epicardz.com` requested and DNS-validated
automatically against the `Epicardz-Dns` hosted zone (~2.5 min, zero manual
steps), CloudFront distribution + S3 origin came up, Route 53 alias record
created. Verified live: `curl -I` returns `200` over HTTPS with a valid
cert, the page renders the expected content, and clicking the button
updates the counter client-side (`Clicked 1 time — JS is running
client-side.`) with no console errors. Every layer Phase 5's cutover
depends on — ACM validation, CloudFront, S3, Route 53 alias — is now
proven against the real domain.

Succeeding here also directly de-risks Phase 5 §7, since it's the same
cert/CDN/DNS automation exercised early instead of for the first time
during the real cutover.

---

## 4. Phase 2 — Port the backend to DynamoDB + S3 ✅ Done

This is the core rewrite. Scope: `backend/server/db.ts`,
`backend/server/storage.ts`, `backend/server/routers.ts` (call sites only,
not the validation logic), and `backend/server/lambda.ts`.

**Update:** implemented, deployed, and verified end-to-end against the real
AWS resources (not local mocks). All three forms (buyer, seller, fanatics)
were submitted through the live API Gateway URL; confirmed via direct
inspection that each wrote a correct DynamoDB item (native lists/booleans,
no base64), uploaded a real PDF to S3, uploaded photos/signature to S3 as
proper keys, and sent a real email through SES to
`mikocollectibles@gmail.com` (confirmed in CloudWatch Logs). Test data was
deleted afterward - the tables are empty again.

Two things came up during implementation that aren't in the original plan
sketch below:

- **pdfkit + esbuild bundling bug:** pdfkit reads its font-metric (`.afm`)
  files from disk at a path relative to its own package directory. esbuild
  flattening everything into one file breaks that lookup (`ENOENT` at
  runtime). Fixed via a `commandHooks.afterBundling` hook in
  `infra/lib/api-stack.ts` that copies the real `.afm` files next to the
  bundle (see `infra/scripts/copy-pdfkit-data.js`) - deliberately not using
  `NodejsFunction`'s `bundling.nodeModules` option, since that triggers a
  local `npm ci` during bundling that hits Windows' PowerShell script
  execution policy in this environment.
- **SES sandbox mode is not actually a blocker here.** Every email in this
  app goes to one fixed address (`ADMIN_EMAIL`), never to the form
  submitter. Verifying that one recipient address in SES (one-time, via
  `aws sesv2 create-email-identity` + clicking the confirmation email) is
  enough - sandbox's 200-email/day cap is nowhere near this app's volume
  per §9. Requesting full production access is still worth doing eventually
  for headroom, but it's not required for correctness the way §4.6 assumed.

`db.ts`/`storage.ts`/`emailService.ts`/`routers.ts`/`lambda.ts` all ended up
close to the sketches below, with one structural difference: signature and
item photos are uploaded to S3 *before* the DynamoDB insert (so their S3
keys can be included in the same write), while PDF generation still runs
off the original base64 the client sent - no round-trip through S3 needed
just to render the PDF.

### 4.1 DynamoDB schema (already provisioned in `infra/lib/data-stack.ts`)

Each of the 3 tables:
- Partition key: `submissionId` (string — generate with `ulid()`, not an
  auto-increment int, so IDs are safe to expose and sort roughly
  chronologically)
- GSI `byCreatedAt`: partition key `recordType` (constant value
  `"SUBMISSION"`), sort key `createdAt` (ISO-8601 string) — lets the admin
  dashboard query in chronological order without a table Scan

Item shape mirrors the old MySQL columns **except**:
- `items` / `cardDetails` — keep as native DynamoDB lists/maps instead of
  JSON strings (DynamoDB supports nested structures natively; no reason to
  stringify)
- `itemPhotos` / `signature` — **do not store base64 inline.** Store as S3
  object keys (e.g. `photos/{submissionId}/{index}.jpg`,
  `signatures/{submissionId}.png`) and keep only the key string in the item.
  This is the fix for the DynamoDB 400KB item-size limit flagged in Phase 1.
- `pdfUrl` — becomes an S3 key (`pdfs/{formType}-{submissionId}.pdf`), not a
  Manus proxy URL

### 4.2 Rewrite `db.ts`

Replace Drizzle/mysql2 with `@aws-sdk/client-dynamodb` +
`@aws-sdk/lib-dynamodb` (the document client, so you can pass/receive plain
JS objects instead of DynamoDB's `{S: "..."}` attribute-value format).

```ts
// sketch — not final code
import { DynamoDBClient } from "@aws-sdk/client-dynamodb";
import { DynamoDBDocumentClient, PutCommand, QueryCommand } from "@aws-sdk/lib-dynamodb";

const client = DynamoDBDocumentClient.from(new DynamoDBClient({}));

export async function insertBuyerSubmission(item: BuyerSubmission) {
  await client.send(new PutCommand({
    TableName: process.env.BUYER_SUBMISSIONS_TABLE,
    Item: { ...item, recordType: "SUBMISSION" },
  }));
}
```

Table names come from the environment variables already wired up in
`infra/lib/api-stack.ts` (`BUYER_SUBMISSIONS_TABLE`, etc.) — no hardcoding.

### 4.3 Rewrite `storage.ts`

Replace the Manus storage-proxy calls with direct `@aws-sdk/client-s3` +
`@aws-sdk/s3-request-presigner` calls (both already in `backend/package.json`
from Phase 1, previously unused). Two functions needed:

- `storagePut(key, data, contentType)` — `PutObjectCommand`, same signature
  as today so callers in `routers.ts`/PDF generators don't need to change
- `storageGetSignedUrl(key)` — `GetObjectCommand` + `getSignedUrl()`, short
  expiry (e.g. 15 min), used by the Phase 3 admin dashboard to display
  photos/PDFs without making the bucket public

### 4.4 Update `routers.ts` call sites

The Zod validation schemas (the bulk of `routers.ts`) don't change at all.
What changes: (a) where `items`/`itemPhotos` currently get
`JSON.stringify()`'d before insert, store them natively instead; (b) after
receiving `itemPhotos`/`signature` as base64 from the client, upload each to
S3 first and store the resulting key, not the base64 itself.

### 4.5 `lambda.ts` — wrap Express for Lambda

Replace the placeholder handler with:

```ts
import serverlessHttp from "serverless-http";
import { createApp } from "./_core/app"; // refactor index.ts's Express setup into a factory function
export const handler = serverlessHttp(createApp());
```

(`server/_core/index.ts`'s `startServer()` needs a small refactor to expose
an `createApp(): Express` function that both the Lambda handler and the
local `tsx watch` dev script can use.)

### 4.6 Rewrite `emailService.ts` for SES

Replace nodemailer/SMTP with `@aws-sdk/client-sesv2`'s `SendEmailCommand`
(package already needed elsewhere; add to `backend/package.json`). No SMTP
host/user/password secrets — the Lambda's execution role is granted
`ses:SendEmail`/`ses:SendRawEmail` in `infra/lib/api-stack.ts` instead.

```ts
// sketch — not final code
import { SESv2Client, SendEmailCommand } from "@aws-sdk/client-sesv2";
const ses = new SESv2Client({});

export async function sendSubmissionEmail(to: string, subject: string, pdfBuffer: Buffer) {
  await ses.send(new SendEmailCommand({
    FromEmailAddress: process.env.SES_FROM_ADDRESS,
    Destination: { ToAddresses: [to] },
    Content: { Simple: { /* subject/body + attachment via raw MIME */ } },
  }));
}
```

Requires an SES verified identity for the sending domain
(`epicardz.com` or a subdomain like `mail.epicardz.com`) — since DNS for
`epicardz.com` is on Route 53, `infra/lib/*` can provision the
`EmailIdentity` construct against the existing hosted zone and have CDK
write the DKIM CNAME records automatically; no manual DNS entry needed.

**Manual step only you can do:** SES accounts start in sandbox mode (send
only to verified addresses, low quota). Request production access via an
AWS Support case before relying on this for real submissions — approval is
typically fast but has to be requested from your account, not scripted.

### 4.7 Testing for Phase 2

- Point `db.ts`/`storage.ts` at real (or `dynamodb-local` / a scratch S3
  bucket) resources and run the existing `*.test.ts` files
  (`form.submit.test.ts`, `sellerForm.test.ts`, `email.test.ts`) — these
  already exist from the Manus export and mostly just need their mocks
  updated
- Manually submit all 3 forms locally against a deployed dev DynamoDB/S3
  (from `cdk deploy`) before moving to Phase 3

**Exit criteria:** all three forms submit successfully end-to-end against
real DynamoDB tables and a real S3 bucket, with correct PDFs generated and
emails sent, and no base64 blobs anywhere in DynamoDB items.

---

## 5. Phase 3 — Admin authentication + dashboard

### 5.1 Backend: Cognito JWT verification

Replace `server/_core/sdk.ts` (Manus's custom JWT/OAuth client) and
`server/_core/oauth.ts` with `aws-jwt-verify`:

```ts
import { CognitoJwtVerifier } from "aws-jwt-verify";
const verifier = CognitoJwtVerifier.create({
  userPoolId: process.env.COGNITO_USER_POOL_ID!,
  tokenUse: "access",
  clientId: process.env.COGNITO_CLIENT_ID!,
});
```

Update `server/_core/context.ts` to verify the `Authorization: Bearer <token>`
header (sent by the frontend after Cognito login) instead of reading a
Manus session cookie. Update `server/_core/trpc.ts`'s `adminProcedure`
middleware to require a verified token.

Add real admin-only procedures to `routers.ts`, e.g.:
```
admin.listSubmissions({ formType, cursor? }) → paginated list via the byCreatedAt GSI
admin.getSubmission({ formType, submissionId }) → single item + signed S3 URLs for photos/PDF
```

Note API Gateway's Cognito authorizer (already configured in
`infra/lib/api-stack.ts` on `/api/admin/*`) rejects unauthenticated requests
before they even reach the Lambda — the in-app check is defense in depth,
not the only layer.

### 5.2 Frontend: login + dashboard

- `/admin/login` — Cognito Hosted UI, or a custom form using
  `amazon-cognito-identity-js` / AWS Amplify Auth's `signIn()` (recommend
  Amplify Auth — less boilerplate than raw SRP)
- `/admin/dashboard` — reuse `frontend/src/components/DashboardLayout.tsx`
  (already a working sidebar shell from the Manus export), replace its
  `trpc.auth.me`/`getLoginUrl()` calls with the new Cognito session, add
  submission list/detail views calling the new `admin.*` tRPC procedures
- Store the Cognito access token in memory (React state/context), not
  `localStorage` — reduces XSS token-theft exposure

### 5.3 Creating the first admin account

No signup page exists by design. Create the first admin via AWS CLI once
`Epicardz-Auth` is deployed:

```bash
aws cognito-idp admin-create-user \
  --user-pool-id <UserPoolId from cdk deploy output> \
  --username you@epicardz.com \
  --user-attributes Name=email,Value=you@epicardz.com Name=email_verified,Value=true \
  --temporary-password '<temporary password>'
```

**Exit criteria:** you can log in at `/admin/login`, see a list of
submissions across all 3 forms, and view/download an individual
submission's PDF and photos — and a logged-out visitor gets a 401 from
`/api/admin/*`.

---

## 6. Phase 4 — Wire up and deploy the frontend

- Set `VITE_API_URL` (the deployed API Gateway URL, printed as a CDK
  output) at build time; update `frontend/src/lib/trpc.ts`'s tRPC client
  to use it instead of the dev-proxy relative path
- `npm run build --workspace frontend`
- `cdk deploy Epicardz-Frontend` — the `BucketDeployment` construct
  (already in `infra/lib/frontend-stack.ts`) uploads `frontend/dist` to S3
  and invalidates CloudFront automatically
- Smoke-test on the CloudFront default domain
  (`*.cloudfront.net`) before touching DNS

**Exit criteria:** the full app — public forms and admin dashboard — works
end-to-end on the CloudFront URL.

---

## 7. Phase 5 — Cutover

DNS for `epicardz.com` is on Route 53, so this phase is fully
CDK-automated — no manual DNS entry required from you:

1. Request/validate an ACM certificate for `form.epicardz.com` (must be in
   `us-east-1` for CloudFront regardless of your stack's region) — CDK's
   `DnsValidatedCertificate`/`Certificate` construct against the existing
   hosted zone handles the validation CNAME automatically
2. Add the custom domain to the `Epicardz-Frontend` CloudFront
   distribution + certificate
3. CDK creates the Route 53 ALIAS record for `form.epicardz.com` pointing
   at the CloudFront distribution directly (no manual CNAME step)
4. Monitor for a few days — CloudWatch Logs on the Lambda, DynamoDB
   metrics, S3 access — before decommissioning anything on Manus's side
5. Once confident, cancel/retire the Manus-hosted version

**Exit criteria:** `https://form.epicardz.com` serves the new AWS-hosted
app, and it's been stable for a monitored period.

---

## 8. Running Phase 2+ deploys

Every `cdk deploy` from here on creates or updates real, billed AWS
resources under your account — that's a step only you should trigger:

```bash
cd infra
npx cdk deploy --all         # or target one stack: npx cdk deploy Epicardz-Api
```

No SMTP secrets needed — SES sends via IAM permissions on the Lambda's
execution role. `SES_FROM_ADDRESS` and `ADMIN_EMAIL` are plain (non-secret)
env vars set via `infra/lib/api-stack.ts`'s Lambda `environment` config.
Before Phase 2's exit criteria can pass end-to-end, SES needs to be out of
sandbox mode (see §4.6) — request that early since it has its own lead time.

---

## 9. Rough cost expectations

For a low-to-moderate-volume consignment form (this is not a
high-traffic app):

- DynamoDB (on-demand billing): effectively cents/month at this scale
- S3: storage + request costs, likely a few dollars/month
- Lambda: within or near the AWS free tier for this traffic level
- API Gateway HTTP API: ~$1/million requests, negligible here
- CloudFront: pennies for a low-traffic static site
- Cognito: free for the first 10,000 monthly active users

Total realistic estimate: low single-digit dollars per month, dominated by
S3 storage growth over time (photos/PDFs) rather than compute.

---

## 10. Suggested order of work from here

1. §3.5 infra validation demo — cheap, fast, de-risks the cert/CDN/DNS
   automation before anything else depends on it
2. Phase 2 (backend port) — the biggest single chunk, but self-contained
3. Phase 3 (admin auth) — depends on Phase 2's data layer existing
4. Phase 4 (frontend deploy) — mostly mechanical once 2 and 3 work locally
5. Phase 5 (cutover) — low-risk, mostly waiting and DNS

Recommend doing this in Claude Code against a local clone of the repo now
that Phase 1's scaffold is in place — it's faster to iterate with direct
file access, running tests, and `cdk deploy` against a real dev AWS
environment than continuing through chat.