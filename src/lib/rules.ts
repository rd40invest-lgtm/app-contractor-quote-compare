import { LOW_OUTLIER_WHY, RULE_OF_THUMB } from "../content/disclaimer";
import type { Bid, Draft, Flag, Severity, TriState } from "./types";
import { moneyCents, percentValue } from "./money";
import {
  DEPOSIT_HIGH_OVER_PERCENT,
  DEPOSIT_MEDIUM_OVER_PERCENT,
  LINE_TOTAL_TOLERANCE_CENTS,
  LOW_OUTLIER_OVER_PERCENT,
  PAYMENT_SUM_TOLERANCE,
} from "./thresholds";

const SEVERITY_RANK: Record<Severity, number> = { high: 0, medium: 1, note: 2 };

const SCOPE_FIELDS = [
  { key: "permits", label: "Permits and inspections" },
  { key: "debris", label: "Debris haul-off and disposal" },
  { key: "siteProtection", label: "Site protection, cleanup and restoration" },
] as const;

type ScopeKey = (typeof SCOPE_FIELDS)[number]["key"];

export function enteredBidIndexes(draft: Pick<Draft, "bids" | "bidCount">): number[] {
  const indexes: number[] = [];
  for (let i = 0; i < draft.bidCount; i += 1) {
    if (moneyCents(draft.bids[i].basePriceInput) !== null) indexes.push(i);
  }
  return indexes;
}

export function bidLabel(bid: Bid, index: number): string {
  const name = bid.name.trim();
  return name || `Contractor ${"ABC"[index] ?? index + 1}`;
}

function warrantyMonths(stated: boolean, lengthInput: string, unit: "months" | "years"): number | null {
  if (!stated) return null;
  const trimmed = lengthInput.trim();
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) return null;
  const value = Number(trimmed);
  if (!Number.isFinite(value) || value <= 0) return null;
  return unit === "years" ? value * 12 : value;
}

function formatMonths(months: number): string {
  if (months % 12 === 0) {
    const years = months / 12;
    return years === 1 ? "1 year" : `${years} years`;
  }
  return months === 1 ? "1 month" : `${months} months`;
}

function tri(bid: Bid, key: ScopeKey): TriState {
  return bid[key];
}

function flag(partial: Omit<Flag, "id">): Flag {
  return {
    ...partial,
    id: `${partial.ruleId}:${partial.bidIndex}:${partial.scope}`,
  };
}

function moreThanPercentBelow(price: number, reference: number, percent: number): boolean {
  if (reference <= 0) return false;
  return price * 100 < reference * (100 - percent);
}

