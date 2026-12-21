import { describe, expect, it } from "vitest";
import { sampleDraft } from "../../src/content/sample";
import { emptyBid, emptyDraft, loadDraftFromUnknown } from "../../src/lib/draft";
import { formatMoney, parseMoney, parsePercent } from "../../src/lib/money";
import { questionsForBid } from "../../src/lib/questions";
import { evaluateRules } from "../../src/lib/rules";
import { resolveSiteKey, allowDummyToken, TEST_SITE_KEY } from "../../src/lib/turnstile";
import { bidTotal, differenceFromLowest } from "../../src/lib/totals";
import type { Bid, Draft } from "../../src/lib/types";
import {
  DEPOSIT_HIGH_OVER_PERCENT,
  DEPOSIT_MEDIUM_OVER_PERCENT,
  LOW_OUTLIER_OVER_PERCENT,
} from "../../src/lib/thresholds";

function draftWith(bids: Bid[], count: 2 | 3 = 3): Draft {
  const base = emptyDraft();
  base.bidCount = count;
  base.bids = [bids[0] ?? emptyBid(0), bids[1] ?? emptyBid(1), bids[2] ?? emptyBid(2)];
  return base;
}

function priced(index: number, price: string, patch: Partial<Bid> = {}): Bid {
  return {
    ...emptyBid(index),
    basePriceInput: price,
    depositInput: "10",
    progressInput: "40",
    finalInput: "50",
    permits: "included",
    debris: "included",
    siteProtection: "included",
    laborStated: true,
    laborLengthInput: "2",
    laborUnit: "years",
    materialStated: true,
    materialLengthInput: "10",
    materialUnit: "years",
    exclusions: "listed",
    exclusionNotes: "Deck repairs are separate.",
    allowance: "none",
    insurance: "provided",
    license: "provided",
    changeOrders: "yes",
    startInput: "June",
    completionInput: "July",
    ...patch,
  };
}

describe("money", () => {
  it("parses common dollar strings into cents", () => {
    expect(parseMoney("$12,500")).toEqual({ cents: 1250000, showCents: false });
    expect(parseMoney("12500")).toEqual({ cents: 1250000, showCents: false });
    expect(parseMoney("12,500.50")).toEqual({ cents: 1250050, showCents: true });
    expect(formatMoney(1250000)).toBe("$12,500");
    expect(formatMoney(1250050, true)).toBe("$12,500.50");
  });

  it("rejects negative money and percent values", () => {
    expect(parseMoney("-5")).toEqual({ error: "Enter a number that is zero or more." });
    expect(parsePercent("-1")).toEqual({ error: "Enter a number that is zero or more." });
    expect(parsePercent("101")).toEqual({ error: "Enter a percent from 0 to 100." });
    expect(parsePercent("10.25")).toBe(10.25);
    expect(parsePercent("")).toBeNull();
  });
});

