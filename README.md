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

**The stylesheet lives in `template.html`.** The build copies it into every
other page, including `{{styles}}` in `privacy.template.html`.

Adding `sitemap.xml` entries for new pages is also manual. A new root-level
asset must be added to `STATIC` in `build.js`, or it won't be deployed.

## Enquiry form and analytics

Every contact link opens the same Google Form. On service pages, `build.js`
adds the service name to the form's message field. If the form is replaced,
update `FORM_LINK`, `FORM_URL` and `FORM_MESSAGE_FIELD`, plus the links in both
templates.

Google Analytics receives `service_view` on service pages and `contact_click`
with `service`, `locale` and `placement` (`header`, `hero`, `contact` or
`footer`). A click means the form was opened, not that an enquiry was sent.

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
repository through Workers Builds. `wrangler.jsonc` names the Worker and serves
`dist/` with no Worker script. Set the Worker's build to:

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
