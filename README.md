# Epicardz Consignment Form

Buyer / Seller / Fanatics-auction consignment forms for Epicardz, being
migrated off Manus's hosted platform onto AWS infrastructure you own
(DynamoDB, S3, Lambda, Cognito).

## Repo structure

```
/frontend   React 19 + Vite + Tailwind + shadcn/ui + tRPC client + wouter routing
/backend    Express + tRPC server (form validation, PDF generation, email)
/shared     Types and constants shared between frontend and backend
/infra      AWS CDK app (TypeScript) defining all AWS resources
```

Each of `frontend`, `backend`, and `infra` is its own npm workspace with its
own `package.json`. Install everything from the repo root:

```
npm install
```

## Migration status

This is being migrated in phases from a Manus-hosted app (MySQL + Manus's
storage/auth proxy) to a self-hosted AWS stack (DynamoDB + S3 + Cognito +
Lambda). See "Architecture decisions" below for the reasoning.

- [x] **Phase 1 - Scaffold.** Reorganized the Manus export into this
      frontend/backend/infra monorepo. Removed dead Manus-platform-only
      code (unused LLM/maps/image-gen/voice-transcription proxies, unused
      UI components, a duplicate dead server entry point, the Manus
      analytics script tag). Wrote and validated the CDK app - DynamoDB
      tables, an S3 files bucket, a Cognito admin user pool, and an API
      Gateway + Lambda stack all synthesize correctly (`cdk synth`
      confirmed). Frontend and backend both type-check and build.
- [ ] **Phase 2 - Port the backend.** Rewrite `backend/server/db.ts` to
      use DynamoDB instead of MySQL/Drizzle. Rewrite `backend/server/
      storage.ts` to use S3 directly instead of Manus's storage proxy.
      Move item photos and signatures out of inline base64 (currently in
      the MySQL `longtext` columns - **this cannot carry over as-is**,
      DynamoDB caps items at 400KB) into S3 objects, storing only the key
      in DynamoDB. Wrap the Express app for Lambda via `serverless-http`
      in `backend/server/lambda.ts` (currently a placeholder).
- [ ] **Phase 3 - Admin auth + dashboard.** Replace the current
      Manus-OAuth-based `useAuth`/`context.ts`/`sdk.ts` with Cognito
      (already provisioned in `infra/lib/auth-stack.ts`). Build `/admin/
      login` and `/admin/dashboard` pages (there's a reusable sidebar
      shell already in `frontend/src/components/DashboardLayout.tsx`) to
      list and view submissions and their PDFs via signed S3 URLs.
- [ ] **Phase 4 - Wire up and deploy the frontend.** Point the frontend's
      tRPC client at the deployed API Gateway URL, deploy the built app to
      the S3/CloudFront stack.
- [ ] **Phase 5 - Cutover.** End-to-end test all three forms against the
      real AWS stack, then point `form.epicardz.com`'s DNS at CloudFront.

## Architecture decisions

- **Three DynamoDB tables**, one per form type (`BuyerSubmissions`,
  `SellerSubmissions`, `FanaticsSubmissions`), mirroring the original
  MySQL tables. The access pattern here is simple (write on submit, list
  chronologically for the admin dashboard) so a single-table design would
  add complexity without benefit.
- **One Lambda function** runs the whole Express/tRPC app via
  `serverless-http`, rather than splitting each route into its own
  Lambda. This keeps almost all existing route/validation logic
  unchanged - only the internals of `db.ts` and `storage.ts` need to
  change.
- **Cognito for admin auth only.** The public consignment forms stay
  unauthenticated. No self sign-up - admin accounts are created
  explicitly, not through a public signup flow.
- **PDF generation (`pdfkit`) and email (`nodemailer`/SMTP) already had
  zero Manus lock-in** and carry over unchanged.

## Known caveats right now (pre-Phase 2/3)

- `backend/server/storage.ts` still calls Manus's storage proxy
  (`BUILT_IN_FORGE_API_URL`/`BUILT_IN_FORGE_API_KEY`) - form submissions
  won't actually persist files anywhere until Phase 2 rewires this to S3.
- `backend/server/db.ts` still targets MySQL via Drizzle
  (`DATABASE_URL`) - Phase 2 replaces this with the AWS SDK v3 DynamoDB
  client against the tables defined in `infra/lib/data-stack.ts`.
- Admin login (`useAuth`, `/api/oauth/callback`) still depends on Manus's
  OAuth server - it will keep working only as long as that stays
  reachable, until Phase 3 replaces it with Cognito.
- `backend/server/_core/systemRouter.ts`'s `notifyOwner` endpoint still
  calls a Manus notification API. Nothing in the app currently calls it
  (it was already disconnected per the original `todo.md`), so it's
  inert rather than broken - safe to delete whenever convenient.

## Running locally

```bash
# Terminal 1 - backend API (needs DATABASE_URL, SMTP_*, etc. - see backend/server/_core/env.ts)
npm run dev --workspace backend

# Terminal 2 - frontend (proxies /api to the backend above, see frontend/vite.config.ts)
npm run dev --workspace frontend
```

## Deploying the infrastructure

The CDK app is written and validated (`cdk synth` succeeds for all 5
stacks), but has **not been deployed** - that requires your AWS
credentials, which you'll run yourself:

```bash
cd infra
npm install
npx cdk bootstrap   # one-time per AWS account/region
npx cdk deploy --all
```

This will create real, billed AWS resources. Review `infra/lib/*.ts`
first if you want to change table names, regions, or removal policies
(tables and buckets default to `RETAIN` on stack deletion, so a
`cdk destroy` won't silently wipe submission data).
