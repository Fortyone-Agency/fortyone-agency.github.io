/** Reads and checks the Worker's settings. .dev.vars.example describes each one. */

const REQUIRED = [
  "RESEND_API_KEY",
  "TURNSTILE_SECRET_KEY",
  "CONTACT_FROM",
  "CONTACT_TO",
  "ALLOWED_ORIGINS",
  "TURNSTILE_HOSTNAMES",
];

function list(value) {
  return value.split(",").map((item) => item.trim()).filter(Boolean);
}

/** Returns { config } or { problems }, the names of missing or invalid settings. */
export function readConfig(env) {
  const problems = REQUIRED.filter((name) => !env[name]?.trim());

  const positive = (name, fallback) => {
    const value = Number(env[name] || fallback);
    if (!Number.isInteger(value) || value < 1) problems.push(name);
    return value;
  };
  const rateLimit = {
    attempts: positive("RATE_LIMIT_ATTEMPTS", 5),
    windowSeconds: positive("RATE_LIMIT_WINDOW_SECONDS", 600),
  };

  if (problems.length) return { problems };
  return {
    config: {
      resendKey: env.RESEND_API_KEY.trim(),
      turnstileSecret: env.TURNSTILE_SECRET_KEY.trim(),
      from: env.CONTACT_FROM.trim(),
      to: env.CONTACT_TO.trim(),
      origins: list(env.ALLOWED_ORIGINS),
      hostnames: list(env.TURNSTILE_HOSTNAMES),
      // Not in REQUIRED: a Slack problem must never stop an enquiry.
      slackWebhook: env.SLACK_WEBHOOK_URL?.trim(),
      rateLimit,
    },
  };
}
