/** Runs the contact form in the browser. Drafts stay in memory only. */

import { TURNSTILE_ACTION, VISIBLE_FIELDS, isTopic, validateFields } from "./schema.mjs";

const MESSAGES = {
  ja: {
    sending: "送信中…",
    retry: "もう一度送信する",
    summary: "入力内容をご確認ください。",
    uncertain:
      "送信を確認できませんでした。入力内容は保持されています。しばらくしてから再度お試しください。",
    rateLimited: "送信回数が上限に達しました。しばらくしてから再度お試しください。",
    challenge: "送信前の確認が完了していません。確認が終わってから、もう一度送信してください。",
    rejected: "送信内容を受け付けられませんでした。ページを再読み込みして、もう一度お試しください。",
    tooLarge: "入力内容が長すぎるため、送信できませんでした。ご相談の詳細を短くしてください。",
    fields: {
      company: {
        required: "会社名を入力してください。",
        too_long: "会社名は150文字以内で入力してください。",
        invalid: "会社名を正しく入力してください。",
      },
      name: {
        required: "お名前を入力してください。",
        too_long: "お名前は100文字以内で入力してください。",
        invalid: "お名前を正しく入力してください。",
      },
      email: {
        required: "メールアドレスを入力してください。",
        too_long: "メールアドレスは254文字以内で入力してください。",
        invalid: "メールアドレスを半角で正しく入力してください。",
      },
      service: { invalid: "ご相談内容を選択してください。" },
      message: { invalid: "ご相談の詳細は3,000文字以内で入力してください。" },
      privacyAccepted: { invalid: "個人情報の取り扱いへの同意が必要です。" },
    },
  },
  en: {
    sending: "Sending…",
    retry: "Try again",
    summary: "Please check the highlighted fields.",
    uncertain:
      "We couldn’t confirm your submission. Your entries are still here. Please try again shortly.",
    rateLimited: "Too many attempts. Please wait before trying again.",
    challenge: "The verification isn’t complete yet. Please finish it, then send your enquiry again.",
    rejected: "We couldn’t accept your submission. Please reload the page and try again.",
    tooLarge: "Your enquiry is too long to send. Please shorten the message.",
    fields: {
      company: {
        required: "Enter your company name.",
        too_long: "Keep the company name to 150 characters or fewer.",
        invalid: "Enter a valid company name.",
      },
      name: {
        required: "Enter your name.",
        too_long: "Keep your name to 100 characters or fewer.",
        invalid: "Enter a valid name.",
      },
      email: {
        required: "Enter your email address.",
        too_long: "Keep the email address to 254 characters or fewer.",
        invalid: "Enter a valid email address, such as name@example.com.",
      },
      service: { invalid: "Select a topic." },
      message: { invalid: "Keep the message to 3,000 characters or fewer." },
      privacyAccepted: { invalid: "You need to agree to the privacy policy to send your enquiry." },
    },
  },
};

/** Longer than the server's own limits, so the server usually answers first. */
const REQUEST_TIMEOUT_MS = 25_000;
const CHALLENGE_WAIT_MS = 5_000;

const locale = document.documentElement.lang === "en" ? "en" : "ja";
const text = MESSAGES[locale];
const byId = (id) => document.getElementById(`contact-${id}`);

const form = byId("form");
const submit = byId("submit");
const status = byId("status");
const alertBox = byId("alert");
const submitLabel = submit.textContent;

let pending = false;
let waitUntil = 0;
/** The content last sent and its ID. Unchanged content reuses the ID. */
let submission = { content: "", id: "" };

/* ---- Topic and language ------------------------------------------------ */

const requested = new URLSearchParams(location.search).getAll("service");
if (requested.length === 1 && isTopic(requested[0])) form.service.value = requested[0];

function keepTopicAcrossLanguages() {
  const other = document.querySelector(".language-button:not(.is-active)");
  const url = new URL(other.href);
  if (form.service.value) url.searchParams.set("service", form.service.value);
  else url.searchParams.delete("service");
  other.href = url.href;
}
form.service.addEventListener("change", keepTopicAcrossLanguages);
keepTopicAcrossLanguages();

/* ---- Draft ------------------------------------------------------------- */

function readForm() {
  return {
    company: form.company.value,
    // Not form.name, which reads like the form's own name.
    name: byId("name").value,
    email: form.email.value,
    service: form.service.value,
    message: form.message.value,
    privacyAccepted: form.privacyAccepted.checked,
  };
}

function warnBeforeLeaving(event) {
  event.preventDefault();
}

// Changing language loads another page, so warn before typed text is lost.
form.addEventListener("input", () => {
  const { company, name, email, message } = readForm();
  const hasDraft = [company, name, email, message].some((value) => value.trim());
  if (hasDraft) addEventListener("beforeunload", warnBeforeLeaving);
  else removeEventListener("beforeunload", warnBeforeLeaving);
});

/* ---- Verification ------------------------------------------------------ */

