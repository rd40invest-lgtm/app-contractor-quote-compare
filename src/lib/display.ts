import type { Bid } from "./types";
import { formatMoney, parseMoney, percentValue } from "./money";
import {
  ALLOWANCE_OPTIONS,
  CHANGE_OPTIONS,
  EXCLUSION_OPTIONS,
  INSURANCE_OPTIONS,
  LICENSE_OPTIONS,
  TRI_OPTIONS,
} from "./types";
import { moneyCents } from "./money";

function labelOf<T extends string>(options: { value: T; label: string }[], value: T): string {
  return options.find((option) => option.value === value)?.label ?? "Not stated";
}

export function displayMoneyInput(input: string): string {
  const parsed = parseMoney(input);
  if (!parsed || "error" in parsed) return input.trim() ? input.trim() : "Not stated";
  return formatMoney(parsed.cents, parsed.showCents);
}

export function displayPercentInput(input: string): string {
  const value = percentValue(input);
  if (value === null) return "Not stated";
  return `${value}%`;
}

export function displayTri(value: Bid["permits"]): string {
  return labelOf(TRI_OPTIONS, value);
}

export function warrantyText(
  stated: boolean,
  lengthInput: string,
  unit: Bid["laborUnit"],
  terms: string,
): string {
  if (!stated) return "Not stated";
  const length = lengthInput.trim();
  const unitLabel =
    unit === "years" ? (length === "1" ? "year" : "years") : length === "1" ? "month" : "months";
  const head = length ? `${length} ${unitLabel}` : "Length not stated";
  const extra = terms.trim();
  return extra ? `${head}. ${extra}` : head;
}

export function displayExclusions(bid: Bid): string {
  const label = labelOf(EXCLUSION_OPTIONS, bid.exclusions);
  const notes = bid.exclusionNotes.trim();
  return notes ? `${label}. ${notes}` : label;
}

export function displayAllowance(bid: Bid): string {
  if (bid.allowance === "capped") {
    const cents = moneyCents(bid.allowanceInput);
    const amount = cents === null ? "amount not stated" : formatMoney(cents, false);
    return `Capped allowance (${amount})`;
  }
  return labelOf(ALLOWANCE_OPTIONS, bid.allowance);
}

export function displayInsurance(bid: Bid): string {
  return labelOf(INSURANCE_OPTIONS, bid.insurance);
}

export function displayLicense(bid: Bid): string {
  return labelOf(LICENSE_OPTIONS, bid.license);
}

export function displayChange(bid: Bid): string {
  return labelOf(CHANGE_OPTIONS, bid.changeOrders);
}

export function displayWhen(input: string): string {
  const value = input.trim();
  return value || "Not stated";
}

export interface CompareRow {
  id: string;
  label: string;
  cells: string[];
}

export function compareRows(bids: Bid[], count: number): CompareRow[] {
  const slice = bids.slice(0, count);
  const cell = (fn: (bid: Bid) => string) => slice.map(fn);
  return [
    { id: "name", label: "Contractor", cells: cell((bid) => bid.name.trim() || "Not stated") },
    { id: "base", label: "Quoted base price", cells: cell((bid) => displayMoneyInput(bid.basePriceInput)) },
    {
      id: "breakdown",
      label: "Price breakdown",
      cells: cell((bid) => {
        if (bid.priceMode === "lump") return "Lump sum";
        if (bid.lineItems.length === 0) return "Itemized (no lines yet)";
        return bid.lineItems
          .map((item) => {
            const desc = item.description.trim() || "Item";
            return `${desc}: ${displayMoneyInput(item.amountInput)}`;
          })
          .join("; ");
      }),
    },
    { id: "start", label: "Start date or window", cells: cell((bid) => displayWhen(bid.startInput)) },
    {
      id: "completion",
      label: "Completion date or duration",
      cells: cell((bid) => displayWhen(bid.completionInput)),
    },
    { id: "deposit", label: "Deposit", cells: cell((bid) => displayPercentInput(bid.depositInput)) },
    {
      id: "progress",
      label: "Progress payments",
      cells: cell((bid) => displayPercentInput(bid.progressInput)),
    },
    {
      id: "final",
      label: "Final payment at completion",
      cells: cell((bid) => displayPercentInput(bid.finalInput)),
    },
    { id: "permits", label: "Permits and inspections", cells: cell((bid) => displayTri(bid.permits)) },
    { id: "debris", label: "Debris haul-off and disposal", cells: cell((bid) => displayTri(bid.debris)) },
    {
      id: "labor",
      label: "Labor warranty",
      cells: cell((bid) => warrantyText(bid.laborStated, bid.laborLengthInput, bid.laborUnit, bid.laborTerms)),
    },
    {
      id: "material",
      label: "Material warranty",
      cells: cell((bid) =>
        warrantyText(bid.materialStated, bid.materialLengthInput, bid.materialUnit, bid.materialTerms),
      ),
    },
    { id: "exclusions", label: "Exclusions listed", cells: cell((bid) => displayExclusions(bid)) },
    { id: "allowance", label: "Allowances", cells: cell((bid) => displayAllowance(bid)) },
    { id: "insurance", label: "Proof of insurance", cells: cell((bid) => displayInsurance(bid)) },
    { id: "license", label: "State or local trade license", cells: cell((bid) => displayLicense(bid)) },
    {
      id: "site",
      label: "Site protection, cleanup and restoration",
      cells: cell((bid) => displayTri(bid.siteProtection)),
    },
    {
      id: "change",
      label: "Change-order pricing rules",
      cells: cell((bid) => displayChange(bid)),
    },
  ];
}
