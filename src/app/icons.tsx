export function Mark() {
  return (
    <svg class="mark" width="28" height="28" viewBox="0 0 32 32" aria-hidden="true">
      <rect x="4" y="18" width="24" height="7" rx="1.5" fill="#386641" />
      <rect x="8" y="10" width="16" height="7" rx="1.5" fill="#689169" />
    </svg>
  );
}

export function Wordmark() {
  return (
    <svg width="280" height="28" viewBox="0 0 280 28" role="img" aria-label="Facility Foundations Group">
      <rect x="0" y="14" width="22" height="8" rx="1.5" fill="#386641" />
      <rect x="4" y="6" width="14" height="8" rx="1.5" fill="#689169" />
      <text x="30" y="19" fill="#ffffff" font-family="Inter, Arial, sans-serif" font-size="15" font-weight="700">
        Facility Foundations Group
      </text>
    </svg>
  );
}

export function SeverityIcon({ kind }: { kind: "high" | "medium" | "note" | "ok" }) {
  const color = kind === "high" ? "#A63D2F" : kind === "medium" ? "#8A5A0B" : kind === "note" ? "#35607F" : "#386641";
  return (
    <svg width="18" height="18" viewBox="0 0 18 18" aria-hidden="true">
      {kind === "ok" ? (
        <path d="M4 9.2 7.2 12.4 14 5.6" fill="none" stroke={color} stroke-width="2" />
      ) : (
        <path d="M9 2.2 16 14.8 H2 Z" fill="none" stroke={color} stroke-width="1.6" />
      )}
      {kind !== "ok" ? (
        <text x="9" y="13" text-anchor="middle" font-size="8" fill={color} font-family="Arial">
          !
        </text>
      ) : null}
    </svg>
  );
}
