# Tezera: database status and work list

**Version 2, 30 November 2026.** For the Tezera team. Written in the style of ASD-STE100 (Simplified Technical English): short sentences, one idea in each sentence, one term for each thing.

**Source of the facts.** The code repo `Tezera-LK/tezera`, branch `dev`, after pull request #34 (30 November 2026). The deployed `dev` API was tested on that day. Also PRD version 7, the work items page and the other files in `database/`.

Items marked **(proposed)** are not agreed. The team must confirm them.
Items marked **(not verified)** were not checked.

## 1. Summary

| Area | State |
| --- | --- |
| Local PostgreSQL (Docker) | Done |
| Prisma setup | Done |
| Tables | 1 table: `users` |
| API access to the database | `GET /me` and `GET /health/db` |
| Hosted database, `dev` | Done. Neon, Singapore |
| Deployed `dev` API reaches the database | Yes |
| Production database | Not done. Amazon RDS for PostgreSQL is chosen |
| DynamoDB | Not done |
| Database code on `main` | No. It is only on `dev` |

## 2. The design

| Part | Choice |
| --- | --- |
| Main database | PostgreSQL 16 |
| Schema tool | Prisma 6 (the code uses 6.19) |
| Second database | Amazon DynamoDB (planned, not built) |
| Files | Amazon S3. The database keeps only the link (planned, not built) |
| Passwords and sign-in codes | Amazon Cognito. The database does not keep them |
| Access | Only the NestJS API reads and writes the databases |
| AWS region | `ap-south-1` |

### 2.1 Which database to use

| Data | Database |
| --- | --- |
| Chat messages (all types) | DynamoDB |
| Feed posts, likes, comments, shares | DynamoDB |
| WebSocket connection IDs | DynamoDB |
| Accounts, verification, events, bookings, stalls, money records | PostgreSQL |
| Reviews, rank scores, venue maps, search | PostgreSQL |
| All other data | PostgreSQL |

DynamoDB has no foreign keys to PostgreSQL. A DynamoDB item keeps the PostgreSQL `users.id` as a string.

## 3. What is done

### 3.1 Local database

- File: `apps/api/docker-compose.yml`.
- Image: `postgres:16`. Container: `tezera-db`.
- Address: `127.0.0.1:5433`. Only your computer can connect.
- Data volume: `tezera_pgdata`.
- The container has a health check.
- `apps/api/.env.example` has the settings. Git ignores `.env`.

### 3.2 Prisma

- Schema file: `apps/api/prisma/schema.prisma`.
- Engine targets: `native` and `linux-arm64-openssl-3.0.x` (for Lambda).
- `pnpm install` makes the Prisma client (`postinstall`).
- `PrismaModule` is global. `PrismaService` connects when the API starts.
- Migration: `20261118201220_create_users`.

### 3.3 The `users` table

| Column | Type | Rule |
| --- | --- | --- |
| `id` | `uuid` | Primary key. The database makes it |
| `cognito_sub` | `text` | Not null. Unique |
| `email` | `text` | Unique. Can be empty. Lower case only |
| `phone` | `varchar(20)` | Unique. Can be empty |
| `role` | `user_role` | Not null. `attendee`, `organiser`, `vendor`, `freelancer`, `admin` |
| `status` | `user_status` | Not null. `pending`, `active`, `suspended`, `banned`. Default `active` |
| `created_at` | `timestamptz` | Not null. Default: the time of creation |
| `updated_at` | `timestamptz` | Not null. Prisma sets it |

Two `CHECK` rules were added to the SQL by hand:

- `users_contact_present`: the row has an email or a phone number.
- `users_email_lower`: the email is lower case.

### 3.4 How the API uses the table

1. The app signs the user in with Cognito.
2. The app sends the access token to the API.
3. `AuthGuard` checks the token.
4. `AuthGuard` finds the row by `cognito_sub`.
5. If there is no row, the guard gets the verified email or phone from Cognito. Then it makes the row.
6. If the Cognito group changed, the guard updates `role`.
7. If `status` is not `active`, the API refuses the request (403 `ACCOUNT_NOT_ACTIVE`).

The web app calls `/me` after each log in. This is the only web call to the API. All other portal data is sample data in memory.

### 3.5 Checks and deployment code

- `ci.yml` runs lint, typecheck, build and CDK synth. It does not run tests. `pnpm test` runs on a computer (4 tests).
- `deploy-api.yml` deploys the API on a push to `dev` or `main`. It is skipped until the repo variable `AWS_DEPLOY_ROLE_ARN` is set. It runs no database migration.

### 3.6 Test results (19 November 2026)

