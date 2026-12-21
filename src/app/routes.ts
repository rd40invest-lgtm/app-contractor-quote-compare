export type ScreenId =
  | "start"
  | "bids"
  | "compare"
  | "questions"
  | "export"
  | "done"
  | "error"
  | "missing";

export interface ParsedRoute {
  id: ScreenId;
  bidIndex: number | null;
}

export function parseHash(hash: string): ParsedRoute {
  const path = (hash || "#/").replace(/^#/, "").split("?")[0] || "/";
  if (path === "/" || path === "") return { id: "start", bidIndex: null };
  if (path === "/bids") return { id: "bids", bidIndex: null };
  const bid = /^\/bid\/([123])$/.exec(path);
  if (bid) return { id: "bids", bidIndex: Number(bid[1]) - 1 };
  if (path === "/compare") return { id: "compare", bidIndex: null };
  if (path === "/questions") return { id: "questions", bidIndex: null };
  if (path === "/export") return { id: "export", bidIndex: null };
  if (path === "/export/done") return { id: "done", bidIndex: null };
  if (path === "/error") return { id: "error", bidIndex: null };
  return { id: "missing", bidIndex: null };
}

export function titleFor(id: ScreenId): string {
  const tail = "Facility Foundations Group";
  switch (id) {
    case "start":
      return `Compare contractor quotes side by side | ${tail}`;
    case "bids":
      return `Enter bids | ${tail}`;
    case "compare":
      return `Comparison | ${tail}`;
    case "questions":
      return `Questions to ask | ${tail}`;
    case "export":
      return `Prepare summary | ${tail}`;
    case "done":
      return `Summary ready | ${tail}`;
    case "error":
      return `Something went wrong | ${tail}`;
    default:
      return `Page not found | ${tail}`;
  }
}

export function go(hash: string): void {
  if (typeof location === "undefined") return;
  if (location.hash === hash) {
    window.dispatchEvent(new HashChangeEvent("hashchange"));
    return;
  }
  location.hash = hash;
}
