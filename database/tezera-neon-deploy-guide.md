# Tezera: connect the deployed API to Neon

**Version 1, 28 November 2026.** For the Tezera team. Written in the style of ASD-STE100 (Simplified Technical English): short sentences, one idea in each sentence, one action in each step.

> **Completed on 30 November 2026.** This is a record. For the current state, read `tezera-dev-database-report.md`. Changes during the work: the stored address uses `connect_timeout=30`, and the Lambda time limit is 29 seconds.

**Decision.** The team uses Neon for the hosted PostgreSQL database.

Items marked **(not verified)** were not checked on the real service.

## 1. Terms

| Term | Meaning |
| --- | --- |
| Lambda | The AWS service that runs the API |
| Parameter Store | The AWS store for settings and secrets |
| Migration | A file that creates or changes database tables |
| Pooled address | A database address that shares connections. The API uses it |
| Direct address | A database address without sharing. Migrations use it |
| Bundle | The package of files that AWS runs |

## 2. What is done

All changes are in the code repo on the branch `feature/portal-real-session`. Nothing is pushed or deployed.

### 2.1 Committed (two commits, not pushed)

| Commit | Change |
| --- | --- |
| `67163de` | Request validation is on (`configureApp()`). The bundle includes the validation packages |
| `267e70a` | `pnpm test` runs again |

### 2.2 Not committed

| File | Change |
| --- | --- |
| `infra/lib/api-stack.ts` | Gives the `dev` API its two Cognito IDs. Gives each API the name of its database parameter. Lets the API read only that parameter. Runs the Prisma copy script |
| `apps/api/src/parameter-store.ts` (new) | Reads the database address from Parameter Store when the API starts |
| `apps/api/src/parameter-store.spec.ts` (new) | Three tests for this code |
| `apps/api/src/lambda.ts` | Reads the address before it starts the API |
| `infra/scripts/copy-prisma.js` (new) | Puts the Prisma engine and `schema.prisma` into the bundle |
| `apps/api/prisma/schema.prisma` | Adds `directUrl` for migrations |
| `apps/api/.env.example` | Adds `DIRECT_URL` |
| `apps/api/package.json`, `pnpm-lock.yaml` | Adds the package `@aws-sdk/client-ssm` |

### 2.3 Tests

- Lint, type check, build and 4 tests passed.
- The test build (`cdk synth`) for `dev` passed. It contains the Prisma engine and `schema.prisma`.
- The bundle ran in a local copy of the ARM Lambda. It used the local Docker database. `GET /health/db` returned `ok`.
- **Not tested:** Parameter Store, the AWS permission, Neon, the real Lambda, and `GET /me` in the bundle.

## 3. What you must do

Do the steps in this order. Do steps 3.1 to 3.6 before you merge the pull request.

> **WARNING.** A database address contains a password. Do not put it in Git, in chat, or in a file that Git tracks.

> **WARNING.** On Neon, use only `prisma migrate deploy`. Do not use `prisma migrate dev` or `prisma migrate reset`. They can delete data.

### 3.1 Update your computer

1. Open `apps/api/.env`.
2. Add a line `DIRECT_URL=`.
3. Give it the same value as `DATABASE_URL`.

Without this line, Prisma migration commands fail on your computer. Each team member must do this after the merge.

### 3.2 Create the Neon database

1. Create a Neon account with a team email address.
2. Create a project.
3. Select PostgreSQL 16.
4. Select the region **Singapore** (`ap-southeast-1`). Neon showed no Mumbai region in a web search **(not verified)**. You cannot change the region later.
5. Name the database `tezera_dev`.
6. Ask a lawyer whether the PDPA permits the data to stay in Singapore.

### 3.3 Copy the two addresses

1. In the Neon dashboard, open **Connect**.
2. Copy the address with connection pooling **off**. This is the **direct address**.
3. Copy the address with connection pooling **on**. This is the **pooled address**. Its host name contains `-pooler`.

### 3.4 Create the tables

Run these commands in PowerShell, from the repo root. `Read-Host` asks for the address, so the password does not stay in your command history.

```powershell
cd apps\api
$env:DIRECT_URL = Read-Host "Direct address"
$env:DATABASE_URL = $env:DIRECT_URL
pnpm exec prisma migrate deploy
Remove-Item Env:DIRECT_URL, Env:DATABASE_URL
cd ..\..
```

