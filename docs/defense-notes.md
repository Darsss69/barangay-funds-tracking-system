# Defense Notes — Barangay Funds Tracking System

## Demo walkthrough (about 10 minutes)

**Before the panel:**
- Start XAMPP MySQL, then `php artisan serve` (api) and `npm run dev` (frontend). Open http://localhost:5173.
- For clean data, run `php artisan migrate:fresh --seed` in `api` (this erases the database).
- Password for every account: `Barangay@2026`. The 6-digit code arrives by Gmail (or appears in the yellow *Development mode* box while email is off).

| # | Sign in as | Show | Say |
|---|---|---|---|
| 1 | Punong Barangay `punong.barangay@barangay.test` | Sign-in, then the 6-digit code | "Two-step sign-in: password plus a one-time code sent by email." |
| 2 | (same) | Dashboard → *Waiting for you* → **Approvals** → approve *Drainage Canal Desilting* | "The Punong Barangay approves every project. Rejecting requires a reason." |
| 3 | Treasurer `treasurer@barangay.test` | **Projects → PRJ-2026-001**: stepper, budget bar, cash advances with *used / limit* | "₱500,000 from BDF: ₱100,000 to Yabo for cement, ₱400,000 to Juan." |
| 4 | (same) | Open **CA-2026-001 (Yabo)** | "330 bags × ₱300 = ₱99,000 with its receipt; ₱1,000 returned as 1 × ₱500, 3 × ₱100, 4 × ₱50; **Settled**." |
| 5 | (same) | Project → **Receipts** tab, then **Activity** tab | "Every receipt is kept, and every action is in the timeline." |
| 6 | Custodian `juan@barangay.test` | His cash advance → **Add expense** with a photo → watch *Balance to return* → **Submit liquidation** | "Amount = quantity × unit cost, computed by the server. He can't spend more than he received, and he only sees his own money." |
| 7 | Auditor `auditor@barangay.test` | **Approvals → Liquidations → Review**: line beside receipt; flag one line → **Return for correction** | "The auditor checks every line against its receipt." |
| 8 | Juan, then Auditor | Edit the flagged line, resubmit; auditor approves | "The correction loop." |
| 9 | Treasurer | **Record return of change**: enter a wrong count first (Save disabled, "still missing"), then the exact count | "The bills and coins must equal the change exactly, or it cannot be saved." |
| 10 | (same) | **Reports → Daily cash report** (today), **Project liquidation report → Print** | "What was spent on any day, and a signed final report." |
| 11 | Punong Barangay | Close the project, archive it, find it in **Archive** by name or year | "Closed projects are read-only and searchable." |
| 12 | (same) | **Audit Log** | "Who did what, when, from which IP. It cannot be edited or deleted." |

