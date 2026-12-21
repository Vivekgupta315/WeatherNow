// Dependency-free local HTTP server. Only public assets and the weather API are exposed.
import { createServer } from "node:http";
import { readFile } from "node:fs/promises";
import { fileURLToPath } from "node:url";
import { resolve, relative, isAbsolute, extname } from "node:path";
import { handleWeatherRequest } from "./api/weather.js";

const PUBLIC = fileURLToPath(new URL("./public/", import.meta.url));
const TYPES = {
    ".html": "text/html; charset=utf-8",
    ".css": "text/css; charset=utf-8",
    ".js": "text/javascript; charset=utf-8"
};

function send(response, status, type, body) {
    response.writeHead(status, {
        "Content-Type": type,
        "X-Content-Type-Options": "nosniff",
        "Cache-Control": "no-store"
    });
    response.end(body);
}

export function createAppServer() {
    return createServer(async (req, res) => {
        try {
            const url = new URL(req.url, "http://localhost");
            if (url.pathname === "/api/weather") {
                const request = new Request(url, { method: req.method });
                const result = await handleWeatherRequest(request);
                res.writeHead(result.status, Object.fromEntries(result.headers));
                res.end(Buffer.from(await result.arrayBuffer()));
                return;
            }

            if (req.method !== "GET" && req.method !== "HEAD") {
                send(res, 405, "text/plain", "Method not allowed");
                return;
            }
            const pathname = decodeURIComponent(url.pathname);
            const path = pathname === "/" ? "index.html" : pathname.slice(1);
            const target = resolve(PUBLIC, path);
            const relativePath = relative(PUBLIC, target);
            if (!relativePath || relativePath.startsWith("..") ||
                isAbsolute(relativePath) || path.split(/[\\/]/).some(part => part.startsWith(".")) ||
                !TYPES[extname(target)]) {
                send(res, 404, "text/plain", "Not found");
                return;
            }
            const bytes = await readFile(target);
            send(res, 200, TYPES[extname(target)], req.method === "HEAD" ? undefined : bytes);
        } catch {
            if (!res.headersSent) send(res, 404, "text/plain", "Not found");
            else res.end();
        }
    });
}

if (process.argv[1] && resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
    const port = Number(process.env.PORT || 3000);
    const server = createAppServer();
    server.listen(port, "127.0.0.1", () => {
        console.log("WeatherNow is running at http://localhost:" + port);
    });
}
