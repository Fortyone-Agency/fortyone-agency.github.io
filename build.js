#!/usr/bin/env node
/**
 * Generates the bilingual site into dist/ from the source templates.
 *
 *   template.html  ->  dist/index.html      (Japanese, canonical /)
 *                  ->  dist/en/index.html   (English,  canonical /en/)
 *   services.js    ->  dist/<slug>/ and dist/en/<slug>/, using the home
 *                      page's header, footer and stylesheet
 *   contact/page.js  ->  dist/contact/ and dist/en/contact/, the same way
 *
 * The template carries the Japanese copy inline plus a `translations`
 * object. For each locale we swap every [data-i18n] node's text, set the
 * document language, title, meta description, canonical and hreflang tags,
 * point every [data-contact-link] at the enquiry form, and rewrite the
 * language switcher into plain links.
 *
 * Run: node build.js
 */

const fs = require("fs");
const path = require("path");
const SERVICES = require("./services.js");
const contactPage = require("./contact/page.js");

const ORIGIN = "https://www.fortyoneagency.com";
const ROOT = __dirname;
const OUT = process.env.OUT_DIR || path.join(ROOT, "dist");

/**
 * Where every contact link goes: "google-forms" or "contact-page". This one
 * setting switches the links, their wording and the privacy policy together.
 */
const CONTACT_FLOW = process.env.CONTACT_FLOW || "google-forms";

/** Turnstile's public site key. Without it the contact page isn't built. */
const TURNSTILE_SITE_KEY = process.env.TURNSTILE_SITE_KEY ?? "0x4AAAAAAG583iYiuC_dJXm7";

/** Optional https:// calendar link, shown after an enquiry is sent. */
const BOOKING_URL = process.env.BOOKING_URL || "";

/** The Google Form: its short link, and the full URL that accepts prefills. */
const FORM_LINK = "https://forms.gle/3dkUV9m5ZY8dhi1JA";
const FORM_URL =
  "https://docs.google.com/forms/d/e/1FAIpQLSdWps0nMhsrU7Iv-veiC6KOgdT6x6uVIuir7LO125xMHnbQ2A/viewform";
/** The form's "Message / お問い合わせ内容" field. */
const FORM_MESSAGE_FIELD = "entry.1166293520";

/** Files and folders copied into dist/ unchanged. */
const STATIC = [
  "apple-touch-icon.png",
  "favicon-16x16.png",
  "favicon-32x32.png",
  "favicon.ico",
  "logo.svg",
  "logos",
  "robots.txt",
  "sitemap.xml",
];

/**
 * Each page is one template rendered once per locale. `dir` is the path
 * segment appended after the locale root, `prefix` climbs back to the site
 * root for relative assets.
 */
const PAGES = [
  { template: "template.html", dir: "" },
  { template: "privacy.template.html", dir: "privacy/" },
  ...(TURNSTILE_SITE_KEY ? [{ contact: true, dir: "contact/" }] : []),
  ...SERVICES.map((service) => ({ service, dir: `${service.slug}/` })),
];

const LOCALES = {
  ja: { root: "", href: `${ORIGIN}/`, og: "ja_JP" },
  en: { root: "en/", href: `${ORIGIN}/en/`, og: "en_GB" },
};

/** Output path + canonical URL + asset prefix for one page in one locale. */
function target(page, locale) {
  const rel = LOCALES[locale].root + page.dir;
  const depth = rel.split("/").filter(Boolean).length;
  const pageDepth = page.dir.split("/").filter(Boolean).length;
  return {
    out: path.join(OUT, rel, "index.html"),
    href: `${ORIGIN}/${rel}`,
    prefix: "../".repeat(depth),
    // Home in this locale, relative to the current page.
    home: pageDepth ? "../".repeat(pageDepth) : "./",
  };
}

function checkSettings() {
  if (!["google-forms", "contact-page"].includes(CONTACT_FLOW)) {
    throw new Error(`Unknown CONTACT_FLOW: ${CONTACT_FLOW}`);
  }
  if (CONTACT_FLOW === "contact-page" && !TURNSTILE_SITE_KEY) {
    throw new Error("CONTACT_FLOW is contact-page, but TURNSTILE_SITE_KEY is not set");
  }
  if (BOOKING_URL && new URL(BOOKING_URL).protocol !== "https:") {
    throw new Error("BOOKING_URL must start with https://");
  }
}

