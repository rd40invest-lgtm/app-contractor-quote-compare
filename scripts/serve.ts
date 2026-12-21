import fs from "node:fs";
import http from "node:http";
import path from "node:path";
import { handleFetch } from "../src/worker/index";
import { MemoryD1 } from "../src/worker/memory-db";
import { TEST_SECRET_PASS } from "../src/worker/turnstile";

const root = path.resolve(path.dirname(new URL(import.meta.url).pathname), "..");
const dist = path.join(root, "dist");
const port = Number(process.env.PORT || 8080);
const db = new MemoryD1();

const types: Record<string, string> = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".css": "text/css; charset=utf-8",
  ".svg": "image/svg+xml",
  ".woff2": "font/woff2",
  ".png": "image/png",
};

const assets = {
  async fetch(request: Request) {
    const url = new URL(request.url);
    let pathname = decodeURIComponent(url.pathname);
    if (pathname.endsWith("/")) pathname += "index.html";
    const file = path.normalize(path.join(dist, pathname));
    if (file.startsWith(dist) && fs.existsSync(file) && fs.statSync(file).isFile()) {
      const body = fs.readFileSync(file);
      return new Response(body, {
        status: 200,
        headers: { "content-type": types[path.extname(file)] || "application/octet-stream" },
      });
    }
    const index = fs.readFileSync(path.join(dist, "index.html"));
    return new Response(index, { status: 200, headers: { "content-type": "text/html; charset=utf-8" } });
  },
};

const server = http.createServer(async (req, res) => {
  try {
    const chunks: Buffer[] = [];
    for await (const chunk of req) chunks.push(Buffer.isBuffer(chunk) ? chunk : Buffer.from(chunk));
    const body = Buffer.concat(chunks);
    const host = req.headers.host || `127.0.0.1:${port}`;
    const headers = new Headers();
    for (const [key, value] of Object.entries(req.headers)) {
      if (value === undefined) continue;
      headers.set(key, Array.isArray(value) ? value.join(", ") : value);
    }
    const request = new Request(`http://${host}${req.url || "/"}`, {
      method: req.method,
      headers,
      body: req.method === "GET" || req.method === "HEAD" ? undefined : body,
    });
    const response = await handleFetch(request, {
      ASSETS: assets,
      DB: db,
      TURNSTILE_SECRET_KEY: process.env.TURNSTILE_SECRET_KEY || TEST_SECRET_PASS,
      RATE_LIMIT_HMAC_KEY: process.env.RATE_LIMIT_HMAC_KEY || "local-dev-placeholder-not-a-secret",
      ALLOW_FRAME: process.env.ALLOW_FRAME,
    });
    res.statusCode = response.status;
    response.headers.forEach((value, key) => {
      if (key === "transfer-encoding") return;
      res.setHeader(key, value);
    });
    res.end(Buffer.from(await response.arrayBuffer()));
  } catch (error) {
    res.statusCode = 500;
    res.end("Server error");
    console.log(JSON.stringify({ route: "server", status: 500, requestId: "local" }));
    console.error(error instanceof Error ? error.name : "error");
  }
});

server.listen(port, "0.0.0.0", () => {
  console.log(JSON.stringify({ route: "listen", status: 200, requestId: String(port) }));
});
