---
title: "PostgreSQL Best Practices (PostgreSQL 16/17+)"
category: architecture
tags: [postgresql, postgres, pg, psql, pgadmin, sql, ddl, dml, indexes, jsonb, mvcc, rls, pgbouncer]
summary: "Production PostgreSQL 16/17+ playbook covering the complete SQL/DDL/DML syllabus (IDENTITY, TEXT, TIMESTAMPTZ, NUMERIC, ON CONFLICT RETURNING, ILIKE/pg_trgm, DISTINCT ON, FILTER aggregates, LATERAL/NOT EXISTS, B-Tree/GIN/GiST/BRIN indexes, lock-safe CONCURRENTLY/NOT VALID DDL, MVCC autovacuum, PgBouncer, RLS, and psql/pg_stat_statements operations)."
isCore: false
patterns:
  - patternName: "Modern PostgreSQL Types: GENERATED ALWAYS AS IDENTITY, TEXT, TIMESTAMPTZ, NUMERIC & UUID"
    classification: "PostgreSQL Idiom"
    problemSignals:
      - "PostgreSQL SERIAL or BIGSERIAL auto-increment sequence permission issues"
      - "storing monetary amounts in PostgreSQL FLOAT REAL DOUBLE PRECISION or deprecated MONEY type"
      - "PostgreSQL TIMESTAMP WITHOUT TIME ZONE DST drift or VARCHAR(255) arbitrary length caps"
      - "PostgreSQL CREATE TABLE missing NOT NULL FOREIGN KEY or CHECK constraints"
    whenToUse: "Use BIGINT GENERATED ALWAYS AS IDENTITY (or native UUID / UUIDv7) for primary keys, TEXT (with explicit CHECK length limits when required) instead of CHAR(n)/VARCHAR(255), TIMESTAMPTZ for all timestamps, and NUMERIC(19, 4) or BIGINT minor units for money."
    stopRule: "Never use legacy SERIAL/BIGSERIAL, FLOAT/MONEY for currency, or TIMESTAMP WITHOUT TIME ZONE for UTC instants on new PostgreSQL tables."
  - patternName: "Atomic DML: Multi-Row INSERT, ON CONFLICT Upserts & RETURNING Clauses"
    classification: "PostgreSQL Idiom"
    problemSignals:
      - "manual SELECT then INSERT or UPDATE check-then-act race condition in PostgreSQL"
      - "row-by-row INSERT loop in PostgreSQL instead of multi-row VALUES or UNNEST batching"
      - "PostgreSQL INSERT UPDATE DELETE followed by extra SELECT round-trip to read generated ID"
      - "PostgreSQL UPDATE or DELETE missing WHERE clause or using unsafe TRUNCATE CASCADE"
    whenToUse: "Use multi-row INSERT VALUES or UNNEST($1::text[], ...) for bulk writes, INSERT ... ON CONFLICT (...) DO UPDATE/DO NOTHING for atomic idempotent upserts, and RETURNING id, updated_at to fetch mutated columns in one round-trip."
    stopRule: "Never implement idempotent writes with application-level check-then-insert loops or run DELETE/UPDATE without a scoped WHERE predicate and transaction boundary."
  - patternName: "PostgreSQL Filtering: Half-Open Timestamps, = ANY($1) Arrays, pg_trgm ILIKE & DISTINCT ON"
    classification: "PostgreSQL Idiom"
    problemSignals:
      - "PostgreSQL BETWEEN on TIMESTAMPTZ losing midnight boundary rows or double-counting endpoints"
      - "PostgreSQL leading wildcard LIKE or ILIKE '%term%' triggering sequential table scan"
      - "dynamic IN ($1, $2, ...) placeholder explosion instead of PostgreSQL = ANY($1)"
      - "PostgreSQL slow deep OFFSET pagination or correlated subquery instead of DISTINCT ON"
    whenToUse: "Filter timestamp ranges with half-open >= start AND < end, bind array lists with = ANY($1::bigint[]), accelerate leading-wildcard ILIKE with pg_trgm GIN/GiST indexes, use DISTINCT ON (key) ORDER BY key, created_at DESC for latest-per-group queries, and prefer keyset pagination over deep OFFSET."
    stopRule: "Never use BETWEEN for timestamp intervals, unindexed leading-wildcard ILIKE on large tables, or deep OFFSET pagination on hot feeds."
  - patternName: "PostgreSQL Aggregates: FILTER (WHERE ...), COALESCE/NULLIF, GROUP BY/HAVING & CASE"
    classification: "PostgreSQL Idiom"
    problemSignals:
      - "PostgreSQL division by zero runtime error without NULLIF(denominator, 0)"
      - "verbose SUM(CASE WHEN ... THEN 1 ELSE 0 END) instead of PostgreSQL FILTER (WHERE ...)"
      - "filtering non-aggregated columns in HAVING instead of WHERE before GROUP BY"
      - "PostgreSQL COUNT(*) vs COUNT(column) NULL semantics bug or unguarded NULL in CASE"
    whenToUse: "Filter raw rows in WHERE before GROUP BY, reserve HAVING for aggregate predicates, compute conditional aggregates with COUNT(*) FILTER (WHERE status = 'paid'), guard division with NULLIF(denom, 0), and normalize NULL outputs with COALESCE."
    stopRule: "Never put row-level predicates in HAVING when they belong in WHERE, and never divide by an unguarded column without NULLIF."
  - patternName: "Joins, LATERAL Top-N, UNION ALL & NOT EXISTS Over NULL-Broken NOT IN"
    classification: "PostgreSQL Idiom"
    problemSignals:
      - "PostgreSQL NOT IN subquery returning zero rows because subquery contains a NULL value"
      - "PostgreSQL correlated subquery per outer row or window-ranking entire table for top-N per group"
      - "using UNION instead of UNION ALL causing unnecessary sort/hash deduplication"
      - "PostgreSQL LEFT JOIN turned into INNER JOIN by filtering right-table column in WHERE"
    whenToUse: "Use NOT EXISTS (or LEFT JOIN ... IS NULL) instead of NOT IN on nullable columns, CROSS/LEFT JOIN LATERAL (... LIMIT N) for indexed top-N per group, UNION ALL when duplicates are impossible or desired, and keep LEFT JOIN right-table predicates inside the ON clause."
    stopRule: "Never write NOT IN (SELECT nullable_col FROM ...) in PostgreSQL, and never use UNION when UNION ALL is semantically equivalent."
  - patternName: "PostgreSQL Index Families (B-Tree INCLUDE/Partial, GIN JSONB/tsvector, GiST Exclusion & BRIN)"
    classification: "PostgreSQL Idiom"
    problemSignals:
      - "missing index on PostgreSQL FOREIGN KEY child column causing slow parent DELETE or joins"
      - "PostgreSQL JSONB @> containment or full-text to_tsvector query doing sequential scan"
      - "PostgreSQL overlapping date or booking ranges enforced only in app code instead of GiST EXCLUDE"
      - "huge B-Tree index bloat on append-only PostgreSQL event or log table instead of BRIN"
    whenToUse: "Use B-Tree (with partial WHERE predicates and INCLUDE covering columns) for OLTP equality/range queries and foreign keys, GIN (jsonb_path_ops or tsvector) for JSONB/array/full-text search, GiST EXCLUDE USING gist for non-overlapping ranges, and BRIN for physically ordered append-only time-series tables."
    stopRule: "Never create redundant single-column indexes that duplicate the leading prefix of a composite index, and never assume PostgreSQL auto-indexes foreign key columns."
  - patternName: "Lock-Safe PostgreSQL DDL: lock_timeout, CONCURRENTLY & NOT VALID Constraint Validation"
    classification: "PostgreSQL Idiom"
    problemSignals:
      - "PostgreSQL ALTER TABLE ADD CONSTRAINT or CREATE INDEX blocking production reads and writes with ACCESS EXCLUSIVE lock"
      - "PostgreSQL migration queuing behind long-running query without SET lock_timeout"
      - "PostgreSQL ALTER TABLE ALTER COLUMN TYPE triggering full table rewrite downtime"
      - "dropping or renaming a PostgreSQL column in one release breaking live application instances"
    whenToUse: "Set explicit lock_timeout (e.g., 2s–5s) before every DDL migration, build/drop indexes with CREATE/DROP INDEX CONCURRENTLY outside a transaction block, add CHECK/FOREIGN KEY constraints with NOT VALID followed by VALIDATE CONSTRAINT, and use Expand-Contract for breaking column changes."
    stopRule: "Never run CREATE INDEX without CONCURRENTLY or unguarded ALTER TABLE ADD CONSTRAINT on hot production tables."
  - patternName: "MVCC Bloat, PgBouncer Pooling, Row-Level Security (RLS) & psql / pg_stat_statements Ops"
    classification: "PostgreSQL Idiom"
    problemSignals:
      - "PostgreSQL table bloat dead tuples or transaction ID wraparound from disabled autovacuum or idle-in-transaction sessions"
      - "PostgreSQL max_connections exhaustion from serverless or microservice connection storms without PgBouncer"
      - "multi-tenant PostgreSQL data leak from missing Row-Level Security FORCE ROW LEVEL SECURITY policy"
      - "tuning PostgreSQL queries blindly without EXPLAIN (ANALYZE, BUFFERS) or pg_stat_statements"
    whenToUse: "Keep transactions short and set idle_in_transaction_session_timeout, tune per-table autovacuum instead of disabling it, front high-concurrency workloads with PgBouncer transaction pooling, enforce tenant isolation with RLS + indexed tenant_id, and profile via EXPLAIN (ANALYZE, BUFFERS) and pg_stat_statements."
    stopRule: "Never disable autovacuum globally, never open hundreds of direct PostgreSQL connections per app pod without a pooler, and never deploy RLS policies without indexing the policy predicate column."
