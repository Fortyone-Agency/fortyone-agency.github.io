/**
 * Copy and markup for the contact page. build.js wraps it in the home page's
 * header, footer and stylesheet. The messages shown while the form is in use
 * are in form.mjs.
 */

const COPY = {
  ja: {
    title: "ご相談・お問い合わせ | Fortyone Agency",
    description:
      "セキュリティ対応、技術顧問、開発組織診断、AI活用に関するご相談はこちらから。ご相談の内容がまだ具体的に決まっていなくても、お問い合わせいただけます。",
    heading: "ご相談・<wbr />お問い合わせ",
    intro: "ご相談の内容がまだ具体的に決まっていなくても、お気軽にお問い合わせください。",
    nextStep: "内容を確認のうえ、今後の進め方についてメールでご連絡します。",
    required: "必須",
    optional: "任意",
    company: "会社名",
    name: "お名前",
    email: "メールアドレス",
    service: "ご相談内容",
    servicePlaceholder: "選択してください",
    message: "ご相談の詳細",
    messageHint: "現在のお困りごとや、ご希望の時期があればお聞かせください。",
    confidentiality: "取引先の情報、パスワード、機密情報は入力しないでください。",
    consent: (link) => `${link("プライバシーポリシー")}を確認し、個人情報の取り扱いに同意します。`,
    newTab: "（新しいタブで開きます）",
    submit: "送信する",
    retryChallenge: "もう一度確認する",
    noScript: "このフォームを利用するには、ブラウザのJavaScriptを有効にしてください。",
    doneHeading: "お問い合わせ<wbr />ありがとうございます。",
    doneBody: "ご入力いただいたメールアドレスにご連絡します。",
    booking: "ご相談の日程を予約する",
  },
  en: {
    title: "Contact us | Fortyone Agency",
    description:
      "Contact Fortyone Agency about security and compliance, technical advisory, engineering assessments or AI adoption. You can get in touch even if you’re still working out what you need.",
    heading: "Contact Fortyone Agency",
    intro: "You can get in touch even if you’re still working out what you need.",
    nextStep: "We’ll review your enquiry and email you about next steps.",
    required: "Required",
    optional: "Optional",
    company: "Company",
    name: "Name",
    email: "Work email",
    service: "Topic",
    servicePlaceholder: "Select a topic",
    message: "Message",
    messageHint: "Tell us what you’re working through and any timing you have in mind.",
    confidentiality: "Please leave out customer details, passwords and confidential information.",
    consent: (link) =>
      `I have read the ${link("privacy policy")} and agree to the handling of my personal information as described there.`,
    newTab: " (opens in a new tab)",
    submit: "Send enquiry",
    retryChallenge: "Try verification again",
    noScript: "Please turn on JavaScript in your browser to use this form.",
    doneHeading: "Thank you for your enquiry.",
    doneBody: "We’ll follow up by email.",
    booking: "Schedule a call",
  },
};

/** `topics` comes from schema.mjs. `bookingUrl` may be empty. */
function contactMain(locale, { topics, siteKey, bookingUrl }) {
  const copy = COPY[locale];

  const label = (field, isRequired = true) =>
    `<label for="contact-${field}">${copy[field]} <span class="field-tag">${
      isRequired ? copy.required : copy.optional
    }</span></label>`;
  const error = (field) => `<p class="field-error" id="contact-${field}-error" hidden></p>`;
  const input = (field, type, autocomplete) => `<div class="field">
                ${label(field)}
                <input id="contact-${field}" name="${field}" type="${type}" autocomplete="${autocomplete}" required aria-describedby="contact-${field}-error" />
                ${error(field)}
              </div>`;
  const options = topics
    .map((topic) => `<option value="${topic.value}">${topic[locale]}</option>`)
    .join("\n                  ");
  const privacyLink = (text) =>
    `<a href="privacy/" target="_blank" rel="noopener">${text}<span class="sr-only">${copy.newTab}</span></a>`;
  const booking = bookingUrl
    ? `
              <a class="button button-secondary" href="${bookingUrl.replace(/&/g, "&amp;").replace(/"/g, "&quot;")}" target="_blank" rel="noopener noreferrer">${copy.booking}<span class="sr-only">${copy.newTab}</span></a>`
    : "";

  // The button starts disabled so that nothing is sent before form.mjs runs.
  return `<main id="top">
        <section class="contact">
          <div class="container contact-layout">
            <div class="contact-intro">
              <h1>${copy.heading}</h1>
              <p id="contact-intro">${copy.intro}</p>
              <p>${copy.nextStep}</p>
            </div>

            <form class="contact-form" id="contact-form" method="post" action="/api/contact" novalidate data-sitekey="${siteKey}">
              <noscript><p class="form-alert">${copy.noScript}</p></noscript>
              <div class="form-alert" id="contact-alert" role="alert" tabindex="-1" hidden></div>

              ${input("company", "text", "organization")}
              ${input("name", "text", "name")}
              ${input("email", "email", "email")}
              <div class="field">
                ${label("service")}
                <select id="contact-service" name="service" required aria-describedby="contact-service-error">
                  <option value="">${copy.servicePlaceholder}</option>
                  ${options}
                </select>
                ${error("service")}
              </div>
              <div class="field">
                ${label("message", false)}
                <p class="field-hint" id="contact-message-hint">${copy.messageHint}</p>
                <textarea id="contact-message" name="message" rows="6" aria-describedby="contact-message-hint contact-message-notice contact-message-error"></textarea>
                <p class="field-hint" id="contact-message-notice">${copy.confidentiality}</p>
                ${error("message")}
              </div>
              <div class="field">
                <div class="field-check">
                  <input id="contact-privacyAccepted" name="privacyAccepted" type="checkbox" required aria-describedby="contact-privacyAccepted-error" />
                  <label for="contact-privacyAccepted">${copy.consent(privacyLink)} <span class="field-tag">${copy.required}</span></label>
                </div>
                ${error("privacyAccepted")}
              </div>

              <div class="form-challenge">
                <div id="contact-challenge"></div>
                <button class="button button-secondary" id="contact-challenge-retry" type="button" hidden>${copy.retryChallenge}</button>
              </div>

              <button class="button button-primary" id="contact-submit" type="submit" disabled>${copy.submit}</button>
              <p class="sr-only" id="contact-status" role="status"></p>
            </form>

            <div class="contact-done" id="contact-done" tabindex="-1" hidden>
              <h2>${copy.doneHeading}</h2>
              <p>${copy.doneBody}</p>${booking}
            </div>
          </div>
        </section>
      </main>`;
}

module.exports = { COPY, contactMain };
