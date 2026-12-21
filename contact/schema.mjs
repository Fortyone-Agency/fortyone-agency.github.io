/**
 * What an enquiry may contain. The page, the Worker and the build all import
 * this file, so the browser and the server apply the same rules.
 */

export const LOCALES = ["ja", "en"];

/** `value` is the ?service= parameter. Service page slugs use the same values. */
export const TOPICS = [
  { value: "security", ja: "セキュリティ・コンプライアンス支援", en: "Security and compliance" },
  { value: "fractional-cto", ja: "技術顧問・外部CTO", en: "Technical advisory and fractional CTO" },
  { value: "engineering-assessment", ja: "開発組織診断", en: "Engineering team assessment" },
  { value: "ai-development", ja: "AI活用・開発支援", en: "AI adoption and development" },
  { value: "other", ja: "その他・まずは相談したい", en: "Other or unsure" },
];

export const TURNSTILE_ACTION = "contact";

export const LIMITS = { company: 150, name: 100, email: 254, message: 3000, challengeToken: 2048 };

/** Fields a visitor fills in, in display order. */
export const VISIBLE_FIELDS = ["company", "name", "email", "service", "message", "privacyAccepted"];

const ALL_FIELDS = [...VISIBLE_FIELDS, "locale", "submissionId", "challengeToken"];

// The HTML specification's email pattern, plus a required dot in the domain.
const EMAIL =
  /^[a-z0-9.!#$%&'*+/=?^_`{|}~-]+@[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?(?:\.[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?)+$/i;
const UUID_V4 = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
const CONTROL = /[\u0000-\u001f\u007f\u0085\u2028\u2029]/;

export function isTopic(value) {
  return TOPICS.some((topic) => topic.value === value);
}

/** Characters as a person counts them, so an emoji is not two. */
function length(text) {
  return [...text].length;
}

function checkLine(value, max) {
  if (value === undefined) return { error: "required" };
  if (typeof value !== "string") return { error: "invalid_type" };
  // Before trimming, or a leading line break would slip through.
  if (CONTROL.test(value)) return { error: "line_break" };
  const text = value.trim();
  if (!text) return { error: "required" };
  if (length(text) > max) return { error: "too_long" };
  return { text };
}

/**
 * Checks the fields a visitor fills in.
 * Returns { data, errors }, where errors maps a field name to an error code.
 */
export function validateFields(input) {
  const data = {};
  const errors = {};

  for (const field of ["company", "name", "email"]) {
    const { text, error } = checkLine(input[field], LIMITS[field]);
    if (error) errors[field] = error;
    else data[field] = text;
  }
  if (data.email && !EMAIL.test(data.email)) errors.email = "invalid";

  if (input.service === undefined || input.service === "") errors.service = "required";
  else if (!isTopic(input.service)) errors.service = "invalid";
  else data.service = input.service;

  const message = input.message ?? "";
  if (typeof message !== "string") {
    errors.message = "invalid_type";
  } else {
    data.message = message.replace(/\r\n?/g, "\n").trim();
    if (length(data.message) > LIMITS.message) errors.message = "too_long";
  }

  if (input.privacyAccepted !== true) errors.privacyAccepted = "required";
  else data.privacyAccepted = true;

  return { data, errors };
}

/** Checks a whole API request body, including the fields visitors never see. */
export function validateRequest(input) {
  const { data, errors } = validateFields(input);

  if (Object.keys(input).some((key) => !ALL_FIELDS.includes(key))) errors.request = "unexpected_field";

  if (LOCALES.includes(input.locale)) data.locale = input.locale;
  else errors.locale = "invalid";

  if (typeof input.submissionId === "string" && UUID_V4.test(input.submissionId)) {
    data.submissionId = input.submissionId.toLowerCase();
  } else {
    errors.submissionId = "invalid";
  }

  const token = input.challengeToken;
  if (typeof token !== "string" || !token) errors.challengeToken = "required";
  else if (token.length > LIMITS.challengeToken) errors.challengeToken = "too_long";
  else data.challengeToken = token;

  return { data, errors };
}
