/** Calls to Cloudflare Turnstile, Resend and Slack. */

import { TURNSTILE_ACTION } from "../contact/schema.mjs";

const SITEVERIFY_URL = "https://challenges.cloudflare.com/turnstile/v0/siteverify";
const RESEND_URL = "https://api.resend.com/emails";

/** Returns "passed", "rejected" (the visitor can retry) or "unavailable". */
export async function verifyChallenge(token, ip, config) {
  let result;
  try {
    const response = await fetch(SITEVERIFY_URL, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ secret: config.turnstileSecret, response: token, remoteip: ip }),
      signal: AbortSignal.timeout(5000),
    });
    result = await response.json();
  } catch {
    return { status: "unavailable", reason: "network" };
  }

  if (!result.success) {
    const codes = result["error-codes"] ?? [];
    const ours = codes.find((code) => code.endsWith("-input-secret") || code === "internal-error");
    return ours
      ? { status: "unavailable", reason: ours }
      : { status: "rejected", reason: codes[0] ?? "failed" };
  }
  if (!config.hostnames.includes(result.hostname)) return { status: "rejected", reason: "hostname" };

  // Cloudflare's test keys return no action. They also report example.com as
  // the hostname, so the check above stops them in production.
  const testing = result.metadata?.result_with_testing_key === true;
  if (!testing && result.action !== TURNSTILE_ACTION) return { status: "rejected", reason: "action" };
  return { status: "passed" };
}

/** Returns { accepted: true } or { accepted: false, reason }. */
export async function sendEmail(email, idempotencyKey, config) {
  let response;
  try {
    response = await fetch(RESEND_URL, {
      method: "POST",
      headers: {
        Authorization: `Bearer ${config.resendKey}`,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({ from: config.from, ...email }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    return { accepted: false, reason: error.name === "TimeoutError" ? "timeout" : "network" };
  }
  if (response.ok) return { accepted: true };

  // Only the error's name: Resend's messages can quote email addresses.
  const { name } = await response.json().catch(() => ({}));
  return { accepted: false, reason: name ?? `http_${response.status}` };
}

/**
 * Posts plain text to the webhook's channel. Returns { accepted: true } or
 * { accepted: false, reason }.
 */
export async function postToSlack(text, config) {
  if (!config.slackWebhook) return { accepted: false, reason: "not_configured" };
  // Unescaped, a visitor could type <!channel> and notify everyone.
  const escaped = text.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;");
  let response;
  try {
    response = await fetch(config.slackWebhook, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ text: escaped, mrkdwn: false, unfurl_links: false, unfurl_media: false }),
      signal: AbortSignal.timeout(10_000),
    });
  } catch (error) {
    return { accepted: false, reason: error.name === "TimeoutError" ? "timeout" : "network" };
  }
  return response.ok ? { accepted: true } : { accepted: false, reason: `http_${response.status}` };
}
