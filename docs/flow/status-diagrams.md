# Status diagrams

Every project and every cash advance has a **status**. These diagrams show every allowed change of status and **who** (or what) causes it. A change that is not drawn is refused by the server.

## Project

<!-- png: status-project -->
```mermaid
stateDiagram-v2
  state "Draft" as Draft
  state "For approval" as ForApproval
  state "Approved" as Approved
  state "Ongoing" as Ongoing
  state "For closing" as ForClosing
  state "Closed" as Closed
  state "Archived" as Archived
  state "Rejected" as Rejected

  [*] --> Draft : Treasurer/Admin creates
  Draft --> ForApproval : submit (budget ≤ fund available)
  ForApproval --> Approved : Punong Barangay approves
  ForApproval --> Rejected : Punong Barangay rejects (remarks)
  Rejected --> ForApproval : edit and resubmit
  Approved --> Ongoing : first cash released (auto)
  Ongoing --> ForClosing : every cash advance settled (auto)
  ForClosing --> Ongoing : another cash advance added (auto)
  ForClosing --> Closed : Punong Barangay/Admin closes
  Closed --> Archived : Punong Barangay/Admin archives
  Archived --> [*]
```

- **Editing:** only *Draft* and *Rejected* projects can be edited.
- **Closing:** a project can be closed only when every cash advance is settled or cancelled. A project that never released any cash can also be closed from *Approved*.
- **Read-only:** *Closed* and *Archived* projects cannot be changed. Their records cannot be voided.

## Allocation (cash advance)

<!-- png: status-allocation -->
```mermaid
stateDiagram-v2
  state "For approval" as ForApproval
  state "Approved" as Approved
  state "Released" as Released
  state "Liquidating" as Liquidating
  state "Submitted" as Submitted
  state "Returned for correction" as Returned
  state "Audited" as Audited
  state "Settled" as Settled
  state "Cancelled" as Cancelled

  [*] --> ForApproval : Treasurer/Admin creates (≤ budget left)
  ForApproval --> Approved : Punong Barangay approves
  ForApproval --> Cancelled : PB rejects / Treasurer cancels (reason)
  Approved --> Cancelled : Treasurer/Admin cancels (reason)
  Approved --> Released : Treasurer releases (DV no.)
  Released --> Approved : release voided
  Released --> Liquidating : first expense recorded (auto)
  Released --> Submitted : submitted with no expenses
  Liquidating --> Submitted : custodian submits liquidation
  Submitted --> Returned : Auditor flags lines
  Returned --> Submitted : corrected and resubmitted
  Submitted --> Audited : Auditor approves every line
  Audited --> Settled : change returned exactly (or none left, auto)
  Settled --> Audited : return of change voided
  Settled --> [*]
  Cancelled --> [*]
```

- **Cash with the custodian:** the cash is in the custodian's hands from *Released* until *Settled*.
- **Overdue:** a cash advance that is *Released*, *Liquidating* or *Returned for correction* past its due date shows as **Overdue** in red.

## Transaction (any money record)

<!-- png: status-transaction -->
```mermaid
stateDiagram-v2
  direction LR
  state "Posted" as Posted
  state "Void" as Void
  [*] --> Posted : recorded (release, expense, refund, collection)
  Posted --> Void : Treasurer/Admin voids with a reason
  Void --> [*]
```

A voided record is **never deleted**. It stays visible, greyed out with its reason, and is left out of every total. The database itself blocks deleting a transaction.
