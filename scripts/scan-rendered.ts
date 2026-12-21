import { render } from "preact-render-to-string";
import { h } from "preact";
import { sampleDraft } from "../src/content/sample";
import { emptyDraft } from "../src/lib/draft";
import { buildSummaryPdf } from "../src/lib/pdf";
import { AppView, type ViewProps } from "../src/app/view";
import type { ScreenId } from "../src/app/routes";
import { findHits, extractPdfText } from "./copy-lib.mjs";

function props(route: ScreenId, draft = emptyDraft()): ViewProps {
  const noop = () => undefined;
  return {
    route,
    draft,
    storageNote: true,
    status: "",
    undoReady: false,
    savedLabel: "Dec 21, 2026",
    confirm: null,
    exportError: "",
    exportUnlocked: false,
    consent: false,
    exportName: "",
    exportEmail: "",
    exportOrg: "",
    exportCity: "",
    exportJob: draft.jobType,
    honeypot: "",
    showExportErrors: false,
    showBidErrors: false,
    turnstileSlot: null,
    onStart: noop,
    onSample: noop,
    onFresh: noop,
    onUndo: noop,
    onConfirm: noop,
    onCancelConfirm: noop,
    onJobType: noop,
    onJobOther: noop,
    onBidCount: noop,
    onActiveBid: noop,
    onBid: noop,
    onCompare: noop,
    onQuestions: noop,
    onEdit: noop,
    onExport: noop,
    onExportField: noop,
    onSubmitExport: noop,
    onCopy: noop,
    onDownload: noop,
    onPrintNow: noop,
    onShareNow: noop,
    onAddAdjustment: noop,
    onAdjustment: noop,
    onRemoveAdjustment: noop,
    onRevealErrors: noop,
  };
}

const routes: ScreenId[] = ["start", "bids", "compare", "questions", "export", "done", "error", "missing"];
const chunks: string[] = [];
for (const route of routes) {
  chunks.push(render(h(AppView, props(route, emptyDraft()))));
  chunks.push(render(h(AppView, props(route, sampleDraft()))));
}
const screenHits = findHits(chunks.join("\n"));
const pdf = await buildSummaryPdf(sampleDraft(), {
  name: "Ada Treasurer",
  orgLabel: "Community Partner",
  preparedOn: "2026-12-21",
});
const pdfText = extractPdfText(pdf);
const pdfHits = findHits(pdfText);
if (!pdfText.includes("This tool is a planning aid")) {
  console.error("pdf text extractor missed the required footer");
  process.exit(1);
}
if (screenHits.length || pdfHits.length) {
  console.error(`rendered hits: ${screenHits.join(", ")}`);
  console.error(`pdf hits: ${pdfHits.join(", ")}`);
  process.exit(1);
}
console.log("rendered copy ok");