---

# PostgreSQL Best Practices (PostgreSQL 16/17+)

This playbook covers the complete PostgreSQL engineering syllabus—from `psql` / `pgAdmin 4`, `CREATE`/`ALTER`/`DROP TABLE`, data types, constraints, `INSERT`/`UPDATE`/`DELETE`, `SELECT DISTINCT`, `WHERE`, `LIKE`/`ILIKE`, `IN`/`BETWEEN`/`AS`, `ORDER BY`/`LIMIT`/`OFFSET`, aggregates, joins, `UNION`, `GROUP BY`/`HAVING`, `EXISTS`/`ANY`, and `CASE`—upgraded with PostgreSQL 16/17+ production idioms for correctness, indexing, lock-safe DDL, and operations.

---

## 1. Schema Design, Data Types & `IDENTITY` Columns

PostgreSQL provides richer, stricter types than generic SQL tutorials. Choose modern SQL-standard types from day one so schemas never require expensive rewrites:

- **Primary Keys (`GENERATED ALWAYS AS IDENTITY` vs `UUID`)**: Prefer `BIGINT GENERATED ALWAYS AS IDENTITY` over legacy `SERIAL`/`BIGSERIAL` (which create implicit sequences with awkward `GRANT` semantics and allow accidental manual ID overrides). Use native `UUID` (16 bytes, ideally time-ordered UUIDv7 generated at the edge or via extension) for globally unique external IDs.
- **Strings (`TEXT` over `VARCHAR(n)` / `CHAR(n)`)**: In PostgreSQL, `TEXT`, `VARCHAR`, and `VARCHAR(n)` share the exact same `varlena` storage and performance. Use `TEXT` with an explicit `CHECK (char_length(col) <= 255)` constraint when a business limit applies—changing a `CHECK` constraint later avoids table rewrites. Avoid `CHAR(n)`, which blank-pads strings and causes subtle comparison bugs.
- **Money & Decimals (`NUMERIC` or integer minor units)**: Never use `REAL`, `DOUBLE PRECISION`, or the locale-dependent `MONEY` type for currency. Use `NUMERIC(19, 4)` or `BIGINT` minor units (`amount_cents`) plus an explicit ISO-4217 `currency_code TEXT NOT NULL CHECK (char_length(currency_code) = 3)`.
- **Timestamps (`TIMESTAMPTZ` everywhere)**: Always store instants as `TIMESTAMPTZ` (`TIMESTAMP WITH TIME ZONE`), which stores UTC internally and converts on display. Avoid `TIMESTAMP WITHOUT TIME ZONE` unless modeling a floating wall-clock schedule paired with an explicit IANA timezone column.
- **Enforce invariants in the database**: Declare `PRIMARY KEY`, `NOT NULL`, `UNIQUE`, `FOREIGN KEY`, and `CHECK` constraints directly on tables.

