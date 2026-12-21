import { PDFDocument, StandardFonts, rgb, type PDFFont, type PDFPage } from "pdf-lib";
import {
  ADJUSTED_LABEL,
  CTA_BODY,
  CTA_HEADLINE,
  CTA_HREF,
  CTA_OTHER_JOB,
  CTA_SOURCE,
  DISCLAIMER,
  RULE_OF_THUMB,
  SAMPLE_BANNER,
} from "../content/disclaimer";
import { jobTypeCovered, jobTypeLabel, type JobTypeId } from "../content/job-types";
import type { Draft, Flag } from "./types";
import { compareRows } from "./display";
import { bidLabel, countBySeverity, evaluateRules, enteredBidIndexes } from "./rules";
import { allQuestionLists } from "./questions";
import { anyAdjustments, differenceFromLowest, lowestAdjusted, visibleTotals } from "./totals";
import { formatMoney, moneyCents } from "./money";
import { jobTypeFileSlug } from "../content/job-types";

export interface PdfMeta {
  name: string;
  orgLabel: string;
  preparedOn: string;
}

const GREEN = rgb(56 / 255, 102 / 255, 65 / 255);
const CHARCOAL = rgb(47 / 255, 53 / 255, 59 / 255);
const STEEL = rgb(84 / 255, 90 / 255, 97 / 255);
const HIGH = rgb(166 / 255, 61 / 255, 47 / 255);
const MEDIUM = rgb(138 / 255, 90 / 255, 11 / 255);
const NOTE = rgb(53 / 255, 96 / 255, 127 / 255);

const PORTRAIT = { width: 612, height: 792 };
const LANDSCAPE = { width: 792, height: 612 };

function pdfSafe(text: string): string {
  return text.replaceAll("\u2014", " - ").replaceAll("\u2013", "-").replaceAll("\u2019", "'");
}

function wrap(text: string, font: PDFFont, size: number, width: number): string[] {
  const words = pdfSafe(text).split(/\s+/).filter(Boolean);
  const lines: string[] = [];
  let current = "";
  for (const word of words) {
    const next = current ? `${current} ${word}` : word;
    if (font.widthOfTextAtSize(next, size) <= width) {
      current = next;
      continue;
    }
    if (current) lines.push(current);
    if (font.widthOfTextAtSize(word, size) <= width) {
      current = word;
      continue;
    }
    let chunk = "";
    for (const char of word) {
      const trial = chunk + char;
      if (font.widthOfTextAtSize(trial, size) <= width) chunk = trial;
      else {
        if (chunk) lines.push(chunk);
        chunk = char;
      }
    }
    current = chunk;
  }
  if (current) lines.push(current);
  return lines.length ? lines : [""];
}

interface Cursor {
  page: PDFPage;
  y: number;
  pages: PDFPage[];
  width: number;
  height: number;
}

function addPage(doc: PDFDocument, size: { width: number; height: number }, cursor?: Cursor): Cursor {
  const page = doc.addPage([size.width, size.height]);
  const next: Cursor = {
    page,
    y: size.height - 48,
    pages: cursor ? cursor.pages : [],
    width: size.width,
    height: size.height,
  };
  next.pages.push(page);
  return next;
}

function ensure(doc: PDFDocument, cursor: Cursor, needed: number): Cursor {
  if (cursor.y - needed >= 78) return cursor;
  return addPage(doc, { width: cursor.width, height: cursor.height }, cursor);
}

function drawLines(
  doc: PDFDocument,
  cursor: Cursor,
  lines: string[],
  font: PDFFont,
  size: number,
  color: ReturnType<typeof rgb>,
  x: number,
  _width: number,
  leading = size + 3,
): Cursor {
  let current = cursor;
  for (const line of lines) {
    current = ensure(doc, current, leading);
    current.page.drawText(line, { x, y: current.y, size, font, color });
    current.y -= leading;
  }
  return current;
}

function paintFooters(pages: PDFPage[], font: PDFFont): void {
  pages.forEach((page, index) => {
    const width = page.getWidth();
    page.drawText("Facility Foundations Group", {
      x: 48,
      y: 44,
      size: 8,
      font,
      color: CHARCOAL,
    });
    const marker = `Page ${index + 1} of ${pages.length}`;
    const markerWidth = font.widthOfTextAtSize(marker, 8);
    page.drawText(marker, { x: width - 48 - markerWidth, y: 44, size: 8, font, color: CHARCOAL });
    const lines = wrap(DISCLAIMER, font, 8, width - 96);
    let y = 30;
    for (const line of lines) {
      page.drawText(line, { x: 48, y, size: 8, font, color: STEEL });
      y -= 10;
    }
  });
}

