import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { extname, resolve } from "node:path";
import { governorRoute, keyRoute, statusRoute } from "./governor-api.mjs";

const root = fileURLToPath(new URL(".", import.meta.url));
const port = Number(process.env.PORT || 4180);
const types = {
  ".html": "text/html; charset=utf-8",
  ".js": "text/javascript; charset=utf-8",
  ".png": "image/png",
  ".json": "application/json; charset=utf-8",
};
// The governor's routes answer the page alone: not another site open in the same browser (a form or a
// script there could otherwise post to them, spending the key or changing it), nor a name made to point
// at this machine. JSON from the page's own origin only; a cross-site JSON post needs a preflight this
// server never grants.
const LOCAL = new Set([`localhost:${port}`, `127.0.0.1:${port}`]);
function fromPage(req) {
  if (!LOCAL.has(req.headers.host)) return false;
  const origin = req.headers.origin;
  if (origin && !LOCAL.has(origin.replace(/^https?:\/\//, ""))) return false;
  return req.method === "GET" || /^application\/json\b/.test(req.headers["content-type"] || "");
}
const server = createServer(async (req, res) => {
  if (req.url.startsWith("/api/") && !fromPage(req)) return void res.writeHead(403).end();
  if (req.method === "POST" && req.url === "/api/governor") return governorRoute(req, res);
  if (req.method === "POST" && req.url === "/api/governor/key") return keyRoute(req, res);
  if (req.method === "GET" && req.url === "/api/governor/status") return statusRoute(req, res);
  if (!["GET", "HEAD"].includes(req.method)) {
    res.writeHead(405).end();
    return;
  }
  try {
    const pathname = decodeURIComponent(
      new URL(req.url, "http://localhost").pathname,
    );
    const parts = pathname.split("/");
    const file = resolve(
      root,
      "." + (pathname === "/" ? "/index.html" : pathname),
    );
    if (
      !file.startsWith(root) ||
      parts.some((part) => part.startsWith(".") || part.includes("\\") || part === "node_modules")
    ) {
      res.writeHead(404).end();
      return;
    }
    const body = await readFile(file);
    res.writeHead(200, {
      "Content-Type": types[extname(file)] || "application/octet-stream",
      "Cache-Control": "no-store",
    });
    res.end(req.method === "HEAD" ? undefined : body);
  } catch {
    res.writeHead(404).end("Not found");
  }
});
server.on("error", (error) => {
  console.error(error.message);
  process.exitCode = 1;
});
server.listen(port, "127.0.0.1", () =>
  console.log(`Terreiro pixel: http://localhost:${port}`),
);
