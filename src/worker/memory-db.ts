import type { D1Bound, D1Database, D1Prepared } from "./types";

interface LeadRow {
  id: string;
  created_at: string;
  purge_after: string;
  name: string;
  email: string;
  org_type: string;
  job_type: string;
  city_area: string;
  bid_count: number;
  flag_count: number;
  flag_high: number;
  flag_medium: number;
  flag_note: number;
  is_sample: number;
  consent_version: string;
  consent_at: string;
  app_version: string;
}

interface RateRow {
  key_hash: string;
  window_start: string;
  count: number;
}

export class MemoryD1 implements D1Database {
  leads: LeadRow[] = [];
  rates: RateRow[] = [];

  prepare(sql: string): D1Prepared {
    const text = sql.replace(/\s+/g, " ").trim();
    return {
      bind: (...values: unknown[]): D1Bound => ({
        run: async () => {
          this.apply(text, values);
          return { success: true, meta: { changes: 1 } };
        },
        all: async <T>() => ({ results: this.query(text, values) as T[] }),
        first: async <T>() => (this.query(text, values)[0] as T) ?? null,
      }),
    };
  }

  private apply(sql: string, values: unknown[]): void {
    if (sql.startsWith("INSERT INTO leads")) {
      const keys = [
        "id",
        "created_at",
        "purge_after",
        "name",
        "email",
        "org_type",
        "job_type",
        "city_area",
        "bid_count",
        "flag_count",
        "flag_high",
        "flag_medium",
        "flag_note",
        "is_sample",
        "consent_version",
        "consent_at",
        "app_version",
      ] as const;
      const row = {} as LeadRow;
      keys.forEach((key, index) => {
        (row as unknown as Record<string, unknown>)[key] = values[index];
      });
      this.leads.push(row);
      return;
    }
    if (sql.startsWith("INSERT INTO rate_limits")) {
      const keyHash = String(values[0]);
      const windowStart = String(values[1]);
      const existing = this.rates.find((row) => row.key_hash === keyHash && row.window_start === windowStart);
      if (existing) existing.count += 1;
      else this.rates.push({ key_hash: keyHash, window_start: windowStart, count: 1 });
      return;
    }
    if (sql.startsWith("DELETE FROM leads")) {
      const stamp = String(values[0]);
      this.leads = this.leads.filter((row) => row.purge_after >= stamp);
      return;
    }
    if (sql.startsWith("DELETE FROM rate_limits")) {
      const hourCutoff = String(values[0]);
      const dayCutoff = String(values[1]);
      this.rates = this.rates.filter((row) => {
        if (row.window_start.length === 13) return row.window_start >= hourCutoff;
        if (row.window_start.length === 10) return row.window_start >= dayCutoff;
        return true;
      });
      return;
    }
    if (sql.startsWith("DELETE FROM leads WHERE email")) {
      const email = String(values[0]);
      this.leads = this.leads.filter((row) => row.email !== email);
    }
  }

  private query(sql: string, values: unknown[]): Record<string, unknown>[] {
    if (sql.startsWith("SELECT count FROM rate_limits")) {
      const keyHash = String(values[0]);
      const windowStart = String(values[1]);
      const row = this.rates.find((item) => item.key_hash === keyHash && item.window_start === windowStart);
      return row ? [{ count: row.count }] : [];
    }
    if (sql.startsWith("SELECT * FROM leads")) {
      return this.leads.map((row) => ({ ...row }));
    }
    if (sql.startsWith("SELECT * FROM rate_limits")) {
      return this.rates.map((row) => ({ ...row }));
    }
    return [];
  }
}