export async function buildSummaryPdf(draft: Draft, meta: PdfMeta): Promise<Uint8Array> {
  const doc = await PDFDocument.create();
  const font = await doc.embedFont(StandardFonts.Helvetica);
  const bold = await doc.embedFont(StandardFonts.HelveticaBold);
  const indexes = enteredBidIndexes(draft);
  const bids = indexes.map((index) => draft.bids[index]);
  const flags = evaluateRules(draft);
  const totals = visibleTotals(draft).filter((row) => indexes.includes(row.index));
  const questions = allQuestionLists(draft.bids, draft.bidCount, flags, indexes);
  const job = jobTypeLabel(draft.jobType, draft.jobOther);

  let cursor = addPage(doc, PORTRAIT);
  cursor.page.drawText("Facility Foundations Group", { x: 48, y: cursor.y, size: 12, font: bold, color: GREEN });
  cursor.y -= 28;
  cursor = drawLines(
    doc,
    cursor,
    wrap("Contractor Quote Side-by-Side: Summary", bold, 18, cursor.width - 96),
    bold,
    18,
    CHARCOAL,
    48,
    cursor.width - 96,
    22,
  );
  cursor.y -= 6;
  const coverBits = [
    `Job type: ${job}`,
    `Date prepared: ${meta.preparedOn}`,
    `Prepared for: ${meta.name}`,
    `Organization type: ${meta.orgLabel}`,
  ];
  if (draft.isSample) coverBits.push(SAMPLE_BANNER);
  for (const bit of coverBits) {
    cursor = drawLines(doc, cursor, wrap(bit, font, 11, cursor.width - 96), font, 11, CHARCOAL, 48, cursor.width - 96);
  }

  cursor = addPage(doc, bids.length > 2 ? LANDSCAPE : PORTRAIT, cursor);
  cursor = drawLines(
    doc,
    cursor,
    ["Side-by-side comparison"],
    bold,
    14,
    CHARCOAL,
    48,
    cursor.width - 96,
    18,
  );
  const rows = compareRows(draft.bids, draft.bidCount).map((row) => ({
    label: row.label,
    cells: indexes.map((index) => row.cells[index] ?? "Not stated"),
  }));
  const labelWidth = 150;
  const tableWidth = cursor.width - 96 - labelWidth;
  const colWidth = tableWidth / Math.max(bids.length, 1);

  const drawHeader = (current: Cursor): Cursor => {
    let next = ensure(doc, current, 28);
    next.page.drawText("Item", { x: 48, y: next.y, size: 9, font: bold, color: CHARCOAL });
    bids.forEach((bid, index) => {
      const header = wrap(bidLabel(bid, indexes[index]), bold, 9, colWidth - 8);
      next.page.drawText(header[0] || "", {
        x: 48 + labelWidth + index * colWidth,
        y: next.y,
        size: 9,
        font: bold,
        color: GREEN,
      });
    });
    next.y -= 16;
    return next;
  };
  cursor = drawHeader(cursor);
  for (const row of rows) {
    const wrappedLabel = wrap(row.label, bold, 8, labelWidth - 8);
    const wrappedCells = row.cells.map((value) => wrap(value, font, 8, colWidth - 8));
    const lineCount = Math.max(wrappedLabel.length, ...wrappedCells.map((lines) => lines.length));
    const block = lineCount * 11 + 6;
    if (cursor.y - block < 78) {
      cursor = addPage(doc, { width: cursor.width, height: cursor.height }, cursor);
      cursor = drawHeader(cursor);
    }
    for (let line = 0; line < lineCount; line += 1) {
      if (wrappedLabel[line]) {
        cursor.page.drawText(wrappedLabel[line], { x: 48, y: cursor.y, size: 8, font: bold, color: CHARCOAL });
      }
      wrappedCells.forEach((lines, index) => {
        if (!lines[line]) return;
        cursor.page.drawText(lines[line], {
          x: 48 + labelWidth + index * colWidth,
          y: cursor.y,
          size: 8,
          font,
          color: CHARCOAL,
        });
      });
      cursor.y -= 11;
    }
    cursor.y -= 4;
  }

  cursor = addPage(doc, PORTRAIT, cursor);
  cursor = drawLines(doc, cursor, ["Totals"], bold, 14, CHARCOAL, 48, cursor.width - 96, 18);
  const lowest = lowestAdjusted(totals);
  const showAdjusted = anyAdjustments(draft);
  for (const total of totals) {
    const bid = draft.bids[total.index];
    const lines = [
      `${bidLabel(bid, total.index)} Quoted Total: ${total.quotedCents === null ? "Not stated" : formatMoney(total.quotedCents)}`,
    ];
    if (showAdjusted) {
      for (const adjustment of bid.adjustments) {
        lines.push(
          `Adjustment: ${adjustment.description || "Estimate"} ${formatMoney(moneyCents(adjustment.amountInput) ?? 0)}`,
        );
      }
      lines.push(
        `Adjusted Comparison Total: ${total.adjustedCents === null ? "Not stated" : formatMoney(total.adjustedCents)}`,
      );
      const diff = differenceFromLowest(total.adjustedCents, lowest);
      if (diff) lines.push(`Difference from lowest adjusted total: ${diff.dollarsLabel} (${diff.percentLabel})`);
    }
    for (const line of lines) {
      cursor = drawLines(doc, cursor, wrap(line, font, 10, cursor.width - 96), font, 10, CHARCOAL, 48, cursor.width - 96);
    }
    cursor.y -= 4;
  }
  if (showAdjusted) {
    cursor = drawLines(
      doc,
      cursor,
      wrap(ADJUSTED_LABEL, font, 10, cursor.width - 96),
      font,
      10,
      STEEL,
      48,
      cursor.width - 96,
    );
  }

  cursor.y -= 8;
  cursor = drawLines(doc, cursor, ["Flags by severity"], bold, 14, CHARCOAL, 48, cursor.width - 96, 18);
  const counts = countBySeverity(flags);
  cursor = drawLines(
    doc,
    cursor,
    wrap(
      `High ${counts.high}, Medium ${counts.medium}, Note ${counts.note}.`,
      font,
      10,
      cursor.width - 96,
    ),
    font,
    10,
    CHARCOAL,
    48,
    cursor.width - 96,
  );
  const groups: { label: string; severity: Flag["severity"]; color: ReturnType<typeof rgb> }[] = [
    { label: "High", severity: "high", color: HIGH },
    { label: "Medium", severity: "medium", color: MEDIUM },
    { label: "Note", severity: "note", color: NOTE },
  ];
  for (const group of groups) {
    const groupFlags = flags.filter((item) => item.severity === group.severity);
    cursor = drawLines(doc, cursor, [group.label], bold, 12, group.color, 48, cursor.width - 96, 16);
    if (groupFlags.length === 0) {
      cursor = drawLines(doc, cursor, ["None."], font, 10, STEEL, 48, cursor.width - 96);
      continue;
    }
    for (const item of groupFlags) {
      const text = `${item.title}: ${bidLabel(draft.bids[item.bidIndex], item.bidIndex)}. ${item.found} ${item.why}`;
      cursor = drawLines(
        doc,
        cursor,
        wrap(text, font, 10, cursor.width - 96),
        font,
        10,
        CHARCOAL,
        48,
        cursor.width - 96,
      );
    }
  }
  if (flags.some((item) => item.thresholdNote)) {
    cursor = drawLines(
      doc,
      cursor,
      wrap(
        `Threshold flags use a ${RULE_OF_THUMB}: deposit above 30 percent, deposit above 50 percent, and a price more than 25 percent below the comparison value.`,
        font,
        9,
        cursor.width - 96,
      ),
      font,
      9,
      STEEL,
      48,
      cursor.width - 96,
    );
  }

  cursor.y -= 8;
  cursor = drawLines(doc, cursor, ["Clarifying questions"], bold, 14, CHARCOAL, 48, cursor.width - 96, 18);
  for (const list of questions) {
    cursor = drawLines(doc, cursor, [list.label], bold, 12, GREEN, 48, cursor.width - 96, 16);
    for (const question of list.questions) {
      const lines = wrap(question, font, 10, cursor.width - 116);
      const block = lines.length * 13 + 4;
      cursor = ensure(doc, cursor, block);
      cursor.page.drawRectangle({
        x: 48,
        y: cursor.y - 2,
        width: 9,
        height: 9,
        borderWidth: 1,
        borderColor: CHARCOAL,
      });
      lines.forEach((line, lineIndex) => {
        cursor.page.drawText(line, {
          x: 64,
          y: cursor.y,
          size: 10,
          font,
          color: CHARCOAL,
        });
        if (lineIndex < lines.length - 1) cursor.y -= 13;
      });
      cursor.y -= 16;
    }
  }

  cursor.y -= 6;
  cursor = drawLines(doc, cursor, wrap(CTA_HEADLINE, bold, 13, cursor.width - 96), bold, 13, CHARCOAL, 48, cursor.width - 96, 16);
  cursor = drawLines(doc, cursor, wrap(CTA_BODY, font, 10, cursor.width - 96), font, 10, CHARCOAL, 48, cursor.width - 96);
  if (!jobTypeCovered(draft.jobType as JobTypeId)) {
    cursor = drawLines(doc, cursor, [CTA_OTHER_JOB], font, 10, CHARCOAL, 48, cursor.width - 96);
  }
  cursor = drawLines(
    doc,
    cursor,
    wrap(`Contractor Quote & Scope Audit, $195. ${CTA_HREF}`, font, 10, cursor.width - 96),
    font,
    10,
    GREEN,
    48,
    cursor.width - 96,
  );
  cursor = drawLines(doc, cursor, [CTA_SOURCE], font, 8, STEEL, 48, cursor.width - 96);
  cursor = drawLines(
    doc,
    cursor,
    ["Onsite services in Metro Atlanta and across Georgia."],
    font,
    10,
    CHARCOAL,
    48,
    cursor.width - 96,
  );

  paintFooters(cursor.pages, font);
  return doc.save();
}

export function pdfFileName(draft: Draft, preparedOn: string): string {
  const slug = jobTypeFileSlug(draft.jobType, draft.jobOther);
  return `FFG_Contractor_Quote_Side-by-Side_${slug}_${preparedOn}.pdf`;
}
