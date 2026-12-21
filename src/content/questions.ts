import type { Bid, Flag } from "../lib/types";

export function questionForFlag(flag: Flag): string {
  if ((flag.ruleId === "R1" || flag.ruleId === "R2" || flag.ruleId === "R3") && flag.scope === "permits") {
    return "Does your price include pulling the permits and scheduling inspections? If not, who handles them and what will they cost?";
  }
  if ((flag.ruleId === "R1" || flag.ruleId === "R2" || flag.ruleId === "R3") && flag.scope === "debris") {
    return "Does your price include debris haul-off and disposal? If not, who handles it and what will it cost?";
  }
  if ((flag.ruleId === "R1" || flag.ruleId === "R2" || flag.ruleId === "R3") && flag.scope === "siteProtection") {
    return "Does your price include site protection while the work is underway?";
  }
  if (flag.ruleId === "R4") {
    return "Your bid lists an allowance with no dollar cap. Can you give a capped amount, and what happens if the cost goes over it?";
  }
  if (flag.ruleId === "R5") {
    return "Can you explain what your allowance covers and confirm the dollar cap in writing?";
  }
  if ((flag.ruleId === "R6" || flag.ruleId === "R9") && flag.scope !== "material") {
    return "How long is your labor warranty, and what does it cover?";
  }
  if (flag.ruleId === "R7" || (flag.ruleId === "R9" && flag.scope === "material")) {
    return "How long is the manufacturer's material warranty, and who handles claims?";
  }
  if (flag.ruleId === "R8") {
    return "Can you confirm the labor and material warranty lengths and what each one covers?";
  }
  if (flag.ruleId === "R10") {
    return "Please list in writing anything your price does not include.";
  }
  if (flag.ruleId === "R11" || flag.ruleId === "R12") {
    return "Can the deposit be lowered, and what does it pay for before work starts?";
  }
  if (flag.ruleId === "R13") {
    return "Can part of the payment be held until the work is complete and accepted?";
  }
  if (flag.ruleId === "R14") {
    return "Can you confirm the deposit, progress payments and final payment so they add up to the full price?";
  }
  if (flag.ruleId === "R15") {
    return "Can you send a current certificate of general liability and workers' compensation insurance before we sign?";
  }
  if (flag.ruleId === "R16") {
    return "Can you share your state or local trade license number so we can check it?";
  }
  if (flag.ruleId === "R17") {
    return "Will you get written approval before any extra work or change order?";
  }
  if (flag.ruleId === "R18") {
    return "Your price is lower than the other bids. Can you confirm it includes the same scope, materials and warranties?";
  }
  if (flag.ruleId === "R19") {
    return "The line items do not add up to the quoted price. Can you confirm which total is correct?";
  }
  if (flag.ruleId === "R20") {
    return "What is the start date and the completion date or duration?";
  }
  return "Can you confirm this item in writing?";
}

export const SITE_CLOSING =
  "What is included in site cleanup and restoration when the work is done?";

export const SCHEDULE_CLOSING =
  "Please confirm the payment schedule and the start and completion dates in writing.";

export function paymentOrDatesUnstated(bid: Bid): boolean {
  return (
    !bid.depositInput.trim() ||
    !bid.progressInput.trim() ||
    !bid.finalInput.trim() ||
    !bid.startInput.trim() ||
    !bid.completionInput.trim()
  );
}