const challenge = {
  token: "",
  widget: null,
  waiting: [],

  load() {
    byId("challenge-retry").hidden = true;
    if (window.turnstile) return this.render();
    window.onContactChallengeReady = () => this.render();
    const script = document.createElement("script");
    script.src =
      "https://challenges.cloudflare.com/turnstile/v0/api.js?render=explicit&onload=onContactChallengeReady";
    script.onerror = () => {
      script.remove();
      this.failed();
    };
    document.head.append(script);
  },

  render() {
    if (this.widget !== null) window.turnstile.remove(this.widget);
    this.token = "";
    this.widget = window.turnstile.render(byId("challenge"), {
      sitekey: form.dataset.sitekey,
      action: TURNSTILE_ACTION,
      language: locale,
      size: "flexible",
      theme: "light",
      "response-field": false,
      callback: (token) => {
        this.token = token;
        byId("challenge-retry").hidden = true;
        this.waiting.splice(0).forEach((resolve) => resolve(token));
      },
      "expired-callback": () => (this.token = ""),
      "error-callback": () => {
        this.failed();
        return true;
      },
    });
  },

  failed() {
    this.token = "";
    byId("challenge-retry").hidden = false;
  },

  /** Tokens work once, so each attempt takes the current one and gets another. */
  async take() {
    const token =
      this.token ||
      (await new Promise((resolve) => {
        this.waiting.push(resolve);
        setTimeout(resolve, CHALLENGE_WAIT_MS, "");
      }));
    this.token = "";
    return token;
  },

  refresh() {
    if (this.widget !== null) window.turnstile.reset(this.widget);
  },
};

byId("challenge-retry").addEventListener("click", () => challenge.load());
challenge.load();

/* ---- Messages ---------------------------------------------------------- */

function showAlert(message) {
  alertBox.textContent = message;
  alertBox.hidden = false;
}

function setFieldError(field, message) {
  const control = byId(field);
  const slot = byId(`${field}-error`);
  slot.textContent = message;
  slot.hidden = !message;
  if (message) control.setAttribute("aria-invalid", "true");
  else control.removeAttribute("aria-invalid");
}

/** Marks each field and moves to the first. False if none of them is visible. */
function showFieldErrors(errors) {
  for (const field of VISIBLE_FIELDS) {
    const messages = text.fields[field];
    setFieldError(field, errors[field] ? (messages[errors[field]] ?? messages.invalid) : "");
  }
  const first = VISIBLE_FIELDS.find((field) => errors[field]);
  if (!first) return false;
  showAlert(text.summary);
  byId(first).focus();
  return true;
}

function clearErrors() {
  alertBox.hidden = true;
  alertBox.textContent = "";
  VISIBLE_FIELDS.forEach((field) => setFieldError(field, ""));
}

function setPending(value) {
  pending = value;
  form.setAttribute("aria-busy", String(value));
  submit.setAttribute("aria-disabled", String(value));
  status.textContent = value ? text.sending : "";
}

/* ---- Analytics --------------------------------------------------------- */

/** Sends the locale, an approved topic and an error category. Nothing typed. */
function track(name, extra) {
  if (typeof window.gtag !== "function") return;
  const topic = isTopic(form.service.value) ? form.service.value : "none";
  window.gtag("event", name, { locale, topic, ...extra });
}

/* ---- Sending ----------------------------------------------------------- */

async function send(payload) {
  try {
    const response = await fetch(form.action, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(payload),
      signal: AbortSignal.timeout(REQUEST_TIMEOUT_MS),
    });
    const body = await response.json();
    return { status: response.status, body, retryAfter: response.headers.get("Retry-After") };
  } catch {
    // Offline, timed out or not JSON: the enquiry may or may not have arrived.
    return { status: 0, body: {} };
  }
}

function showSuccess() {
  track("contact_submit_success");
  removeEventListener("beforeunload", warnBeforeLeaving);
  form.reset();
  form.hidden = true;
  byId("intro").hidden = true;
  const done = byId("done");
  done.hidden = false;
  done.focus();
}

/** Shows what went wrong and returns the category for analytics. */
function showFailure({ status: code, body, retryAfter }) {
  if (code === 422 && showFieldErrors(body.fields ?? {})) return "validation";

  let category = "delivery";
  let message = text.uncertain;
  if (code === 429) {
    category = "rate_limited";
    message = text.rateLimited;
    const seconds = Number(retryAfter) || 60;
    waitUntil = Date.now() + seconds * 1000;
    submit.disabled = true;
    setTimeout(() => (submit.disabled = false), seconds * 1000);
  } else if (code === 403) {
    category = "challenge";
    message = text.challenge;
  } else if (code === 413) {
    category = "request";
    message = text.tooLarge;
  } else if (code === 400 || code === 415 || code === 422) {
    category = "request";
    message = text.rejected;
  } else if (code === 409) {
    // This ID belongs to different content, so the next attempt needs a new one.
    submission = { content: "", id: "" };
  }
  showAlert(message);
  alertBox.focus();
  return category;
}

form.addEventListener("submit", async (event) => {
  event.preventDefault();
  if (pending || Date.now() < waitUntil) return;
  clearErrors();

  const { data, errors } = validateFields(readForm());
  if (showFieldErrors(errors)) {
    track("contact_submit_error", { category: "validation" });
    return;
  }

  setPending(true);
  submit.textContent = text.sending;
  const challengeToken = await challenge.take();
  if (!challengeToken) {
    setPending(false);
    submit.textContent = submitLabel;
    byId("challenge-retry").hidden = false;
    showAlert(text.challenge);
    alertBox.focus();
    track("contact_submit_error", { category: "challenge" });
    return;
  }

  const content = JSON.stringify(data);
  if (content !== submission.content) submission = { content, id: crypto.randomUUID() };
  const result = await send({ ...data, locale, submissionId: submission.id, challengeToken });
  setPending(false);

  if (result.status === 200 && result.body.ok === true) {
    showSuccess();
    return;
  }
  submit.textContent = text.retry;
  challenge.refresh();
  track("contact_submit_error", { category: showFailure(result) });
});

submit.disabled = false;
track("contact_open");
