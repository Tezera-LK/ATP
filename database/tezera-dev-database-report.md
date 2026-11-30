# Tezera: the `dev` database is live

**30 November 2026.** From Yevan, for the Tezera team. Written in the style of ASD-STE100 (Simplified Technical English): short sentences and one idea in each sentence.

## 1. Summary

- The `dev` site now has a working API and a hosted database.
- You can sign in on `dev.tezera.lk`. The first sign-in makes your row in the database.
- **You must do one thing on your computer. See section 4.**

## 2. How it works now

```
dev.tezera.lk  ->  API on AWS Lambda (Mumbai)  ->  Neon PostgreSQL (Singapore)
                        |
                        v
              Cognito (checks your sign-in)
```

| Stage | Database |
| --- | --- |
| Your computer | PostgreSQL 16 in Docker |
| `dev` | Neon (hosted PostgreSQL), Singapore |
| Production (`main`) | Amazon RDS for PostgreSQL. **Not set up yet** |

Neon has no Mumbai region. Thus the `dev` database is in Singapore.

## 3. What I did

### 3.1 Code (merged into `dev`, pull request #34)

| Change | Reason |
| --- | --- |
| Request validation is on (`configureApp()`) | The API now refuses request bodies that are not valid |
| `pnpm test` runs again | It stopped with the error `TS5011` |
| The `dev` API receives its two Cognito IDs | Without them, the API could not start |
| The API reads the database address from AWS Parameter Store | The password is not in Git |
| The Lambda package includes the Prisma engine and `schema.prisma` | Without them, the API could not use the database |
| `schema.prisma` has `directUrl`, and `.env.example` has `DIRECT_URL` | Migrations need a direct connection |
| The Lambda time limit is 29 seconds, not 10 | A sleeping Neon database can answer slowly |

### 3.2 Services

1. I made the Neon database `tezera_dev`.
2. I applied the `users` table migration to it.
3. I made the database user `tezera_app`. It can read and change data. It cannot change tables. The API uses it.
4. I saved the database address in Parameter Store as `/tezera/dev/database-url` (encrypted).
5. I merged the pull request. GitHub deployed the API.

I opened pull request #33 to `main` by mistake. I closed it. It was not merged.

### 3.3 Tests (30 November)

| Test on `dev.tezera.lk` | Result |
| --- | --- |
| `/api/health` | `ok` |
| `/api/health/db` | `ok` |
| `/api/me` without sign-in | 401 (correct) |
| Sign in, then read the `users` table in Neon | The row shows |

## 4. What you must do

Do these steps if you want to run the API or the database on your computer. Git does not contain the `.env` file. Each person makes their own.

**Before you start:** install Node.js 24 and Docker Desktop, then start Docker Desktop.

1. Get the new code and the packages, from the repo root:

```powershell
git switch dev
git pull
pnpm install
```

2. Make your `.env` file. **If you already have one, do not run this command.** Only add the `DIRECT_URL` line to your file.

```powershell
cd apps\api
Copy-Item .env.example .env
```

3. Open `apps/api/.env`. Make a database password of your own (letters and numbers only). Replace `change-me` with it in **three** places: `POSTGRES_PASSWORD`, `DATABASE_URL` and `DIRECT_URL`.
4. Fill `COGNITO_USER_POOL_ID` and `COGNITO_CLIENT_ID`. The API does not start without them. Take `user_pool_id` and `user_pool_client_id` from the same `amplify_outputs.json` that your web app uses (`apps/web/amplify_outputs.json`). If you do not have this file, ask Yevan for the `dev` file.
5. Start the database and create the tables, in `apps\api`:

```powershell
docker compose up -d
pnpm exec prisma migrate dev
```

6. Start the API. Then open `http://localhost:4000/health/db`. It must show `ok`.

```powershell
pnpm dev
```

`prisma migrate dev` is for your own computer only. Never use it on Neon.

You do not need access to Neon for daily work. If you only change the website, you do not need these steps.

## 5. Rules

- Do not put passwords or database addresses in Git or in chat.
- Do not create or change tables in Neon by hand. Use a Prisma migration.
- **The deployment does not run migrations.** If your pull request has a new migration, tell me before you merge it. The migration must run on Neon first.
- On Neon, use only `prisma migrate deploy`. Other migration commands can delete data.
- **Do not merge `dev` into `main` yet.** See section 6.

## 6. Not done yet

| Item | Why it matters |
| --- | --- |
| Production database (RDS) and `main` settings | The `main` API cannot start without them |
| A separate `API_URL` for `main` in Amplify | Now the setting for the whole app points to the `dev` API |
| Migrations in the GitHub deployment | Now a person must run them |
| Tests in GitHub CI | CI does not run `pnpm test` |
| Other tables (profiles, events, bookings and more) | Only `users` exists |
| Website pages that use the API | Most pages still show sample data |
| Admin account | The Cognito `admin` group has no members |

## 7. Next steps (proposed)

1. Add migrations and tests to GitHub.
2. Agree the columns for the profile tables (PRD rows AC-02 to AC-06).
3. Connect the website to the API, one part at a time.
4. Set up RDS before production.
