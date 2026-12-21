import type { Bid } from "./types";

export interface Suggestion {
  source: string;
  description: string;
}

export function adjustmentSuggestions(bid: Bid): Suggestion[] {
  const items: Suggestion[] = [];
  if (bid.permits === "excluded" || bid.permits === "not_stated") {
    items.push({ source: "permits", description: "Permit fees" });
  }
  if (bid.debris === "excluded" || bid.debris === "not_stated") {
    items.push({ source: "debris", description: "Debris disposal" });
  }
  if (bid.siteProtection === "excluded" || bid.siteProtection === "not_stated") {
    items.push({ source: "site", description: "Site protection and cleanup" });
  }
  return items.filter((item) => !bid.adjustments.some((row) => row.source === item.source));
}
