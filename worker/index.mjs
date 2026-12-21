/**
 * Serves POST /api/contact. Cloudflare serves the static site itself and only
 * calls this Worker for paths that match no file in dist/.
 */

import { validateRequest } from "../contact/schema.mjs";
import { readConfig } from "./config.mjs";
import { acknowledgementEmail, notificationEmail } from "./emails.mjs";
import { postToSlack, sendEmail, verifyChallenge } from "./providers.mjs";

export { RateLimiter, SubmissionLedger } from "./state.mjs";

const MAX_BODY_BYTES = 32 * 1024;
const DAY_SECONDS = 24 * 60 * 60;
const ACKNOWLEDGEMENTS_PER_DAY = 3;

export default {
  async fetch(request, env, ctx) {
    if (new URL(request.url).pathname !== "/api/contact") return env.ASSETS.fetch(request);
    try {
      return await handleContact(request, env, ctx);
    } catch (error) {
      log("error", { reason: "unexpected", error: error.name });
      return fail(500, "server_error");
    }
  },
};

async function handleContact(request, env, ctx) {
  if (request.method !== "POST") return fail(405, "method_not_allowed", {}, { Allow: "POST" });

  const { config, problems } = readConfig(env);
  if (problems) {
    log("error", { reason: "not_configured", settings: problems });
    return fail(503, "not_configured");
  }

  if (!config.origins.includes(request.headers.get("Origin"))) return fail(403, "origin_rejected");
  const type = request.headers.get("Content-Type")?.split(";")[0].trim().toLowerCase();
  if (type !== "application/json") return fail(415, "unsupported_type");

  const body = await readBody(request);
  if (body === null) return fail(413, "too_large");
  const input = parseObject(body);
  if (!input) return fail(400, "invalid_json");

  const { data: enquiry, errors } = validateRequest(input);
  if (Object.keys(errors).length) return fail(422, "validation_failed", { fields: errors });

  // Everything below can reach an external service, so limit it first.
  const ip = request.headers.get("CF-Connecting-IP") ?? "unknown";
  const { attempts, windowSeconds } = config.rateLimit;
  const source = env.RATE_LIMITER.getByName(await keyedHash(`source:${network(ip)}`, config));
  const limit = await source.hit(attempts, windowSeconds);
  if (!limit.allowed) {
    log("rejected", { reason: "rate_limited" });
    return fail(429, "rate_limited", {}, { "Retry-After": String(limit.retryAfter) });
  }

  // Derived from the submission ID, so retries keep the same reference.
  const reference = `FA-${enquiry.submissionId.slice(0, 8).toUpperCase()}`;
  const context = { reference, locale: enquiry.locale, topic: enquiry.service };

  const challenge = await verifyChallenge(enquiry.challengeToken, ip, config);
  if (challenge.status !== "passed") {
    log(challenge.status === "rejected" ? "rejected" : "error", {
      ...context,
      reason: `challenge_${challenge.reason}`,
    });
    return challenge.status === "rejected"
      ? fail(403, "challenge_failed")
      : fail(503, "challenge_unavailable");
  }

  const ledger = env.SUBMISSIONS.getByName(enquiry.submissionId);
  const reservation = await ledger.reserve(await contentHash(enquiry, config));
  if (reservation.status === "accepted") return succeed(reference);
  if (reservation.status === "conflict") return fail(409, "submission_conflict");
  if (reservation.status === "in_flight") return fail(503, "in_progress", {}, { "Retry-After": "5" });

  const notification = notificationEmail(enquiry, reference, reservation.receivedAt, config);
  const delivery = await sendEmail(notification, `contact/${enquiry.submissionId}`, config);
  // If this write fails, a retry still can't send twice: Resend knows the key.
  await ledger.settle(delivery.accepted).catch(() => log("error", { ...context, reason: "ledger" }));

  if (!delivery.accepted) {
    log("error", { ...context, reason: `delivery_${delivery.reason}` });
    return delivery.reason === "invalid_idempotent_request"
      ? fail(409, "submission_conflict")
      : fail(502, "delivery_failed", { reference });
  }

  log("accepted", context);
  ctx.waitUntil(copyToSlack(notification, config, context));
  ctx.waitUntil(acknowledge(enquiry, env, config, context));
  return succeed(reference);
}

