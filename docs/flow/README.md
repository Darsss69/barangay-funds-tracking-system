# System flow — Barangay Funds Tracking System

| Diagram | File | Picture |
|---|---|---|
| Overall process, swimlanes by role (full project lifecycle) | [lifecycle.md](lifecycle.md) | [png](img/lifecycle-swimlanes.png) · [flowchart png](img/lifecycle-flowchart.png) |
| Sign-in with a one-time code (OTP) | [sign-in-otp.md](sign-in-otp.md) | [sequence png](img/sign-in-otp-sequence.png) · [after sign-in png](img/sign-in-after.png) |
| Liquidation, audit (with correction loop) and return of change (with denomination check) | [liquidation-audit-return.md](liquidation-audit-return.md) | [expenses](img/liquidation-1-expenses.png) · [audit](img/liquidation-2-audit.png) · [return](img/liquidation-3-return.png) |
| Status diagrams: Project, Allocation, Transaction | [status-diagrams.md](status-diagrams.md) | [project](img/status-project.png) · [allocation](img/status-allocation.png) · [transaction](img/status-transaction.png) |
| Context diagram (Level 0) and Level 1 DFD | [context-dfd.md](context-dfd.md) | [context](img/context-diagram.png) · [level 1](img/dfd-level-1.png) |

GitHub draws the Mermaid diagrams inside the `.md` files directly. The PNG and SVG copies in [`img/`](img) are for printing and slides.

**Regenerating the pictures** (after editing a diagram):
```powershell
cd docs
npm install      # first time only
npm run flow     # build-swimlane.mjs + build-dfd.mjs + render-flows.mjs → img/*.svg and *.png
```
- **Mermaid diagrams:** `render-flows.mjs` renders every ` ```mermaid ` block, using the Mermaid library inside headless Chrome. The PNG name comes from the `<!-- png: name -->` line above each block.
- **Hand-placed diagrams:** the swimlane diagram and the Level 1 DFD are drawn by their own scripts on a fixed grid. Mermaid's automatic layout cannot keep swimlanes in order or keep those lines from crossing.
