import assert from "node:assert/strict";
import { randomUUID } from "node:crypto";
import { afterEach, test } from "node:test";
import { setTimeout as sleep } from "node:timers/promises";
import { TOPICS } from "../contact/schema.mjs";
import { ORIGIN, startWorker } from "./harness.mjs";

let worker;
afterEach(() => worker?.stop());

async function start(vars, secrets) {
  worker = await startWorker({ vars, secrets });
}

const enquiry = (changes = {}) => ({
  company: "サンプル株式会社",
  name: "山田　花子",
  email: "hanako@example.com",
  service: "security",
  message: "取引先から届いた質問票への\n対応を相談したいです。",
  privacyAccepted: true,
  locale: "ja",
  submissionId: randomUUID(),
  challengeToken: "test-token",
  ...changes,
});

async function post(body, { headers = {}, ip = "203.0.113.7", method = "POST" } = {}) {
  const response = await worker.fetch(`${ORIGIN}/api/contact`, {
    method,
    headers: {
      Origin: ORIGIN,
      "Content-Type": "application/json",
      "CF-Connecting-IP": ip,
      ...headers,
    },
    body: method === "GET" ? undefined : typeof body === "string" ? body : JSON.stringify(body),
  });
  return { status: response.status, headers: response.headers, body: await response.json() };
}

test("delivers an enquiry to the inbox with the visitor as Reply-To", async () => {
  await start();
  const submission = enquiry({ submissionId: "dbdd90de-b40f-4c87-a92f-d819627c0f22" });
  const { status, body } = await post(submission);

  assert.equal(status, 200);
  assert.deepEqual(body, { ok: true, reference: "FA-DBDD90DE" });
  assert.equal(worker.calls.deliver.length, 1);

  const { email, key, authorization } = worker.calls.deliver[0];
  assert.equal(authorization, "Bearer re_test_key");
  assert.equal(key, `contact/${submission.submissionId}`);
  assert.equal(email.from, "Fortyone Agency <hello@fortyoneagency.com>");
  assert.deepEqual(email.to, ["hello@fortyoneagency.com"]);
  assert.deepEqual(email.reply_to, ["hanako@example.com"]);
  assert.equal(email.subject, "[Enquiry] Security and compliance");
  assert.equal(email.html, undefined);
  for (const text of [submission.company, submission.name, submission.message, "FA-DBDD90DE"]) {
    assert.ok(email.text.includes(text), text);
  }
});

test("the enquiry's subject is in English from both forms", async () => {
  await start();
  await post(enquiry({ locale: "ja", service: "other" }));
  await post(enquiry({ locale: "en", service: "other" }));
  assert.deepEqual(
    worker.calls.deliver.map(({ email }) => email.subject),
    ["[Enquiry] Other or unsure", "[Enquiry] Other or unsure"]
  );
});

test("accepts every topic in both languages, and a blank message", async () => {
  await start({ RATE_LIMIT_ATTEMPTS: "50" });
  for (const locale of ["ja", "en"]) {
    for (const { value } of TOPICS) {
      const { status } = await post(enquiry({ locale, service: value, message: "" }));
      assert.equal(status, 200, `${locale} ${value}`);
    }
  }
  const { message, ...withoutMessage } = enquiry();
  assert.equal((await post(withoutMessage)).status, 200);
  assert.equal((await post(enquiry({ message: "😀".repeat(3000) }))).status, 200);
});

test("rejects invalid fields before calling any provider", async () => {
  await start();
  const cases = [
    [{ company: "　 " }, "company", "required"],
    [{ company: "あ".repeat(151) }, "company", "too_long"],
    [{ company: undefined }, "company", "required"],
    [{ name: "a\nBcc: someone@example.com" }, "name", "line_break"],
    [{ name: "\nHanako" }, "name", "line_break"],
    [{ name: 5 }, "name", "invalid_type"],
    [{ email: "hanako@example" }, "email", "invalid"],
    [{ email: "hanako@example.com, x@example.com" }, "email", "invalid"],
    [{ email: `${"a".repeat(250)}@example.com` }, "email", "too_long"],
    [{ service: "" }, "service", "required"],
    [{ service: "<script>" }, "service", "invalid"],
    [{ message: "あ".repeat(3001) }, "message", "too_long"],
    [{ message: ["x"] }, "message", "invalid_type"],
    [{ privacyAccepted: false }, "privacyAccepted", "required"],
    [{ privacyAccepted: "true" }, "privacyAccepted", "required"],
    [{ locale: "fr" }, "locale", "invalid"],
    [{ submissionId: "1" }, "submissionId", "invalid"],
    [{ challengeToken: "" }, "challengeToken", "required"],
    [{ to: "someone@example.com" }, "request", "unexpected_field"],
  ];
  for (const [change, field, code] of cases) {
    const { status, body } = await post(enquiry(change));
    assert.equal(status, 422, field);
    assert.deepEqual(body.fields, { [field]: code });
  }
  assert.equal(worker.calls.verify.length, 0);
  assert.equal(worker.calls.deliver.length, 0);
});