```sql
CREATE TABLE accounts (
  account_id BIGINT GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
  public_id UUID NOT NULL UNIQUE DEFAULT gen_random_uuid(),
  email TEXT NOT NULL CHECK (char_length(email) BETWEEN 3 AND 320),
  balance_cents BIGINT NOT NULL DEFAULT 0 CHECK (balance_cents >= 0),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'suspended', 'closed')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT now()
);

CREATE UNIQUE INDEX accounts_email_lower_uq ON accounts (lower(email));
```

---

## 2. Atomic DML: `INSERT`, `ON CONFLICT`, `UPDATE`, `DELETE` & `RETURNING`

- **Batch writes**: Insert multiple rows in one `INSERT INTO ... VALUES (...), (...)` statement, or bind typed arrays with `INSERT INTO ... SELECT * FROM unnest($1::text[], $2::bigint[])` to keep a single prepared statement plan. Use `COPY ... FROM STDIN` for bulk ETL loads.
- **Atomic idempotent upserts (`ON CONFLICT`)**: Replace racy `SELECT` + `INSERT`/`UPDATE` logic with `INSERT ... ON CONFLICT (...) DO UPDATE SET ...` (referencing incoming values via `EXCLUDED.<col>`) or `DO NOTHING`. Guard `DO UPDATE` with a `WHERE` clause when you only want to overwrite stale rows.
- **`RETURNING` avoids extra round-trips**: Append `RETURNING account_id, created_at` to `INSERT`, `UPDATE`, or `DELETE` so the database returns generated keys or mutated state atomically.
- **Scoped `UPDATE` / `DELETE`**: Always pair `UPDATE` and `DELETE` with an explicit `WHERE` predicate and bind parameters (`$1`, `$2`). Never run `TRUNCATE ... CASCADE` in application code. For multi-table updates, use PostgreSQL's `UPDATE target SET ... FROM source WHERE target.id = source.id`.