- `GET /health/db` returned `ok` on a local computer.
- `GET /me` made a `users` row.
- A web log in made a `users` row.
- Tests 1, 2 and 4 to 8 of the auth setup plan (section 11) are not recorded as run.

### 3.7 Hosted `dev` database (30 November 2026)

- Neon project, Singapore, database `tezera_dev`. The `users` migration is applied.
- The API signs in as `tezera_app`. This user can read and change rows. It cannot change tables.
- The pooled address is in Parameter Store: `/tezera/dev/database-url`.
- The Lambda time limit is 29 seconds.
- `/health`, `/health/db` and a web sign-in worked on `dev.tezera.lk`.

### 3.8 Documents

| File | Use |
| --- | --- |
| `database/tezera-table-howto.md` | Make a new table, step by step |
| `database/tezera-table-creation-plan.md` | Rules, database choice, DynamoDB steps, review checklist |
| `database/tezera-dev-database-report.md` | What was done for `dev`, and what each teammate does |
| `database/tezera-neon-deploy-guide.md` | The steps used to connect Neon (28 November, now done) |
| `database/tezera-auth-setup-plan.md` | Full setup of the database and sign-in. Host options |

## 4. Problems now

### 4.1 Production is not ready

1. There is no RDS database.
2. The `main` stage has no Cognito IDs and no `/tezera/main/database-url`. Its API cannot start.
3. The Amplify setting `API_URL` is for the whole app. Thus `main` points to the `dev` API.
4. The deployment does not run migrations.

Do not merge `dev` into `main` until items 1 to 3 are done.

### 4.2 Code problems

| # | Problem | Result |
| --- | --- | --- |
| 3 | No tests for `/me` or `/health/db`. The old test does not give `PrismaService` | Database errors can go unseen |
| 4 | The guard copies email and phone only when it makes the row | A later change in Cognito does not reach the table |
| 5 | The email or phone of an old row can block a new Cognito user | The new user gets 403 `PROFILE_FAILED` each time. Found by reading the code **(not verified by a test)** |
| 6 | A user can be in several Cognito groups, but the table keeps one role | The highest role wins: `admin`, `organiser`, `vendor`, `freelancer`, `attendee` |

## 5. Database hosting (decided)

| Stage | Where the database runs |
| --- | --- |
| Your computer | PostgreSQL 16 in Docker |
| `dev` | Neon, Singapore. Neon has no Mumbai region |
| `main` | Amazon RDS for PostgreSQL (not set up) |

A private RDS database needs the Lambda in a VPC. The Lambda also needs a way to reach Cognito. See `tezera-auth-setup-plan.md`, section 9.

## 6. What you must do

Do the steps in this order. Section 5 tells you how to host. Work item IDs are from `research/tezera-work-items.html`.

### 6.1 Prepare production

> **WARNING.** On a hosted database, use only `prisma migrate deploy`. Other migration commands can delete data.

1. Create the RDS database and its network access (EN-17-T3).
2. Add `/tezera/main/database-url` and the `main` Cognito IDs.
3. Give the `main` branch its own `API_URL` in Amplify.
4. Add a migration step to `deploy-api.yml` (EN-02-T9) **(proposed)**.

### 6.2 Complete the base

1. Run `pnpm test` in CI. Add a test database in Docker (EN-01-T4).
2. Decide how to correct problems 4 and 5 in section 4.2.
3. Make the data design document in the code repo (EN-03-T2). List each table, its owner, its database and its PRD IDs.
4. Write the schema rules (EN-03-T4).
5. Add `prisma/seed.ts` with fake data only (EN-03-T3).
6. Name the person who approves each migration.

### 6.3 Make the PostgreSQL tables

Only `users` exists. The table names below are **(proposed)**. The columns are not designed. Make them in this order, because later tables link to earlier tables.

