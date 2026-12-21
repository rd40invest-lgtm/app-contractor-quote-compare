export interface ParsedMoney {
  cents: number;
  showCents: boolean;
}

export interface FieldError {
  error: string;
}

export function parseMoney(input: string): ParsedMoney | FieldError | null {
  const trimmed = input.trim();
  if (!trimmed) return null;
  if (trimmed.startsWith("-")) {
    return { error: "Enter a number that is zero or more." };
  }
  const cleaned = trimmed.replace(/\$/g, "").replace(/\s/g, "");
  const withCommas = /^\d{1,3}(,\d{3})+(\.\d{0,2})?$/;
  const plain = /^\d+(\.\d{0,2})?$/;
  if (!withCommas.test(cleaned) && !plain.test(cleaned)) {
    return { error: "Enter a dollar amount, for example 12500 or $12,500.50." };
  }
  const normalized = cleaned.replace(/,/g, "");
  const showCents = normalized.includes(".");
  const [dollars, fraction = ""] = normalized.split(".");
  if (fraction.length > 2) {
    return { error: "Use at most two decimal places." };
  }
  const cents = Number(dollars) * 100 + Number((fraction + "00").slice(0, 2));
  if (!Number.isSafeInteger(cents)) {
    return { error: "That amount is too large." };
  }
  return { cents, showCents };
}

export function parsePercent(input: string): number | FieldError | null {
  const trimmed = input.trim().replace(/%$/, "");
  if (!trimmed) return null;
  if (trimmed.startsWith("-")) {
    return { error: "Enter a number that is zero or more." };
  }
  if (!/^\d+(\.\d{1,2})?$/.test(trimmed)) {
    return { error: "Enter a percent from 0 to 100, with up to 2 decimals." };
  }
  const value = Math.round(Number(trimmed) * 100) / 100;
  if (value > 100) {
    return { error: "Enter a percent from 0 to 100." };
  }
  return value;
}

export function formatMoney(cents: number, showCents = false): string {
  const sign = cents < 0 ? "-" : "";
  const abs = Math.abs(cents);
  const dollars = Math.floor(abs / 100);
  const rem = abs % 100;
  const body = dollars.toLocaleString("en-US");
  if (showCents || rem !== 0) {
    return `${sign}$${body}.${String(rem).padStart(2, "0")}`;
  }
  return `${sign}$${body}`;
}

export function formatPercent(value: number): string {
  const rounded = Math.round(value * 100) / 100;
  return `${rounded}%`;
}

export function moneyCents(input: string): number | null {
  const parsed = parseMoney(input);
  if (!parsed || "error" in parsed) return null;
  return parsed.cents;
}

export function percentValue(input: string): number | null {
  const parsed = parsePercent(input);
  if (parsed === null || typeof parsed !== "number") return null;
  return parsed;
}
