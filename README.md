# Barangay Funds Tracking System

A web system that tracks barangay money from the annual appropriation down to every receipt. It records **who received the cash, what they bought, with which receipt, who audited it, and how much change came back**, counted bill by bill. Every action is kept in an audit log that cannot be edited or deleted, and finished projects are archived under their name for full transparency.

![Project page](docs/screenshots/05-project-detail.png)

---

## The problem it solves

> The Punong Barangay needs a **₱500,000** budget for a project. He assigns **Yabo ₱100,000 to buy cement**, and another person ₱400,000 for other things. He needs to know exactly where that money is spent, so **every purchase is recorded with proof**: who spent it and the receipt. Everything is **audited** to check that it is right, then **archived** and labelled under the project name. If not all the money is spent, for example **₱1,000 is left, the change is returned and counted by denomination** (one ₱500, three ₱100, four ₱50), so it is clear that is the exact amount returned. He wants **daily, monthly and year-end reports**, and to see what was spent on any day.

This system turns that scenario into a controlled process:

```
Fund  →  Project  →  Cash advance per custodian  →  Release (DV)  →  Expenses with receipts
      →  Audit (line by line)  →  Return of change (bills & coins must equal the change)  →  Settled
      →  Project closed  →  Archived (read-only, searchable)
```

The demo data is exactly that scenario: PRJ-2026-001, ₱500,000. Yabo's ₱100,000 cash advance shows 330 bags × ₱300 = ₱99,000 spent and ₱1,000 returned as 1 × ₱500 + 3 × ₱100 + 4 × ₱50, so it is settled. Juan Dela Cruz's ₱400,000 is still being liquidated.

## Features

- **Projects:** budgets drawn from annual funds (BDF 20%, DRRM 5%, SK 10%, IRA, Local Revenue). A budget can never exceed the fund's available balance. The Punong Barangay approves or rejects, with remarks.
- **Cash advances:** the budget is split among accountable custodians, each with a purpose, amount, and due date. The total can never exceed the budget, and each one is approved separately.
- **Release of cash:** recorded with the Disbursement Voucher and check number.
- **Liquidation:** each expense is item × quantity × unit cost, with supplier, receipt number, and a **required receipt photo or PDF** (drag and drop). Expenses can never exceed the cash released.
- **Audit:** each expense is shown beside its receipt image and approved or flagged line by line. A liquidation can be returned for correction with remarks.
- **Return of change:** a bill-and-coin counter (₱1000 … ₱0.25). Saving is possible **only when the count equals the change exactly**.
- **Settle, close, archive:** a project closes only when every cash advance is settled. The archive is read-only and searchable by name, code, and year.
- **Collections:** income such as clearance fees, with an OR number and payor.
- **Reports:** daily cash report, monthly, year-end by fund, project liquidation, and custodian accountability (overdue in red). Each can be **printed with signature lines** or **exported to CSV**.
- **Role-based access** for Admin, Punong Barangay, Treasurer, Custodian, and Auditor, enforced on the server.
- **Integrity:** money records are never deleted, only **voided with a reason**. All totals are computed on the server. Every action goes to an **append-only audit log**.
- **Two-step sign-in:** password plus a 6-digit code sent by email.

## Tech stack

| Layer | Technology |
|---|---|
| Backend | Laravel 13 (PHP 8.3), Laravel Sanctum API tokens, policies and form requests, PHPUnit feature tests |
| Database | MySQL / MariaDB (XAMPP), `DECIMAL(14,2)` money, foreign keys, triggers |
| Frontend | React 19 + Vite, React Router, Tailwind CSS, shadcn/ui, lucide icons, Recharts |
| Docs tooling | ELK (ERD layout), Mermaid (flow diagrams), headless Chrome (PNG export) |

## Documentation