```sql
INSERT INTO inventory_items (sku, quantity, updated_at)
VALUES ($1, $2, now())
ON CONFLICT (sku) DO UPDATE
SET
  quantity = inventory_items.quantity + EXCLUDED.quantity,
  updated_at = now()
RETURNING sku, quantity, updated_at;
```

---

## 3. Filtering, Pattern Matching, `DISTINCT ON` & Pagination

- **Half-open ranges over `BETWEEN` for timestamps**: `BETWEEN '2026-01-01' AND '2026-01-31'` misses every timestamp after `2026-01-31 00:00:00` and double-counts exact midnight boundaries. Always write `created_at >= $1 AND created_at < $2`.
- **Array binding with `= ANY($1)`**: Instead of dynamically building `IN ($1, $2, ..., $N)` SQL strings (which busts prepared-statement caches and breaks on empty lists), pass a single typed array parameter: `WHERE account_id = ANY($1::bigint[])`.
- **`LIKE` / `ILIKE` and `pg_trgm`**: Standard B-Tree indexes cannot accelerate `ILIKE '%term%'` or leading-wildcard `LIKE '%term'`. Install `CREATE EXTENSION IF NOT EXISTS pg_trgm;` and add a `GIN` trigram index (`USING gin (name gin_trgm_ops)`) for substring search, or use `tsvector` + `GIN` for full-text search.
- **`DISTINCT ON` for latest-row-per-group**: PostgreSQL's `SELECT DISTINCT ON (account_id) ... ORDER BY account_id, created_at DESC` returns the newest row per group cleanly and efficiently when backed by `(account_id, created_at DESC)`.
- **Keyset pagination over deep `OFFSET`**: `OFFSET 50000 LIMIT 20` forces PostgreSQL to scan and discard 50,000 rows. Use deterministic tuple keyset cursors (`ORDER BY created_at DESC, id DESC`) with `WHERE (created_at, id) < ($1, $2) LIMIT 20`.
- **Readable aliases (`AS`)**: Always use `AS` for column aliases (`SELECT count(*) AS total_orders`) and keep table aliases short, unambiguous, and lowercase (`FROM orders AS o`).

```sql
SELECT DISTINCT ON (o.account_id)
  o.account_id,
  o.order_id,
  o.total_cents,
  o.created_at
FROM orders AS o
WHERE o.created_at >= $1
  AND o.created_at < $2
  AND o.status = ANY($3::text[])
ORDER BY o.account_id, o.created_at DESC, o.order_id DESC;
```

---

## 4. Aggregates, `FILTER (WHERE ...)`, `GROUP BY` / `HAVING` & `CASE`

- **`WHERE` before `GROUP BY`, `HAVING` after**: Filter individual rows in `WHERE` so PostgreSQL aggregates fewer tuples; reserve `HAVING` strictly for conditions on aggregate expressions (`HAVING count(*) >= 5`).
- **`FILTER (WHERE ...)` over verbose `CASE`**: PostgreSQL supports the SQL-standard `FILTER` clause on all aggregate functions, making conditional counts and sums far cleaner and faster to read than `SUM(CASE WHEN ... THEN 1 ELSE 0 END)`.
- **`NULL` semantics in aggregates & arithmetic**:
  - `COUNT(*)` counts all rows; `COUNT(col)` ignores `NULL`s; `AVG(col)` divides only by non-`NULL` rows.
  - Wrap nullable aggregates with `COALESCE(SUM(amount_cents), 0)` when a zero default is required.
  - Always guard division with `NULLIF(denominator, 0)` to prevent `ERROR: division by zero`.
