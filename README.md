# fortyone-agency.github.io

Static bilingual site for Fortyone Agency LLC.

## Editing content

**Edit `template.html`, `services.js` and `privacy.template.html`.** The pages in
`dist/` are generated, ignored by Git, and overwritten on every build.

`template.html` holds the Japanese copy inline (so it is readable on its own)
plus a `translations` object near the bottom with both locales. To change copy:

1. Update the string in the `translations` object (`ja` and `en`).
2. Update the matching inline Japanese text in the markup, so the template
   stays readable and the two never drift.
3. Run the build.

```sh
node build.js
```

That clears `dist/`, copies the static files listed in `STATIC` in `build.js`,
and generates:

| Output                       | Locale   | Canonical URL                                |
| ---------------------------- | -------- | -------------------------------------------- |
| `dist/index.html`            | Japanese | `https://www.fortyoneagency.com/`            |
| `dist/en/index.html`         | English  | `https://www.fortyoneagency.com/en/`         |
| `dist/privacy/index.html`    | Japanese | `https://www.fortyoneagency.com/privacy/`    |
| `dist/en/privacy/index.html` | English  | `https://www.fortyoneagency.com/en/privacy/` |
| `dist/<slug>/index.html`     | Japanese | `https://www.fortyoneagency.com/<slug>/`     |
| `dist/en/<slug>/index.html`  | English  | `https://www.fortyoneagency.com/en/<slug>/`  |
| `dist/contact/index.html`    | Japanese | `https://www.fortyoneagency.com/contact/`    |
| `dist/en/contact/index.html` | English  | `https://www.fortyoneagency.com/en/contact/` |

The service page slugs are `security`, `fractional-cto`,
`engineering-assessment` and `ai-development`.

To preview locally the way Cloudflare serves it:

```sh
node build.js && npx wrangler dev
```

## Pages

`PAGES` in `build.js` lists the templates; each is rendered once per locale.
`template.html` is the home page and owns the shared translations dictionary
and the stylesheet. `privacy.template.html` is the privacy policy and carries
its own dictionary.

`services.js` holds the copy for the four service pages in both locales. They
have no template of their own: the build takes the home page, keeps its header,
footer and stylesheet, and replaces `<main>`. In Japanese headings, add
`<wbr />` wherever a line may break; without it, long headings overflow on
phones.