| Topic | Where |
|---|---|
| **Database schema** | [docs/schema/schema.sql](docs/schema/schema.sql) (structure) · [docs/schema/data-dictionary.md](docs/schema/data-dictionary.md) (every table, column, key, and business rule) |
| **Data models (ERD)** | [docs/erd/erd.md](docs/erd/erd.md): **conceptual** EER (Crow's Foot, TRANSACTION supertype/subtypes) → **logical** model (relations, PK/FK, 3NF) → **physical** model (MySQL data types, constraints, triggers) |
| **Generic entity design** | [docs/generic-entity-design.md](docs/generic-entity-design.md): why `transactions` is a supertype with four subtypes |
| **System flow** | [docs/flow/README.md](docs/flow/README.md): swimlane lifecycle, sign-in with OTP, liquidation/audit/return, status diagrams, context diagram and Level 1 DFD |
| **Functions of the system** | [docs/functions.md](docs/functions.md): functions by role, business rules, permissions matrix, screenshots |
| **Defense notes** | [docs/defense-notes.md](docs/defense-notes.md): demo walkthrough and likely questions |

## Setup (Windows + XAMPP)

**You need:** [XAMPP](https://www.apachefriends.org/) with PHP 8.3 and MySQL, [Composer](https://getcomposer.org/), [Node.js 20+](https://nodejs.org/), and Git.

### First time
1. Start **MySQL** in the XAMPP Control Panel. In phpMyAdmin (http://localhost/phpmyadmin), create an empty database named **`barangay_funds`**.
2. Install and set up the backend:
   ```powershell
   cd "C:\path\to\BarangayFundsSystem\api"
   composer install
   copy .env.example .env
   php artisan key:generate
   php artisan migrate --seed
   ```
   `migrate --seed` creates the tables and loads the demo data. The `.env.example` defaults already point to XAMPP: user `root`, no password, database `barangay_funds`.
3. Install the frontend:
   ```powershell
   cd ..\frontend
   npm install
   ```

### Every time
Start MySQL in XAMPP, then open **two** PowerShell windows:

```powershell
# window 1 — API
cd "C:\path\to\BarangayFundsSystem\api"
php artisan serve
```
```powershell
# window 2 — website
cd "C:\path\to\BarangayFundsSystem\frontend"
npm run dev
```
Open **http://localhost:5173**. Keep both windows open while you use the system.

### Useful commands
| Command (in `api`) | Does |
|---|---|
| `php artisan test` | Runs the 20 feature tests (in-memory SQLite: your database is not touched) |
| `php artisan migrate:fresh --seed` | **Erases** `barangay_funds` and reloads the demo data |

### Settings (`api/.env`)
| Setting | Meaning |
|---|---|
| `BARANGAY_NAME`, `BARANGAY_LOCATION` | Shown in the sidebar and on printed reports |
| `APP_TIMEZONE` | `Asia/Manila` |
| `APP_DEBUG=true` | Development mode. While email is not configured (`MAIL_MAILER=log`), the sign-in screen also shows the 6-digit code. **Set to `false` for real use.** |
| `MAIL_MAILER` | `log` = codes are written to `storage/logs/laravel.log` and shown on screen; `smtp` = codes are really emailed (see below) |

## Demo accounts (seed data, development only)

All accounts use the password **`Barangay@2026`**. After the password, enter the 6-digit code from the email (or from the yellow *Development mode* box while email is off).

| Role | Name | Email |
|---|---|---|
| Admin | System Administrator | `admin@barangay.test` |
| Punong Barangay | Hon. Ricardo Santos | `punong.barangay@barangay.test` |
| Treasurer | Maria Cruz | `treasurer@barangay.test` |
| Custodian | Yabo | `yabo@barangay.test` |
| Custodian | Juan Dela Cruz | `juan@barangay.test` |
| Auditor | Ana Reyes | `auditor@barangay.test` |

The receipts in the demo data are placeholder images marked *SAMPLE ONLY*.

### Real email for the sign-in code (Gmail)

1. Turn on 2-Step Verification for the Gmail account, then create an **App Password** at https://myaccount.google.com/apppasswords.
2. In `api/.env` set:
   ```
   MAIL_MAILER=smtp
   MAIL_HOST=smtp.gmail.com
   MAIL_PORT=587
   MAIL_USERNAME=your.account@gmail.com
   MAIL_PASSWORD=the16letterapppassword   # no spaces; never commit this
   MAIL_FROM_ADDRESS="your.account@gmail.com"
   ```
3. Give the demo accounts addresses that reach your inbox using Gmail "plus" addresses, for example `DEMO_EMAIL_ADMIN=your.account+admin@gmail.com` (all `DEMO_EMAIL_*` names are in `api/.env.example`). They are used the next time the database is seeded.
4. Run `php artisan config:clear`. The yellow box disappears and the code arrives only by email. If sending fails, the sign-in screen says so instead of failing silently.

## Roles at a glance

| Action | Admin | Punong Barangay | Treasurer | Custodian | Auditor |
|---|:-:|:-:|:-:|:-:|:-:|
| Manage users | ✔ | | | | |
| Manage funds | ✔ | | ✔ | | |
| Create / submit projects and cash advances | ✔ | | ✔ | | |
| Approve or reject projects and cash advances | | ✔ | | | |
| Release cash · record return of change | | | ✔ | | |
| Record expenses and submit liquidation | | | ✔ (on behalf) | ✔ (own only) | |
| Audit liquidations | | | | | ✔ |
| Close and archive projects | ✔ | ✔ | | | |
| Void records | ✔ | | ✔ | | |
| View reports and archive | ✔ | ✔ | ✔ | | ✔ |

Full matrix: [docs/functions.md](docs/functions.md#4-permissions-matrix).

## Project structure

```
api/                    Laravel backend
  app/Models            Fund, Project, Allocation, Transaction + subtype models, AuditLog, User
  app/Policies          who may do what, and when
  app/Services          Ledger (all money totals, in centavos) and Workflow (automatic status changes)
  app/Http/Controllers  one controller per area; Requests/ holds validation
  database/             migrations, seeders (demo data + sample receipts)
  tests/Feature         WorkflowTest.php
frontend/               React app (src/pages, src/components, src/lib)
docs/                   schema, ERD, flow diagrams, functions, screenshots, defense notes
```

## Assumptions
- **Accounts and roles:**
  - Custodians have their own accounts, and the Treasurer can also record expenses for them.
  - The Punong Barangay approves every project and every cash advance; a rejected cash advance becomes *Cancelled*.
  - The Auditor reviews every liquidation.
- **Order of steps:** change is returned **after** the audit approves the liquidation. If nothing is left over, the cash advance is settled immediately.
- **Funds and collections:** funds are the source of project budgets. Collections are reported per fund but do not add to a fund's available balance.
- **Receipts:** every expense needs a receipt file (JPG, PNG, or PDF up to 5 MB).
