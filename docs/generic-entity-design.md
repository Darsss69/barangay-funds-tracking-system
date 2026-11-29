# Generic Entity Design: the `transactions` supertype

**Barangay Funds Tracking System** · database design note

## The problem
Four different things move barangay money:

| Event | Example | Extra facts it needs |
|---|---|---|
| **Release** | ₱100,000 cash advance handed to Yabo | DV number, cash or check, check number, received by |
| **Expense** | 330 bags of cement × ₱300 | item, quantity, unit, unit cost, supplier, receipt number, receipt file, audit review |
| **Refund** | ₱1,000 change returned | Official Receipt number, treasurer who received it, bill-and-coin count |
| **Collection** | ₱1,200 clearance fees | OR number, payor, nature of collection |

All four share the same core facts: an **amount**, a **date**, a **fund**, a **reference number**, **who recorded it**, and whether it is **posted or void**.
The project needs both views: one ledger of *every* peso for daily, monthly, and year-end reports, *and* the type-specific details for each event.

## The design: supertype + subtypes (generalization / specialization)

```
                         ┌────────────────────────── transactions (SUPERTYPE) ─────────────────────────┐
                         │ id (PK) · type (discriminator) · fund_id · project_id · allocation_id        │
                         │ amount · transaction_date · reference_no · status (posted|void)              │
                         │ recorded_by · voided_by · voided_at · void_reason · timestamps               │
                         └──────────────────────────────────────────────────────────────────────────────┘
                              │ 1:1               │ 1:1                │ 1:1                 │ 1:1
   type = release   ┌─────────┴──────┐ ┌─────────┴────────┐ ┌─────────┴────────┐ ┌──────────┴─────────┐
                    │ release_details│ │ expense_details  │ │ refund_details   │ │ collection_details │
                    │ transaction_id │ │ transaction_id   │ │ transaction_id   │ │ transaction_id     │
                    │   (PK + FK)    │ │   (PK + FK)      │ │   (PK + FK)      │ │   (PK + FK)        │
                    │ dv_no          │ │ item_description │ │ or_no            │ │ or_no              │
                    │ payment_mode   │ │ quantity, unit   │ │ received_by (FK) │ │ payor              │
                    │ check_no       │ │ unit_cost        │ └────────┬─────────┘ │ nature_of_collection│
                    │ received_by_   │ │ supplier         │          │ 1:N       └────────────────────┘
                    │   name         │ │ receipt_no       │ ┌────────┴──────────────┐
                    └────────────────┘ │ receipt_path     │ │ refund_denominations  │
                                       │ review_status    │ │ kind (bill|coin)      │
                                       │ review_remarks   │ │ denomination, quantity│
                                       └──────────────────┘ │ subtotal              │
                                                            └───────────────────────┘
```

- **Supertype** `transactions` holds the attributes *every* money movement has.
- **Discriminator** `type` (`release | expense | refund | collection`) says which subtype a row is.
- **Subtypes** hold only the attributes of their kind. In each subtype table, **`transaction_id` is both the primary key and the foreign key** to `transactions.id`. This makes the relationship one-to-one: a transaction can have at most one detail row in a subtype.
- The specialization is **disjoint** (a transaction is exactly one type) and **total** (every transaction has a subtype). The application enforces this by always writing the supertype row and its one subtype row together in a single database transaction.
- `refund_denominations` is a weak entity under `refund_details`. It is the bill-and-coin breakdown, so the system can check that the count equals the change exactly.

## Example: Yabo's cash advance (CA-2026-001)

| transactions.id | type | amount | reference_no | subtype row |
|---|---|---|---|---|
| 6 | release | 100,000.00 | DV-2026-10-001 | release_details: check 0004521, received by Yabo |
| 7 | expense | 99,000.00 | SI-004512 | expense_details: Portland cement, 330 bags × ₱300, JMR Hardware, receipt file, *approved* |
| 8 | refund | 1,000.00 | OR-0007202 | refund_details: received by Maria Cruz → denominations 1 × ₱500, 3 × ₱100, 4 × ₱50 |

Released ₱100,000 − expenses ₱99,000 − returned ₱1,000 = **₱0 balance → Settled.**

## Why not the alternatives?

| Alternative | Problem |
|---|---|
| **One wide table** with every column | Most columns are empty on most rows (a collection has no supplier; an expense has no payor). Nothing in the database stops an "expense" with a payor and no receipt. |
| **Four unrelated tables** | Every report needs a `UNION` of four tables. Voiding, audit logging, and "who recorded it" have to be repeated four times, and nothing guarantees that reference numbers and totals are handled the same way. |
| **Supertype + subtypes (chosen)** | Reports read one table (`SELECT type, SUM(amount) FROM transactions WHERE status='posted' GROUP BY type`). The details stay strict and typed per subtype, and rules like void, audit log, and "never delete" are written once. |

## Integrity rules built into the database
- **Foreign keys** on every relationship use `ON DELETE RESTRICT`, so money records cannot be orphaned.
- **Triggers:** `transactions_no_delete` blocks deleting any transaction (a wrong entry is **voided** with a reason instead), and `audit_logs_no_update` / `audit_logs_no_delete` make the audit log append-only.
- **Money** is stored as `DECIMAL(14,2)`. Totals are computed on the server in centavos and only from rows with `status = 'posted'`, so voided rows are visible but never counted.
