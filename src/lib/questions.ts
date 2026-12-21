import {
  SCHEDULE_CLOSING,
  SITE_CLOSING,
  paymentOrDatesUnstated,
  questionForFlag,
} from "../content/questions";
import type { Bid, Flag } from "./types";
import { bidLabel } from "./rules";

const SEVERITY_RANK = { high: 0, medium: 1, note: 2 };

const LABOR_QUESTION = "How long is your labor warranty, and what does it cover?";
const MATERIAL_QUESTION =
  "How long is the manufacturer's material warranty, and who handles claims?";

export interface QuestionList {
  bidIndex: number;
  label: string;
  questions: string[];
}

export function questionsForBid(bid: Bid, index: number, flags: Flag[]): QuestionList {
  const mine = flags
    .filter((item) => item.bidIndex === index)
    .slice()
    .sort((a, b) => {
      const severity = SEVERITY_RANK[a.severity] - SEVERITY_RANK[b.severity];
      if (severity !== 0) return severity;
      if (a.ruleId !== b.ruleId) return a.ruleId.localeCompare(b.ruleId);
      return a.scope.localeCompare(b.scope);
    });
  const questions: string[] = [];
  const push = (text: string) => {
    if (!questions.includes(text)) questions.push(text);
  };
  for (const item of mine) {
    if (item.ruleId === "R9") {
      push(LABOR_QUESTION);
      push(MATERIAL_QUESTION);
      continue;
    }
    push(questionForFlag(item));
  }
  if (bid.siteProtection !== "included") push(SITE_CLOSING);
  if (paymentOrDatesUnstated(bid)) push(SCHEDULE_CLOSING);
  return { bidIndex: index, label: bidLabel(bid, index), questions };
}

export function allQuestionLists(
  bids: Bid[],
  bidCount: number,
  flags: Flag[],
  entered: number[],
): QuestionList[] {
  return entered
    .filter((index) => index < bidCount)
    .map((index) => questionsForBid(bids[index], index, flags));
}

export function questionsPlainText(list: QuestionList): string {
  const lines = [list.label, ...list.questions.map((question, index) => `${index + 1}. ${question}`)];
  return lines.join("\n");
}
