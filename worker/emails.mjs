/** Email copy. Plain text only, so nothing a visitor types can become markup. */

import { TOPICS } from "../contact/schema.mjs";

function tokyoTime(timestamp) {
  const text = new Date(timestamp).toLocaleString("sv-SE", { timeZone: "Asia/Tokyo" });
  return `${text} (JST)`;
}

export function notificationEmail(enquiry, reference, receivedAt, config) {
  const topic = TOPICS.find(({ value }) => value === enquiry.service);
  return {
    to: [config.to],
    reply_to: [enquiry.email],
    subject: `[Enquiry] ${topic.en}`,
    text: [
      `会社名 / Company: ${enquiry.company}`,
      `お名前 / Name: ${enquiry.name}`,
      `メールアドレス / Email: ${enquiry.email}`,
      `ご相談内容 / Topic: ${topic.ja} / ${topic.en}`,
      `言語 / Language: ${enquiry.locale}`,
      `受付日時 / Received: ${tokyoTime(receivedAt)}`,
      `受付番号 / Reference: ${reference}`,
      "",
      "ご相談の詳細 / Message:",
      enquiry.message || "（未記入 / None）",
    ].join("\n"),
  };
}

const ACKNOWLEDGEMENT = {
  ja: {
    subject: "お問い合わせありがとうございます | Fortyone Agency",
    text: [
      "お問い合わせありがとうございます。",
      "内容を確認のうえ、今後の進め方についてメールでご連絡します。",
      "",
      "このメールは自動送信です。お心当たりのない場合は、破棄してください。",
      "",
      "Ｆｏｒｔｙｏｎｅ　Ａｇｅｎｃｙ合同会社",
      "https://www.fortyoneagency.com/",
    ].join("\n"),
  },
  en: {
    subject: "Thank you for your enquiry | Fortyone Agency",
    text: [
      "Thank you for your enquiry.",
      "We’ll review it and email you about next steps.",
      "",
      "This is an automated message. If you didn’t contact us, you can ignore it.",
      "",
      "Fortyone Agency LLC",
      "https://www.fortyoneagency.com/en/",
    ].join("\n"),
  },
};

export function acknowledgementEmail(enquiry) {
  return { to: [enquiry.email], ...ACKNOWLEDGEMENT[enquiry.locale] };
}