export function evaluateRules(draft: Pick<Draft, "bids" | "bidCount">): Flag[] {
  const indexes = enteredBidIndexes(draft);
  if (indexes.length < 2) return [];
  const bids = draft.bids;
  const flags: Flag[] = [];

  for (const scope of SCOPE_FIELDS) {
    const values = indexes.map((index) => ({ index, value: tri(bids[index], scope.key) }));
    const someoneIncludes = values.some((row) => row.value === "included");
    const someoneExcludes = values.some((row) => row.value === "excluded");
    for (const row of values) {
      if (someoneIncludes && (row.value === "excluded" || row.value === "not_stated")) {
        flags.push(
          flag({
            ruleId: "R1",
            severity: "medium",
            bidIndex: row.index,
            scope: scope.key,
            title: "Ask about this",
            found: `${scope.label} is ${row.value === "excluded" ? "excluded" : "not stated"} on ${bidLabel(bids[row.index], row.index)}, while another bid includes it.`,
            why: "A missing scope item can show up later as an extra bill.",
            thresholdNote: false,
          }),
        );
      } else if (!someoneIncludes && row.value === "not_stated") {
        flags.push(
          flag({
            ruleId: "R2",
            severity: "note",
            bidIndex: row.index,
            scope: scope.key,
            title: "Ask about this",
            found: `${scope.label} is not stated on ${bidLabel(bids[row.index], row.index)}.`,
            why: "If the proposal is silent, you cannot tell whether the price covers this work.",
            thresholdNote: false,
          }),
        );
      } else if (!someoneIncludes && someoneExcludes && row.value === "excluded") {
        flags.push(
          flag({
            ruleId: "R3",
            severity: "note",
            bidIndex: row.index,
            scope: scope.key,
            title: "Ask about this",
            found: `${scope.label} is excluded on ${bidLabel(bids[row.index], row.index)}, and no other bid includes it.`,
            why: "You may need a separate plan and budget for this work.",
            thresholdNote: false,
          }),
        );
      }
    }
  }

  const capped: { index: number; cents: number }[] = [];
  const noneIndexes: number[] = [];
  for (const index of indexes) {
    const bid = bids[index];
    if (bid.allowance === "open") {
      flags.push(
        flag({
          ruleId: "R4",
          severity: "high",
          bidIndex: index,
          scope: "allowance",
          title: "Check this",
          found: `${bidLabel(bid, index)} lists an allowance with no dollar cap.`,
          why: "An open allowance can grow after you sign.",
          thresholdNote: false,
        }),
      );
    } else if (bid.allowance === "capped") {
      const cents = moneyCents(bid.allowanceInput);
      if (cents !== null) capped.push({ index, cents });
    } else if (bid.allowance === "none") {
      noneIndexes.push(index);
    }
  }
  const distinctCaps = new Set(capped.map((row) => row.cents));
  const capsDiffer = distinctCaps.size > 1;
  const cappedAndNone = capped.length > 0 && noneIndexes.length > 0;
  if (capsDiffer || cappedAndNone) {
    const involved = new Set<number>([...capped.map((row) => row.index), ...noneIndexes]);
    for (const index of involved) {
      flags.push(
        flag({
          ruleId: "R5",
          severity: "note",
          bidIndex: index,
          scope: "allowance",
          title: "Ask about this",
          found: `Allowance amounts are not lined up on ${bidLabel(bids[index], index)}.`,
          why: "Different allowances make the written totals harder to compare.",
          thresholdNote: false,
        }),
      );
    }
  }

  const laborMonths = indexes.map((index) => ({
    index,
    months: warrantyMonths(
      bids[index].laborStated,
      bids[index].laborLengthInput,
      bids[index].laborUnit,
    ),
  }));
  const materialMonths = indexes.map((index) => ({
    index,
    months: warrantyMonths(
      bids[index].materialStated,
      bids[index].materialLengthInput,
      bids[index].materialUnit,
    ),
  }));

  for (const index of indexes) {
    const bid = bids[index];
    if (!bid.laborStated) {
      flags.push(
        flag({
          ruleId: "R6",
          severity: "medium",
          bidIndex: index,
          scope: "labor",
          title: "Ask about this",
          found: `Labor warranty is not stated on ${bidLabel(bid, index)}.`,
          why: "You need the labor warranty in writing before you sign.",
          thresholdNote: false,
        }),
      );
    }
    if (!bid.materialStated) {
      flags.push(
        flag({
          ruleId: "R7",
          severity: "medium",
          bidIndex: index,
          scope: "material",
          title: "Ask about this",
          found: `Material warranty is not stated on ${bidLabel(bid, index)}.`,
          why: "You need the material warranty in writing before you sign.",
          thresholdNote: false,
        }),
      );
    }
    if (bid.laborStated !== bid.materialStated) {
      flags.push(
        flag({
          ruleId: "R9",
          severity: "medium",
          bidIndex: index,
          scope: "warranty-gap",
          title: "Ask about this",
          found: `On ${bidLabel(bid, index)}, one warranty is stated and the other is not stated.`,
          why: "Labor and materials are often covered by different warranties.",
          thresholdNote: false,
        }),
      );
    }
    if (bid.exclusions === "not_stated" || (bid.exclusions === "none" && !bid.exclusionNotes.trim())) {
      flags.push(
        flag({
          ruleId: "R10",
          severity: "medium",
          bidIndex: index,
          scope: "exclusions",
          title: "Ask about this",
          found:
            bid.exclusions === "not_stated"
              ? `Exclusions are not stated on ${bidLabel(bid, index)}.`
              : `${bidLabel(bid, index)} lists no exclusions and the notes are blank.`,
          why: "Unlisted exclusions are a common source of surprise costs.",
          thresholdNote: false,
        }),
      );
    }

    const deposit = percentValue(bid.depositInput);
    if (deposit !== null && deposit > DEPOSIT_HIGH_OVER_PERCENT) {
      flags.push(
        flag({
          ruleId: "R12",
          severity: "high",
          bidIndex: index,
          scope: "deposit",
          title: "Check this",
          found: `The deposit on ${bidLabel(bid, index)} is ${deposit}%, which is more than ${DEPOSIT_HIGH_OVER_PERCENT}%.`,
          why: `A large deposit is paid before the work is done. ${DEPOSIT_HIGH_OVER_PERCENT}% is a ${RULE_OF_THUMB}.`,
          thresholdNote: true,
        }),
      );
    } else if (
      deposit !== null &&
      deposit > DEPOSIT_MEDIUM_OVER_PERCENT &&
      deposit <= DEPOSIT_HIGH_OVER_PERCENT
    ) {
      flags.push(
        flag({
          ruleId: "R11",
          severity: "medium",
          bidIndex: index,
          scope: "deposit",
          title: "Ask about this",
          found: `The deposit on ${bidLabel(bid, index)} is ${deposit}%, which is more than ${DEPOSIT_MEDIUM_OVER_PERCENT}% and at most ${DEPOSIT_HIGH_OVER_PERCENT}%.`,
          why: `Ask what the deposit pays for before work starts. ${DEPOSIT_MEDIUM_OVER_PERCENT}% is a ${RULE_OF_THUMB}.`,
          thresholdNote: true,
        }),
      );
    }

    const finalPay = percentValue(bid.finalInput);
    if (bid.finalInput.trim() === "" || finalPay === 0) {
      flags.push(
        flag({
          ruleId: "R13",
          severity: "medium",
          bidIndex: index,
          scope: "holdback",
          title: "Ask about this",
          found:
            bid.finalInput.trim() === ""
              ? `Final payment at completion is not stated on ${bidLabel(bid, index)}.`
              : `Final payment at completion is 0% on ${bidLabel(bid, index)}.`,
          why: "A final holdback gives you room to confirm the work before the last payment.",
          thresholdNote: false,
        }),
      );
    }

    const progress = percentValue(bid.progressInput);
    if (deposit !== null && progress !== null && finalPay !== null) {
      const sum = Math.round((deposit + progress + finalPay) * 100) / 100;
      if (Math.abs(sum - 100) > PAYMENT_SUM_TOLERANCE) {
        flags.push(
          flag({
            ruleId: "R14",
            severity: "note",
            bidIndex: index,
            scope: "payment-sum",
            title: "Ask about this",
            found: `Deposit, progress and final payments on ${bidLabel(bid, index)} add up to ${sum}%, not 100%.`,
            why: "The payment schedule should account for the full price.",
            thresholdNote: false,
          }),
        );
      }
    }

    if (bid.insurance === "missing") {
      flags.push(
        flag({
          ruleId: "R15",
          severity: "high",
          bidIndex: index,
          scope: "insurance",
          title: "Check this",
          found: `Proof of general liability and workers' compensation insurance is missing on ${bidLabel(bid, index)}.`,
          why: "Ask for a current certificate before you sign.",
          thresholdNote: false,
        }),
      );
    } else if (bid.insurance === "requested" || bid.insurance === "not_stated") {
      flags.push(
        flag({
          ruleId: "R15",
          severity: "medium",
          bidIndex: index,
          scope: "insurance",
          title: "Ask about this",
          found:
            bid.insurance === "requested"
              ? `Proof of general liability and workers' compensation insurance was requested and is not yet received for ${bidLabel(bid, index)}.`
              : `Proof of general liability and workers' compensation insurance is not stated on ${bidLabel(bid, index)}.`,
          why: "Ask for a current certificate before you sign.",
          thresholdNote: false,
        }),
      );
    }

    if (bid.license === "missing") {
      flags.push(
        flag({
          ruleId: "R16",
          severity: "high",
          bidIndex: index,
          scope: "license",
          title: "Check this",
          found: `A state or local trade license is missing on ${bidLabel(bid, index)}.`,
          why: "You should be able to check the license before you sign.",
          thresholdNote: false,
        }),
      );
    } else if (bid.license === "requested" || bid.license === "not_stated") {
      flags.push(
        flag({
          ruleId: "R16",
          severity: "medium",
          bidIndex: index,
          scope: "license",
          title: "Ask about this",
          found:
            bid.license === "requested"
              ? `A trade license was requested and is not yet received for ${bidLabel(bid, index)}.`
              : `A state or local trade license is not stated on ${bidLabel(bid, index)}.`,
          why: "You should be able to check the license before you sign.",
          thresholdNote: false,
        }),
      );
    }

    if (bid.changeOrders === "no") {
      flags.push(
        flag({
          ruleId: "R17",
          severity: "medium",
          bidIndex: index,
          scope: "change",
          title: "Ask about this",
          found: `${bidLabel(bid, index)} does not require written approval before extra work.`,
          why: "Written approval keeps extra charges from arriving as a surprise.",
          thresholdNote: false,
        }),
      );
    } else if (bid.changeOrders === "not_stated") {
      flags.push(
        flag({
          ruleId: "R17",
          severity: "note",
          bidIndex: index,
          scope: "change",
          title: "Ask about this",
          found: `Written approval before extra work is not stated on ${bidLabel(bid, index)}.`,
          why: "Ask the contractor to confirm this in writing.",
          thresholdNote: false,
        }),
      );
    }

    if (bid.priceMode === "itemized") {
      const base = moneyCents(bid.basePriceInput);
      const amounts = bid.lineItems.map((item) => moneyCents(item.amountInput));
      const stated = amounts.filter((cents): cents is number => cents !== null);
      if (base !== null && stated.length > 0) {
        const sum = stated.reduce((total, cents) => total + cents, 0);
        if (Math.abs(sum - base) > LINE_TOTAL_TOLERANCE_CENTS) {
          flags.push(
            flag({
              ruleId: "R19",
              severity: "note",
              bidIndex: index,
              scope: "lines",
              title: "Ask about this",
              found: `Line items on ${bidLabel(bid, index)} do not add up to the quoted base price.`,
              why: "Confirm which number is the price you would be asked to pay.",
              thresholdNote: false,
            }),
          );
        }
      }
    }

    if (!bid.startInput.trim() || !bid.completionInput.trim()) {
      flags.push(
        flag({
          ruleId: "R20",
          severity: "note",
          bidIndex: index,
          scope: "timeline",
          title: "Ask about this",
          found: `Start or completion is blank on ${bidLabel(bid, index)}.`,
          why: "Dates help you compare how each contractor plans the job.",
          thresholdNote: false,
        }),
      );
    }
  }

  const laborKnown = laborMonths.filter((row) => row.months !== null) as { index: number; months: number }[];
  if (laborKnown.length >= 2) {
    const longest = Math.max(...laborKnown.map((row) => row.months));
    const longestNames = laborKnown
      .filter((row) => row.months === longest)
      .map((row) => bidLabel(bids[row.index], row.index));
    for (const row of laborKnown) {
      if (row.months < longest) {
        flags.push(
          flag({
            ruleId: "R8",
            severity: "note",
            bidIndex: row.index,
            scope: "labor-length",
            title: "Ask about this",
            found: `Labor warranty on ${bidLabel(bids[row.index], row.index)} is shorter (${formatMonths(row.months)}) than ${longestNames.join(" and ")} (${formatMonths(longest)}).`,
            why: "Warranty length is part of comparing the bids.",
            thresholdNote: false,
          }),
        );
      }
    }
  }
  const materialKnown = materialMonths.filter((row) => row.months !== null) as {
    index: number;
    months: number;
  }[];
  if (materialKnown.length >= 2) {
    const longest = Math.max(...materialKnown.map((row) => row.months));
    const longestNames = materialKnown
      .filter((row) => row.months === longest)
      .map((row) => bidLabel(bids[row.index], row.index));
    for (const row of materialKnown) {
      if (row.months < longest) {
        flags.push(
          flag({
            ruleId: "R8",
            severity: "note",
            bidIndex: row.index,
            scope: "material-length",
            title: "Ask about this",
            found: `Material warranty on ${bidLabel(bids[row.index], row.index)} is shorter (${formatMonths(row.months)}) than ${longestNames.join(" and ")} (${formatMonths(longest)}).`,
            why: "Warranty length is part of comparing the bids.",
            thresholdNote: false,
          }),
        );
      }
    }
  }

  if (indexes.length === 2) {
    const [first, second] = indexes;
    const firstPrice = moneyCents(bids[first].basePriceInput)!;
    const secondPrice = moneyCents(bids[second].basePriceInput)!;
    if (moreThanPercentBelow(firstPrice, secondPrice, LOW_OUTLIER_OVER_PERCENT)) {
      flags.push(outlierFlag(first, bids[first]));
    }
    if (moreThanPercentBelow(secondPrice, firstPrice, LOW_OUTLIER_OVER_PERCENT)) {
      flags.push(outlierFlag(second, bids[second]));
    }
  } else if (indexes.length >= 3) {
    for (const index of indexes) {
      const others = indexes.filter((other) => other !== index);
      const prices = others.map((other) => moneyCents(bids[other].basePriceInput)!);
      const median = prices.reduce((sum, price) => sum + price, 0) / prices.length;
      const price = moneyCents(bids[index].basePriceInput)!;
      if (moreThanPercentBelow(price, median, LOW_OUTLIER_OVER_PERCENT)) {
        flags.push(outlierFlag(index, bids[index]));
      }
    }
  }

  flags.sort((a, b) => {
    const bySeverity = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
    if (bySeverity !== 0) return bySeverity;
    if (a.bidIndex !== b.bidIndex) return a.bidIndex - b.bidIndex;
    if (a.ruleId !== b.ruleId) return a.ruleId.localeCompare(b.ruleId);
    return a.scope.localeCompare(b.scope);
  });
  return flags;
}

function outlierFlag(index: number, bid: Bid): Flag {
  return flag({
    ruleId: "R18",
    severity: "medium",
    bidIndex: index,
    scope: "outlier",
    title: "Ask about this",
    found: `${bidLabel(bid, index)} is more than ${LOW_OUTLIER_OVER_PERCENT}% below the comparison price.`,
    why: `${LOW_OUTLIER_WHY}. ${LOW_OUTLIER_OVER_PERCENT}% is a ${RULE_OF_THUMB}.`,
    thresholdNote: true,
  });
}

export function countBySeverity(flags: Flag[]): Record<Severity, number> {
  return {
    high: flags.filter((item) => item.severity === "high").length,
    medium: flags.filter((item) => item.severity === "medium").length,
    note: flags.filter((item) => item.severity === "note").length,
  };
}

export function countForBid(flags: Flag[], index: number): number {
  return flags.filter((item) => item.bidIndex === index).length;
}
