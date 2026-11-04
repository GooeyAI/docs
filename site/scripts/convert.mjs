// Converts the GitBook Git Sync Markdown in the repo root into a Starlight
// content collection. The root Markdown stays the source of truth (so GitBook
// Git Sync keeps working); everything written here is generated and gitignored.
//
//   node scripts/convert.mjs
//
// Writes: src/content/docs/**, public/assets/**, src/sidebar.generated.json,
//         conversion-report.txt

import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';

const SITE = path.resolve(import.meta.dirname, '..');
const ROOT = path.resolve(SITE, '..');
const OUT_DOCS = path.join(SITE, 'src/content/docs');
const OUT_ASSETS = path.join(SITE, 'public/assets');
const ASSETS_SRC = path.join(ROOT, '.gitbook/assets');
const EDIT_BASE = 'https://github.com/GooeyAI/docs/edit/main/';
const SKIP_DIRS = new Set(['site', '.git', '.github', '.gitbook', 'node_modules']);

const warnings = [];
const warn = (file, msg) => warnings.push(`${file}: ${msg}`);

// ---------- helpers ----------
const posix = (p) => p.split(path.sep).join('/');

function walk(dir, base = '') {
  const out = [];
  for (const e of fs.readdirSync(dir, { withFileTypes: true })) {
    if (e.isDirectory()) {
      if (base === '' && SKIP_DIRS.has(e.name)) continue;
      out.push(...walk(path.join(dir, e.name), posix(path.join(base, e.name))));
    } else if (e.name.endsWith('.md')) {
      out.push(posix(path.join(base, e.name)));
    }
  }
  return out;
}

// source .md path -> site slug ('' for the home page)
function slugOf(src) {
  let p = src.replace(/\.md$/, '');
  if (p === 'README') return '';
  if (p.endsWith('/README')) p = p.slice(0, -'/README'.length);
  return p;
}

// ---------- assets ----------
function sniffExt(buf) {
  if (buf.slice(0, 4).toString('hex') === '89504e47') return '.png';
  if (buf.slice(0, 2).toString('hex') === 'ffd8') return '.jpg';
  if (buf.slice(0, 4).toString() === 'GIF8') return '.gif';
  if (buf.slice(0, 4).toString() === 'RIFF' && buf.slice(8, 12).toString() === 'WEBP') return '.webp';
  const head = buf.slice(0, 200).toString().trimStart();
  if (head.startsWith('<svg') || head.startsWith('<?xml')) return '.svg';
  return '';
}

const assetMap = new Map(); // original filename -> published filename
function buildAssets() {
  fs.rmSync(OUT_ASSETS, { recursive: true, force: true });
  fs.mkdirSync(OUT_ASSETS, { recursive: true });
  if (!fs.existsSync(ASSETS_SRC)) return;
  const used = new Set();
  for (const name of fs.readdirSync(ASSETS_SRC).sort()) {
    const full = path.join(ASSETS_SRC, name);
    if (!fs.statSync(full).isFile() || name === '.DS_Store') continue;
    const buf = fs.readFileSync(full);
    let ext = path.extname(name);
    let base = name.slice(0, name.length - ext.length);
    if (!ext) ext = sniffExt(buf);
    base =
      base
        .normalize('NFKD')
        .replace(/[^\w\s.-]/g, '')
        .trim()
        .replace(/[\s_.]+/g, '-')
        .replace(/-+/g, '-')
        .replace(/^-|-$/g, '')
        .toLowerCase() || 'asset';
    let out = base + ext.toLowerCase();
    if (used.has(out)) {
      out = `${base}-${crypto.createHash('md5').update(name).digest('hex').slice(0, 6)}${ext.toLowerCase()}`;
    }
    used.add(out);
    assetMap.set(name, out);
    fs.writeFileSync(path.join(OUT_ASSETS, out), buf);
  }
}

