import { useEffect, useMemo, useState } from "preact/hooks";
import type { JobTypeId } from "../content/job-types";
import { sampleDraft } from "../content/sample";
import { postLead } from "../lib/api";
import { emptyDraft, loadDraftJson } from "../lib/draft";
import { countBySeverity, enteredBidIndexes, evaluateRules } from "../lib/rules";
import { questionsForBid, questionsPlainText } from "../lib/questions";
import { DUMMY_TOKEN, SITE_KEY, allowDummyToken } from "../lib/turnstile";
import { ORG_TYPES, type Bid, type Draft, type OrgTypeId } from "../lib/types";
import { AppView } from "./view";
import { TurnstileBox } from "./turnstile";
import { go, parseHash, titleFor, type ScreenId } from "./routes";
import {
  clearDraft,
  clearUndo,
  readDraft,
  readExportSession,
  readUndo,
  storageAvailable,
  writeDraft,
  writeExportSession,
  writeUndo,
} from "./storage";

interface PdfMemory {
  bytes: Uint8Array;
  fileName: string;
}

let pdfMemory: PdfMemory | null = null;

async function buildFile(draft: Draft, name: string, orgLabel: string): Promise<PdfMemory> {
  const pdf = await import("../lib/pdf");
  const preparedOn = new Date().toISOString().slice(0, 10);
  const bytes = await pdf.buildSummaryPdf(draft, { name, orgLabel, preparedOn });
  return { bytes, fileName: pdf.pdfFileName(draft, preparedOn) };
}

function formatSaved(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return "recently";
  return date.toLocaleString("en-US", { dateStyle: "medium", timeStyle: "short" });
}