/** Pull the `translations` object out of the template's inline script. */
function readTranslations(html) {
  const start = html.indexOf("const translations = {");
  if (start === -1) throw new Error("translations object not found in template");
  let i = html.indexOf("{", start);
  let depth = 0;
  let end = i;
  for (; end < html.length; end++) {
    if (html[end] === "{") depth++;
    else if (html[end] === "}") {
      depth--;
      if (depth === 0) break;
    }
  }
  const literal = html.slice(i, end + 1);
  // The literal is plain JSON-ish JS; eval it in a bare context.
  return new Function(`return (${literal});`)();
}

/** Escape a replacement string for use in String.replace. */
function lit(s) {
  return s.replace(/\$/g, "$$$$");
}

/**
 * Replace the inner text of every element carrying data-i18n="<key>".
 * Values may contain HTML (e.g. <br />), which is intentional.
 */
function applyText(html, dict) {
  return html.replace(
    /(<([a-z0-9]+)\b[^>]*\bdata-i18n="([A-Za-z0-9]+)"[^>]*>)([\s\S]*?)(<\/\2\s*>)/g,
    (match, open, tag, key, _inner, close) => {
      if (!(key in dict)) return match;
      return open + lit(dict[key]) + close;
    }
  );
}

/** Replace attributes driven by data-i18n-attr / data-i18n-key. */
function applyAttrs(html, dict) {
  return html.replace(/<[a-z0-9]+\b[^>]*data-i18n-key="[A-Za-z0-9]+"[^>]*>/g, (tag) => {
    const attrName = (tag.match(/data-i18n-attr="([^"]+)"/) || [])[1];
    const key = (tag.match(/data-i18n-key="([^"]+)"/) || [])[1];
    if (!attrName || !key || !(key in dict)) return tag;
    const re = new RegExp(`(\\s${attrName}=")[^"]*(")`);
    return re.test(tag) ? tag.replace(re, `$1${lit(dict[key])}$2`) : tag;
  });
}

/** Strip the now-pointless i18n bookkeeping attributes. */
function stripI18nAttrs(html) {
  return html.replace(/\s+data-i18n(?:-attr|-key)?="[^"]*"/g, "");
}

/** Swap the JS language switcher for static links to this page's counterpart. */
function buildSwitcher(page, locale) {
  const href = (l) =>
    l === locale ? "#top" : `${ORIGIN}/${LOCALES[l].root}${page.dir}`;
  const cls = (active) => `language-button${active ? " is-active" : ""}`;
  const aria = locale === "ja" ? "言語切替" : "Language switcher";
  const link = (l, label) =>
    `<a class="${cls(l === locale)}" href="${href(l)}" hreflang="${l}"${
      l === locale ? ' aria-current="page"' : ""
    }>${label}</a>`;
  return `<div class="language-switch" role="group" aria-label="${aria}">
              ${link("ja", "JA")}
              ${link("en", "EN")}
            </div>`;
}

function headTags(page, locale, dict) {
  const url = (l) => `${ORIGIN}/${LOCALES[l].root}${page.dir}`;
  const alts = Object.keys(LOCALES)
    .map((l) => `    <link rel="alternate" hreflang="${l}" href="${url(l)}" />`)
    .join("\n");
  return [
    `    <link rel="canonical" href="${url(locale)}" />`,
    alts,
    `    <link rel="alternate" hreflang="x-default" href="${url("ja")}" />`,
    `    <meta property="og:type" content="website" />`,
    `    <meta property="og:site_name" content="Fortyone Agency" />`,
    `    <meta property="og:locale" content="${LOCALES[locale].og}" />`,
    `    <meta property="og:title" content="${dict.pageTitle}" />`,
    `    <meta property="og:description" content="${dict.metaDescription}" />`,
    `    <meta property="og:url" content="${url(locale)}" />`,
    `    <meta property="og:image" content="${ORIGIN}/apple-touch-icon.png" />`,
    `    <meta name="twitter:card" content="summary" />`,
  ].join("\n");
}

