import { APP_VERSION, BASE_PATH, CONSENT_VERSION } from "../content/version";
import type { OrgTypeId } from "./types";

export interface LeadPayload {
  name: string;
  email: string;
  orgType: OrgTypeId;
  jobType: string;
  cityArea: string;
  bidCount: 2 | 3;
  flagCount: number;
  flagHigh: number;
  flagMedium: number;
  flagNote: number;
  isSample: boolean;
  turnstileToken: string;
  companyWebsite: string;
}

export async function postLead(payload: LeadPayload): Promise<{ ok: true } | { ok: false; status: number }> {
  const body = {
    name: payload.name,
    email: payload.email,
    orgType: payload.orgType,
    jobType: payload.jobType,
    cityArea: payload.cityArea,
    bidCount: payload.bidCount,
    flagCount: payload.flagCount,
    flagHigh: payload.flagHigh,
    flagMedium: payload.flagMedium,
    flagNote: payload.flagNote,
    isSample: payload.isSample,
    consent: true,
    consentVersion: CONSENT_VERSION,
    consentAt: new Date().toISOString(),
    appVersion: APP_VERSION,
    turnstileToken: payload.turnstileToken,
    companyWebsite: payload.companyWebsite,
  };
  try {
    const response = await fetch(`${BASE_PATH}/api/leads`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    if (response.status === 201) return { ok: true };
    return { ok: false, status: response.status };
  } catch {
    return { ok: false, status: 0 };
  }
}
