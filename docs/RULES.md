# Rules and thresholds

Draft content for review. Constants are in `src/lib/thresholds.ts`. The engine is `src/lib/rules.ts`. Nothing here ranks a contractor or names a winner.

Thresholds, each shown with the words "general facility-management rule of thumb":

- Deposit more than 30% and at most 50%: Medium (R11)
- Deposit more than 50%: High (R12)
- Price more than 25% below the comparison value: Medium (R18)
- Payment parts may differ from 100% by at most 0.5 percentage point (R14)
- Itemized lines may differ from the base price by at most $1 (R19)

| Id | Trigger | Severity |
| --- | --- | --- |
| R1 | One bid includes a scope item and another excludes it or does not state it | Medium on the excluded or not-stated bid |
| R2 | A scope item is not stated, and R1 does not already cover it | Note |
| R3 | A scope item is excluded, and no other bid includes it | Note |
| R4 | Open allowance with no dollar cap | High |
| R5 | Capped allowances differ, or one bid caps an allowance and another has none | Note |
| R6 | Labor warranty not stated | Medium |
| R7 | Material warranty not stated | Medium |
| R8 | Stated labor or material warranty lengths differ | Note on the shorter bid |
| R9 | One warranty is stated and the other is not | Medium |
| R10 | Exclusions not stated, or none listed and notes blank | Medium |
| R11 | Deposit more than 30% and at most 50% | Medium |
| R12 | Deposit more than 50% | High |
| R13 | Final payment is 0% or not stated | Medium |
| R14 | Deposit + progress + final entered and not 100% within 0.5 point | Note |
| R15 | Insurance proof missing, requested, or not stated | High if missing, otherwise Medium |
| R16 | Trade license missing, requested, or not stated. "Not required for this trade" raises nothing | High if missing, otherwise Medium |
| R17 | Written approval before extra work is no, or not stated | Medium if no, Note if not stated |
| R18 | Low outlier using Quoted Total | Medium |
| R19 | Itemized lines differ from the base price by more than $1 | Note |
| R20 | Start or completion is blank | Note |

Scope items for R1-R3: permits and inspections; debris haul-off and disposal; site protection, cleanup and restoration.

With 2 entered bids, R18 compares each bid with the other. With 3 entered bids, it uses the average of the other two. A bid that is exactly 25% below does not raise R18. A deposit of exactly 30% does not raise R11. A deposit of exactly 50% raises R11 and not R12.

Flags sort by severity (High, Medium, Note), then bid order, then rule id.