/** Company details for search engines. Home page only. */
function organizationTag() {
  const data = {
    "@context": "https://schema.org",
    "@type": "Organization",
    name: "Fortyone Agency LLC",
    url: `${ORIGIN}/`,
    logo: `${ORIGIN}/apple-touch-icon.png`,
    foundingDate: "2024-07-01",
    address: {
      "@type": "PostalAddress",
      streetAddress: "道玄坂1丁目10番8号 渋谷道玄坂東急ビル2F−C",
      addressLocality: "渋谷区",
      addressRegion: "東京都",
      postalCode: "150-0043",
      addressCountry: "JP",
    },
  };
  return `    <script type="application/ld+json">${JSON.stringify(data)}</script>\n`;
}

/**
 * Reports service page views and contact link clicks to Google Analytics.
 * A click only means the form was opened, so it is not counted as a lead.
 * contact/form.mjs reports what happens on the contact page.
 */
function trackingTag(page, locale) {
  const context = JSON.stringify({
    service: page.service ? page.service.slug : "none",
    locale,
  });
  return `
    <script>
      (function () {
        var context = ${context};
        function send(name, extra) {
          if (typeof gtag === "function") {
            gtag("event", name, Object.assign({}, context, extra));
          }
        }
        if (context.service !== "none") send("service_view");
        document.addEventListener("click", function (event) {
          var link = event.target.closest("a[data-contact-link]");
          if (!link) return;
          var area = link.closest("header, footer, .hero, .cta");
          var placement = !area
            ? "body"
            : area.matches("header, footer")
              ? area.tagName.toLowerCase()
              : area.matches(".hero")
                ? "hero"
                : "contact";
          send("contact_click", { placement: placement });
        });
      })();
    </script>
  `;
}

/** Google Form URL with the service name already in the message field. */
function serviceFormUrl(copy, locale) {
  const label = locale === "ja" ? "ご相談のサービス：" : "Service: ";
  const query = new URLSearchParams({
    usp: "pp_url",
    [FORM_MESSAGE_FIELD]: `${label}${copy.topic}\n\n`,
  });
  return `${FORM_URL}?${query}`.replace(/&/g, "&amp;");
}

const GOOGLE_FORMS_TEXT = {
  ja: {
    newTab: "（Googleフォームが新しいタブで開きます）",
    note: "Googleフォームが新しいタブで開きます。",
  },
  en: {
    newTab: " (opens Google Forms in a new tab)",
    note: "The form opens in Google Forms in a new tab. ",
  },
};

/** Point every <a data-contact-link> at the live enquiry form. */
function applyContactLinks(html, page, locale, tgt) {
  const google = CONTACT_FLOW === "google-forms";
  const { service } = page;
  const href = google
    ? service
      ? serviceFormUrl(service[locale], locale)
      : FORM_LINK
    : `${tgt.home}contact/${service ? `?service=${service.slug}` : ""}`;
  const attrs = google ? ' target="_blank" rel="noopener noreferrer"' : "";
  const suffix = google ? `<span class="sr-only">${GOOGLE_FORMS_TEXT[locale].newTab}</span>` : "";
  return html.replace(
    /(<a\b[^>]*?\bhref=")contact\/("[^>]*\bdata-contact-link\b[^>]*)>([\s\S]*?)<\/a\s*>/g,
    (_match, before, after, text) => `${before}${href}${after}${attrs}>${text.trim()}${suffix}</a>`
  );
}

const SECTION_BODY = {
  list: ({ items }) => `<ul class="plain-list">
              ${items.map((item) => `<li>${item}</li>`).join("\n              ")}
            </ul>`,
  cards: ({ items }) => `<div class="card-grid is-pair">
              ${items
                .map(
                  ([title, body]) => `<article class="card">
                <h3>${title}</h3>
                <p>${body}</p>
              </article>`
                )
                .join("\n              ")}
            </div>`,
  rows: ({ items }) => `<div class="service-list">
              ${items
                .map(
                  ([title, body], i) => `<article class="service-row">
                <div class="service-index" aria-hidden="true">${String(i + 1).padStart(2, "0")}</div>
                <h3>${title}</h3>
                <p>${body}</p>
              </article>`
                )
                .join("\n              ")}
            </div>`,
};