- **Exhaustive `CASE` expressions**: Include an explicit `ELSE` branch in `CASE` expressions so unexpected values never silently collapse to `NULL`.

```sql
SELECT
  o.account_id,
  count(*) AS total_orders,
  count(*) FILTER (WHERE o.status = 'paid') AS paid_orders,
  coalesce(sum(o.total_cents) FILTER (WHERE o.status = 'paid'), 0) AS paid_cents,
  round(
    100.0 * count(*) FILTER (WHERE o.status = 'paid') / nullif(count(*), 0),
    2
  ) AS paid_rate_pct
FROM orders AS o
WHERE o.created_at >= $1
GROUP BY o.account_id
HAVING count(*) >= 3
ORDER BY paid_cents DESC;
```

---

## 5. Joins, `LATERAL`, `UNION ALL` & `NOT EXISTS` vs `NOT IN`

- **Never use `NOT IN` with a nullable subquery**: If the subquery returns even a single `NULL`, SQL three-valued logic evaluates `x NOT IN (1, NULL)` to `UNKNOWN`, returning **zero rows**. Always use `NOT EXISTS` (anti-join) or `LEFT JOIN ... WHERE right_table.id IS NULL`.
- **Keep `LEFT JOIN` right-table filters in `ON`**: Placing `WHERE r.status = 'active'` on a `LEFT JOIN` discards unmatched `NULL` rows and silently converts it into an `INNER JOIN`. Put right-table predicates in the `ON` clause (`LEFT JOIN payments AS p ON p.order_id = o.order_id AND p.status = 'captured'`).
- **`LATERAL` joins for indexed top-N per group**: Instead of ranking an entire table with `ROW_NUMBER() OVER (PARTITION BY ...)` when you only need the top 3 items for a small set of parent rows, use `LEFT JOIN LATERAL (...) AS latest ON true` so PostgreSQL executes an index seek per parent row.
- **`UNION ALL` by default**: `UNION` forces an expensive sort or hash deduplication across both result sets. Use `UNION ALL` unless deduplication is explicitly required.
- **`ANY` / `ALL` and `CROSS JOIN`**: Prefer `= ANY($1)` for arrays, `EXISTS` for semi-joins, and explicit `CROSS JOIN` (never comma-separated `FROM a, b`) when a Cartesian product is truly intended.

```sql
SELECT
  a.account_id,
  recent.order_id,
  recent.created_at
FROM accounts AS a
LEFT JOIN LATERAL (
  SELECT o.order_id, o.created_at
  FROM orders AS o
  WHERE o.account_id = a.account_id
  ORDER BY o.created_at DESC
  LIMIT 3
) AS recent ON true
WHERE NOT EXISTS (
  SELECT 1
  FROM fraud_blocks AS fb
  WHERE fb.account_id = a.account_id
);
```

---

## 6. PostgreSQL Index Families (`B-Tree`, `GIN`, `GiST`, `BRIN`)

PostgreSQL does **not** automatically create indexes on `FOREIGN KEY` child columns, and B-Tree is only one of several specialized index access methods:

| Index Type | Best For                                                                                     | Production Pattern                                                                                                                               |
| ---------- | -------------------------------------------------------------------------------------------- | ------------------------------------------------------------------------------------------------------------------------------------------------ |
| **B-Tree** | Equality (`=`), range (`<`, `>=`), `ORDER BY`, unique constraints, foreign keys              | Put equality columns first, range/sort columns last; add `INCLUDE (col)` for index-only scans and `WHERE status = 'pending'` for partial indexes |
| **GIN**    | `JSONB` (`@>`, `?`), arrays (`&&`, `@>`), `tsvector` full-text, `pg_trgm` `ILIKE`            | Prefer `jsonb_path_ops` for containment-heavy `JSONB` (smaller and faster than default `jsonb_ops`)                                              |
| **GiST**   | Ranges (`tstzrange`, `daterange`), PostGIS geometry, `EXCLUDE` constraints, nearest-neighbor | Enforce non-overlapping bookings at the database layer via `EXCLUDE USING gist (room_id WITH =, stay_range WITH &&)`                             |
| **BRIN**   | Multi-gigabyte append-only time-series/audit tables correlated with physical disk order      | Tiny index footprint (KB instead of GB) on monotonic `created_at` columns                                                                        |