describe("rules", () => {
  it("raises the sample flags the scenario was built to show", () => {
    const flags = evaluateRules(sampleDraft());
    const keys = flags.map((flag) => `${flag.ruleId}:${flag.bidIndex}:${flag.scope}`);
    expect(keys).toContain("R1:1:permits");
    expect(keys).toContain("R4:1:allowance");
    expect(keys).toContain("R12:2:deposit");
    expect(keys).toContain("R18:2:outlier");
    expect(keys.some((key) => key.startsWith("R8:"))).toBe(true);
    expect(keys).toContain("R15:1:insurance");
    const ordered = flags.map((flag) => `${flag.severity}:${flag.bidIndex}:${flag.ruleId}`);
    const sorted = flags
      .slice()
      .sort((a, b) => {
        const rank = { high: 0, medium: 1, note: 2 };
        return rank[a.severity] - rank[b.severity] || a.bidIndex - b.bidIndex || a.ruleId.localeCompare(b.ruleId);
      })
      .map((flag) => `${flag.severity}:${flag.bidIndex}:${flag.ruleId}`);
    expect(ordered).toEqual(sorted);
  });

  it("keeps deposit and outlier boundaries quiet", () => {
    const exact30 = evaluateRules(
      draftWith([
        priced(0, "10000", { depositInput: "30" }),
        priced(1, "10000", { depositInput: "30" }),
      ], 2),
    );
    expect(exact30.some((flag) => flag.ruleId === "R11" || flag.ruleId === "R12")).toBe(false);

    const exact50 = evaluateRules(
      draftWith([
        priced(0, "10000", { depositInput: "50" }),
        priced(1, "10000"),
      ], 2),
    );
    expect(exact50.some((flag) => flag.ruleId === "R12")).toBe(false);
    expect(exact50.some((flag) => flag.ruleId === "R11")).toBe(true);

    const exactOutlier = evaluateRules(
      draftWith([priced(0, "10000"), priced(1, "7500")], 2),
    );
    expect(exactOutlier.some((flag) => flag.ruleId === "R18")).toBe(false);

    const justUnder = evaluateRules(
      draftWith([priced(0, "10000"), priced(1, "7499")], 2),
    );
    expect(justUnder.some((flag) => flag.ruleId === "R18" && flag.bidIndex === 1)).toBe(true);
  });

  it("uses the other bid for two prices and the median of the other two for three", () => {
    const two = evaluateRules(draftWith([priced(0, "10000"), priced(1, "7000")], 2));
    expect(two.filter((flag) => flag.ruleId === "R18").map((flag) => flag.bidIndex)).toEqual([1]);

    const three = evaluateRules(
      draftWith([priced(0, "18000"), priced(1, "20000"), priced(2, "10000")], 3),
    );
    expect(three.filter((flag) => flag.ruleId === "R18").map((flag) => flag.bidIndex)).toEqual([2]);
  });

  it("covers each rule once", () => {
    const included = priced(0, "5000");
    const other = priced(1, "5000", {
      permits: "not_stated",
      debris: "excluded",
      siteProtection: "not_stated",
    });
    const r1 = evaluateRules(draftWith([included, other], 2));
    expect(r1.some((flag) => flag.ruleId === "R1")).toBe(true);

    const silent = evaluateRules(
      draftWith([
        priced(0, "4000", { permits: "not_stated", debris: "not_stated", siteProtection: "not_stated" }),
        priced(1, "4000", { permits: "not_stated", debris: "not_stated", siteProtection: "not_stated" }),
      ], 2),
    );
    expect(silent.some((flag) => flag.ruleId === "R2")).toBe(true);
    expect(silent.some((flag) => flag.ruleId === "R1")).toBe(false);

    const excluded = evaluateRules(
      draftWith([
        priced(0, "4000", { permits: "excluded" }),
        priced(1, "4000", { permits: "excluded" }),
      ], 2),
    );
    expect(excluded.some((flag) => flag.ruleId === "R3" && flag.scope === "permits")).toBe(true);

    const open = evaluateRules(draftWith([priced(0, "4000", { allowance: "open" }), priced(1, "4000")], 2));
    expect(open.some((flag) => flag.ruleId === "R4")).toBe(true);

    const caps = evaluateRules(
      draftWith([
        priced(0, "4000", { allowance: "capped", allowanceInput: "100" }),
        priced(1, "4000", { allowance: "none" }),
      ], 2),
    );
    expect(caps.some((flag) => flag.ruleId === "R5")).toBe(true);

    const missingLabor = evaluateRules(
      draftWith([priced(0, "4000", { laborStated: false, materialStated: false }), priced(1, "4000")], 2),
    );
    expect(missingLabor.some((flag) => flag.ruleId === "R6")).toBe(true);
    expect(missingLabor.some((flag) => flag.ruleId === "R7")).toBe(true);

    const gap = evaluateRules(
      draftWith([priced(0, "4000", { materialStated: false }), priced(1, "4000")], 2),
    );
    expect(gap.some((flag) => flag.ruleId === "R9")).toBe(true);

    const shorter = evaluateRules(
      draftWith([
        priced(0, "4000", { laborLengthInput: "1" }),
        priced(1, "4000", { laborLengthInput: "5" }),
      ], 2),
    );
    expect(shorter.some((flag) => flag.ruleId === "R8" && flag.bidIndex === 0)).toBe(true);

    const vague = evaluateRules(
      draftWith([priced(0, "4000", { exclusions: "not_stated", exclusionNotes: "" }), priced(1, "4000")], 2),
    );
    expect(vague.some((flag) => flag.ruleId === "R10")).toBe(true);

    const deposit = evaluateRules(
      draftWith([priced(0, "4000", { depositInput: "40" }), priced(1, "4000")], 2),
    );
    expect(deposit.some((flag) => flag.ruleId === "R11")).toBe(true);

    const highDeposit = evaluateRules(
      draftWith([priced(0, "4000", { depositInput: "60" }), priced(1, "4000")], 2),
    );
    expect(highDeposit.some((flag) => flag.ruleId === "R12")).toBe(true);

    const holdback = evaluateRules(
      draftWith([priced(0, "4000", { finalInput: "" }), priced(1, "4000")], 2),
    );
    expect(holdback.some((flag) => flag.ruleId === "R13" && flag.bidIndex === 0)).toBe(true);

    const sum = evaluateRules(
      draftWith([priced(0, "4000", { depositInput: "20", progressInput: "20", finalInput: "20" }), priced(1, "4000")], 2),
    );
    expect(sum.some((flag) => flag.ruleId === "R14")).toBe(true);

    const insurance = evaluateRules(
      draftWith([priced(0, "4000", { insurance: "missing" }), priced(1, "4000", { insurance: "requested" })], 2),
    );
    expect(insurance.find((flag) => flag.ruleId === "R15" && flag.bidIndex === 0)?.severity).toBe("high");
    expect(insurance.find((flag) => flag.ruleId === "R15" && flag.bidIndex === 1)?.severity).toBe("medium");

    const license = evaluateRules(
      draftWith([
        priced(0, "4000", { license: "missing" }),
        priced(1, "4000", { license: "not_required" }),
      ], 2),
    );
    expect(license.some((flag) => flag.ruleId === "R16" && flag.bidIndex === 0)).toBe(true);
    expect(license.some((flag) => flag.ruleId === "R16" && flag.bidIndex === 1)).toBe(false);

    const changes = evaluateRules(
      draftWith([
        priced(0, "4000", { changeOrders: "no" }),
        priced(1, "4000", { changeOrders: "not_stated" }),
      ], 2),
    );
    expect(changes.find((flag) => flag.ruleId === "R17" && flag.bidIndex === 0)?.severity).toBe("medium");
    expect(changes.find((flag) => flag.ruleId === "R17" && flag.bidIndex === 1)?.severity).toBe("note");

    const lines = evaluateRules(
      draftWith([
        priced(0, "4000", {
          priceMode: "itemized",
          lineItems: [{ description: "Labor", amountInput: "1000" }],
        }),
        priced(1, "4000"),
      ], 2),
    );
    expect(lines.some((flag) => flag.ruleId === "R19")).toBe(true);

    const timeline = evaluateRules(
      draftWith([priced(0, "4000", { startInput: "" }), priced(1, "4000")], 2),
    );
    expect(timeline.some((flag) => flag.ruleId === "R20" && flag.bidIndex === 0)).toBe(true);
    expect(timeline.some((flag) => flag.ruleId === "R20" && flag.bidIndex === 1)).toBe(false);
  });

  it("does not rank a bid", () => {
    const text = evaluateRules(sampleDraft())
      .map((flag) => `${flag.title} ${flag.found} ${flag.why}`)
      .join(" ");
    expect(text).toContain("Check this");
    expect(text).toContain("Ask about this");
    expect(text.toLowerCase()).not.toContain("winner");
    expect(text).toContain("general facility-management rule of thumb");
    expect(DEPOSIT_MEDIUM_OVER_PERCENT).toBe(30);
    expect(DEPOSIT_HIGH_OVER_PERCENT).toBe(50);
    expect(LOW_OUTLIER_OVER_PERCENT).toBe(25);
  });
});

