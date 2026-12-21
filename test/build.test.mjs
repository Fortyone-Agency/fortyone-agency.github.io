import assert from "node:assert/strict";
import { execFileSync } from "node:child_process";
import { mkdtempSync, readFileSync, readdirSync, rmSync } from "node:fs";
import { tmpdir } from "node:os";
import path from "node:path";
import { after, test } from "node:test";

const ROOT = path.dirname(import.meta.dirname);
const folders = [];
after(() => folders.forEach((folder) => rmSync(folder, { recursive: true, force: true })));

function build(settings = {}) {
  const OUT_DIR = mkdtempSync(path.join(tmpdir(), "site-"));
  folders.push(OUT_DIR);
  execFileSync(process.execPath, ["build.js"], { cwd: ROOT, env: { ...process.env, ...settings, OUT_DIR }, stdio: "pipe" });
  const pages = {};
  for (const file of readdirSync(OUT_DIR, { recursive: true })) {
    if (file.endsWith("index.html")) {
      pages[`/${path.dirname(file).replace(/^\.$/, "")}/`.replace("//", "/")] = readFileSync(
        path.join(OUT_DIR, file),
        "utf8"
      );
    }
  }
  return { OUT_DIR, pages };
}

test("every contact link opens the contact page in the same language, with the topic", () => {
  const { OUT_DIR, pages } = build();
  assert.equal(Object.keys(pages).length, 14);
  for (const [url, html] of Object.entries(pages)) {
    const [, english, slug] = url.match(/^\/(en\/)?(?:([a-z-]+)\/)?$/);
    const service = !slug || ["contact", "privacy"].includes(slug) ? "" : `?service=${slug}`;
    const links = [...html.matchAll(/<a\b[^>]*data-contact-link[^>]*>/g)].map(([tag]) => tag);
    assert.ok(links.length >= 2, url);
    for (const tag of links) {
      const { pathname, search } = new URL(tag.match(/href="([^"]*)"/)[1], `https://x.example${url}`);
      assert.equal(pathname + search, `/${english ?? ""}contact/${service}`, url);
      assert.doesNotMatch(tag, /_blank/);
    }
    assert.doesNotMatch(html, /forms\.gle|docs\.google|Google ?(フォーム|Forms)/, url);
    assert.doesNotMatch(html, /noindex/, url);
  }
  assert.match(pages["/en/contact/"], /rel="canonical" href="https:\/\/www\.fortyoneagency\.com\/en\/contact\/"/);
  assert.match(readFileSync(path.join(OUT_DIR, "sitemap.xml"), "utf8"), /\/en\/contact\//);
});

test("shows the booking link only when one is set", () => {
  assert.doesNotMatch(build().pages["/contact/"], /予約する/);
  const { pages } = build({ BOOKING_URL: "https://calendar.example.com/x" });
  assert.match(pages["/contact/"], /href="https:\/\/calendar\.example\.com\/x"[^>]*>ご相談の日程を予約する/);
});

test("refuses a booking link that is not https", () => {
  assert.throws(() => build({ BOOKING_URL: "javascript:alert(1)" }), /BOOKING_URL must start with https/);
});