let assetNames = [];
function rewriteAssets(line, file) {
  const re = /(?:\.\.\/|\.\/)*\.gitbook\/assets\//g;
  let out = '';
  let last = 0;
  let m;
  while ((m = re.exec(line))) {
    const start = m.index + m[0].length;
    const rest = line.slice(start, start + 400);
    let hit = null;
    for (const n of assetNames) {
      for (const form of [n, encodeURI(n), encodeURIComponent(n)]) {
        if (rest.startsWith(form)) {
          hit = { n, len: form.length };
          break;
        }
      }
      if (hit) break;
    }
    if (!hit) {
      warn(file, `asset not found: ${rest.slice(0, 60)}`);
      continue;
    }
    out += line.slice(last, m.index) + '/assets/' + assetMap.get(hit.n);
    last = start + hit.len;
    re.lastIndex = last;
  }
  return out + line.slice(last);
}

// ---------- internal links ----------
let pageSet = new Set();
function resolveLink(target, fromSrc, file) {
  if (/^([a-z][a-z0-9+.-]*:|#|\/|\{)/i.test(target) || target === '') return target;
  const m = target.match(/^([^#?]*)([#?].*)?$/);
  const pathPart = decodeURI(m[1]);
  const tail = m[2] || '';
  if (pathPart === '') return target;
  const joined = path.posix.normalize(path.posix.join(path.posix.dirname(fromSrc), pathPart));
  const candidates = joined.endsWith('.md')
    ? [joined]
    : [`${joined.replace(/\/$/, '')}.md`, `${joined.replace(/\/$/, '')}/README.md`];
  const found = candidates.find((c) => pageSet.has(c));
  if (!found) {
    if (!/\.(png|jpe?g|gif|svg|json|pdf|csv|zip)$/i.test(pathPart)) {
      warn(file, `unresolved internal link: ${target}`);
    }
    return target;
  }
  const slug = slugOf(found);
  return '/' + slug + tail;
}

function rewriteLinks(line, fromSrc, file) {
  line = line.replace(/\]\((<[^>]*>|[^)\s]*)((?:\s+"[^"]*")?)\)/g, (all, url, title) => {
    const raw = url.startsWith('<') ? url.slice(1, -1) : url;
    const res = resolveLink(raw, fromSrc, file);
    return res === raw ? all : `](${/\s/.test(res) ? `<${res}>` : res}${title})`;
  });
  line = line.replace(/href="([^"]*)"/g, (all, url) => {
    const res = resolveLink(url, fromSrc, file);
    return res === url ? all : `href="${res}"`;
  });
  return line;
}

// ---------- page conversion ----------
const HINT = { info: 'note', warning: 'caution', danger: 'danger', success: 'tip' };

function parseFrontmatter(text) {
  const m = text.match(/^---\r?\n([\s\S]*?)\r?\n---\r?\n?/);
  if (!m) return { fm: {}, body: text };
  const fm = {};
  const lines = m[1].split(/\r?\n/);
  for (let i = 0; i < lines.length; i++) {
    const kv = lines[i].match(/^(title|description):\s*(.*)$/);
    if (!kv) continue;
    let v = kv[2].trim();
    if (/^[>|][+-]?$/.test(v)) {
      const parts = [];
      while (i + 1 < lines.length && /^\s+\S/.test(lines[i + 1])) parts.push(lines[++i].trim());
      v = parts.join(' ');
    }
    fm[kv[1]] = v.replace(/^(["'])([\s\S]*)\1$/, '$2');
  }
  return { fm, body: text.slice(m[0].length) };
}

function youtubeId(url) {
  const m =
    url.match(/youtu\.be\/([\w-]{6,})/) ||
    url.match(/[?&]v=([\w-]{6,})/) ||
    url.match(/youtube\.com\/embed\/([\w-]{6,})/);
  return m ? m[1] : null;
}

function mdxEscape(line) {
  // escape braces and fix HTML that MDX rejects, but leave inline code alone
  return line
    .split(/(`[^`]*`)/)
    .map((seg, i) => {
      if (i % 2 === 1) return seg;
      return seg
        .replace(/<!--[\s\S]*?-->/g, '')
        .replace(/<(https?:\/\/[^>\s]+)>/g, '[$1]($1)')
        .replace(/<(br|hr)\s*>/gi, '<$1 />')
        .replace(/<img\b([^>]*[^/])>/gi, '<img$1 />')
        .replace(/\{/g, '\\{')
        .replace(/\}/g, '\\}');
    })
    .join('');
}

function expandIncludes(text, file) {
  return text.replace(/\{%\s*include\s+"([^"]+)"\s*%\}/g, (all, rel) => {
    const p = path.resolve(path.dirname(path.join(ROOT, file)), rel);
    if (!fs.existsSync(p)) {
      warn(file, `include not found: ${rel}`);
      return all;
    }
    return parseFrontmatter(fs.readFileSync(p, 'utf8')).body;
  });
}

// GitBook sometimes exports code as <pre class="language-x"><code>...</code></pre>
function htmlCodeToFences(text) {
  const decode = (s) =>
    s
      .replace(/<br\s*\/?>/g, '\n')
      .replace(/<\/?[a-z][^>]*>/gi, '') // inline highlight spans
      .replace(/&lt;/g, '<')
      .replace(/&gt;/g, '>')
      .replace(/&quot;/g, '"')
      .replace(/&#x([0-9a-f]+);/gi, (_, h) => String.fromCodePoint(parseInt(h, 16)))
      .replace(/&#(\d+);/g, (_, d) => String.fromCodePoint(Number(d)))
      .replace(/&amp;/g, '&');
  return text.replace(
    /<pre(?:\s+class="language-([\w+-]+)")?[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre>/g,
    (all, lang, code) => '```' + (lang || '') + '\n' + decode(code).replace(/\n$/, '') + '\n```',
  );
}

// GitBook "cards" tables -> a grid of linked cards (styled in src/styles/custom.css)
function cardsToHtml(text) {
  const stripTags = (s) => s.replace(/<[^>]+>/g, '').replace(/&#x20;/g, ' ').trim();
  const hrefOf = (s) => (s.match(/href="([^"]*)"/) || [])[1] || '';
  return text.replace(/<table[^>]*data-view="cards"[^>]*>[\s\S]*?<\/table>/g, (table) => {
    const head = (table.match(/<thead>([\s\S]*?)<\/thead>/) || [, ''])[1];
    const cols = [...head.matchAll(/<th([^>]*)>/g)].map((m) => ({
      hidden: /data-hidden/.test(m[1]),
      target: /data-card-target/.test(m[1]),
      cover: /data-card-cover/.test(m[1]),
    }));
    const body = (table.match(/<tbody>([\s\S]*?)<\/tbody>/) || [, ''])[1];
    const cards = [...body.matchAll(/<tr>([\s\S]*?)<\/tr>/g)].map((r) => {
      const tds = [...r[1].matchAll(/<td>([\s\S]*?)<\/td>/g)].map((m) => m[1]);
      const visible = tds.filter((_, i) => !cols[i]?.hidden);
      const target = tds.find((_, i) => cols[i]?.target);
      const cover = tds.find((_, i) => cols[i]?.cover);
      const [title, ...desc] = visible.map(stripTags);
      const href = target ? hrefOf(target) : '';
      const inner =
        (cover && hrefOf(cover) ? `<img src="${hrefOf(cover)}" alt="" />` : '') +
        `<strong>${title || ''}</strong>` +
        (desc.filter(Boolean).length ? `<span>${desc.filter(Boolean).join(' ')}</span>` : '');
      return href ? `<a data-gb-card href="${href}">${inner}</a>` : `<div data-gb-card>${inner}</div>`;
    });
    return `<div data-gb-cards>\n${cards.join('\n')}\n</div>`;
  });
}

function convertPage(src) {
  const raw = fs.readFileSync(path.join(ROOT, src), 'utf8');
  const { fm, body: rawBody } = parseFrontmatter(raw);
  const body = cardsToHtml(htmlCodeToFences(expandIncludes(rawBody, src)));

  let mdx = false;
  const uses = { tabs: false };
  const lines = body.split(/\r?\n/);
  const out = [];
  let fence = null; // closing marker while inside a fenced block
  let pendingCode = null; // attrs from {% code %} for the next fence
  let title = fm.title || null;
  let sawTitle = false;

  const attr = (s, name) => (s.match(new RegExp(`${name}="([^"]*)"`)) || [])[1];

  for (let line of lines) {
    const fenceOpen = line.match(/^(\s*)(`{3,}|~{3,})(.*)$/);
    if (fence) {
      out.push({ text: line, code: true });
      if (fenceOpen && fenceOpen[2].startsWith(fence) && fenceOpen[3].trim() === '') fence = null;
      continue;
    }
    if (fenceOpen) {
      fence = fenceOpen[2][0].repeat(3);
      if (pendingCode) {
        let meta = '';
        if (pendingCode.title) meta += ` title="${pendingCode.title.replace(/"/g, "'")}"`;
        if (pendingCode.wrap) meta += ' wrap';
        if (pendingCode.lineNumbers) meta += ' showLineNumbers';
        const lang = fenceOpen[3].trim().split(/\s+/)[0] || (meta ? 'text' : '');
        const rest = fenceOpen[3].trim().split(/\s+/).slice(1).join(' ');
        line = `${fenceOpen[1]}${fenceOpen[2]}${lang}${meta}${rest ? ' ' + rest : ''}`;
        pendingCode = null;
      }
      out.push({ text: line, code: true });
      continue;
    }

    const t = line.trim();

    // first H1 becomes the page title
    if (!sawTitle && /^# [^#]/.test(line)) {
      sawTitle = true;
      title = title || t.slice(2).trim();
      continue;
    }

    // GitBook directives
    let m;
    if ((m = t.match(/^\{%\s*hint\s+style="(\w+)"\s*%\}$/))) {
      out.push({ text: `:::${HINT[m[1]] || 'note'}` });
      continue;
    }
    if (/^\{%\s*endhint\s*%\}$/.test(t)) {
      out.push({ text: ':::' });
      continue;
    }
    if (/^\{%\s*tabs\s*%\}$/.test(t)) {
      mdx = uses.tabs = true;
      out.push({ text: '<Tabs>' });
      continue;
    }
    if (/^\{%\s*endtabs\s*%\}$/.test(t)) {
      out.push({ text: '</Tabs>' });
      continue;
    }
    if ((m = t.match(/^\{%\s*tab\s+title="([^"]*)"\s*%\}$/))) {
      out.push({ text: `<TabItem label="${m[1].replace(/"/g, "'")}">`, pad: true });
      continue;
    }
    if (/^\{%\s*endtab\s*%\}$/.test(t)) {
      out.push({ text: '</TabItem>', pad: true });
      continue;
    }
    if ((m = t.match(/^\{%\s*code(\s[^%]*)?%\}$/))) {
      const a = m[1] || '';
      pendingCode = {
        title: attr(a, 'title'),
        wrap: attr(a, 'overflow') === 'wrap',
        lineNumbers: attr(a, 'lineNumbers') === 'true',
      };
      continue;
    }
    if (/^\{%\s*(endcode|endembed|stepper|endstepper|step|endstep)\s*%\}$/.test(t)) continue;
    if ((m = t.match(/^\{%\s*(?:@arcade\/)?embed\s[^%]*?url="([^"]+)"[^%]*%\}(\{%\s*endembed\s*%\})?$/))) {
      const url = m[1];
      const yt = youtubeId(url);
      out.push({
        text: yt
          ? `<iframe src="https://www.youtube-nocookie.com/embed/${yt}" title="Video" loading="lazy" allowFullScreen></iframe>`
          : `[${url}](${url})`,
      });
      continue;
    }
    if (/\{%[^%]*%\}/.test(line)) warn(src, `unconverted directive: ${t.slice(0, 80)}`);

    line = line.replace(/&#x20;/g, ' ');
    line = rewriteAssets(line, src);
    line = rewriteLinks(line, src, src);
    out.push({ text: line });
  }

  const needsMdx = mdx;
  const bodyLines = [];
  for (const l of out) {
    let text = l.text;
    if (needsMdx && !l.code) text = mdxEscape(text);
    if (l.pad) bodyLines.push('', text, '');
    else bodyLines.push(text);
  }

  if (!title) {
    title = path.basename(slugOf(src) || 'home').replace(/-/g, ' ');
    warn(src, `no title found, using "${title}"`);
  }

  const head = [
    '---',
    `title: ${JSON.stringify(title)}`,
    // explicit slug keeps GitBook URLs intact (Astro would otherwise strip dots)
    ...(slugOf(src) ? [`slug: ${JSON.stringify(slugOf(src))}`] : []),
    ...(fm.description ? [`description: ${JSON.stringify(fm.description)}`] : []),
    `editUrl: ${EDIT_BASE}${src.split('/').map(encodeURIComponent).join('/')}`,
    '---',
    '',
  ];
  if (uses.tabs) head.push("import { Tabs, TabItem } from '@astrojs/starlight/components';", '');

  return { ext: needsMdx ? 'mdx' : 'md', text: head.join('\n') + bodyLines.join('\n').replace(/\n{4,}/g, '\n\n\n') + '\n' };
}

// ---------- sidebar ----------
function buildSidebar() {
  const summary = fs.readFileSync(path.join(ROOT, 'SUMMARY.md'), 'utf8').split(/\r?\n/);
  const clean = (s) => s.replace(/\\([\\`*_{}[\]()#+\-.!&|<>~])/g, '$1').trim();
  const top = []; // items and sections in order
  let section = null;
  const stack = []; // [{indent, node}]

  const sectionList = () => (section ? section.items : top);
  for (const line of summary) {
    const h = line.match(/^##\s+(.+)$/);
    if (h) {
      section = { label: clean(h[1]), items: [] };
      top.push(section);
      stack.length = 0;
      continue;
    }
    const li = line.match(/^(\s*)\*\s+\[(.+?)\]\((.+?)\)\s*$/);
    if (!li) continue;
    const indent = li[1].length;
    const label = clean(li[2]);
    const href = decodeURI(li[3].replace(/^<|>$/g, ''));
    const node = { label, src: href, children: [] };
    while (stack.length && stack[stack.length - 1].indent >= indent) stack.pop();
    if (stack.length) stack[stack.length - 1].node.children.push(node);
    else sectionList().push(node);
    stack.push({ indent, node });
  }

  const toItem = (n) => {
    if (/^https?:\/\//.test(n.src)) return { label: n.label, link: n.src };
    const slug = slugOf(n.src) || 'index';
    if (!n.children.length) return { label: n.label, slug };
    return {
      label: n.label,
      collapsed: true,
      // data-overview marks the group's own page; the sidebar renders it as the group title link
      items: [{ label: n.label, slug, attrs: { 'data-overview': 'true' } }, ...n.children.map(toItem)],
    };
  };
  const toTop = (x) => (x.items ? { label: x.label, items: x.items.map(toItem) } : toItem(x));
  return top.map(toTop);
}

// ---------- main ----------
fs.rmSync(OUT_DOCS, { recursive: true, force: true });
buildAssets();
assetNames = [...assetMap.keys()].sort((a, b) => b.length - a.length);

const pages = walk(ROOT).filter((p) => p !== 'SUMMARY.md');
pageSet = new Set(pages);

let nMdx = 0;
for (const src of pages) {
  const { ext, text } = convertPage(src);
  const slug = slugOf(src);
  const rel = src.endsWith('README.md') ? path.join(slug, 'index') : slug;
  const dest = path.join(OUT_DOCS, rel) + '.' + ext;
  fs.mkdirSync(path.dirname(dest), { recursive: true });
  fs.writeFileSync(dest, text);
  if (ext === 'mdx') nMdx++;
}

const sidebar = buildSidebar();
fs.writeFileSync(path.join(SITE, 'src/sidebar.generated.json'), JSON.stringify(sidebar, null, 2));

const inSummary = new Set();
(function collect(items) {
  for (const i of items) {
    if (i.slug) inSummary.add(i.slug === 'index' ? '' : i.slug);
    if (i.items) collect(i.items);
  }
})(sidebar);
for (const src of pages) {
  if (!inSummary.has(slugOf(src))) warn(src, 'not listed in SUMMARY.md (page is built but not in the sidebar)');
}

fs.writeFileSync(path.join(SITE, 'conversion-report.txt'), warnings.join('\n') + '\n');
console.log(
  `converted ${pages.length} pages (${nMdx} as .mdx), ${assetMap.size} assets, ${warnings.length} warnings (see conversion-report.txt)`,
);
