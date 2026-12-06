# Functions of the System — Barangay Funds Tracking System

This document lists every module and function, **who** can use it, **what** it does, and the **business rule** the server enforces. Every permission is checked on the server (Laravel policies in `api/app/Policies` and gates in `AppServiceProvider`). The screens only hide buttons a role cannot use. If someone calls the API directly without permission, the server answers **403 Forbidden**.

**Contents:** [1. Modules](#1-modules) · [2. Functions by role](#2-functions-by-role-use-cases) · [3. Automatic functions](#3-automatic-system-functions) · [4. Permissions matrix](#4-permissions-matrix) · [5. Screenshots](#5-screenshots)

Related: [process flow](flow/README.md) · [ER diagrams](erd/erd.md) · [data dictionary](schema/data-dictionary.md)

---

## 1. Modules

| Module | Screens | Purpose |
|---|---|---|
| **Authentication** | Sign in, verification code | Two-step sign-in (password + emailed 6-digit code), log out |
| **Dashboard** | Dashboard | Totals, what is waiting for you, monthly spending, budget left, custodians holding cash, recent activity (different for each role) |
| **Funds** | Funds | Annual appropriations by source (BDF 20%, DRRM 5%, SK 10%, IRA, Local Revenue) |
| **Projects** | Projects, project page | Project budgets, approval, progress, close, and archive |
| **Cash advances** | Cash Advances, cash advance page | Money assigned to accountable custodians: approval and release |
| **Liquidation** | Cash advance page, Liquidations | Expenses with receipt files, then submitting the liquidation |
| **Audit** | Audit review | Line-by-line review of each liquidation against its receipts |
| **Return of change** | Return of change | Recording unspent change, counted bill by bill and coin by coin |
| **Approvals inbox** | Approvals | Everything waiting for the signed-in person, in one place |
| **Ledger** | Transactions, Collections | Every peso in or out, with filters; void with a reason; income (collections) |
| **Reports** | Reports | Daily, monthly, year-end, project liquidation, custodian accountability, each printable and exportable to CSV |
| **Archive** | Archive | Closed projects, read-only, searchable by name, code, and year |
| **Administration** | Users, Audit Log | Accounts and roles; the history of every action |
| **Search** | Top bar | Find a project or cash advance by code or name |

---

## 2. Functions by role (use cases)

### 2.1 Every signed-in user

| # | Function | What it does | Business rule |
|---|---|---|---|
| U1 | Sign in | Email and password, then the 6-digit code sent to the email | Code is hashed, expires in 5 minutes, allows 5 tries, works only once; login is rate-limited; deactivated accounts cannot sign in |
| U2 | Resend code | Sends a new code | At most 5 per minute; a 30-second wait on screen |
| U3 | View dashboard | Shows the totals and tasks for the user's role | A custodian sees only their own cash advances |
| U4 | Search | Finds projects and cash advances by code or name | Results respect what the role may see |
| U5 | Choose fiscal year | Filters lists and totals by year | — |
| U6 | View projects, cash advances, transactions | Lists and detail pages with statuses, progress, receipts | A custodian sees only projects and transactions of **their own** cash advances |
| U7 | View a receipt | Opens the receipt photo or PDF | Files are private; served only to users allowed to see that expense |
| U8 | Log out | Ends the session after a confirmation dialog | The API token is deleted; written to the audit log |

### 2.2 Admin

| # | Function | What it does | Business rule |
|---|---|---|---|
| A1 | Add user | Creates an account with name, email, role, position, and password | Email unique; password at least 8 characters with letters and numbers; no public sign-up |
| A2 | Edit user / reset password | Changes details or sets a new password | An Admin cannot change their own role or deactivate themselves |
| A3 | Deactivate / activate user | Blocks or restores sign-in | Accounts are never deleted (history stays); a deactivated user is signed out on the next request |
| A4 | Add / edit fund | Records an annual appropriation | Code unique, e.g. BDF-2026; the appropriation cannot go below what projects already committed |
| A5 | Create / edit / submit project | Same as the Treasurer (T1–T3) | Same rules |
| A6 | Create / edit / cancel cash advance | Same as the Treasurer (T4–T5) | Same rules |
| A7 | Close project | Closes a finished project and finalizes its report | Only when **every** cash advance is settled or cancelled |
| A8 | Archive project | Moves a closed project to the Archive | Only closed projects; archived projects are read-only |
| A9 | Void a record | Cancels a wrong money record with a reason | See T11 |
| A10 | View audit log, reports, archive | Read-only views | — |

### 2.3 Punong Barangay

| # | Function | What it does | Business rule |
|---|---|---|---|
| P1 | Approve project | Approves a project submitted by the Treasurer | Only projects *For approval*; the budget is re-checked against the fund's available balance |
| P2 | Reject project | Sends it back with a reason | Remarks are **required**; the Treasurer can edit and resubmit |
| P3 | Approve cash advance | Allows the Treasurer to release the cash | Only cash advances *For approval* |
| P4 | Reject cash advance | Cancels it with a reason | Remarks required; the amount returns to the project budget |
| P5 | Close project | Same as A7 | Same rule |
| P6 | Archive project | Same as A8 | Same rule |
| P7 | Review approvals inbox | Sees everything waiting for approval, and projects ready to close | — |
| P8 | View reports, archive, audit log | Read-only | — |

### 2.4 Treasurer

| # | Function | What it does | Business rule |
|---|---|---|---|
| T1 | Create project | Name, description, fund, budget, dates; saved as *Draft* | Budget ≤ the fund's **available balance**; end date on or after start date; code generated automatically (PRJ-2026-001) |
| T2 | Edit project | Changes a draft or rejected project | Only *Draft* or *Rejected* |
| T3 | Submit project for approval | Sends it to the Punong Barangay | Budget re-checked against the fund |
| T4 | Create cash advance | Custodian, purpose, amount, liquidation due date | Total of all cash advances ≤ project budget; custodian must be an active user with role Custodian; due date today or later; code generated (CA-2026-001) |
| T5 | Edit / cancel cash advance | Changes or cancels it before release | Edit only while *For approval*; cancel only before release, with a reason |
| T6 | Release cash | Records the DV number, date, cash or check (check number), and who received it | Only approved cash advances; the amount released always equals the approved amount; project becomes *Ongoing* |
| T7 | Record expense on a custodian's behalf | Same as C1 | Same rules |
| T8 | Record return of change | Counts the returned bills and coins and records the Official Receipt | Only after the audit; the count must **exactly** equal released − expenses (checked in centavos); only real bills and coins (₱1000, 500, 200, 100, 50, 20 bills; ₱20, 10, 5, 1, 0.25 coins); cash advance becomes *Settled* |
| T9 | Record collection | Income with OR number, payor, nature, fund, amount, date | Amount greater than zero; date not in the future |
| T10 | Add / edit fund | Same as A4 | Same rule |
| T11 | Void a record | Marks a release, expense, refund, or collection as void with a reason | **Never deleted**; the record stays visible, greyed out, and is left out of totals. Not allowed on closed or archived projects. A release can be voided only before expenses are recorded; an expense only while the liquidation is not with the auditor; voiding a refund re-opens the settlement |
| T12 | Print / export reports | Daily, monthly, year-end, project liquidation, custodian accountability | Printouts carry signature lines (Prepared / Reviewed / Approved by) |

### 2.5 Custodian (accountable person)

| # | Function | What it does | Business rule |
|---|---|---|---|
| C1 | Record expense | Item, quantity, unit, unit cost, supplier, receipt or invoice number, date, and a **receipt photo or PDF** (drag and drop) | Only on **their own** released cash advance; receipt file required (JPG, PNG, PDF, max 5 MB); amount = quantity × unit cost, computed by the server; expenses can never exceed the cash released; the screen shows the balance to return as you type |
| C2 | Edit a flagged expense | Corrects a line the auditor flagged | The line goes back to *Pending review*; the old receipt file is kept for the record |
| C3 | Submit liquidation | Sends all expenses to the Auditor | Not allowed while a flagged line is still uncorrected |
| C4 | Track own cash advances | Sees amounts, due dates, overdue warnings, and the auditor's remarks | Sees **only** their own; the dashboard warns "due in 2 days", "overdue", or "returned for correction" |

### 2.6 Auditor

| # | Function | What it does | Business rule |
|---|---|---|---|
| D1 | Review liquidation | Each expense line shown **beside its receipt image**, with quantity × unit cost checked | Only submitted liquidations |
| D2 | Approve or flag each line | *Receipt matches*, or *Flag* with a reason | A flagged line needs a reason; every line must be reviewed |
| D3 | Approve liquidation | Marks the cash advance *Audited* | Only when **every** line is approved; if nothing is left to return, it becomes *Settled* at once |
| D4 | Return for correction | Sends it back to the custodian | Remarks required |
| D5 | View reports, archive, audit log | Read-only | — |

---

## 3. Automatic system functions

| Trigger | What the system does |
|---|---|
| First cash released for a project | Project → *Ongoing* |
| First expense recorded | Cash advance → *Liquidating* |
| Audit approved and nothing left over, or change recorded exactly | Cash advance → *Settled* |
| Every cash advance of a project settled or cancelled | Project → *For closing* (back to *Ongoing* if a new cash advance is added) |
| Open cash advance past its due date | Shown as **Overdue** in red; listed in the custodian accountability report |
| Any create, update, status change, approval, release, return, void, login, logout | A row is written to the **audit log**, which cannot be edited or deleted (database triggers) |
| Any total, balance, or report figure | Computed on the server from **posted** transactions only (voided ones excluded) |
| Codes | PRJ-<year>-<number> and CA-<year>-<number> generated in sequence |

---

## 4. Permissions matrix

✔ = allowed · **own** = only their own cash advances · — = not allowed

| Function | Admin | Punong Barangay | Treasurer | Custodian | Auditor |
|---|:-:|:-:|:-:|:-:|:-:|
| Sign in, dashboard, search, log out | ✔ | ✔ | ✔ | ✔ | ✔ |
| Manage users | ✔ | — | — | — | — |
| Add / edit funds | ✔ | — | ✔ | — | — |
| View funds | ✔ | ✔ | ✔ | — | ✔ |
| Create / edit / submit projects | ✔ | — | ✔ | — | — |
| Approve / reject projects | — | ✔ | — | — | — |
| Create / edit / cancel cash advances | ✔ | — | ✔ | — | — |
| Approve / reject cash advances | — | ✔ | — | — | — |
| Release cash | — | — | ✔ | — | — |
| Record / edit expenses, submit liquidation | — | — | ✔ (on behalf) | **own** | — |
| Audit liquidations | — | — | — | — | ✔ |
| Record return of change (denominations) | — | — | ✔ | — | — |
| Record collections | ✔ | — | ✔ | — | — |
| Void records | ✔ | — | ✔ | — | — |
| Close and archive projects | ✔ | ✔ | — | — | — |
| View projects, cash advances, transactions | ✔ | ✔ | ✔ | **own** | ✔ |
| View receipts | ✔ | ✔ | ✔ | **own** | ✔ |
| Approvals inbox | ✔ | ✔ | ✔ | — | ✔ |
| Collections, reports, archive | ✔ | ✔ | ✔ | — | ✔ |
| Audit log | ✔ | ✔ | — | — | ✔ |

**Separation of duties:**
- **Nobody approves their own work:** the person who creates a project or cash advance (Treasurer) cannot approve it (Punong Barangay).
- **The person who spends** (Custodian) cannot audit the spending (Auditor) or record the returned change (Treasurer).
- **Only the Treasurer** handles cash in and out (release, return of change).

---

## 5. Screenshots

All screenshots were taken with the seed data at 1440 × 900. The receipts in the seed data are placeholders marked *SAMPLE ONLY*.

| | |
|---|---|
| **Sign in** (step 1)<br>![Sign in](screenshots/01-sign-in.png) | **Verification code** (step 2, with the development-mode box)<br>![Code](screenshots/02-sign-in-code.png) |
| **Dashboard: Treasurer**<br>![Dashboard](screenshots/03-dashboard-treasurer.png) | **Dashboard: Custodian** (own money only)<br>![Custodian dashboard](screenshots/20-dashboard-custodian.png) |
| **Projects**<br>![Projects](screenshots/04-projects.png) | **Project page**: stepper, budget summary, cash advances with used / limit<br>![Project](screenshots/05-project-detail.png) |
| **Receipts tab**<br>![Receipts](screenshots/06-project-receipts.png) | **Cash advances**: custodians with used / limit bars<br>![Cash advances](screenshots/07-cash-advances.png) |
| **Liquidation**: expenses with receipts and the add-expense form<br>![Liquidation](screenshots/08-liquidation-add-expense.png) | **Settled cash advance**: Yabo's ₱1,000 change returned<br>![Settled](screenshots/09-cash-advance-settled.png) |
| **Approvals inbox** (Punong Barangay)<br>![Approvals](screenshots/17-approvals-punong-barangay.png) | **Audit review**: each line beside its receipt<br>![Audit review](screenshots/21-audit-review.png) |
| **Return of change**: exact count, Save enabled<br>![Exact](screenshots/22-return-of-change-exact.png) | **Return of change**: ₱3,500 missing, Save disabled<br>![Short](screenshots/23-return-of-change-short.png) |
| **Transactions**<br>![Transactions](screenshots/10-transactions.png) | **Collections**<br>![Collections](screenshots/11-collections.png) |
| **Funds**<br>![Funds](screenshots/12-funds.png) | **Reports**<br>![Reports](screenshots/13-reports.png) |
| **Project liquidation report** (printable)<br>![Project report](screenshots/14-report-project-liquidation.png) | **Daily cash report**<br>![Daily](screenshots/15-report-daily.png) |
| **Year-end report**<br>![Year-end](screenshots/16-report-year-end.png) | **Archive**<br>![Archive](screenshots/18-archive.png) |
| **Archived project** (read-only)<br>![Archived](screenshots/19-archived-project.png) | **Users**<br>![Users](screenshots/24-users.png) |
| **Audit log**<br>![Audit log](screenshots/25-audit-log.png) | |
