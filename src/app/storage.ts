import { loadDraftJson } from "../lib/draft";
import type { Draft } from "../lib/types";

export const DRAFT_KEY = "ffg-cqc-draft";
export const UNDO_KEY = "ffg-cqc-undo";
export const EXPORT_KEY = "ffg-cqc-export";

export function storageAvailable(): boolean {
  try {
    if (typeof localStorage === "undefined") return false;
    const probe = "__ffg_cqc_probe";
    localStorage.setItem(probe, "1");
    localStorage.removeItem(probe);
    return true;
  } catch {
    return false;
  }
}

export function readDraft(): { draft: Draft; cleared: boolean; found: boolean } {
  if (!storageAvailable()) {
    return { draft: loadDraftJson(null).draft, cleared: false, found: false };
  }
  const raw = localStorage.getItem(DRAFT_KEY);
  if (!raw) return { draft: loadDraftJson(null).draft, cleared: false, found: false };
  const loaded = loadDraftJson(raw);
  if (loaded.cleared) {
    try {
      localStorage.removeItem(DRAFT_KEY);
    } catch {
      /* keep going */
    }
  }
  return { draft: loaded.draft, cleared: loaded.cleared, found: !loaded.cleared };
}

export function writeDraft(draft: Draft): boolean {
  if (!storageAvailable()) return false;
  try {
    localStorage.setItem(DRAFT_KEY, JSON.stringify(draft));
    return true;
  } catch {
    return false;
  }
}

export function clearDraft(): void {
  if (!storageAvailable()) return;
  try {
    localStorage.removeItem(DRAFT_KEY);
  } catch {
    /* keep going */
  }
}

export function readUndo(): string | null {
  try {
    return sessionStorage.getItem(UNDO_KEY);
  } catch {
    return null;
  }
}

export function writeUndo(draft: Draft): void {
  try {
    sessionStorage.setItem(UNDO_KEY, JSON.stringify(draft));
  } catch {
    /* session undo is optional */
  }
}

export function clearUndo(): void {
  try {
    sessionStorage.removeItem(UNDO_KEY);
  } catch {
    /* keep going */
  }
}

export interface ExportSession {
  name: string;
  orgType: string;
  orgLabel: string;
}

export function readExportSession(): ExportSession | null {
  try {
    const raw = sessionStorage.getItem(EXPORT_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as ExportSession;
    if (!parsed?.name || !parsed.orgLabel) return null;
    return parsed;
  } catch {
    return null;
  }
}

export function writeExportSession(session: ExportSession): void {
  try {
    sessionStorage.setItem(EXPORT_KEY, JSON.stringify(session));
  } catch {
    /* the PDF can still be made in this tab */
  }
}
