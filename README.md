# Barangay Funds Tracking System

A web system that tracks barangay money from the annual appropriation down to every receipt:
**who received the cash, what they bought, with which receipt, who audited it, and what change was returned**
— counted bill by bill. Every action is recorded in an audit log that cannot be edited or deleted.

- **Backend:** Laravel 13 (PHP 8.3), MySQL/MariaDB (XAMPP), Laravel Sanctum tokens, two-step sign-in with an emailed 6-digit code
- **Frontend:** React 19 + Vite, Tailwind CSS, shadcn/ui, React Router, Recharts
- **Database design:** a generic entity (supertype `transactions` with subtypes) — see [docs/generic-entity-design.md](docs/generic-entity-design.md)

---

## 1. The process

```
Fund (annual appropriation, e.g. BDF 20% for FY 2026)
 └─ Project ─── Draft → For approval → Approved → Ongoing → For closing → Closed → Archived  (or Rejected)
     └─ Cash advance (allocation) to one custodian
          For approval → Approved → Released → Liquidating → Submitted → Audited → Settled
                                                                 ↘ Returned for correction ↗      (or Cancelled)
```

1. **Fund.** Money sources for a fiscal year (BDF 20%, DRRM 5%, SK 10%, IRA, Local Revenue), each with an appropriation.
2. **Project.** The Treasurer creates it (name, fund, budget, dates) and submits it. The **Punong Barangay** approves or rejects it with remarks. A budget can never be more than what is left in the fund.
3. **Cash advance.** The approved budget is split among **custodians** (accountable persons) with a purpose, amount, and liquidation due date. The total can never exceed the project budget. The Punong Barangay approves each one.
4. **Release.** The Treasurer releases the cash and records the Disbursement Voucher (DV) number, check number, and who received it.
5. **Liquidation.** The custodian (or the Treasurer on their behalf) records each purchase: item, quantity × unit cost, supplier, receipt number, date, and a **required photo or PDF of the receipt**. Expenses can never exceed the released cash. Then they **submit the liquidation**.
6. **Audit.** The Auditor checks each line against its receipt, then approves the liquidation or returns it for correction with remarks.
7. **Return of change.** If money is left over, the Treasurer records the return with an Official Receipt number and a **count of bills and coins** (₱1000 … ₱0.25). It can be saved only when the count equals the change exactly.
8. **Settle, close, archive.** A cash advance is *Settled* when its liquidation is audited and any change is returned. A project can be *Closed* only when every cash advance is settled; closing produces the final report. Closed projects are *Archived*: read-only and searchable by name, code, and year.

**Collections** (clearance fees, permits, rentals) are recorded against a fund with an OR number and payor.

**Money rules:** totals are always computed on the server; money records are never deleted, only **voided with a reason** (voided rows stay visible, greyed out, and are excluded from totals); every change is written to the **audit log**.

## 2. Roles

| Action | Admin | Punong Barangay | Treasurer | Custodian | Auditor |
|---|:-:|:-:|:-:|:-:|:-:|
| Manage users | ✔ | | | | |
| Manage funds | ✔ | | ✔ | | |
| Create / submit projects and cash advances | ✔ | | ✔ | | |
| Approve or reject projects and cash advances | | ✔ | | | |
| Release cash | | | ✔ | | |
| Record expenses and submit liquidation | | | ✔ (on behalf) | ✔ (own only) | |
| Record a return of change | | | ✔ | | |
| Audit liquidations | | | | | ✔ |
| Close and archive projects | ✔ | ✔ | | | |
| Void records | ✔ | | ✔ | | |
| View everything and reports | ✔ | ✔ | ✔ | own cash advances | ✔ |
| View the audit log | ✔ | ✔ | | | ✔ |

The rules are enforced on the server (Laravel policies in `api/app/Policies`); the screens only hide buttons a role cannot use.

## 3. Running it (Windows + XAMPP)

**Every time:**
1. Start **MySQL** in the XAMPP Control Panel.
2. PowerShell window 1:
   ```powershell
   cd "C:\IM Project\BarangayFundsSystem\api"
   php artisan serve
   ```
3. PowerShell window 2:
   ```powershell
   cd "C:\IM Project\BarangayFundsSystem\frontend"
   npm run dev
   ```
4. Open **http://localhost:5173**. Keep both windows open while using the system.

**First-time setup on a new computer:**
```powershell
cd "C:\IM Project\BarangayFundsSystem\api"
composer install
copy .env.example .env          # then set DB_DATABASE=barangay_funds, DB_USERNAME=root, DB_PASSWORD=
php artisan key:generate
php artisan migrate --seed      # creates the tables and the demo data
cd ..\frontend
npm install
```
Create an empty database named `barangay_funds` in phpMyAdmin first.

**Reset to fresh demo data** (erases everything in `barangay_funds`):
```powershell
cd "C:\IM Project\BarangayFundsSystem\api"
php artisan migrate:fresh --seed
```

