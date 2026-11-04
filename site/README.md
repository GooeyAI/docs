# Docs site (Astro Starlight)

A static build of the docs in this repo, as an alternative to GitBook hosting.

The Markdown in the repo root (`SUMMARY.md`, `ai-agent/`, `tools/`, ...) stays the
source of truth, so GitBook Git Sync keeps working while you compare the two.
`scripts/convert.mjs` turns it into a Starlight site. Everything it writes is
gitignored.

## Use

```bash
cd site
npm install
npm run dev      # converts, then starts the dev server
npm run build    # converts, then builds to site/dist (includes Pagefind search)
```

Node 22.12 or newer.

## What the converter does

- `SUMMARY.md` becomes the sidebar (`src/sidebar.generated.json`).
- `README.md` files become section index pages; slugs match the GitBook URLs.
- `{% hint %}` becomes an aside, `{% tabs %}` becomes Starlight `<Tabs>` (the page
  becomes `.mdx`), `{% code %}` becomes a titled code block.
- YouTube `{% embed %}` becomes an iframe; other embeds (Arcade, gooey.ai runs,
  Google Slides) become plain links.
- `<pre><code>` HTML blocks become fenced code blocks.
- GitBook "cards" tables become a card grid.
- `.gitbook/assets/*` is copied to `public/assets/` with web-safe names, and
  every image and link is rewritten. Extension-less files get one from their
  file type.
- Each page gets an `editUrl` pointing at its source file in this repo.
- Anything it can't convert is listed in `conversion-report.txt`.

## Deploy (Cloudflare Pages)

- Root directory: `site`
- Build command: `npm run build`
- Output directory: `dist`
- Environment variable: `NODE_VERSION=22`

URLs have no trailing slash in GitBook; Pages redirects to the slash form.
Check redirects for any URL you want to keep exactly.

## Theme

`src/styles/custom.css` and `src/components/` match docs.gooey.ai: Gooey logo
header with site nav, green accent, flat white sidebars, section crumb and
subtitle on each page, card grid. Values were sampled from screenshots, so
re-check them against the live CSS. Light mode only, as on the live site.

## Still to do

- Replace `public/favicon.svg` (placeholder).
- Not copied from the live site: the "Copy" page button, "Was this helpful?", the Docs dropdown menu, per-page sidebar icons.
- The sidebar shows an "Overview" link under groups; GitBook links the group itself.
- Arcade walkthroughs are links, not embeds.
- `academy/module1-introduction.md` is built but not in `SUMMARY.md`.
- Decide on a cutover: Git Sync only reads the default branch, so this branch
  does not affect GitBook until it is merged.