function serviceSection(section) {
  const intro = section.intro
    ? `\n                <p>${section.intro}</p>`
    : "";
  const follow = section.follow
    ? `\n            <p class="section-follow">${section.follow}</p>`
    : "";
  return `        <section>
          <div class="container">
            <div class="section-head">
              <div class="section-intro">
                <h2>${section.title}</h2>${intro}
              </div>
            </div>
            ${SECTION_BODY[section.kind](section)}${follow}
          </div>
        </section>`;
}

/** The <main> of one service page. */
function serviceMain(copy, dict, locale) {
  const about = locale === "ja" ? "会社情報を見る" : "About Fortyone Agency";
  const { hero, contact, sections } = copy;
  const cta = `<a class="button button-primary" href="contact/" data-contact-link>${hero.cta}</a>`;
  return `<main id="top" class="service-page">
        <section class="hero">
          <div class="container">
            <div class="hero-copy">
              <div class="section-kicker">${hero.name}</div>
              <h1>${hero.title}</h1>
              <p class="lead">${hero.lead}</p>
              <div class="hero-actions">
                ${cta}
              </div>
              <p class="hero-note">${hero.evidence} <a href="#company">${about}</a></p>
            </div>
          </div>
        </section>

${sections.map(serviceSection).join("\n\n")}

        <section class="cta" id="contact">
          <div class="container">
            <div class="cta-panel">
              <div class="cta-copy">
                <div class="section-kicker" style="color: var(--accent-warm)">${hero.name}</div>
                <h2>${contact.title}</h2>
                <p>${contact.body}</p>
                <p class="cta-offer">${dict.contactOffer}</p>
                <p class="cta-note">${dict.contactNote}</p>
              </div>
              <div class="cta-actions">
                ${cta}
              </div>
            </div>
          </div>
        </section>
      </main>`;
}