### Settings in `api/.env`
| Setting | Meaning |
|---|---|
| `BARANGAY_NAME`, `BARANGAY_LOCATION` | Shown in the sidebar and on printed reports |
| `APP_TIMEZONE` | `Asia/Manila` (default) |
| `APP_DEBUG=true` | Development mode: the sign-in screen shows the 6-digit code in a yellow box because email is not set up (`MAIL_MAILER=log`). **Set to `false` for real use.** |

## 4. Demo accounts (development only)

All accounts use the password **`Barangay@2026`**. After the password, enter the 6-digit code shown in the yellow *Development mode* box.

| Role | Name | Email |
|---|---|---|
| Admin | System Administrator | `admin@barangay.test` |
| Punong Barangay | Hon. Ricardo Santos | `punong.barangay@barangay.test` |
| Treasurer | Maria Cruz | `treasurer@barangay.test` |
| Custodian | Yabo | `yabo@barangay.test` |
| Custodian | Juan Dela Cruz | `juan@barangay.test` |
| Auditor | Ana Reyes | `auditor@barangay.test` |

**Demo data (the professor's scenario):** project **PRJ-2026-001 Barangay Hall Repair 2026**, ₱500,000 from BDF.
- **CA-2026-001 · Yabo · ₱100,000** for cement: 330 bags × ₱300 = ₱99,000, audited, change of ₱1,000 returned as 1 × ₱500 + 3 × ₱100 + 4 × ₱50 → **Settled**.
- **CA-2026-002 · Juan Dela Cruz · ₱400,000** for other materials and labor: 4 expenses recorded, liquidation still in progress.
- **PRJ-2026-002 Drainage Canal Desilting** waiting for the Punong Barangay's approval.
- **PRJ-2025-001 Street Lighting Installation 2025**: closed and archived.
- Eight clearance-fee collections for the reports. Receipt images are placeholders marked *SAMPLE ONLY*.

## 5. Screens

| Page | What it is for |
|---|---|
| Dashboard | Totals, what is waiting for you, monthly spending, budget left per fund, custodians holding cash, recent activity |
| Projects / project page | Budget summary, progress, cash advances with *used / limit* bars, expenses, receipts, returns, activity, documents |
| Cash Advances / Liquidations | Each cash advance with its expenses and receipts; add expenses (drag-and-drop receipt), submit liquidation |
| Approvals | Everything waiting for the signed-in person (approve / reject with remarks, release, audit, record change) |
| Audit review | Each expense beside its receipt image; approve or flag per line |
| Return of change | Bill-and-coin counter; saves only when it equals the change exactly |
| Transactions / Collections | Full ledger with filters; void with reason |
| Reports | Daily, monthly, year-end, project liquidation, custodian accountability — **Print** (with signature lines) and **Export CSV** |
| Archive | Closed projects, read-only, searchable by name, code, year |
| Funds, Users, Audit Log | Administration |

## 6. Tests

```powershell
cd "C:\IM Project\BarangayFundsSystem\api"
php artisan test
```
14 feature tests (in-memory SQLite — the real database is not touched) cover the whole scenario end to end and the key rules:
cash advances cannot exceed the budget, expenses cannot exceed the release, the bill-and-coin count must equal the change,
a custodian sees only their own cash advances, a project cannot close until everything is settled, budgets cannot exceed the fund,
roles are enforced, voiding keeps the record but removes it from totals, and the two-step sign-in.

## 7. ERD (MySQL Workbench 8.0)

The structure is exported to `C:\IM Project\backups\schema.sql`. In MySQL Workbench:
**File → Import → Reverse Engineer MySQL Create Script…** → choose `schema.sql` → tick **Place imported objects on a diagram** → **Execute** → **Next** → **Finish**.
To export it again after a change:
```powershell
C:\xampp\mysql\bin\mysqldump.exe -u root --no-data --triggers barangay_funds > "C:\IM Project\backups\schema.sql"
```

## 8. Project structure

```
api/                         Laravel backend
  app/Models                 Fund, Project, Allocation, Transaction (+ subtype models), AuditLog, User
  app/Policies               who may do what, and when
  app/Services/Ledger.php    every money total (computed in centavos)
  app/Http/Controllers       one controller per area; Requests/ holds the validation
  database/migrations        the schema; seeders/ holds the demo data and sample receipts
  tests/Feature              WorkflowTest.php
frontend/                    React app
  src/pages                  one file per screen
  src/components             shared pieces (tables, dialogs, stepper, receipt viewer, ...)
  src/lib                    api.js (calls the backend), auth, formatting, navigation
docs/                        design notes for the ERD
```
Receipts are stored privately in `api/storage/app/private/receipts` and can only be opened by signed-in users allowed to see that expense.

## 9. Assumptions

- Custodians have their own accounts; the Treasurer can also record expenses for them.
- The Punong Barangay approves every project and every cash advance; the Auditor reviews every liquidation. A rejected cash advance becomes *Cancelled*.
- Change is returned after the audit approves the liquidation. If nothing is left over, the audit settles the cash advance immediately.
- Funds are the source of project budgets. Collections are reported per fund but do not add to a fund's available balance.
- Every expense needs a receipt file (JPG, PNG, or PDF up to 5 MB).
- Email is not configured: the code is written to the Laravel log and, in development, shown on the sign-in screen.
