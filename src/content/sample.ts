import { emptyDraft } from "../lib/draft";
import type { Bid, Draft } from "../lib/types";

function bidA(): Bid {
  return {
    ...emptyDraft().bids[0],
    name: "Sample Contractor A",
    basePriceInput: "18000",
    priceMode: "lump",
    startMode: "date",
    startInput: "2026-05-04",
    completionMode: "date",
    completionInput: "2026-05-15",
    depositInput: "10",
    progressInput: "40",
    finalInput: "50",
    permits: "included",
    debris: "included",
    laborStated: true,
    laborLengthInput: "2",
    laborUnit: "years",
    laborTerms: "Workmanship on the installed roof.",
    materialStated: true,
    materialLengthInput: "20",
    materialUnit: "years",
    materialTerms: "Manufacturer warranty on the shingles.",
    exclusions: "listed",
    exclusionNotes: "Does not include hidden deck repair.",
    allowance: "none",
    insurance: "provided",
    license: "provided",
    siteProtection: "included",
    changeOrders: "yes",
  };
}

function bidB(): Bid {
  return {
    ...emptyDraft().bids[1],
    name: "Sample Contractor B",
    basePriceInput: "20000",
    priceMode: "lump",
    startMode: "text",
    startInput: "Within 3 weeks of signing",
    completionMode: "text",
    completionInput: "About 5 working days",
    depositInput: "10",
    progressInput: "50",
    finalInput: "40",
    permits: "excluded",
    debris: "included",
    laborStated: true,
    laborLengthInput: "1",
    laborUnit: "years",
    laborTerms: "Labor on leaks at installed flashings.",
    materialStated: false,
    exclusions: "not_stated",
    exclusionNotes: "",
    allowance: "open",
    insurance: "missing",
    license: "provided",
    siteProtection: "not_stated",
    changeOrders: "not_stated",
  };
}

function bidC(): Bid {
  return {
    ...emptyDraft().bids[2],
    name: "Sample Contractor C",
    basePriceInput: "10000",
    priceMode: "itemized",
    lineItems: [
      { description: "Tear-off", amountInput: "4000" },
      { description: "Shingles", amountInput: "5000" },
    ],
    startMode: "text",
    startInput: "",
    completionMode: "text",
    completionInput: "",
    depositInput: "60",
    progressInput: "40",
    finalInput: "0",
    permits: "not_stated",
    debris: "excluded",
    laborStated: true,
    laborLengthInput: "5",
    laborUnit: "years",
    laborTerms: "Labor on the roof system.",
    materialStated: true,
    materialLengthInput: "10",
    materialUnit: "years",
    materialTerms: "Material warranty.",
    exclusions: "none",
    exclusionNotes: "",
    allowance: "capped",
    allowanceInput: "1500",
    insurance: "requested",
    license: "missing",
    siteProtection: "excluded",
    changeOrders: "no",
  };
}

export function sampleDraft(now = "2026-12-21T12:00:00.000Z"): Draft {
  const draft = emptyDraft();
  draft.jobType = "roofing";
  draft.jobOther = "";
  draft.bidCount = 3;
  draft.activeBid = 0;
  draft.bids = [bidA(), bidB(), bidC()];
  draft.isSample = true;
  draft.touched = true;
  draft.updatedAt = now;
  return draft;
}