export function App() {
  const initial = useMemo(
    () => (typeof localStorage === "undefined" ? { draft: emptyDraft(), found: false } : readDraft()),
    [],
  );
  const [draft, setDraft] = useState<Draft>(initial.draft);
  const [route, setRoute] = useState<ScreenId>("start");
  const [storageNote, setStorageNote] = useState(!storageAvailable());
  const [status, setStatus] = useState("");
  const [confirm, setConfirm] = useState<"sample" | "fresh" | "hide" | null>(null);
  const [undoReady, setUndoReady] = useState(false);
  const [showBidErrors, setShowBidErrors] = useState(false);
  const [showExportErrors, setShowExportErrors] = useState(false);
  const [exportError, setExportError] = useState("");
  const [consent, setConsent] = useState(false);
  const [exportName, setExportName] = useState("");
  const [exportEmail, setExportEmail] = useState("");
  const [exportOrg, setExportOrg] = useState<OrgTypeId | "">("");
  const [exportCity, setExportCity] = useState("");
  const [exportJob, setExportJob] = useState<string>(initial.draft.jobType);
  const [honeypot, setHoneypot] = useState("");
  const [token, setToken] = useState("");
  const [pendingAction, setPendingAction] = useState<"pdf" | "print" | "share">("pdf");

  useEffect(() => {
    setUndoReady(Boolean(readUndo()));
    const sync = () => {
      const parsed = parseHash(typeof location === "undefined" ? "#/" : location.hash);
      setRoute(parsed.id);
      if (parsed.bidIndex !== null) {
        setDraft((current) => ({
          ...current,
          activeBid: (parsed.bidIndex !== null && parsed.bidIndex < current.bidCount
            ? parsed.bidIndex
            : 0) as 0 | 1 | 2,
        }));
      }
    };
    sync();
    window.addEventListener("hashchange", sync);
    return () => window.removeEventListener("hashchange", sync);
  }, []);

  useEffect(() => {
    document.title = titleFor(route);
    const frame = window.requestAnimationFrame(() => {
      const heading = document.querySelector("main h1");
      if (heading instanceof HTMLElement) {
        heading.tabIndex = -1;
        heading.focus();
      }
    });
    return () => window.cancelAnimationFrame(frame);
  }, [route]);

  useEffect(() => {
    if (!draft.touched) return;
    const timer = window.setTimeout(() => {
      const ok = writeDraft(draft);
      setStorageNote(!ok);
    }, 300);
    return () => window.clearTimeout(timer);
  }, [draft]);

  function update(next: Draft) {
    setDraft({ ...next, updatedAt: new Date().toISOString() });
  }

  function patchBid(index: number, patch: Partial<Bid>) {
    const bids = draft.bids.slice() as [Bid, Bid, Bid];
    bids[index] = { ...bids[index], ...patch };
    update({ ...draft, bids, touched: true });
  }

  function downloadFile() {
    if (!pdfMemory) return;
    const blob = new Blob([pdfMemory.bytes], { type: "application/pdf" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = pdfMemory.fileName;
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  async function shareFile() {
    if (!pdfMemory) return;
    const file = new File([new Blob([pdfMemory.bytes])], pdfMemory.fileName, { type: "application/pdf" });
    const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
    if (nav.share && nav.canShare?.({ files: [file] })) {
      try {
        await nav.share({ files: [file], title: "Contractor Quote Side-by-Side" });
        return;
      } catch {
        /* download instead */
      }
    }
    downloadFile();
    setStatus("Sharing from this browser is not available. The PDF downloaded instead.");
  }

  async function releaseExport(action: "pdf" | "print" | "share", name: string, orgLabel: string) {
    pdfMemory = await buildFile(draft, name, orgLabel);
    writeExportSession({ name, orgType: exportOrg || "commercial", orgLabel });
    if (action === "print") {
      go("#/compare");
      window.setTimeout(() => window.print(), 300);
      return;
    }
    go("#/export/done");
    if (action === "share") window.setTimeout(() => void shareFile(), 300);
  }

  async function submitExport() {
    setShowExportErrors(true);
    const emailOk = /^[A-Z0-9._%+-]+@[A-Z0-9.-]+\.[A-Z]{2,}$/i.test(exportEmail.trim());
    if (!exportName.trim() || !emailOk || !exportOrg || !consent) {
      setStatus("Check the required fields before creating the summary.");
      return;
    }
    const flags = evaluateRules(draft);
    const counts = countBySeverity(flags);
    const orgLabel = ORG_TYPES.find((org) => org.id === exportOrg)?.label || exportOrg;
    const turnstileToken = token || (allowDummyToken(SITE_KEY) ? DUMMY_TOKEN : "");
    if (!turnstileToken) {
      setExportError("The human check did not finish. Try again.");
      setStatus("The human check did not finish.");
      return;
    }
    const result = await postLead({
      name: exportName.trim(),
      email: exportEmail.trim(),
      orgType: exportOrg,
      jobType: exportJob,
      cityArea: exportCity.trim(),
      bidCount: draft.bidCount,
      flagCount: flags.length,
      flagHigh: counts.high,
      flagMedium: counts.medium,
      flagNote: counts.note,
      isSample: draft.isSample,
      turnstileToken,
      companyWebsite: honeypot,
    });
    if (!result.ok) {
      setExportError(
        result.status === 429
          ? "Too many summaries were requested. Wait and try again."
          : "The summary could not be saved just now. Your entries are still here.",
      );
      setStatus("Try again.");
      return;
    }
    setExportError("");
    await releaseExport(pendingAction, exportName.trim(), orgLabel);
  }

  async function beginExport(action: "pdf" | "print" | "share") {
    setPendingAction(action);
    const session = readExportSession();
    if (session) {
      await releaseExport(action, session.name, session.orgLabel);
      return;
    }
    setExportJob(draft.jobType);
    go("#/export");
  }

  async function copyQuestions(index: number) {
    const flags = evaluateRules(draft);
    const entered = enteredBidIndexes(draft);
    if (!entered.includes(index)) return;
    const list = questionsForBid(draft.bids[index], index, flags);
    const text = questionsPlainText(list);
    try {
      if (navigator.clipboard?.writeText) {
        await navigator.clipboard.writeText(text);
        setStatus("Questions copied.");
        return;
      }
    } catch {
      /* use the fallback below */
    }
    const area = document.createElement("textarea");
    area.value = text;
    document.body.appendChild(area);
    area.select();
    document.execCommand("copy");
    area.remove();
    setStatus("Questions copied.");
  }

  return (
    <AppView
      route={route}
      draft={draft}
      storageNote={storageNote}
      status={status}
      undoReady={undoReady}
      savedLabel={formatSaved(draft.updatedAt)}
      confirm={confirm}
      exportError={exportError}
      exportUnlocked={Boolean(readExportSession())}
      consent={consent}
      exportName={exportName}
      exportEmail={exportEmail}
      exportOrg={exportOrg}
      exportCity={exportCity}
      exportJob={exportJob}
      honeypot={honeypot}
      showExportErrors={showExportErrors}
      showBidErrors={showBidErrors}
      turnstileSlot={route === "export" ? <TurnstileBox onToken={setToken} /> : null}
      onRevealErrors={() => setShowBidErrors(true)}
      onStart={() => {
        if (!draft.touched) update({ ...emptyDraft(), touched: true, jobType: draft.jobType });
        go("#/bids");
      }}
      onSample={() => {
        if (draft.touched) setConfirm("sample");
        else {
          update(sampleDraft());
          go("#/compare");
        }
      }}
      onFresh={() => {
        if (draft.touched) setConfirm("fresh");
        else go("#/");
      }}
      onUndo={() => {
        const raw = readUndo();
        if (!raw) return;
        update(loadDraftJson(raw).draft);
        setUndoReady(false);
        clearUndo();
        setStatus("Your earlier entries are back.");
      }}
      onConfirm={() => {
        if (confirm === "sample") {
          writeUndo(draft);
          setUndoReady(true);
          update(sampleDraft());
          go("#/compare");
        } else if (confirm === "fresh") {
          clearDraft();
          clearUndo();
          setUndoReady(false);
          setDraft({ ...emptyDraft(), touched: false });
          setStorageNote(!storageAvailable());
          go("#/");
        } else if (confirm === "hide") {
          update({
            ...draft,
            bidCount: 2,
            activeBid: draft.activeBid === 2 ? 0 : draft.activeBid,
            touched: true,
          });
        }
        setConfirm(null);
      }}
      onCancelConfirm={() => setConfirm(null)}
      onJobType={(value: JobTypeId) => update({ ...draft, jobType: value, touched: true })}
      onJobOther={(value) => update({ ...draft, jobOther: value, touched: true })}
      onBidCount={(value) => {
        if (draft.bidCount === 3 && value === 2) {
          setConfirm("hide");
          return;
        }
        update({ ...draft, bidCount: value, touched: true });
      }}
      onActiveBid={(index) => {
        update({ ...draft, activeBid: index, touched: true });
        go(`#/bid/${index + 1}`);
      }}
      onBid={patchBid}
      onCompare={() => go("#/compare")}
      onQuestions={() => go("#/questions")}
      onEdit={() => go("#/bids")}
      onExport={(action) => void beginExport(action)}
      onExportField={(patch) => {
        if (patch.exportName !== undefined) setExportName(patch.exportName);
        if (patch.exportEmail !== undefined) setExportEmail(patch.exportEmail);
        if (patch.exportOrg !== undefined) setExportOrg(patch.exportOrg);
        if (patch.exportCity !== undefined) setExportCity(patch.exportCity);
        if (patch.exportJob !== undefined) setExportJob(patch.exportJob);
        if (patch.honeypot !== undefined) setHoneypot(patch.honeypot);
        if (patch.consent !== undefined) setConsent(patch.consent);
      }}
      onSubmitExport={() => void submitExport()}
      onCopy={(index) => void copyQuestions(index)}
      onDownload={() => {
        const session = readExportSession();
        if (!pdfMemory && session) {
          void buildFile(draft, session.name, session.orgLabel).then((file) => {
            pdfMemory = file;
            downloadFile();
          });
          return;
        }
        downloadFile();
      }}
      onPrintNow={() => {
        go("#/compare");
        window.setTimeout(() => window.print(), 300);
      }}
      onShareNow={() => void shareFile()}
      onAddAdjustment={(index, description, source) => {
        const bid = draft.bids[index];
        if (bid.adjustments.length >= 10) return;
        patchBid(index, { adjustments: [...bid.adjustments, { description, amountInput: "", source }] });
      }}
      onAdjustment={(index, row, patch) => {
        const adjustments = draft.bids[index].adjustments.slice();
        adjustments[row] = { ...adjustments[row], ...patch };
        patchBid(index, { adjustments });
      }}
      onRemoveAdjustment={(index, row) => {
        patchBid(index, { adjustments: draft.bids[index].adjustments.filter((_, item) => item !== row) });
      }}
    />
  );
}