describe("totals and questions", () => {
  it("adds adjustments in cents", () => {
    const bid = priced(0, "100.10", {
      adjustments: [
        { description: "Permit fees", amountInput: "20.05", source: "permits" },
        { description: "Open", amountInput: "", source: "debris" },
      ],
    });
    const total = bidTotal(bid, 0);
    expect(total.quotedCents).toBe(10010);
    expect(total.adjustmentCents).toBe(2005);
    expect(total.adjustedCents).toBe(12015);
    expect(differenceFromLowest(12015, 10000)).toEqual({ dollarsLabel: "$20.15", percentLabel: "20.15%" });
  });

  it("builds stable questions without duplicates", () => {
    const draft = sampleDraft();
    const flags = evaluateRules(draft);
    const list = questionsForBid(draft.bids[1], 1, flags);
    expect(list.label).toBe("Sample Contractor B");
    expect(new Set(list.questions).size).toBe(list.questions.length);
    expect(list.questions[0]?.length).toBeGreaterThan(10);
    expect(list.questions.some((question) => question.includes("allowance"))).toBe(true);
  });
});

describe("draft storage shape", () => {
  it("clears a future or empty version without throwing", () => {
    expect(loadDraftFromUnknown({ version: 99 }).cleared).toBe(true);
    expect(loadDraftFromUnknown({ version: 0, bids: [] }).cleared).toBe(true);
    const kept = loadDraftFromUnknown({ ...emptyDraft(), version: 1, touched: true, jobOther: "Roof" });
    expect(kept.cleared).toBe(false);
    expect(kept.draft.jobOther).toBe("Roof");
  });
});

describe("site key", () => {
  it("uses the env value and only allows the dummy token for the test key", () => {
    expect(resolveSiteKey("")).toBe(TEST_SITE_KEY);
    expect(resolveSiteKey("  custom-key  ")).toBe("custom-key");
    expect(allowDummyToken(TEST_SITE_KEY)).toBe(true);
    expect(allowDummyToken("custom-key")).toBe(false);
  });
});