| Order | Tables (proposed) | PRD IDs | Work items |
| --- | --- | --- | --- |
| 1 | `organiser_profiles`, `provider_profiles`, `consumer_profiles`, `districts`, `categories`, `portfolio_items` | AC-02 to AC-06 | EN-03-T1 |
| 2 | `verification_documents`, `blocks`, `reports`, `audit_log` | AC-07 to AC-09, AD-01, AD-02, AD-06 | |
| 3 | `events`, `event_changes`, `event_lineup`, `follows`, `event_marks` (Going, Interested) | EV-01, EV-02, EV-04, EV-06, EV-08 to EV-10 | PG-05-T1 |
| 4 | `availability`, `booking_requests`, `quotes`, `job_posts`, `applications`, `bookings`, `instalments` | HR-01 to HR-09, HR-15, HR-16 | US-O07-T1 |
| 5 | `stall_slots`, `stalls`, `stall_items` | HR-10 to HR-13, VM-10 | |
| 6 | `reviews`, `review_replies`; `rank_score` and badge on profiles | RV-01 to RV-10 | PG-09-T1 |
| 7 | `map_versions` (map as `jsonb`), `saved_venue_maps` | VM-01 to VM-03, VM-08, VM-16 to VM-21 | US-O17-T3 |
| 8 | `payment_accounts`, `payments`, `receipts` (sandbox only) | HR-14, HR-17 to HR-20 | EN-18-T3 |
| 9 | `communities`, `threads`, `comments`, `votes`, `friendships`, `conversations`, `event_questions` | CM-01 to CM-06, MS-01 to MS-03, MS-06 | PG-14-T1 |
| 10 | `notifications`, `notification_settings`, `daily_totals` | MS-07, MS-08, OD-04 | EN-09-T1, US-O13-T4 |

The database for community threads is not clear in the plans. The creation plan puts attendee community chats in DynamoDB. Threads (CM-03) are in this list as PostgreSQL **(proposed)**.

Do not make ticket tables (TK-01 to TK-11). Ticketing is after the ATP release.

For each new table:

1. Follow `database/tezera-table-howto.md`.
2. Use `id`, `created_at` and `updated_at`.
3. Keep money in cents or `numeric(12,2)`. Never use `float`.
4. Put the rules (`UNIQUE`, `CHECK`, foreign key) in the database.
5. Add an index only for a known query.
6. Write who can read the data, and how it is deleted (PDPA).
7. Change the table only with a migration.

### 6.4 Search

1. Add `tsvector` columns with GIN indexes to event titles, organiser names and provider names (EN-12-T1).
2. Add `pg_trgm` indexes for spelling mistakes.
3. Add indexes for category, district and date.

### 6.5 DynamoDB

1. Write each read before you design the keys.
2. Make the tables in CDK (EN-03-T7). Do not make them in the AWS console.
3. Use the `users.id` string in each item.
4. Set a time to live for connection IDs.
5. Add DynamoDB Streams for chat messages (PG-14-T2, EN-11-T4).

| Use | Partition key (proposed) | Sort key (proposed) |
| --- | --- | --- |
| Chat messages | `CHAT#<chatId>` | `MSG#<timestamp>#<messageId>` |
| Chat list of a user | `USER#<userId>` | `CHAT#<lastMessageTime>` |
| Feed of an organiser | `ORG#<organiserId>` | `POST#<createdAt>` |
| Event or community chat | `ROOM#<roomId>` | `MSG#<timestamp>#<messageId>` |
| WebSocket connections | Not designed | Not designed |
| Likes and comments | Not designed | Not designed |

### 6.6 Connect the portal

Replace the sample data stores in `apps/web/src/lib/data/` with API calls, one module at a time (EN-06-T4). Each module needs its tables and API routes first.

### 6.7 Privacy and operation

1. Write the account deletion step (EN-13-T1). It must cover PostgreSQL, DynamoDB, S3 and Cognito.
2. Write the data export step (EN-13-T1).
3. Make the data list, the privacy notice and the breach plan (EN-13-T3). The PDPA gives 72 hours to report a breach (PRD).
4. Keep verification documents private. Only admins can read them.
5. Set and test backups and restore **(proposed)**.
6. Mask personal data before you copy it to a test database.

> **CAUTION.** The PRD says that the PDPA duties start on 1 January 2027. The official gazette was not opened. Confirm the date with a lawyer.

## 7. Decisions the team must make

1. Which region and account owner for the RDS database?
2. Delete or anonymise a user's data?
3. Do reviews, rank scores and leaderboards stay in PostgreSQL?
4. Do community threads go to PostgreSQL or DynamoDB?
5. Can one email or phone number have accounts for different roles? The `users` table now permits one account only.
6. Keep the `users.role` copy, or use only the Cognito group?
7. Who approves migrations?
8. When do you upgrade from Prisma 6?

## 8. Done when

- [x] Local PostgreSQL runs.
- [x] The `users` migration is on `dev`.
- [x] `GET /me` makes a row on a local computer.
- [x] A hosted `dev` database exists.
- [x] The deployed `GET /health/db` and `GET /me` work.
- [ ] CI runs database tests.
- [ ] The data design document exists.
- [ ] Seed data exists.
- [ ] The ATP tables are made.
- [ ] The DynamoDB tables are made.
- [ ] Account deletion and export work.
- [ ] Backup restore is tested.
- [ ] The database code is on `main`.