test("rejects requests that are not a small JSON object from this site", async () => {
  await start();
  assert.equal((await post("{")).status, 400);
  assert.equal((await post("[]")).status, 400);
  assert.equal((await post("x".repeat(33 * 1024))).status, 413);
  assert.equal((await post("a=b", { headers: { "Content-Type": "text/plain" } })).status, 415);
  assert.equal((await post(enquiry(), { headers: { Origin: "https://example.com" } })).status, 403);
  assert.equal((await post(null, { method: "GET" })).status, 405);
  assert.equal(worker.calls.verify.length, 0);
});

test("fails visibly and names the missing settings only in the log", async () => {
  await start({}, { TURNSTILE_SECRET_KEY: "", RESEND_API_KEY: "" });
  const { status, body } = await post(enquiry());
  assert.equal(status, 503);
  assert.deepEqual(body, { ok: false, code: "not_configured" });
  assert.match(worker.logs(), /RESEND_API_KEY.*TURNSTILE_SECRET_KEY/);
});

test("sends nothing when the challenge fails", async () => {
  await start({ RATE_LIMIT_ATTEMPTS: "50" });
  const results = [
    [{ success: false, "error-codes": ["timeout-or-duplicate"] }, 403],
    [{ success: true, hostname: "evil.example", action: "contact" }, 403],
    [{ success: true, hostname: "www.fortyoneagency.com", action: "login" }, 403],
    // Cloudflare's test secret must not work in production.
    [{ success: true, hostname: "example.com", metadata: { result_with_testing_key: true } }, 403],
    [{ success: false, "error-codes": ["invalid-input-secret"] }, 503],
  ];
  for (const [result, expected] of results) {
    worker.providers.verify = () => Response.json(result);
    assert.equal((await post(enquiry())).status, expected);
  }
  worker.providers.verify = () => new Response("down", { status: 500 });
  assert.equal((await post(enquiry())).status, 503);
  assert.equal(worker.calls.deliver.length, 0);
});

test("limits attempts per source before calling providers", async () => {
  await start();
  for (let i = 0; i < 5; i++) assert.equal((await post(enquiry())).status, 200);
  const { status, headers } = await post(enquiry());
  assert.equal(status, 429);
  const wait = Number(headers.get("Retry-After"));
  assert.ok(wait > 590 && wait <= 600, String(wait));
  assert.equal(worker.calls.verify.length, 5);
  assert.equal((await post(enquiry(), { ip: "203.0.113.8" })).status, 200);
});

test("counts one IPv6 network as one source and allows again after the window", async () => {
  await start({ RATE_LIMIT_ATTEMPTS: "1", RATE_LIMIT_WINDOW_SECONDS: "2" });
  assert.equal((await post(enquiry(), { ip: "2001:db8:1:2::1" })).status, 200);
  assert.equal((await post(enquiry(), { ip: "2001:db8:1:2:ffff::9" })).status, 429);
  assert.equal((await post(enquiry(), { ip: "2001:db8:1:3::1" })).status, 200);
  await sleep(2100);
  assert.equal((await post(enquiry(), { ip: "2001:db8:1:2::1" })).status, 200);
});

test("a rejected delivery is not a success, and a retry sends it", async () => {
  await start();
  const submission = enquiry();
  worker.providers.deliver = () =>
    Response.json({ name: "validation_error", message: "hanako@example.com" }, { status: 422 });
  const failure = await post(submission);
  assert.equal(failure.status, 502);
  assert.equal(failure.body.ok, false);
  assert.equal(worker.calls.acknowledge.length, 0);
  assert.equal(worker.calls.slack.length, 0);

  worker.providers.deliver = worker.resend;
  assert.equal((await post(submission)).status, 200);
  assert.equal(worker.accepted.size, 1);
});

test("a retry after an ambiguous timeout sends exactly one email", async () => {
  await start();
  const submission = enquiry();
  // Resend accepts the email, but the answer never arrives.
  worker.providers.deliver = async (email, key) => {
    worker.resend(email, key);
    await sleep(11_000);
    return new Response(null, { status: 504 });
  };
  assert.equal((await post(submission)).status, 502);

  worker.providers.deliver = worker.resend;
  assert.equal((await post(submission)).status, 200);
  // Resend saw the same key and the same body twice, so it kept one email.
  assert.equal(worker.calls.deliver.length, 2);
  assert.deepEqual(worker.calls.deliver[0], worker.calls.deliver[1]);
  assert.equal(worker.accepted.size, 1);
});

test("duplicates send once, and an attempt in progress is not a success", async () => {
  await start();
  const submission = enquiry();
  worker.providers.deliver = async (email, key) => {
    await sleep(500);
    return worker.resend(email, key);
  };
  const results = await Promise.all([post(submission), post(submission), post(submission)]);
  assert.deepEqual(results.map(({ status }) => status).sort(), [200, 503, 503]);

  const repeat = await post(submission);
  assert.equal(repeat.status, 200);
  assert.equal(worker.calls.deliver.length, 1);

  // The same ID with different content is neither sent nor reported as sent.
  assert.equal((await post({ ...submission, message: "changed" })).status, 409);
  assert.equal(worker.calls.deliver.length, 1);
});

