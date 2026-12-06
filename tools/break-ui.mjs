// Local preview for the ledger and resident inspector. Run with node tools/break-ui.mjs.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { extname, resolve, sep } from "node:path";
import { fileURLToPath } from "node:url";

const root = fileURLToPath(new URL("../", import.meta.url));
const port = Number(process.argv[2] || 4336);
const types = { ".html": "text/html", ".js": "text/javascript", ".mjs": "text/javascript", ".png": "image/png", ".svg": "image/svg+xml" };
const here = "/?seed=7&intro=0&reset=1&lang=pt&data=demo";

createServer(async (req, res) => {
  try {
    const url = new URL(req.url, "http://127.0.0.1");
    const path = decodeURIComponent(url.pathname);
    if (path === "/" || path === "/index.html") {
      if (!url.searchParams.has("reset")) {
        url.searchParams.set("reset", "1");
        url.searchParams.set("intro", "0");
        if (!url.searchParams.has("seed")) url.searchParams.set("seed", "7");
        return res.writeHead(302, { Location: "/" + url.search }).end();
      }
      const html = await readFile(new URL("../index.html", import.meta.url), "utf8");
      const preview = html.replace("</body>", '<script type="module" src="/break-ui-fixture.mjs"></script></body>');
      return res.writeHead(200, { "Content-Type": "text/html; charset=utf-8", "Cache-Control": "no-store" }).end(preview);
    }

    const dirs = ["/src/", "/assets/"];
    const dir = dirs.find((d) => path.startsWith(d));
    if (path !== "/break-ui-fixture.mjs" && (!dir || path.split("/").some((part) => part.startsWith("."))))
      return res.writeHead(404).end();
    const file = path === "/break-ui-fixture.mjs" ? resolve(root, "tools/break-ui-fixture.mjs") : resolve(root, "." + path);
    if (dir && !file.startsWith(resolve(root, "." + dir) + sep)) return res.writeHead(404).end();
    const content = await readFile(file);
    const type = types[extname(file)] || "application/octet-stream";
    res.writeHead(200, { "Content-Type": type, "Cache-Control": "no-store" }).end(content);
  } catch {
    res.writeHead(404).end();
  }
}).listen(port, "127.0.0.1", () => console.log(`Terreiro UI fixtures · http://127.0.0.1:${port}${here}`));