`contact/page.js` holds the copy and markup for the contact page, which uses the
same shell. See [Enquiry form](#enquiry-form).

**The stylesheet lives in `template.html`.** The build copies it into every
other page, including `{{styles}}` in `privacy.template.html`.

Adding `sitemap.xml` entries for new pages is also manual. A new root-level
asset must be added to `STATIC` in `build.js`, or it won't be deployed.

## Enquiry form

Two flows exist, and `CONTACT_FLOW` in `build.js` picks the live one:

- `google-forms`: every contact link opens the Google Form.
- `contact-page`: every contact link opens `/contact/` or `/en/contact/`. Links on
  a service page add `?service=<slug>`, which preselects the topic.

The setting also switches the wording around the links, the privacy policy
(`contactPageOverrides` in `privacy.template.html`), the sitemap entries and
whether search engines may index the contact page. In templates, write a contact
link as `<a href="contact/" data-contact-link>`; the build fills in the rest.

| Path                 | What it does                                              |
| -------------------- | --------------------------------------------------------- |
| `contact/page.js`    | Copy and markup, both locales                             |
| `contact/form.mjs`   | Browser behaviour and the messages it shows               |
| `contact/schema.mjs` | Topics and validation, shared by browser and server       |
| `worker/`            | `POST /api/contact`: checks, rate limit, Turnstile, email |

The Worker checks the request, limits attempts per source, verifies the
Turnstile token and sends one plain-text email through Resend. It reports success
only once Resend accepts that email. Retries reuse a submission ID, so an unclear
timeout never produces a second email. Two Durable Objects hold the counters and
submission IDs as keyed hashes for up to 24 hours. Enquiries themselves are not
stored there; they stay in the mailbox and, for 30 days, in Resend. Resend stores
data in the United States whichever sending region the domain uses.

After that, the visitor gets a short thank-you email in the language of the page
they used, at most once a day per address. Its copy is in `worker/emails.mjs`. If
it fails, the enquiry is unaffected. Replies to it go to `CONTACT_FROM`, so keep
that an address someone reads.

### Settings

Worker secrets belong in Cloudflare, not in GitHub: Cloudflare builds and deploys
this site, and this repository is public.

| Name                        | Where            | Value                                              |
| --------------------------- | ---------------- | -------------------------------------------------- |
| `RESEND_API_KEY`            | Worker secret    | Resend API key with sending access only            |
| `TURNSTILE_SECRET_KEY`      | Worker secret    | The Turnstile widget's secret key                  |
| `CONTACT_FROM`              | `wrangler.jsonc` | `Name <address>` on a domain verified in Resend    |
| `CONTACT_TO`                | `wrangler.jsonc` | The inbox that receives enquiries                  |
| `ALLOWED_ORIGINS`           | `wrangler.jsonc` | Origins that may submit the form                   |
| `TURNSTILE_HOSTNAMES`       | `wrangler.jsonc` | Hostnames Turnstile may report                     |
| `RATE_LIMIT_ATTEMPTS`       | `wrangler.jsonc` | Attempts per source in each window                 |
| `RATE_LIMIT_WINDOW_SECONDS` | `wrangler.jsonc` | Length of that window                              |
| `CONTACT_FLOW`              | `build.js`       | The live flow, as above                            |
| `TURNSTILE_SITE_KEY`        | `build.js`       | The widget's public site key                       |
| `BOOKING_URL`               | `build.js`       | Optional `https://` calendar link                  |

To set the secrets, open the Worker in the Cloudflare dashboard, then **Settings**
> **Variables and Secrets** > **Add**, and choose the type **Secret**. Or run
`npx wrangler login` once, then `npx wrangler secret put RESEND_API_KEY` and so on.
Deploys keep them. If one is missing, the form shows an error and the Worker's
logs name it.

### Going live

1. In Resend, verify the sending domain. In Turnstile, add
   `www.fortyoneagency.com` to the widget's hostnames.
2. Check `TURNSTILE_SITE_KEY` in `build.js` and deploy. Leave `CONTACT_FLOW` alone.
   The contact page is now online but unlinked. Cloudflare only accepts secrets
   once the Worker has code, so this deploy comes first.
3. Set the two secrets.
4. Send a test from `/contact/` and `/en/contact/`. Check that it arrives, that
   replying goes to the address you entered, and that it isn't in spam.
5. Review the new privacy wording and set its "last updated" date.
6. Change `CONTACT_FLOW` to `contact-page` and deploy.

**To roll back**, set `CONTACT_FLOW` to `google-forms` and deploy. Keep the Google
Form open until you no longer need this. Don't roll back by deleting the Worker's
code, because `wrangler.jsonc` also declares its Durable Objects.

### Checking deliveries

"Sent" means Resend accepted the email, not that it reached the inbox. Bounces and
delays appear under **Emails** in Resend. Attempts that failed earlier appear in
the Worker's **Logs** in Cloudflare, with a reference that matches the one in the
email. The logs contain no names, addresses or messages.

### Preview and tests

```sh
npm install
npm run preview   # http://localhost:8790/contact/, prints emails instead of sending
npm test
```

## Analytics

Google Analytics receives:

- `service_view` on service pages.
- `contact_click` with `service`, `locale` and `placement` (`header`, `hero`,
  `contact`, `footer` or `body`). A click is not an enquiry.
- `contact_open`, `contact_submit_success` and `contact_submit_error` from the
  contact page, with `locale`, `topic` and, for errors, `category`. Count
  `contact_submit_success` as the conversion.

Never send anything a visitor typed.

## Placeholders

`{{year}}` is replaced with the current year at build time — used for the
footer copyright, so it never needs a manual yearly edit. Note the year is
stamped when you run the build, not when a visitor loads the page: rebuild and
redeploy at least once a year (any content change does it) to keep it current.

The privacy policy's "last updated" date is deliberately hardcoded — it records
when the policy actually changed and must not track the clock.

## Why two files

A single page that swapped languages with JavaScript could only ever be indexed
once, so the English copy was invisible to search engines. Splitting gives each
language its own URL, `<html lang>`, title, meta description, canonical, and
`hreflang` tags — and the generated pages need no JavaScript to render their
text.

## What the build does

For each locale it substitutes every `[data-i18n]` value, rewrites the
`data-i18n-attr` / `data-i18n-key` attributes, swaps the language switcher for
plain links between the two pages, strips the runtime i18n script, and fixes
relative asset paths for `/en/`.

## Deployment

The site deploys as a Cloudflare Worker with static assets, connected to this
repository through Workers Builds. Cloudflare serves `dist/` directly; the script
in `worker/` handles only `/api/contact`. Set the Worker's build to:

- Build command: `node build.js`
- Deploy command: `npx wrangler deploy`

The Worker's name in Cloudflare must match `name` in `wrangler.jsonc`. The
build reads the Node.js version from `.node-version`. The custom domains
(`www.fortyoneagency.com`, and `fortyoneagency.com` redirecting to it) and DNS
are configured in Cloudflare. Every push to `main` rebuilds, which also
refreshes the `{{year}}` stamp.

## Other files

- `logo.svg`, `logos/` — brand mark and client logos (vectorised; no live fonts)
- `sitemap.xml`, `robots.txt` — list the canonical URLs
