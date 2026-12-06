# Liquidation, audit, and return of change

This is what happens after the Treasurer releases a cash advance, until it is **settled**. It includes the correction loop and the bill-and-coin check.

## 1. Recording expenses and submitting the liquidation

<!-- png: liquidation-1-expenses -->
```mermaid
flowchart TD
  S(["Released:<br/>custodian holds the cash"]) --> E["Enter one expense:<br/>item · qty × unit cost<br/>supplier · receipt no.<br/>receipt photo or PDF"]
  E --> V1{"Receipt file OK?<br/>JPG / PNG / PDF, ≤ 5 MB"}
  V1 -- "No: error under the field" --> E
  V1 -- Yes --> V2{"Amount ≤ cash<br/>not yet spent?"}
  V2 -- "No: error, more than<br/>the cash left" --> E
  V2 -- Yes --> SV["Saved, pending review<br/>status: Liquidating"]
  SV --> M{"More<br/>purchases?"}
  M -- Yes --> E
  M -- No --> SUB(["Submit liquidation<br/>status: Submitted"])

  classDef ok fill:#ecfdf3,stroke:#15803d,color:#111;
  class SUB ok;
```

The amount is always **quantity × unit cost, computed by the server**. The browser never sends a total.

## 2. Audit, with the correction loop

<!-- png: liquidation-2-audit -->
```mermaid
flowchart TD
  SUB(["Submitted"]) --> R["Auditor checks every line<br/>beside its receipt image"]
  R --> F{"Any line<br/>flagged?"}
  F -- "Yes" --> RC["Return for correction<br/>remarks required<br/>status: Returned for correction"]
  RC --> FX["Custodian edits the flagged line<br/>(back to pending), or the<br/>Treasurer voids it with a reason"]
  FX -- "resubmit" --> SUB
  F -- "No" --> OK(["Approve liquidation<br/>status: Audited"])

  classDef bad fill:#fef2f2,stroke:#b91c1c,color:#111;
  classDef ok fill:#ecfdf3,stroke:#15803d,color:#111;
  class RC bad;
  class OK ok;
```

The auditor must mark **every** line, either *receipt matches* or *flagged with a reason*. "Approve liquidation" stays disabled while any line is flagged or not yet reviewed.

## 3. Return of change, with the denomination check

<!-- png: liquidation-3-return -->
```mermaid
flowchart TD
  AUD(["Audited"]) --> B{"Balance = released − expenses<br/>more than ₱0?"}
  B -- "No: spent exactly" --> SET
  B -- Yes --> C["Treasurer counts the cash:<br/>how many of each bill<br/>and each coin"]
  C --> EQ{"Bills + coins total<br/>exactly equals the balance?"}
  EQ -- "No: Save disabled" --> C
  EQ -- Yes --> OR["Enter OR no. and date, Save<br/>(server checks again in centavos)"]
  OR --> SET(["Cash advance Settled"])
  SET --> P{"All cash advances of<br/>the project settled?"}
  P -- Yes --> FC(["Project: For closing"])
  P -- No --> W(["Wait for the others"])

  classDef ok fill:#ecfdf3,stroke:#15803d,color:#111;
  class SET,FC ok;
```

## The denomination check, step by step
Example from the seed data: Yabo received **₱100,000**, spent **₱99,000** (330 bags × ₱300), so the change is **₱1,000**.

| Count entered | Total | Result |
|---|---|---|
| 1 × ₱500 + 3 × ₱100 | ₱800.00 | "₱200.00 still missing", Save disabled |
| 1 × ₱500 + 3 × ₱100 + 5 × ₱50 | ₱1,050.00 | "₱50.00 too much", Save disabled |
| **1 × ₱500 + 3 × ₱100 + 4 × ₱50** | **₱1,000.00** | **"Exactly matches the change"**: Save enabled |

The screen checks the total as you type. The **server checks it again** before saving, so a wrong total can never be stored:
- it rejects any bill or coin that does not exist (e.g. a ₱300 bill)
- it rejects the same denomination listed twice
- it computes every subtotal itself
- it compares totals in centavos, so there is no rounding error

The breakdown is stored in `refund_denominations` (see the [data dictionary](../schema/data-dictionary.md#6-refund_denominations)).