test("the acknowledgement is in the language of the page", async () => {
  await start();
  // The content is in the other language, which must not matter.
  await post(enquiry({ locale: "ja", email: "ja@example.com", company: "Acme", name: "Ann", message: "Hello" }));
  await post(enquiry({ locale: "en", email: "en@example.com" }));
  await sleep(300);

  const sentTo = (address) => worker.calls.acknowledge.find(({ email }) => email.to[0] === address).email;
  const japanese = sentTo("ja@example.com");
  assert.equal(japanese.subject, "お問い合わせありがとうございます | Fortyone Agency");
  assert.match(japanese.text, /^お問い合わせありがとうございます。\n内容を確認のうえ/);
  assert.doesNotMatch(japanese.text, /Thank you|\/en\//);

  const english = sentTo("en@example.com");
  assert.equal(english.subject, "Thank you for your enquiry | Fortyone Agency");
  assert.match(english.text, /^Thank you for your enquiry\.\nWe’ll review it/);
  assert.match(english.text, /fortyoneagency\.com\/en\/$/);
  assert.doesNotMatch(english.text, /[ぁ-んァ-ヶ一-龠]/);
});

test("the acknowledgement is fixed copy, at most three a day per address", async () => {
  await start();
  for (const email of ["hanako@example.com", "HANAKO@example.com", "hanako@example.com", "hanako@example.com"]) {
    assert.equal((await post(enquiry({ locale: "en", email }))).status, 200);
    await sleep(200);
  }

  const sent = worker.calls.acknowledge;
  assert.equal(sent.length, 3);
  assert.equal(worker.calls.deliver.length, 4);
  assert.match(worker.logs(), /acknowledgement_limit/);
  assert.deepEqual(sent[0].email.to, ["hanako@example.com"]);
  assert.doesNotMatch(sent[0].email.text, /サンプル|山田|質問票/);
});

test("a failed acknowledgement changes nothing for the visitor or the inbox", async () => {
  await start();
  worker.providers.acknowledge = () => new Response(null, { status: 500 });
  const submission = enquiry();
  assert.equal((await post(submission)).status, 200);
  await sleep(300);
  assert.equal((await post(submission)).status, 200);
  assert.equal(worker.calls.deliver.length, 1);
  assert.equal(worker.calls.acknowledge.length, 1);
});

test("Slack gets the same content as the email, once", async () => {
  await start();
  const submission = enquiry();
  await post(submission);
  await post(submission);
  await sleep(300);
  const { email } = worker.calls.deliver[0];
  assert.equal(worker.calls.slack.length, 1);
  assert.equal(worker.calls.slack[0].text, `${email.subject}\n\n${email.text}`);
});

test("a visitor can't mention people or add markup in Slack", async () => {
  await start();
  await post(enquiry({ company: "A & B", message: "<!channel> <https://example.com|click> *bold*" }));
  await sleep(300);
  const [message] = worker.calls.slack;
  assert.doesNotMatch(message.text, /[<>]/);
  assert.match(message.text, /A &amp; B/);
  assert.match(message.text, /&lt;!channel&gt;/);
  assert.equal(message.mrkdwn, false);
});

test("a Slack problem never affects the enquiry", async () => {
  await start();
  worker.providers.slack = () => new Response("channel_is_archived", { status: 410 });
  assert.equal((await post(enquiry())).status, 200);
  await sleep(300);
  assert.equal(worker.calls.deliver.length, 1);
  assert.equal(worker.calls.acknowledge.length, 1);
  assert.match(worker.logs(), /slack_http_410/);
});

test("without a webhook the enquiry still arrives, and the log says why Slack is quiet", async () => {
  await start({}, { SLACK_WEBHOOK_URL: "" });
  assert.equal((await post(enquiry())).status, 200);
  await sleep(300);
  assert.equal(worker.calls.deliver.length, 1);
  assert.match(worker.logs(), /slack_not_configured/);
});

test("logs contain no personal data, tokens or addresses", async () => {
  await start({ RATE_LIMIT_ATTEMPTS: "2" });
  await post(enquiry());
  worker.providers.deliver = () =>
    Response.json({ name: "validation_error", message: "hanako@example.com" }, { status: 422 });
  await post(enquiry());
  await post(enquiry());
  await sleep(200);
  const logs = worker.logs();
  assert.match(logs, /"outcome":"accepted"/);
  assert.match(logs, /delivery_validation_error/);
  assert.match(logs, /rate_limited/);
  assert.doesNotMatch(logs, /サンプル|山田|hanako|質問票|test-token|203\.0\.113|hello@|re_test|hooks\.slack/);
});

test("the static site and its 404s still work", async () => {
  await start();
  const response = await worker.fetch(`${ORIGIN}/missing/`);
  assert.equal(response.status, 404);
  assert.equal((await worker.fetch(`${ORIGIN}/en/`)).status, 200);
});
