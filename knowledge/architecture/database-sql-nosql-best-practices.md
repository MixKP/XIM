---
title: "SQL, MySQL, PostgreSQL & MongoDB Best Practices (Schema, Indexes, Transactions & Queries)"
category: architecture
tags:
  [
    architecture,
    sql,
    mysql,
    postgresql,
    mongodb,
    database,
    indexing,
    transactions,
    migrations,
    backend,
  ]
summary: "Comprehensive relational (SQL, MySQL, PostgreSQL) and NoSQL (MongoDB) guide covering parameterized queries, 3NF schema constraints & money/UTC types, composite B-Tree/GIN indexing & EXPLAIN ANALYZE, JOINs/Window Functions/CTEs, keyset pagination, ACID locking, zero-downtime migrations, and MongoDB document modeling."
isCore: false
patterns:
  - patternName: "Parameterized Prepared Queries & Zero String-Concatenated SQL / NoSQL ($where)"
    classification: Database & Query Idiom
    problemSignals:
      [
        "string-concatenated SQL query vulnerable to SQL injection",
        "interpolating user input into LIKE IN or ORDER BY SQL clause",
        "MongoDB $where JavaScript execution or unsanitized operator injection from req.body",
      ]
    whenToUse: "Bind every runtime value as a driver placeholder (`$1`, `?`, `:name`), allowlist dynamic identifiers (`ORDER BY` columns/directions) via an explicit map, and ban MongoDB `$where` and raw unvalidated query objects from HTTP payloads."
    stopRule: 'Never escape SQL strings manually with regexes or `.replace("''", "''''")`—always use parameterized prepared statements.'
  - patternName: "3NF Relational Modeling, Foreign Keys, CHECK Constraints & Exact Money/UTC Types"
    classification: Database & Query Idiom
    problemSignals:
      [
        "storing monetary amounts in FLOAT or DOUBLE columns losing precision",
        "storing comma-separated IDs in a single VARCHAR column violating 1NF",
        "missing foreign keys NOT NULL UNIQUE or CHECK constraints relying only on app code",
        "storing local naive DATETIME instead of UTC TIMESTAMPTZ",
      ]
    whenToUse: "Normalize OLTP tables to 3NF with explicit `PRIMARY KEY` (BIGINT/UUIDv7), `FOREIGN KEY`, `NOT NULL`, `UNIQUE`, and `CHECK` constraints, store money as exact `NUMERIC(19, 4)` or integer minor units (`amount_cents`), and store timestamps in UTC (`TIMESTAMPTZ` in PostgreSQL / `DATETIME(6)` UTC in MySQL)."
    stopRule: "Denormalize read snapshots only after profiling proves join cost, and keep one authoritative normalized write table."
  - patternName: "Composite B-Tree Left-Prefix Indexing, GIN/JSONB Indexes & EXPLAIN ANALYZE Verification"
    classification: Database & Query Idiom
    problemSignals:
      [
        "full table scan on large table missing composite B-Tree index",
        "wrapping indexed column in LOWER() or DATE() preventing index usage",
        "leading wildcard LIKE '%term%' or unindexed PostgreSQL JSONB query",
      ]
    whenToUse: "Order composite B-Tree index columns by equality predicates first, range/sort columns second (leftmost-prefix rule), avoid non-sargable functions on indexed columns (or create an expression index), use GIN indexes for PostgreSQL `JSONB`/full-text search, and verify plans with `EXPLAIN (ANALYZE, BUFFERS)`."
    stopRule: "Do not blindly index every column—each extra index slows `INSERT`/`UPDATE`/`DELETE` and consumes RAM/WAL."
  - patternName: "Explicit ANSI JOINs, Window Functions (OVER / PARTITION BY) & Readable CTEs"
    classification: Database & Query Idiom
    problemSignals:
      [
        "SELECT * fetching unused wide blobs and breaking on schema changes",
        "correlated subquery executing once per outer row instead of JOIN or window function",
        "implicit comma joins or tangled nested subqueries instead of WITH CTE",
      ]
    whenToUse: "Project explicit columns (never `SELECT *` in production), use explicit ANSI `INNER JOIN` / `LEFT JOIN`, replace correlated per-row subqueries with Window Functions (`ROW_NUMBER()`, `RANK()`, `SUM() OVER (PARTITION BY ...)`), and decompose multi-stage analytics cleanly with `WITH` CTEs."
    stopRule: "Avoid materializing huge intermediate CTEs unnecessarily when a single indexed `JOIN` is faster—inspect `EXPLAIN`."
  - patternName: "Keyset (Seek) Cursor Pagination Over High-Offset Scans & N+1 Batch Loading"
    classification: Database & Query Idiom
    problemSignals:
      [
        "slow OFFSET 100000 pagination scanning and discarding thousands of rows",
        "N+1 database query loop fetching child rows one by one per parent record",
        "unbounded SELECT without LIMIT returning entire table into memory",
      ]
    whenToUse: "Enforce an explicit `LIMIT` on every list query, use Keyset/Cursor pagination (`WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT $3`) for deep feeds/APIs, and eliminate N+1 loops with `JOIN`s or single batched `WHERE parent_id = ANY($1)` (`IN (...)`) queries."
    stopRule: "Use `OFFSET` pagination only on small bounded admin tables (`< 1,000` rows) where jump-to-page is explicitly required."
  - patternName: "Short ACID Transactions, Isolation Levels & Row Locking (FOR UPDATE SKIP LOCKED)"
    classification: Database & Query Idiom
    problemSignals:
      [
        "holding database transaction open across external HTTP call exhausting connection pool",
        "race condition lost update on balance or inventory without row lock or optimistic version",
        "job worker queue contending on locked rows instead of FOR UPDATE SKIP LOCKED",
      ]
    whenToUse: "Wrap multi-statement invariants in short `BEGIN ... COMMIT` ACID transactions (never performing remote HTTP calls inside a transaction), prevent lost updates via optimistic version checks or `SELECT ... FOR UPDATE`, and use `FOR UPDATE SKIP LOCKED` for concurrent job queues."
    stopRule: "Do not escalate every query to `SERIALIZABLE` isolation globally when `READ COMMITTED` + targeted row locking or unique idempotency keys suffice."
  - patternName: "Zero-Downtime Expand-Contract Schema Migrations (MySQL & PostgreSQL)"
    classification: Database & Query Idiom
    problemSignals:
      [
        "ALTER TABLE locking production table during live deployment",
        "renaming or dropping column in one step breaking rolling-deploy app instances",
        "building index without CONCURRENTLY blocking writes on PostgreSQL",
      ]
    whenToUse: "Execute breaking schema changes via Expand-Contract (1. add nullable column / backfill / dual-write, 2. switch reads, 3. drop old column in a later release), create PostgreSQL indexes with `CREATE INDEX CONCURRENTLY`, and run migrations with explicit `lock_timeout`."
    stopRule: "Never run unreviewed destructive `DROP COLUMN` or full-table rewrite migrations during peak traffic without a rollback plan."
  - patternName: "MongoDB Document Modeling: Bounded Embedding vs Referencing, Schema Validation & Aggregation"
    classification: Database & Query Idiom
    problemSignals:
      [
        "MongoDB unbounded embedded array growing toward 16MB BSON document limit",
        "replicating relational 10-table joins with slow chained $lookup pipelines in MongoDB",
        "schemaless MongoDB collection accepting corrupted fields without $jsonSchema validation",
      ]
    whenToUse: "Embed bounded 1:few subdocuments that are read/updated together (addresses, line items), reference unbounded 1:many or many:many collections (`events`, `comments`), enforce collection-level `$jsonSchema` validation, index every filter/sort path (`ESR`: Equality -> Sort -> Range), and use `$match` + `$project` early in aggregation pipelines."
    stopRule: "Do not choose MongoDB when your core domain is heavily relational with multi-table ACID joins—PostgreSQL with `JSONB` handles hybrid relational + document workloads cleanly."
---

# SQL, MySQL, PostgreSQL & MongoDB Best Practices

Grounded in the complete SQL, MySQL, PostgreSQL, and MongoDB curriculum. Reliable data layers enforce **parameterized queries, database-level constraints, left-prefix B-Tree/GIN indexes, keyset pagination, short ACID transactions, and bounded document schemas**.

## 1. Parameterized Queries (Zero SQL / NoSQL Injection)

```sql
SELECT id, status, total_cents
FROM orders
WHERE customer_id = $1
  AND created_at >= $2
ORDER BY created_at DESC
LIMIT $3;
```

- Never interpolate user strings into SQL or pass raw `req.body` directly into MongoDB `collection.find(req.body)` (prevents `{ "$ne": null }` operator injection and `$where` JS execution).

## 2. 3NF Schema Design, Constraints & Exact Money / UTC Types

- Enforce data integrity inside the database (`PRIMARY KEY`, `FOREIGN KEY`, `NOT NULL`, `UNIQUE`, `CHECK (total_cents >= 0)`).
- Store currency in integer minor units (`BIGINT`) or `NUMERIC(19, 4)`—never `FLOAT`/`DOUBLE`. Store timestamps in UTC (`TIMESTAMPTZ`).

## 3. Indexing & `EXPLAIN ANALYZE`

- Follow the **Composite B-Tree Left-Prefix Rule** (`(tenant_id, status, created_at)`): place equality columns first, range/sort columns last.
- Keep predicates sargable (`created_at >= '2026-01-01'` instead of `EXTRACT(YEAR FROM created_at) = 2026`).
- In PostgreSQL, use `GIN` indexes for `JSONB` containment (`@>`) and full-text `tsvector` search.

## 4. Explicit `JOIN`s, Window Functions & CTEs

```sql
WITH ranked_orders AS (
  SELECT
    id,
    customer_id,
    total_cents,
    ROW_NUMBER() OVER (PARTITION BY customer_id ORDER BY created_at DESC) AS rn
  FROM orders
)
SELECT id, customer_id, total_cents
FROM ranked_orders
WHERE rn <= 3;
```

## 5. Keyset (Cursor) Pagination & Zero N+1 Queries

- Replace `OFFSET 100000` with Keyset pagination (`WHERE (created_at, id) < ($1, $2) ORDER BY created_at DESC, id DESC LIMIT $3`) for constant-time deep paging.
- Replace per-row child queries in loops with `JOIN`s or a single batched `WHERE order_id = ANY($1)` query.

## 6. Short ACID Transactions & Row Locking

- Keep external network calls **outside** `BEGIN ... COMMIT` blocks.
- Use `SELECT id FROM jobs WHERE status = 'pending' ORDER BY run_at FOR UPDATE SKIP LOCKED LIMIT 10` for contention-free concurrent workers.

## 7. Zero-Downtime Expand-Contract Migrations

1. **Expand:** Add new nullable column or `CREATE INDEX CONCURRENTLY` with `SET lock_timeout = '3s'`.
2. **Migrate:** Backfill in bounded batches and dual-write from application code.
3. **Contract:** Switch reads and drop the deprecated column in a subsequent deploy.

## 8. MongoDB Document Modeling & ESR Indexing

- Embed **bounded** 1:few subdocuments; reference **unbounded** 1:many streams so documents never approach the 16 MB BSON limit.
- Index compound queries in **ESR** order (**E**quality -> **S**ort -> **R**ange), enforce `$jsonSchema` validation, and put `$match` / `$project` at the start of aggregation pipelines.
