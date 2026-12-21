export interface D1Result<T> {
  results: T[];
}

export interface D1RunResult {
  success: boolean;
  meta?: { changes?: number };
}

export interface D1Bound {
  run(): Promise<D1RunResult>;
  all<T = Record<string, unknown>>(): Promise<D1Result<T>>;
  first<T = Record<string, unknown>>(): Promise<T | null>;
}

export interface D1Prepared {
  bind(...values: unknown[]): D1Bound;
}

export interface D1Database {
  prepare(sql: string): D1Prepared;
}

export interface AssetFetcher {
  fetch(request: Request): Promise<Response>;
}

export interface WorkerEnv {
  ASSETS: AssetFetcher;
  DB: D1Database;
  TURNSTILE_SECRET_KEY?: string;
  RATE_LIMIT_HMAC_KEY?: string;
  /** Local preview only. Never set this on the production Worker. */
  ALLOW_FRAME?: string;
}
