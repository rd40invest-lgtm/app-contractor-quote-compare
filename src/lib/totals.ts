import type { Bid, Draft } from "./types";
import { formatMoney, formatPercent, moneyCents } from "./money";

export interface BidTotal {
  index: number;
  quotedCents: number | null;
  adjustmentCents: number;
  adjustedCents: number | null;
  lineSumCents: number | null;
  lineDeltaCents: number | null;
}

export function lineSumCents(bid: Bid): number | null {
  if (bid.priceMode !== "itemized") return null;
  const amounts = bid.lineItems
    .map((item) => moneyCents(item.amountInput))
    .filter((cents): cents is number => cents !== null);
  if (amounts.length === 0) return null;
  return amounts.reduce((sum, cents) => sum + cents, 0);
}

export function adjustmentSumCents(bid: Bid): number {
  return bid.adjustments.reduce((sum, row) => sum + (moneyCents(row.amountInput) ?? 0), 0);
}

export function bidTotal(bid: Bid, index: number): BidTotal {
  const quotedCents = moneyCents(bid.basePriceInput);
  const adjustmentCents = adjustmentSumCents(bid);
  const lines = lineSumCents(bid);
  return {
    index,
    quotedCents,
    adjustmentCents,
    adjustedCents: quotedCents === null ? null : quotedCents + adjustmentCents,
    lineSumCents: lines,
    lineDeltaCents: quotedCents === null || lines === null ? null : lines - quotedCents,
  };
}

export function visibleTotals(draft: Pick<Draft, "bids" | "bidCount">): BidTotal[] {
  const totals: BidTotal[] = [];
  for (let index = 0; index < draft.bidCount; index += 1) {
    totals.push(bidTotal(draft.bids[index], index));
  }
  return totals;
}

export function anyAdjustments(draft: Pick<Draft, "bids" | "bidCount">): boolean {
  for (let index = 0; index < draft.bidCount; index += 1) {
    if (draft.bids[index].adjustments.length > 0) return true;
  }
  return false;
}

export function lowestAdjusted(totals: BidTotal[]): number | null {
  const values = totals
    .map((row) => row.adjustedCents)
    .filter((cents): cents is number => cents !== null);
  if (values.length === 0) return null;
  return Math.min(...values);
}

export function differenceFromLowest(
  cents: number | null,
  lowest: number | null,
): { dollarsLabel: string; percentLabel: string } | null {
  if (cents === null || lowest === null) return null;
  const delta = cents - lowest;
  const dollarsLabel = formatMoney(delta, delta % 100 !== 0);
  if (lowest === 0) return { dollarsLabel, percentLabel: "n/a" };
  const percent = (delta / lowest) * 100;
  return { dollarsLabel, percentLabel: formatPercent(Math.round(percent * 100) / 100) };
}