Before you read the result as correct, make sure that the output shows a `neon.tech` host and not `localhost`.

### 3.5 Create the database user for the API

The API must not use the owner account. Open the Neon **SQL Editor**, select `tezera_dev`, and run this **(not verified)**. Replace the password with a long random one. Do not use the characters `@ : / ? #`.

```sql
CREATE ROLE tezera_app LOGIN PASSWORD 'replace-with-a-long-random-password';
GRANT USAGE ON SCHEMA public TO tezera_app;
GRANT SELECT, INSERT, UPDATE, DELETE ON ALL TABLES IN SCHEMA public TO tezera_app;
ALTER DEFAULT PRIVILEGES IN SCHEMA public
  GRANT SELECT, INSERT, UPDATE, DELETE ON TABLES TO tezera_app;
```

Then make the API address:

1. Take the pooled address.
2. Replace the user name and password with `tezera_app` and its password.
3. Make sure that the end of the address contains `sslmode=require`.
4. Add `&pgbouncer=true&connection_limit=1&connect_timeout=15` **(not verified)**.

### 3.6 Put the address in Parameter Store

1. Get a new MFA session (auth setup plan, section 4.3).
2. Run these commands. They write to the team AWS account.

```powershell
$u = Read-Host "Pooled address for tezera_app"
aws ssm put-parameter --name /tezera/dev/database-url --type SecureString --value $u --profile tezera --region ap-south-1
Remove-Variable u
```

You do not need parameters for the Cognito IDs. They are in `api-stack.ts`.

### 3.7 Check the deployment settings

1. On GitHub, open the repo `Tezera-LK/tezera`.
2. Open **Settings**, **Secrets and variables**, **Actions**, **Variables**.
3. Make sure that `AWS_DEPLOY_ROLE_ARN` exists. Without it, GitHub does not deploy the API.
4. In AWS Amplify, open the app and its environment variables.
5. Make sure that `API_URL` for the `dev` branch is the address of the `TezeraApi-dev` API. The website sends `/api` requests there.

On 28 November, `https://dev.tezera.lk/api/health` returned error 500. This is expected while the old API cannot start. The cause was not confirmed.

### 3.8 Commit, push, and open a pull request

1. Create a new branch. The old branch was already merged.
2. Commit the changes. Make sure that `.env` is not in the list.
3. Push the branch.
4. Open a pull request into `dev`.
5. Wait for the checks to pass. Then merge. The merge starts the deployment.

```powershell
git switch -c feature/api-deploy
git status
git add apps/api infra pnpm-lock.yaml
git commit -m "feat(api): connect the deployed API to its database"
git push -u origin feature/api-deploy
```

The new branch also contains the two commits from section 2.1.

### 3.9 Test the deployed API

1. In GitHub **Actions**, open the **Deploy API** run. Make sure that it passed.
2. Open `https://dev.tezera.lk/api/health`. It must show `ok`.
3. Open `https://dev.tezera.lk/api/health/db`. It must show `ok`.
4. Sign in on `dev.tezera.lk`.
5. In Neon, run `select email, phone, role, status from users;`. A row for your account must show.

## 4. If a test fails

Read the log of the `TezeraApi-dev` Lambda in AWS CloudWatch.

| Log or result | Probable cause |
| --- | --- |
| `ParameterNotFound` | Step 3.6 was not done, or the name is different |
| `AccessDeniedException` | The Lambda cannot read or decrypt the parameter **(not verified)** |
| `Authentication failed` | Wrong user name or password in the address |
| `permission denied for table users` | The `GRANT` lines in step 3.5 did not run |
| `Task timed out` | The first start is longer than 10 seconds. Increase `timeout` in `api-stack.ts` |
| Sign-in gives 401 | The Cognito IDs in `api-stack.ts` are not those of the `dev` user pool |

## 5. Later

- The deployment does not run migrations. Run step 3.4 each time a new migration is merged, before the merge reaches `dev`, or add this step to `deploy-api.yml`.
- The `main` stage has no Cognito IDs and no database parameter. Its API will not start. Add both before you merge `dev` into `main`.
- If Amplify makes a new `dev` user pool, change the two IDs in `api-stack.ts`.