function build(page, locale, template, translations, tgt, topics) {
  let dict = translations[locale];
  let html = template;

  if (CONTACT_FLOW === "contact-page") dict = { ...dict, ...dict.contactPageOverrides };
  else dict = { ...dict, contactNote: GOOGLE_FORMS_TEXT[locale].note + dict.contactNote };

  // Service pages keep the home page's shell and swap in their own <main>.
  if (page.service) {
    const copy = page.service[locale];
    dict = { ...dict, pageTitle: copy.title, metaDescription: copy.description };
    html = html.replace(/<main[\s\S]*<\/main>/, () => serviceMain(copy, dict, locale));
  }

  if (page.contact) {
    const { title, description } = contactPage.COPY[locale];
    dict = { ...dict, pageTitle: title, metaDescription: description };
    const settings = { topics, siteKey: TURNSTILE_SITE_KEY, bookingUrl: BOOKING_URL };
    html = html.replace(/<main[\s\S]*<\/main>/, () => contactPage.contactMain(locale, settings));
  }

  html = applyText(html, dict);
  html = applyContactLinks(html, page, locale, tgt);
  // {{year}} is stamped at build time so the copyright never goes stale.
  html = html.replace(/\{\{year\}\}/g, String(new Date().getFullYear()));
  html = applyAttrs(html, dict);

  // Language switcher -> static links (before stripping i18n attrs).
  html = html.replace(
    /<div\s+class="language-switch"[\s\S]*?<\/div>/,
    lit(buildSwitcher(page, locale))
  );

  html = stripI18nAttrs(html);

  // Document language.
  html = html.replace(/<html lang="[^"]*">/, `<html lang="${locale}">`);

  // Title + description straight from the dictionary.
  html = html.replace(/<title>[\s\S]*?<\/title>/, `<title>${lit(dict.pageTitle)}</title>`);
  html = html.replace(
    /(<meta\s+name="description"\s+content=")[\s\S]*?(")/,
    `$1${lit(dict.metaDescription)}$2`
  );

  // Canonical + hreflang, inserted right after the description meta.
  html = html.replace(
    /(<meta\s+name="description"[\s\S]*?\/>)/,
    (meta) => `${meta}\n${headTags(page, locale, dict)}`
  );

  // Relative assets climb back to the site root.
  // `data` covers the <object> that renders the logo.
  if (tgt.prefix) {
    html = html.replace(
      /(src|href|data)="(logos\/|logo\.svg)/g,
      `$1="${tgt.prefix}$2`
    );
  }

  // Links to the privacy policy are written relative to the home page.
  if (page.dir) {
    html = html.replace(/href=(["'])privacy\/\1/g, `href=$1${tgt.home}privacy/$1`);
  }

  // Same-page anchors only resolve on the home page; elsewhere point home.
  if (page.dir) {
    html = html.replace(/href="#(services|cases|company|top)"/g, `href="${tgt.home}#$1"`);
    // The active language control should remain an on-page link.
    html = html.replace(
      /(<a class="language-button is-active") href="[^"]+#top"/,
      '$1 href="#top"'
    );
  }

  // Drop the runtime i18n script entirely — copy is now static.
  html = html.replace(
    /\n\s*<script>(?:(?!<\/script>)[\s\S])*<\/script>\s*(?=<\/body>)/,
    () => `\n${trackingTag(page, locale)}`
  );

  if (page.contact) {
    const script = `    <script type="module" src="${tgt.prefix}contact/form.mjs"></script>\n`;
    html = html.replace("  </body>", () => `${script}  </body>`);
    // Until the links point here, only people testing it should find it.
    if (CONTACT_FLOW !== "contact-page") {
      const noindex = '    <meta name="robots" content="noindex" />\n';
      html = html.replace("  </head>", () => `${noindex}  </head>`);
    }
  }

  if (!page.dir) html = html.replace("  </head>", () => `${organizationTag()}  </head>`);

  return html;
}

/** List the contact page for search engines once the links point to it. */
function addContactToSitemap() {
  const file = path.join(OUT, "sitemap.xml");
  const url = (l) => `${ORIGIN}/${LOCALES[l].root}contact/`;
  const alternates = [["ja", url("ja")], ["en", url("en")], ["x-default", url("ja")]]
    .map(([lang, href]) => `    <xhtml:link rel="alternate" hreflang="${lang}" href="${href}" />`)
    .join("\n");
  const entries = Object.keys(LOCALES)
    .map((l) => `  <url>\n    <loc>${url(l)}</loc>\n${alternates}\n  </url>\n`)
    .join("");
  const sitemap = fs.readFileSync(file, "utf8");
  fs.writeFileSync(file, sitemap.replace("</urlset>", () => `${entries}</urlset>`), "utf8");
}

async function main() {
  checkSettings();
  const { TOPICS } = await import("./contact/schema.mjs");

  // Start clean so removed pages and assets never linger in a deploy.
  fs.rmSync(OUT, { recursive: true, force: true });
  for (const entry of STATIC) {
    fs.cpSync(path.join(ROOT, entry), path.join(OUT, entry), { recursive: true });
  }
  if (CONTACT_FLOW === "contact-page") addContactToSitemap();

  // The home template owns the shared translations dictionary.
  const home = fs.readFileSync(path.join(ROOT, PAGES[0].template), "utf8");
  const translations = readTranslations(home);
  const styles = home.match(/<style>([\s\S]*?)<\/style>/)[1];

  for (const page of PAGES) {
    if (page.contact) {
      for (const script of ["form.mjs", "schema.mjs"]) {
        fs.cpSync(path.join(ROOT, "contact", script), path.join(OUT, "contact", script));
      }
    }
    const template = page.service || page.contact
      ? home
      : fs
          .readFileSync(path.join(ROOT, page.template), "utf8")
          .replace("{{styles}}", () => styles);
    const dicts = page.template && page.dir ? readTranslations(template) : translations;
    for (const locale of Object.keys(LOCALES)) {
      const tgt = target(page, locale);
      fs.mkdirSync(path.dirname(tgt.out), { recursive: true });
      fs.writeFileSync(
        tgt.out,
        build(page, locale, template, dicts, tgt, TOPICS),
        "utf8"
      );
      console.log(`  ${locale} ${page.dir || "/"} -> ${path.relative(ROOT, tgt.out)}`);
    }
  }
  if (!TURNSTILE_SITE_KEY) console.log("  contact page skipped: TURNSTILE_SITE_KEY is not set");
  console.log(`done (contact links: ${CONTACT_FLOW})`);
}

main().catch((error) => {
  console.error(error);
  process.exitCode = 1;
});
