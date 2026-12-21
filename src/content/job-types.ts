export const JOB_TYPES = [
  { id: "roofing", label: "Roofing", covered: true },
  { id: "hvac", label: "HVAC", covered: true },
  { id: "paving", label: "Paving / Parking Lot", covered: false },
  { id: "electrical", label: "Electrical", covered: true },
  { id: "plumbing", label: "Plumbing", covered: true },
  { id: "painting", label: "Painting / Flooring", covered: false },
  { id: "general", label: "General Repair", covered: false },
  { id: "other", label: "Other", covered: false },
] as const;

export type JobTypeId = (typeof JOB_TYPES)[number]["id"];

export function jobTypeLabel(id: JobTypeId, otherName: string): string {
  if (id === "other") {
    const extra = otherName.trim();
    return extra ? `Other: ${extra}` : "Other";
  }
  return JOB_TYPES.find((job) => job.id === id)?.label ?? "Other";
}

export function jobTypeCovered(id: JobTypeId): boolean {
  return JOB_TYPES.find((job) => job.id === id)?.covered ?? false;
}

export function jobTypeFileSlug(id: JobTypeId, otherName: string): string {
  const label = jobTypeLabel(id, otherName);
  const cleaned = label.replace(/[^A-Za-z0-9]+/g, "_").replace(/^_|_$/g, "");
  return cleaned || "Job";
}