```sql
CREATE INDEX CONCURRENTLY orders_pending_account_idx
  ON orders (account_id, created_at DESC)
  INCLUDE (total_cents)
  WHERE status = 'pending';

CREATE INDEX CONCURRENTLY events_payload_gin_idx
  ON domain_events
  USING gin (payload jsonb_path_ops);

CREATE INDEX CONCURRENTLY audit_logs_created_brin_idx
  ON audit_logs
  USING brin (created_at);
```

---

## 7. Lock-Safe DDL & Zero-Downtime Migrations

In PostgreSQL, `ALTER TABLE` acquires an `ACCESS EXCLUSIVE` lock. Even if the DDL itself takes 5ms, waiting behind one long-running `SELECT` queues every subsequent read and write behind the `ALTER TABLE`, causing a production outage.

- **Always bound lock acquisition**: Run `SET lock_timeout = '3s';` and `SET statement_timeout = '30s';` at the start of every migration session and retry with backoff if a lock cannot be acquired immediately.
- **Build and drop indexes `CONCURRENTLY`**: Run `CREATE INDEX CONCURRENTLY` and `DROP INDEX CONCURRENTLY` outside an explicit `BEGIN ... COMMIT` transaction block so reads and writes continue uninterrupted.
- **Two-phase constraints (`NOT VALID` -> `VALIDATE CONSTRAINT`)**: Adding a `CHECK` or `FOREIGN KEY` constraint normally scans the entire table under `ACCESS EXCLUSIVE`. Instead, add it as `NOT VALID` (instant metadata lock), then run `VALIDATE CONSTRAINT` (acquires only `SHARE UPDATE EXCLUSIVE`, allowing concurrent reads/writes).
- **Safe defaults vs table rewrites**: Since PostgreSQL 11+, `ALTER TABLE ... ADD COLUMN ... DEFAULT <non-volatile>` is an instant metadata-only operation (no table rewrite). However, changing a column's type (`ALTER COLUMN ... TYPE`) or dropping/renaming a column used by running pods still requires the **Expand-Contract** pattern across releases.

```sql
SET lock_timeout = '3s';

ALTER TABLE orders
  ADD CONSTRAINT orders_total_non_negative_chk
  CHECK (total_cents >= 0) NOT VALID;

ALTER TABLE orders
  VALIDATE CONSTRAINT orders_total_non_negative_chk;
```

---

## 8. MVCC, Autovacuum, PgBouncer, Row-Level Security & `psql` Ops

- **MVCC & Autovacuum hygiene**: PostgreSQL updates and deletes leave dead tuples until `VACUUM` reclaims them and freezes old transaction IDs (`xid` wraparound protection). Never disable `autovacuum` globally. For high-churn tables, tune per-table `autovacuum_vacuum_scale_factor` (e.g., `0.02`) and set `idle_in_transaction_session_timeout = '30s'` so abandoned transactions cannot pin dead tuples indefinitely.
- **Connection pooling (`PgBouncer`)**: Every PostgreSQL backend process consumes OS memory and snapshot contention overhead. Cap direct app connections and place **PgBouncer** (in `transaction` pooling mode) in front of microservices and serverless functions.
- **Row-Level Security (`RLS`) for multi-tenancy**: Enable both `ENABLE ROW LEVEL SECURITY` and `FORCE ROW LEVEL SECURITY` on tenant tables, bind tenant context via transaction-scoped `SET LOCAL app.tenant_id = '...'`, and **always index the `tenant_id` column** referenced by the policy.
- **Observability & `psql` diagnostics**:
  - Use `EXPLAIN (ANALYZE, BUFFERS)` (never bare `EXPLAIN`) to inspect actual row counts, heap fetches, shared buffer hits/reads, and sort spills.
  - Enable `pg_stat_statements` to rank the top queries by `total_exec_time` and `shared_blks_read`.
  - Use `psql` meta-commands (`\d+ table`, `\di+`, `\dx`, `\x auto`, `\timing on`) and `pgAdmin 4` query plans during development, while keeping production schema changes strictly in version-controlled SQL migration files—never hand-edited in a GUI.

```sql
ALTER TABLE tenant_documents ENABLE ROW LEVEL SECURITY;
ALTER TABLE tenant_documents FORCE ROW LEVEL SECURITY;

CREATE POLICY tenant_isolation_policy ON tenant_documents
  USING (tenant_id = current_setting('app.tenant_id', true)::uuid);
```
