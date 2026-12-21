import type { JobTypeId } from "../content/job-types";

export type TriState = "included" | "excluded" | "not_stated";
export type InsuranceState = "provided" | "requested" | "missing" | "not_stated";
export type LicenseState =
  | "provided"
  | "requested"
  | "missing"
  | "not_stated"
  | "not_required";
export type ExclusionState = "listed" | "none" | "not_stated";
export type AllowanceKind = "none" | "capped" | "open" | "not_stated";
export type ChangeOrderState = "yes" | "no" | "not_stated";
export type PriceMode = "lump" | "itemized";
export type TimeMode = "date" | "text";
export type WarrantyUnit = "months" | "years";

export interface LineItem {
  description: string;
  amountInput: string;
}

export interface Adjustment {
  description: string;
  amountInput: string;
  source: string;
}

export interface Bid {
  name: string;
  basePriceInput: string;
  priceMode: PriceMode;
  lineItems: LineItem[];
  startMode: TimeMode;
  startInput: string;
  completionMode: TimeMode;
  completionInput: string;
  depositInput: string;
  progressInput: string;
  finalInput: string;
  permits: TriState;
  debris: TriState;
  laborStated: boolean;
  laborLengthInput: string;
  laborUnit: WarrantyUnit;
  laborTerms: string;
  materialStated: boolean;
  materialLengthInput: string;
  materialUnit: WarrantyUnit;
  materialTerms: string;
  exclusions: ExclusionState;
  exclusionNotes: string;
  allowance: AllowanceKind;
  allowanceInput: string;
  insurance: InsuranceState;
  license: LicenseState;
  siteProtection: TriState;
  changeOrders: ChangeOrderState;
  adjustments: Adjustment[];
}

export interface Draft {
  version: number;
  jobType: JobTypeId;
  jobOther: string;
  bidCount: 2 | 3;
  activeBid: 0 | 1 | 2;
  bids: [Bid, Bid, Bid];
  isSample: boolean;
  updatedAt: string;
  touched: boolean;
}

export type Severity = "high" | "medium" | "note";

export interface Flag {
  id: string;
  ruleId: string;
  severity: Severity;
  bidIndex: number;
  scope: string;
  title: string;
  found: string;
  why: string;
  thresholdNote: boolean;
}

export const TRI_OPTIONS: { value: TriState; label: string }[] = [
  { value: "included", label: "Included" },
  { value: "excluded", label: "Excluded" },
  { value: "not_stated", label: "Not stated" },
];

export const INSURANCE_OPTIONS: { value: InsuranceState; label: string }[] = [
  { value: "provided", label: "Provided" },
  { value: "requested", label: "Requested, not yet received" },
  { value: "missing", label: "Missing" },
  { value: "not_stated", label: "Not stated" },
];

export const LICENSE_OPTIONS: { value: LicenseState; label: string }[] = [
  { value: "provided", label: "Provided" },
  { value: "requested", label: "Requested, not yet received" },
  { value: "missing", label: "Missing" },
  { value: "not_stated", label: "Not stated" },
  { value: "not_required", label: "Not required for this trade" },
];

export const EXCLUSION_OPTIONS: { value: ExclusionState; label: string }[] = [
  { value: "listed", label: "Yes, listed" },
  { value: "none", label: "No exclusions listed" },
  { value: "not_stated", label: "Not stated" },
];

export const ALLOWANCE_OPTIONS: { value: AllowanceKind; label: string }[] = [
  { value: "none", label: "None" },
  { value: "capped", label: "Capped allowance" },
  { value: "open", label: "Open allowance with no dollar cap" },
  { value: "not_stated", label: "Not stated" },
];

export const CHANGE_OPTIONS: { value: ChangeOrderState; label: string }[] = [
  { value: "yes", label: "Yes" },
  { value: "no", label: "No" },
  { value: "not_stated", label: "Not stated" },
];

export const ORG_TYPES = [
  { id: "commercial", label: "Commercial" },
  { id: "medical", label: "Medical" },
  { id: "retail", label: "Retail" },
  { id: "community_partner", label: "Community Partner" },
] as const;

export type OrgTypeId = (typeof ORG_TYPES)[number]["id"];
