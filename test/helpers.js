import { readFile } from "node:fs/promises";
import http from "node:http";

export async function fixture(name) {
  return JSON.parse(
    await readFile(new URL(`./fixtures/${name}`, import.meta.url), "utf8"),
  );
}

/** Starts a local HTTP server; handler(req, body) returns { status, headers?, body }. */
export async function startServer(handler) {
  const requests = [];
  const server = http.createServer(async (req, res) => {
    let body = "";
    for await (const chunk of req) body += chunk;
    requests.push({
      method: req.method,
      url: req.url,
      headers: req.headers,
      body,
    });
    const out = await handler(req, body, requests.length);
    res.writeHead(out.status, {
      "Content-Type": "application/json",
      ...(out.headers || {}),
    });
    res.end(
      typeof out.body === "string" ? out.body : JSON.stringify(out.body ?? {}),
    );
  });
  await new Promise((r) => server.listen(0, "127.0.0.1", r));
  const { port } = server.address();
  return {
    base: `http://127.0.0.1:${port}`,
    requests,
    close: () => new Promise((r) => server.close(r)),
  };
}

export const noSleep = async () => {};
