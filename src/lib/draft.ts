import { DRAFT_VERSION } from "../content/version";
import type { JobTypeId } from "../content/job-types";
import { clampText } from "./text";
import type {
  Adjustment,
  AllowanceKind,
  Bid,
  ChangeOrderState,
  Draft,
  ExclusionState,
  InsuranceState,
  LicenseState,
  LineItem,
  PriceMode,
  TimeMode,
  TriState,
  WarrantyUnit,
} from "./types";

const NAMES = ["Contractor A", "Contractor B", "Contractor C"] as const;

const TRI: TriState[] = ["included", "excluded", "not_stated"];
const INS: InsuranceState[] = ["provided", "requested", "missing", "not_stated"];
const LIC: LicenseState[] = [
  "provided",
  "requested",
  "missing",
  "not_stated",
  "not_required",
];
const EXC: ExclusionState[] = ["listed", "none", "not_stated"];
const ALLOW: AllowanceKind[] = ["none", "capped", "open", "not_stated"];
const CHANGE: ChangeOrderState[] = ["yes", "no", "not_stated"];
const JOBS: JobTypeId[] = [
  "roofing",
  "hvac",
  "paving",
  "electrical",
  "plumbing",
  "painting",
  "general",
  "other",
];

function oneOf<T extends string>(value: unknown, options: readonly T[], fallback: T): T {
  return typeof value === "string" && (options as readonly string[]).includes(value)
    ? (value as T)
    : fallback;
}

export function emptyBid(index: number): Bid {
  return {
    name: NAMES[index] ?? `Contractor ${index + 1}`,
    basePriceInput: "",
    priceMode: "lump",
    lineItems: [],
    startMode: "text",
    startInput: "",
    completionMode: "text",
    completionInput: "",
    depositInput: "",
    progressInput: "",
    finalInput: "",
    permits: "not_stated",
    debris: "not_stated",
    laborStated: false,
    laborLengthInput: "",
    laborUnit: "years",
    laborTerms: "",
    materialStated: false,
    materialLengthInput: "",
    materialUnit: "years",
    materialTerms: "",
    exclusions: "not_stated",
    exclusionNotes: "",
    allowance: "not_stated",
    allowanceInput: "",
    insurance: "not_stated",
    license: "not_stated",
    siteProtection: "not_stated",
    changeOrders: "not_stated",
    adjustments: [],
  };
}

export function emptyDraft(): Draft {
  return {
    version: DRAFT_VERSION,
    jobType: "other",
    jobOther: "",
    bidCount: 3,
    activeBid: 0,
    bids: [emptyBid(0), emptyBid(1), emptyBid(2)],
    isSample: false,
    updatedAt: new Date().toISOString(),
    touched: false,
  };
}

function cleanLine(raw: unknown): LineItem | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  return {
    description: clampText(String(row.description ?? ""), 80),
    amountInput: clampText(String(row.amountInput ?? ""), 20),
  };
}

function cleanAdjustment(raw: unknown): Adjustment | null {
  if (!raw || typeof raw !== "object") return null;
  const row = raw as Record<string, unknown>;
  return {
    description: clampText(String(row.description ?? ""), 80),
    amountInput: clampText(String(row.amountInput ?? ""), 20),
    source: clampText(String(row.source ?? ""), 40),
  };
}

