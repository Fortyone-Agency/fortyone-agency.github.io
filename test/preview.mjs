/**
 * Serves the site at http://localhost:8790.
 * Emails and
 * Slack messages are printed here instead of sent. The page loads Cloudflare's real
 * Turnstile script with a test key that always passes.
 */

import { execFileSync } from "node:child_process";
import { createServer } from "node:http";
import path from "node:path";
import { startWorker } from "./harness.mjs";

const PORT = Number(process.env.PORT || 8790);
const ORIGIN = `http://localhost:${PORT}`;

execFileSync(process.execPath, ["build.js"], {
  cwd: path.dirname(import.meta.dirname),
  stdio: "inherit",
  env: { TURNSTILE_SITE_KEY: "1x00000000000000000000AA", ...process.env },
});

const worker = await startWorker({
  vars: {
    ALLOWED_ORIGINS: ORIGIN,
    RATE_LIMIT_ATTEMPTS: process.env.RATE_LIMIT_ATTEMPTS || "5",
  },
});
function print(email) {
  console.log(`\n--- email not sent (preview) ---\n${JSON.stringify(email, null, 2)}`);
}
worker.providers.deliver = (email, key) => {
  print(email);
  return worker.resend(email, key);
};
worker.providers.acknowledge = (email) => {
  print(email);
  return Response.json({ id: "email-id" });
};

worker.providers.slack = (message) => {
  console.log(`\n--- Slack message not sent (preview) ---\n${message.text}`);
  return new Response("ok");
};

createServer(async (request, response) => {
  const chunks = [];
  for await (const chunk of request) chunks.push(chunk);
  const { connection, host, "transfer-encoding": encoding, ...headers } = request.headers;
  const result = await worker.fetch(`${ORIGIN}${request.url}`, {
    method: request.method,
    headers,
    body: chunks.length ? Buffer.concat(chunks) : undefined,
    redirect: "manual",
  });
  const { "content-encoding": _, "content-length": __, ...sent } = Object.fromEntries(result.headers);
  response.writeHead(result.status, sent);
  response.end(Buffer.from(await result.arrayBuffer()));
}).listen(PORT, "127.0.0.1", () => console.log(`Preview: ${ORIGIN}/contact/`));
