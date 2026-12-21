/**
 * Runs the real Worker, its wrangler.jsonc and dist/ in Cloudflare's local
 * runtime. Only Turnstile and Resend are replaced, and that happens out here,
 * so the Worker itself has no test mode.
 */

import path from "node:path";
import { createTestHarness } from "wrangler";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const RESEND_URL = "https://api.resend.com/emails";
/** Not https: the local runtime rewrites https origins to http. */
export const ORIGIN = "http://localhost:8788";

/**
 * A test may replace any of `providers`: `verify` answers for Turnstile,
 * `deliver` for Resend on enquiries to the inbox, and `acknowledge` for Resend
 * on thank-yous to visitors. `calls` records each kind separately.
 */
export async function startWorker({ vars = {}, secrets: overrides = {} } = {}) {
  const calls = { verify: [], deliver: [], acknowledge: [] };
  /** Enquiries Resend accepted, by idempotency key, as the real service keeps them. */
  const accepted = new Map();

  function resend(email, key) {
    const body = JSON.stringify(email);
    if (accepted.has(key) && accepted.get(key) !== body) {
      return Response.json({ name: "invalid_idempotent_request" }, { status: 409 });
    }
    accepted.set(key, body);
    return Response.json({ id: "email-id" });
  }

  const providers = {
    verify: () =>
      Response.json({ success: true, hostname: "www.fortyoneagency.com", action: "contact" }),
    deliver: resend,
    acknowledge: () => Response.json({ id: "email-id" }),
  };

  // The harness sends the Worker's outbound requests through this fetch.
  const realFetch = globalThis.fetch;
  globalThis.fetch = async (input, init) => {
    const request = new Request(input, init);
    if (request.url === SITEVERIFY_URL) {
      const body = await request.json();
      calls.verify.push(body);
      return providers.verify(body);
    }
    if (request.url === RESEND_URL) {
      const email = await request.json();
      const key = request.headers.get("Idempotency-Key");
      const kind = key.startsWith("acknowledgement/") ? "acknowledge" : "deliver";
      calls[kind].push({ email, key, authorization: request.headers.get("Authorization") });
      return providers[kind](email, key);
    }
    const { hostname } = new URL(request.url);
    if (["localhost", "127.0.0.1"].includes(hostname)) return realFetch(input, init);
    throw new Error(`Unexpected request to ${request.url}`);
  };

  const secrets = {
    RESEND_API_KEY: "re_test_key",
    TURNSTILE_SECRET_KEY: "turnstile-test-secret",
  };
  const server = createTestHarness({
    root: path.dirname(import.meta.dirname),
    workers: [
      {
        configPath: "wrangler.jsonc",
        vars: { ALLOWED_ORIGINS: ORIGIN, ...vars },
        secrets: { ...secrets, ...overrides },
      },
    ],
  });
  await server.listen();

  return {
    calls,
    accepted,
    providers,
    resend,
    fetch: (url, init) => server.fetch(url, init),
    logs: () => server.getLogs().map(({ message }) => message).join("\n"),
    async stop() {
      await server.close();
      globalThis.fetch = realFetch;
    },
  };
}