export function normalizeBid(raw: unknown, index: number): Bid {
  const base = emptyBid(index);
  if (!raw || typeof raw !== "object") return base;
  const row = raw as Record<string, unknown>;
  const lineItems = Array.isArray(row.lineItems)
    ? row.lineItems.map(cleanLine).filter((item): item is LineItem => !!item).slice(0, 15)
    : [];
  const adjustments = Array.isArray(row.adjustments)
    ? row.adjustments
        .map(cleanAdjustment)
        .filter((item): item is Adjustment => !!item)
        .slice(0, 10)
    : [];
  return {
    ...base,
    name: clampText(String(row.name ?? base.name), 60) || base.name,
    basePriceInput: clampText(String(row.basePriceInput ?? ""), 20),
    priceMode: oneOf(row.priceMode, ["lump", "itemized"] as const, "lump") as PriceMode,
    lineItems,
    startMode: oneOf(row.startMode, ["date", "text"] as const, "text") as TimeMode,
    startInput: clampText(String(row.startInput ?? ""), 40),
    completionMode: oneOf(row.completionMode, ["date", "text"] as const, "text") as TimeMode,
    completionInput: clampText(String(row.completionInput ?? ""), 40),
    depositInput: clampText(String(row.depositInput ?? ""), 8),
    progressInput: clampText(String(row.progressInput ?? ""), 8),
    finalInput: clampText(String(row.finalInput ?? ""), 8),
    permits: oneOf(row.permits, TRI, "not_stated"),
    debris: oneOf(row.debris, TRI, "not_stated"),
    laborStated: row.laborStated === true,
    laborLengthInput: clampText(String(row.laborLengthInput ?? ""), 6),
    laborUnit: oneOf(row.laborUnit, ["months", "years"] as const, "years") as WarrantyUnit,
    laborTerms: clampText(String(row.laborTerms ?? ""), 120),
    materialStated: row.materialStated === true,
    materialLengthInput: clampText(String(row.materialLengthInput ?? ""), 6),
    materialUnit: oneOf(row.materialUnit, ["months", "years"] as const, "years") as WarrantyUnit,
    materialTerms: clampText(String(row.materialTerms ?? ""), 120),
    exclusions: oneOf(row.exclusions, EXC, "not_stated"),
    exclusionNotes: clampText(String(row.exclusionNotes ?? ""), 300),
    allowance: oneOf(row.allowance, ALLOW, "not_stated"),
    allowanceInput: clampText(String(row.allowanceInput ?? ""), 20),
    insurance: oneOf(row.insurance, INS, "not_stated"),
    license: oneOf(row.license, LIC, "not_stated"),
    siteProtection: oneOf(row.siteProtection, TRI, "not_stated"),
    changeOrders: oneOf(row.changeOrders, CHANGE, "not_stated"),
    adjustments,
  };
}

export interface LoadResult {
  draft: Draft;
  migrated: boolean;
  cleared: boolean;
}

export function loadDraftFromUnknown(raw: unknown): LoadResult {
  if (!raw || typeof raw !== "object") {
    return { draft: emptyDraft(), migrated: false, cleared: true };
  }
  const row = raw as Record<string, unknown>;
  const version = typeof row.version === "number" ? row.version : 0;
  if (version > DRAFT_VERSION || version < 1) {
    return { draft: emptyDraft(), migrated: false, cleared: true };
  }
  const bidCount = row.bidCount === 2 ? 2 : 3;
  const active = row.activeBid === 1 || row.activeBid === 2 ? row.activeBid : 0;
  const bidsRaw = Array.isArray(row.bids) ? row.bids : [];
  const draft: Draft = {
    version: DRAFT_VERSION,
    jobType: oneOf(row.jobType, JOBS, "other"),
    jobOther: clampText(String(row.jobOther ?? ""), 40),
    bidCount,
    activeBid: bidCount === 2 && active === 2 ? 0 : active,
    bids: [normalizeBid(bidsRaw[0], 0), normalizeBid(bidsRaw[1], 1), normalizeBid(bidsRaw[2], 2)],
    isSample: row.isSample === true,
    updatedAt: typeof row.updatedAt === "string" ? row.updatedAt : new Date().toISOString(),
    touched: row.touched !== false,
  };
  return { draft, migrated: version !== DRAFT_VERSION, cleared: false };
}

export function loadDraftJson(text: string | null): LoadResult {
  if (!text) return { draft: emptyDraft(), migrated: false, cleared: false };
  try {
    return loadDraftFromUnknown(JSON.parse(text));
  } catch {
    return { draft: emptyDraft(), migrated: false, cleared: true };
  }
}