Backup if something fails live: the screenshots in [docs/screenshots](screenshots) and the [functions document](functions.md#5-screenshots).

---

## Likely questions and short answers

**1. Why a supertype/subtype (generic entity) for transactions?**
Releases, expenses, refunds and collections all share an amount, date, fund, reference number, recorder, and posted/void status. They differ in their details: a DV number, a receipt, a bill count, a payor. Putting the shared part in `transactions` lets every report read **one table**, and voiding and auditing are written **once**. Each subtype table keeps only its own columns, so there are no empty columns and no invalid mixes. See [erd.md](erd/erd.md#the-generic-entity-transaction-and-its-subtypes).

**2. Why not one big table, or four separate tables?**
- **One table:** mostly empty columns, and nothing stops an "expense" with no receipt or a "collection" with a supplier.
- **Four tables:** every report needs a `UNION`, and the void and audit rules are repeated four times.
- **The supertype/subtype design** gets the benefits of both.

**3. How do you know a transaction is only one type?**
- **Discriminator:** the `type` column says which subtype it is, and it is an ENUM.
- **One row per subtype:** each subtype table's primary key is also its foreign key to `transactions.id`, so there can be at most one row per subtype.
- **All-or-nothing writes:** the application writes the supertype row and its one subtype row in a single database transaction, so they are always saved together or not at all.
- **Notation:** the specialization is **disjoint** (the "d" circle) and **total** (the double line).

**4. How does the audit trail work?**
- **What is logged:** every create, update, status change, approval, release, return, void, login, failed login, and logout writes a row to `audit_logs`. The row records who, what action, which record, the old and new values (JSON), the IP address, and the time.
- **Cannot be changed:** database **triggers** reject any `UPDATE` or `DELETE` on that table, and the application blocks it too. Not even the Admin can change it.
- **Where it shows:** the project *Activity* timeline and the *Audit Log* page.

**5. Why void instead of delete?**
Deleting money records would erase evidence. A wrong entry is **voided with a reason**: it stays visible, greyed out, with who voided it and when, but it no longer counts in any total. A database trigger blocks deleting any transaction at all. Voiding is also restricted. For example, an expense cannot be voided while the auditor has the liquidation, and nothing can be voided in a closed project.

**6. How does the OTP sign-in work?**
1. After a correct password, the server makes a random 6-digit code.
2. It stores **only a hash** of the code in the cache, for **5 minutes**, and emails the code to the user.
3. The user types the code. The server compares it to the hash.
4. After **5 wrong tries** the user must sign in again. The code works **once**, and the sign-in endpoints are rate-limited.
5. Only then does the user get an API token.
6. The code is really emailed through Gmail (SMTP with an App Password). Only when email is switched off (`MAIL_MAILER=log`) and `APP_DEBUG=true` is the code also shown on screen, for offline demos.

See [sign-in-otp.md](flow/sign-in-otp.md).

**7. How are the denominations validated?**
- **On screen:** the Treasurer enters how many of each bill and coin, the screen adds them up live, and **Save stays disabled** until the total equals the change exactly.
- **On the server, again:**
  - it accepts only real Philippine denominations (₱1000 … ₱20 bills; ₱20 … ₱0.25 coins)
  - it rejects duplicates
  - it computes each subtotal itself
  - it compares the total with *released − expenses* **in centavos (whole numbers)**, so there are no rounding errors
- **If it doesn't match,** nothing is saved.
- **Where it is stored:** the breakdown goes in `refund_denominations`.

**8. Can the browser fake a total?**
No. The browser never sends totals. The server computes the expense amount (quantity × unit cost), the balances, and every report figure from **posted** transactions only, in centavos.

**9. How are permissions enforced?**
On the server, with Laravel **policies** and **gates**. They check both the role and the record's status (for example, *only the Treasurer can release, and only an approved cash advance*). A blocked request gets **403**. The screens hide buttons the role cannot use, but the server is what enforces the rule. See the [permissions matrix](functions.md#4-permissions-matrix).

**10. What stops a custodian from overspending, or seeing other people's money?**
- **Overspending:** expenses can never exceed the cash released.
- **Privacy:** a custodian can only see and liquidate **their own** cash advances. Lists, receipts, and the API are all filtered, and opening another person's cash advance returns 403.

**11. What if a receipt is fake or wrong?**
- **Line-by-line review:** the auditor sees each line beside its receipt image and can **flag** it with a reason.
- **Correction or void:** a flagged line sends the liquidation back for correction. The custodian fixes it, or the Treasurer voids it with a reason.
- **Nothing is erased:** the original receipt file and every change stay in the audit log.

**12. Why is the audit done before the change is returned?**
The change equals *released − approved expenses*. Until the auditor confirms the expenses, the exact change is not known. If nothing is left over, the cash advance is settled right after the audit.

**13. What happens to the returned change and unspent budget?**
- **Within the project:** a settled cash advance only "uses" what was actually spent, so the returned amount becomes available again in the project (the *Remaining* figure).
- **Back to the fund:** when a project is closed, only what it actually spent counts against the fund. The rest goes back to the fund's available balance.

**14. Two people click at the same time. Can a budget be exceeded?**
No. Every multi-step write runs inside a **database transaction**, with the project or cash advance row **locked** while the budget or balance is checked.

**15. Is the database normalized?**
Yes, to third normal form:
- Derived values (balances, remaining budget) are **computed, not stored**.
- The weak entity `refund_denominations` has a unique key on (refund, kind, denomination).
- The only intentional redundancy is `transactions.project_id`, which could be found through the allocation. It is kept for fast project reports and is always set by the server from the allocation.

**16. How do you know it works?**
- **Automated tests:** 21 feature tests (`php artisan test`) cover the whole professor scenario end to end, plus each rule: budget limits, the release limit, an exact denomination count, custodian visibility, closing only when settled, roles, voiding, the correction loop, sign-in (including the real email), and account deactivation (stored as `is_active = 0`, logged, signs the user out, blocks sign-in), and paged lists whose totals still cover every page.
- **Manual walkthrough:** every role was also tested through the full lifecycle in the browser.

**17. Where are receipts stored, and are they safe?**
In `storage/app/private/receipts`, outside the public web folder. A receipt can only be opened through a signed-in API request, and only by users allowed to see that expense. Files are limited to JPG, PNG, or PDF, at most 5 MB.

**18. Limitations and future work?**
- **Backups:** automatic database backups.
- **More reports:** SMS reminders for due dates, and COA-format report templates.
- **Scale:** support for several barangays.
- **Hosting:** deployment on a server with HTTPS.

**19. What is the difference between your conceptual, logical, and physical models?**
- **Conceptual** ([EER diagram](erd/erd.md#1-conceptual-model-eer-diagram)): the business view. It shows entities, relationships with cardinality, and the TRANSACTION supertype with its subtypes, but no tables or keys.
- **Logical** ([logical model](erd/erd.md#2-logical-model-relational-schema-3nf)): the same design as **relations** with primary and foreign keys, normalized to 3NF. It has no data types, so it would work on any relational database.
- **Physical** ([physical model](erd/erd.md#3-physical-model-mysql--mariadb) and [schema.sql](schema/schema.sql)): the MySQL/MariaDB implementation, with data types (`DECIMAL(14,2)`, `ENUM`, …), NOT NULL, indexes, foreign-key rules and triggers. This is exactly what phpMyAdmin and Workbench show.