/** Runs after the response. The email is the record, so a failure is only logged. */
async function copyToSlack({ subject, text }, config, context) {
  const post = await postToSlack(`${subject}\n\n${text}`, config);
  if (!post.accepted) log("error", { ...context, reason: `slack_${post.reason}` });
}

/** Runs after the response. A failure is logged and changes nothing else. */
async function acknowledge(enquiry, env, config, context) {
  try {
    // Limited per address, so the form can't be used to flood someone.
    const recipient = await keyedHash(`recipient:${enquiry.email.toLowerCase()}`, config);
    const limit = await env.RATE_LIMITER.getByName(recipient).hit(ACKNOWLEDGEMENTS_PER_DAY, DAY_SECONDS);
    if (!limit.allowed) {
      log("skipped", { ...context, reason: "acknowledgement_limit" });
      return;
    }
    const key = `acknowledgement/${enquiry.submissionId}`;
    const delivery = await sendEmail(acknowledgementEmail(enquiry), key, config);
    if (!delivery.accepted) {
      log("error", { ...context, reason: `acknowledgement_${delivery.reason}` });
    }
  } catch {
    log("error", { ...context, reason: "acknowledgement_unexpected" });
  }
}

/** The body as text, or null once it passes the size limit. */
async function readBody(request) {
  if (Number(request.headers.get("Content-Length")) > MAX_BODY_BYTES) return null;
  const decoder = new TextDecoder();
  let size = 0;
  let text = "";
  for await (const chunk of request.body ?? []) {
    size += chunk.byteLength;
    if (size > MAX_BODY_BYTES) return null;
    text += decoder.decode(chunk, { stream: true });
  }
  return text + decoder.decode();
}

function parseObject(text) {
  try {
    const value = JSON.parse(text);
    return value && typeof value === "object" && !Array.isArray(value) ? value : null;
  } catch {
    return null;
  }
}

/** One IPv6 customer usually holds a whole /64, so count it as one source. */
function network(ip) {
  if (!ip.includes(":")) return ip;
  const [head, tail] = ip.split("::");
  const groups = head.split(":");
  if (tail !== undefined) {
    const rest = tail ? tail.split(":") : [];
    while (groups.length + rest.length < 8) groups.push("0");
    groups.push(...rest);
  }
  return groups.slice(0, 4).join(":");
}

/** Keyed, because plain hashes of IP and email addresses can be guessed. */
async function keyedHash(text, config) {
  const encode = (value) => new TextEncoder().encode(value);
  const algorithm = { name: "HMAC", hash: "SHA-256" };
  const key = await crypto.subtle.importKey(
    "raw",
    encode(`contact-state:${config.turnstileSecret}`),
    algorithm,
    false,
    ["sign"]
  );
  const digest = await crypto.subtle.sign("HMAC", key, encode(text));
  return [...new Uint8Array(digest)].map((byte) => byte.toString(16).padStart(2, "0")).join("");
}

function contentHash({ company, name, email, service, message, locale }, config) {
  const content = JSON.stringify([company, name, email, service, message, locale]);
  return keyedHash(`content:${content}`, config);
}

function json(status, body, headers) {
  return Response.json(body, { status, headers: { "Cache-Control": "no-store", ...headers } });
}

function succeed(reference) {
  return json(200, { ok: true, reference });
}

function fail(status, code, extra = {}, headers = {}) {
  return json(status, { ok: false, code, ...extra }, headers);
}

/** Never pass visitor input, request bodies, tokens or IPs to this. */
function log(outcome, details) {
  const write = outcome === "error" ? console.error : console.log;
  write(JSON.stringify({ event: "contact", outcome, ...details }));
}
