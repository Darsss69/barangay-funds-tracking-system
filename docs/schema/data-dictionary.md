# Data Dictionary — Barangay Funds Tracking System

Database: **`barangay_funds`** (MySQL / MariaDB, InnoDB, `utf8mb4`). Structure: [`schema.sql`](schema.sql). Diagrams: [ERD](../erd/erd.md).

**Conventions**
- **Keys:** every table has a surrogate primary key `id BIGINT UNSIGNED AUTO_INCREMENT`. The exception is the four **subtype** tables, whose primary key is `transaction_id` (see [§5](#5-supertype--subtypes-generic-entity)).
- **Money:** always `DECIMAL(14,2)`, which allows up to ₱999,999,999,999.99 and is exact, with no floating-point rounding.
- **Statuses:** stored as `ENUM`s, so the database rejects any value outside the list.
- **Foreign keys:** all use the default **`ON DELETE RESTRICT`**. A row that other rows depend on cannot be deleted.
- **Timestamps:** `created_at` / `updated_at` are set by Laravel, in the `Asia/Manila` timezone.

**Key legend:** **PK** primary key · **FK** foreign key · **UQ** unique · **IX** indexed.

**Contents**
- **People and money sources:** [users](#1-users) · [funds](#2-funds)
- **Workflow:** [projects](#3-projects) · [allocations](#4-allocations)
- **Transactions (supertype and subtypes):** [transactions](#5-supertype--subtypes-generic-entity) · [release_details](#51-release_details) · [expense_details](#52-expense_details) · [refund_details](#53-refund_details) · [collection_details](#54-collection_details) · [refund_denominations](#6-refund_denominations)
- **History:** [audit_logs](#7-audit_logs)
- **Rules:** [Business rules and constraints](#8-business-rules-and-constraints)

---

## 1. `users`
People who sign in. There is no public sign-up: the Admin creates accounts. Accounts are **deactivated, never deleted**, so that the history of what each person did stays intact.

| Column | Type | Key | Null | Default | Description |
|---|---|---|---|---|---|
| id | BIGINT UNSIGNED | PK | No | auto | User identifier |
| name | VARCHAR(255) | | No | | Full name, e.g. *Hon. Ricardo Santos* |
| email | VARCHAR(255) | UQ | No | | Sign-in email; the 6-digit sign-in code is sent here |
| email_verified_at | TIMESTAMP | | Yes | NULL | Laravel field (set for seeded and admin-created users) |
| password | VARCHAR(255) | | No | | **Bcrypt hash**, never the plain password |
| role | ENUM('admin','punong_barangay','treasurer','custodian','auditor') | | No | 'custodian' | What the user may do (see [functions.md](../functions.md)) |
| position_title | VARCHAR(100) | | Yes | NULL | Shown on signature lines, e.g. *Barangay Treasurer* |
| is_active | TINYINT(1) | | No | 1 | 0 = deactivated: cannot sign in, and is signed out at once |
| remember_token | VARCHAR(100) | | Yes | NULL | Laravel field (not used by the token sign-in) |
| created_at, updated_at | TIMESTAMP | | Yes | NULL | Record times |

## 2. `funds`
One **annual appropriation** from one source, e.g. *BDF-2026, Barangay Development Fund (20%)*. Project budgets are drawn from funds.

| Column | Type | Key | Null | Default | Description |
|---|---|---|---|---|---|
| id | BIGINT UNSIGNED | PK | No | auto | Fund identifier |
| code | VARCHAR(20) | UQ | No | | Short code, capital letters and dashes, e.g. `BDF-2026` |
| name | VARCHAR(150) | | No | | Full name, e.g. *Barangay Development Fund (20%)* |
| source | VARCHAR(100) | | No | | Where the money comes from: IRA, Local Revenue, … |
| fiscal_year | SMALLINT UNSIGNED | IX | No | | Year of the appropriation |
| appropriation | DECIMAL(14,2) | | No | 0.00 | Amount appropriated for the year |
| created_at, updated_at | TIMESTAMP | | Yes | NULL | Record times |

*Derived (computed, not stored):* **committed** is what approved projects tie up; a closed project counts only what it actually spent. **Available** = appropriation − committed.

## 3. `projects`
A barangay project funded from one fund, e.g. *PRJ-2026-001 Barangay Hall Repair 2026*.

| Column | Type | Key | Null | Default | Description |
|---|---|---|---|---|---|
| id | BIGINT UNSIGNED | PK | No | auto | Project identifier |
| code | VARCHAR(20) | UQ | No | | Generated automatically: `PRJ-<fund fiscal year>-<number>` |
| name | VARCHAR(200) | | No | | Project name (searchable in the Archive) |
| description | TEXT | | Yes | NULL | Scope of work |
| fund_id | BIGINT UNSIGNED | FK → funds.id | No | | Fund the budget is drawn from |
| budget | DECIMAL(14,2) | | No | | Approved budget; cannot exceed the fund's available balance |
| status | ENUM('draft','for_approval','approved','ongoing','for_closing','closed','archived','rejected') | IX | No | 'draft' | Lifecycle stage (see [flow](../flow/status-diagrams.md)) |
| start_date | DATE | | Yes | NULL | Planned start |
| target_end_date | DATE | | Yes | NULL | Planned end; must be on or after start_date |
| created_by | BIGINT UNSIGNED | FK → users.id | No | | Treasurer/Admin who created it |
| submitted_at | TIMESTAMP | | Yes | NULL | When it was sent for approval |
| approved_by | BIGINT UNSIGNED | FK → users.id | Yes | NULL | Punong Barangay who approved it |
| approved_at | TIMESTAMP | | Yes | NULL | When it was approved |
| decision_remarks | TEXT | | Yes | NULL | Remarks on approval; **required** when rejected |
| closed_at | TIMESTAMP | | Yes | NULL | When it was closed (all cash advances settled) |
| archived_at | TIMESTAMP | | Yes | NULL | When it was archived (read-only from then on) |
| created_at, updated_at | TIMESTAMP | | Yes | NULL | Record times |

*Derived:* allocated, released, spent, returned, and remaining (budget − committed).

## 4. `allocations`
A **cash advance**: part of a project budget assigned to one accountable custodian, e.g. *CA-2026-001, ₱100,000 to Yabo for cement*.

| Column | Type | Key | Null | Default | Description |
|---|---|---|---|---|---|
| id | BIGINT UNSIGNED | PK | No | auto | Cash advance identifier |
| code | VARCHAR(20) | UQ | No | | Generated automatically: `CA-<fiscal year>-<number>` |
| project_id | BIGINT UNSIGNED | FK → projects.id | No | | Project it belongs to |
| custodian_id | BIGINT UNSIGNED | FK → users.id | No | | Accountable person; must be an active user with role *custodian* |
| purpose | VARCHAR(255) | | No | | What the money is for |
| amount | DECIMAL(14,2) | | No | | Approved amount; all allocations together cannot exceed the project budget |
| due_date | DATE | | No | | Liquidation deadline; open advances past this date are **overdue** |
| status | ENUM('for_approval','approved','released','liquidating','submitted','returned_for_correction','audited','settled','cancelled') | IX | No | 'for_approval' | Lifecycle stage |
| approved_by | BIGINT UNSIGNED | FK → users.id | Yes | NULL | Punong Barangay who approved it |
| approved_at | TIMESTAMP | | Yes | NULL | |
| decision_remarks | TEXT | | Yes | NULL | Reason when rejected or cancelled (required then) |
| released_by | BIGINT UNSIGNED | FK → users.id | Yes | NULL | Treasurer who released the cash |
| released_at | TIMESTAMP | | Yes | NULL | |
| liquidation_submitted_at | TIMESTAMP | | Yes | NULL | When the liquidation was last sent to the auditor |
| audited_by | BIGINT UNSIGNED | FK → users.id | Yes | NULL | Auditor who approved the liquidation |
| audited_at | TIMESTAMP | | Yes | NULL | |
| audit_remarks | TEXT | | Yes | NULL | Auditor's remarks; required when returned for correction |
| created_at, updated_at | TIMESTAMP | | Yes | NULL | Record times |

*Derived:* released, spent, returned, and **balance = released − spent − returned** (the cash still in the custodian's hands).

---

## 5. Supertype / subtypes (generic entity)

### `transactions` (SUPERTYPE)
Every movement of money has **exactly one** row here. `type` is the **discriminator**: it says which subtype table holds the extra details.

| Column | Type | Key | Null | Default | Description |
|---|---|---|---|---|---|
| id | BIGINT UNSIGNED | PK | No | auto | Transaction identifier (shared with the subtype row) |
| type | ENUM('release','expense','refund','collection') | IX | No | | **Discriminator** |
| fund_id | BIGINT UNSIGNED | FK → funds.id | No | | Fund affected |
| project_id | BIGINT UNSIGNED | FK → projects.id | Yes | NULL | Project (NULL for collections) |
| allocation_id | BIGINT UNSIGNED | FK → allocations.id, IX | Yes | NULL | Cash advance (NULL for collections) |
| amount | DECIMAL(14,2) | | No | | Amount, always computed on the server |
| transaction_date | DATE | | No | | Date on the document (DV, receipt, OR) |
| reference_no | VARCHAR(50) | | Yes | NULL | DV number, receipt number, or OR number |
| status | ENUM('posted','void') | | No | 'posted' | Only **posted** rows count in totals |
| recorded_by | BIGINT UNSIGNED | FK → users.id | No | | Who encoded it |
| voided_by | BIGINT UNSIGNED | FK → users.id | Yes | NULL | Treasurer/Admin who voided it |
| voided_at | TIMESTAMP | | Yes | NULL | When it was voided |
| void_reason | VARCHAR(255) | | Yes | NULL | Required when voiding |
| created_at, updated_at | TIMESTAMP | | Yes | NULL | Record times |

Indexes: (`type`, `transaction_date`) for daily and monthly reports; (`allocation_id`, `type`) for per-cash-advance totals.

### 5.1 `release_details`
Subtype for `type = 'release'`: cash or check handed to a custodian.

| Column | Type | Key | Null | Default | Description |
|---|---|---|---|---|---|
| transaction_id | BIGINT UNSIGNED | **PK, FK → transactions.id** | No | | Same id as the supertype row (1 : 1) |
| dv_no | VARCHAR(50) | | No | | Disbursement Voucher number |
| payment_mode | ENUM('cash','check') | | No | | |
| check_no | VARCHAR(50) | | Yes | NULL | Required when payment_mode = check |
| received_by_name | VARCHAR(150) | | No | | Person who signed for the cash/check |

### 5.2 `expense_details`
Subtype for `type = 'expense'`: one purchase liquidated against a cash advance.

| Column | Type | Key | Null | Default | Description |
|---|---|---|---|---|---|
| transaction_id | BIGINT UNSIGNED | **PK, FK → transactions.id** | No | | 1 : 1 with the supertype row |
| item_description | VARCHAR(255) | | No | | e.g. *Portland cement, 40 kg* |
| quantity | DECIMAL(12,2) | | No | | e.g. 330 |
| unit | VARCHAR(30) | | No | | e.g. bags |
| unit_cost | DECIMAL(14,2) | | No | | e.g. 300.00 (transactions.amount = quantity × unit_cost) |
| supplier | VARCHAR(150) | | No | | Store or person paid |
| receipt_no | VARCHAR(50) | | No | | Sales invoice / OR / acknowledgement receipt number |
| receipt_path | VARCHAR(255) | | No | | Private file path of the receipt photo or PDF (served only to authorized users) |
| review_status | ENUM('pending','approved','rejected') | | No | 'pending' | Auditor's per-line decision (*rejected* = flagged) |
| review_remarks | TEXT | | Yes | NULL | Why the auditor flagged the line |

### 5.3 `refund_details`
Subtype for `type = 'refund'`: unspent change returned by the custodian.

| Column | Type | Key | Null | Default | Description |
|---|---|---|---|---|---|
| transaction_id | BIGINT UNSIGNED | **PK, FK → transactions.id** | No | | 1 : 1 with the supertype row |
| or_no | VARCHAR(50) | | No | | Official Receipt number issued for the returned cash |
| received_by | BIGINT UNSIGNED | FK → users.id | No | | Treasurer who received and counted it |

### 5.4 `collection_details`
Subtype for `type = 'collection'`: income such as clearance fees.

| Column | Type | Key | Null | Default | Description |
|---|---|---|---|---|---|
| transaction_id | BIGINT UNSIGNED | **PK, FK → transactions.id** | No | | 1 : 1 with the supertype row |
| or_no | VARCHAR(50) | | No | | Official Receipt number |
| payor | VARCHAR(150) | | No | | Who paid |
| nature_of_collection | VARCHAR(150) | | No | | e.g. *Barangay clearance fees* |

## 6. `refund_denominations`
The bill-and-coin count of one refund (weak entity under `refund_details`).

| Column | Type | Key | Null | Default | Description |
|---|---|---|---|---|---|
| id | BIGINT UNSIGNED | PK | No | auto | Row identifier |
| transaction_id | BIGINT UNSIGNED | FK → refund_details.transaction_id, part of UQ | No | | The refund this count belongs to |
| kind | ENUM('bill','coin') | part of UQ | No | | Needed because ₱20 exists as both a bill and a coin |
| denomination | DECIMAL(7,2) | part of UQ | No | | Bills 1000, 500, 200, 100, 50, 20; coins 20, 10, 5, 1, 0.25 |
| quantity | INT UNSIGNED | | No | | Number of pieces |
| subtotal | DECIMAL(14,2) | | No | | denomination × quantity, computed on the server |

Unique key (`transaction_id`, `kind`, `denomination`): each bill or coin appears at most once per refund.

## 7. `audit_logs`
Append-only history of every action, used for the Activity timeline and the Audit Log page.

| Column | Type | Key | Null | Default | Description |
|---|---|---|---|---|---|
| id | BIGINT UNSIGNED | PK | No | auto | Entry identifier |
| user_id | BIGINT UNSIGNED | FK → users.id | Yes | NULL | Who did it |
| action | VARCHAR(50) | | No | | e.g. created, submitted, approved, released, expense_recorded, liquidation_submitted, audited, returned_for_correction, refund_recorded, settled, closed, archived, voided, login, logout, login_failed |
| subject_type | VARCHAR(50) | IX (with subject_id) | Yes | NULL | Kind of record: project, allocation, transaction, fund, user |
| subject_id | BIGINT UNSIGNED | | Yes | NULL | id of that record |
| old_values | JSON (LONGTEXT + `CHECK json_valid`) | | Yes | NULL | Values before the change |
| new_values | JSON (LONGTEXT + `CHECK json_valid`) | | Yes | NULL | Values after the change |
| ip_address | VARCHAR(45) | | Yes | NULL | IPv4 or IPv6 address |
| created_at | TIMESTAMP | IX | No | CURRENT_TIMESTAMP | When it happened (there is no updated_at: entries never change) |

`subject_type` / `subject_id` is a **polymorphic reference**, so one log table serves all record types. It is therefore not a declared foreign key.

---

## 8. Business rules and constraints

### Enforced by the database itself
| # | Rule | How |
|---|---|---|
| D1 | Codes and emails are unique | `UNIQUE` on funds.code, projects.code, allocations.code, users.email |
| D2 | Status and type values are only those allowed | `ENUM` columns |
| D3 | A subtype row exists at most once per transaction | Subtype PK = `transaction_id` (shared primary key) |
| D4 | No orphaned records; nothing referenced can be deleted | 20 foreign keys, all `ON DELETE RESTRICT` |
| D5 | **Transactions are never deleted** | Trigger `transactions_no_delete` (BEFORE DELETE → error "Void them instead") |
| D6 | **Audit log is append-only** | Triggers `audit_logs_no_update`, `audit_logs_no_delete` |
| D7 | Each bill or coin appears once per refund | `UNIQUE (transaction_id, kind, denomination)` |
| D8 | Audit log values are valid JSON | `CHECK (json_valid(...))` |
| D9 | Exact money | `DECIMAL(14,2)` everywhere |

### Enforced by the application (Laravel policies, form requests, and the Ledger service)
| # | Rule |
|---|---|
| A1 | A project's budget cannot exceed its fund's **available** balance (checked on create, edit, submit, and approve). |
| A2 | The total of a project's cash advances cannot exceed the project budget. Money returned from a settled advance becomes available again. |
| A3 | The released amount always equals the approved amount of the cash advance. |
| A4 | Expense amount = quantity × unit cost, computed on the server. Expenses (plus change already returned) can never exceed the cash released. |
| A5 | Every expense must have a receipt file: JPG, PNG, or PDF, at most 5 MB. |
| A6 | The return of change must equal released − expenses **exactly** (checked in centavos). Only real Philippine bills and coins are accepted. |
| A7 | The auditor must review **every** expense line. A liquidation with a flagged line can only be returned for correction, never approved. |
| A8 | A cash advance is **settled** only when its liquidation is audited and any change is returned. If nothing is left over, it settles right after the audit. |
| A9 | A project can be **closed** only when every cash advance is settled or cancelled. Closed and archived projects are read-only. |
| A10 | Money records are **voided with a reason**, never deleted. Voided rows stay visible but are excluded from every total. A release can be voided only before any expense is recorded; an expense only while its liquidation is not with the auditor. |
| A11 | Only one transaction subtype row is written per transaction, matching `type`, inside a single database transaction (all-or-nothing). |
| A12 | Role permissions (who may approve, release, audit, void, …) follow the matrix in [functions.md](../functions.md). |
| A13 | Every create, update, status change, approval, release, return, void, sign-in and sign-out writes an `audit_logs` row. |

### Framework tables (not part of the business model)
Laravel also creates `cache`, `cache_locks`, `jobs`, `job_batches`, `failed_jobs`, `sessions`, `migrations`, `password_reset_tokens`, and `personal_access_tokens`. The last one holds the sign-in tokens for the API. The sign-in code (OTP) is kept only temporarily, **hashed**, in the cache for 5 minutes.
