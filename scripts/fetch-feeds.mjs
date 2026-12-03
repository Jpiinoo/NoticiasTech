#!/usr/bin/env node
/**
 * Descarga los feeds de feeds.json, los normaliza y genera public/news.json.
 *
 * - Soporta RSS 2.0, RSS 1.0 (RDF) y Atom.
 * - Convierte todo el HTML a texto plano (el frontend nunca inserta HTML de terceros).
 * - Quita duplicados por URL normalizada y por título.
 * - Marca alertas de seguridad (CVE, zero-day, exploit, critical) y lanzamientos (JDK, Spring, kernel).
 * - Si existe la variable PREVIOUS_NEWS_URL, mezcla con el news.json ya publicado
 *   para conservar el histórico de los últimos `keepDays` días.
 */
import { readFile, writeFile, mkdir } from 'node:fs/promises';
import { createHash } from 'node:crypto';
import { dirname, resolve } from 'node:path';
import { fileURLToPath } from 'node:url';
import { XMLParser } from 'fast-xml-parser';
import { translateItems } from './translate.mjs';

const ROOT = resolve(dirname(fileURLToPath(import.meta.url)), '..');
const CONFIG_PATH = process.env.FEEDS_CONFIG ? resolve(process.env.FEEDS_CONFIG) : resolve(ROOT, 'feeds.json');
const OUTPUT_PATH = process.env.NEWS_OUTPUT ? resolve(process.env.NEWS_OUTPUT) : resolve(ROOT, 'public', 'news.json');
const USER_AGENT = 'Mozilla/5.0 (compatible; NoticiasTech/1.0; +https://github.com/)';
const CONCURRENCY = 6;
const SUMMARY_LEN = 280;
const CONTENT_LEN = 6000;
const VALID_CATEGORIES = new Set(['java', 'linux', 'security', 'ia', 'auto']);

// ---------------------------------------------------------------- utilidades

const parser = new XMLParser({
  ignoreAttributes: false,
  attributeNamePrefix: '@_',
  textNodeName: '#text',
  // Las entidades se decodifican a mano (decodeEntities): algunos feeds grandes
  // superan el límite de expansión de entidades del parser.
  processEntities: false,
  trimValues: true,
  parseTagValue: false,
  isArray: (name) =>
    ['item', 'entry', 'link', 'enclosure', 'media:content', 'media:thumbnail', 'category'].includes(name),
});

const NAMED_ENTITIES = {
  amp: '&', lt: '<', gt: '>', quot: '"', apos: "'", nbsp: ' ', hellip: '…', mdash: '—', ndash: '–',
  lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', laquo: '«', raquo: '»', copy: '©', reg: '®',
  trade: '™', bull: '•', middot: '·', euro: '€', times: '×', deg: '°', shy: '',
};

function decodeEntities(str) {
  return str.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, code) => {
    if (code[0] === '#') {
      const n = code[1].toLowerCase() === 'x' ? parseInt(code.slice(2), 16) : parseInt(code.slice(1), 10);
      try { return String.fromCodePoint(n); } catch { return m; }
    }
    return NAMED_ENTITIES[code.toLowerCase()] ?? m;
  });
}

/** Devuelve el texto de un nodo del parser (string, {#text}, array...). */
function text(node) {
  if (node == null) return '';
  if (Array.isArray(node)) return text(node[0]);
  if (typeof node === 'object') return text(node['#text'] ?? '');
  return decodeEntities(String(node));
}

/** HTML -> array de párrafos de texto plano. */
function htmlToParagraphs(html) {
  if (!html) return [];
  let s = String(html)
    .replace(/<(script|style|noscript|iframe|svg|figure|form)[\s\S]*?<\/\1>/gi, ' ')
    .replace(/<!--[\s\S]*?-->/g, ' ')
    .replace(/<li[^>]*>/gi, '\n• ')
    .replace(/<(br|hr)\s*\/?>/gi, '\n')
    .replace(/<\/(td|th)>/gi, ' ')
    .replace(/<\/(p|div|li|h[1-6]|blockquote|pre|tr|section|article|ul|ol)>/gi, '\n\n')
    .replace(/<[^>]+>/g, '');
  s = decodeEntities(decodeEntities(s)); // algunos feeds vienen doblemente escapados
  return s
    .split(/\n\s*\n+/)
    .map((p) => p.replace(/[ \t\r\f\v\u00a0]+/g, ' ').replace(/\s*\n\s*(?!•)/g, ' ').replace(/\s*\n\s*/g, '\n').trim())
    .filter(Boolean)
    .filter((p) => !BOILERPLATE.some((re) => re.test(p)));
}

const BOILERPLATE = [
  /^the post .* appeared first on .*\.?$/i,
  /^(continue|keep) reading/i,
  /^read more\b/i,
  /^\[?…\]?$/,
  /^\(comments\)$/i,
  /^related posts?:?$/i,
];

function truncate(str, max) {
  if (str.length <= max) return str;
  const cut = str.slice(0, max);
  const i = cut.lastIndexOf(' ');
  return (i > max * 0.6 ? cut.slice(0, i) : cut).replace(/[\s,.;:–—-]+$/, '') + '…';
}

function cleanTitle(t) {
  return decodeEntities(decodeEntities(String(t).replace(/<[^>]+>/g, ''))).replace(/\s+/g, ' ').trim();
}

function normalizeUrl(u) {
  try {
    const url = new URL(u);
    url.hash = '';
    for (const k of [...url.searchParams.keys()]) {
      if (/^(utm_|fbclid|gclid|mc_|ref$|source$)/i.test(k)) url.searchParams.delete(k);
    }
    url.protocol = 'https:';
    url.hostname = url.hostname.replace(/^www\./, '');
    return url.toString().replace(/\/$/, '');
  } catch {
    return u;
  }
}

function safeHttpUrl(u) {
  if (!u) return null;
  try {
    const url = new URL(decodeEntities(String(u).trim()));
    return url.protocol === 'https:' || url.protocol === 'http:' ? url.toString() : null;
  } catch {
    return null;
  }
}

function parseDate(...candidates) {
  for (const c of candidates) {
    const s = text(c).trim();
    if (!s) continue;
    const d = new Date(s);
    if (!Number.isNaN(d.getTime())) return d;
  }
  return null;
}

const hash = (s) => createHash('sha1').update(s).digest('hex').slice(0, 16);

// ---------------------------------------------------------------- imágenes

const BAD_IMAGE = /(feedburner|feeds\.|pixel|gravatar|stats\.wp|\/emoji\/|1x1|spacer|blank\.gif|doubleclick)/i;

function pickImage(raw, rawHtml) {
  const candidates = [];
  for (const m of [].concat(raw['media:content'] ?? [])) {
    const type = m?.['@_type'] ?? '';
    const medium = m?.['@_medium'] ?? '';
    if (m?.['@_url'] && (medium === 'image' || type.startsWith('image') || /\.(jpe?g|png|webp|gif)(\?|$)/i.test(m['@_url']))) {
      candidates.push(m['@_url']);
    }
    if (m?.['media:thumbnail']) candidates.push(...[].concat(m['media:thumbnail']).map((t) => t?.['@_url']));
  }
  for (const t of [].concat(raw['media:thumbnail'] ?? [])) candidates.push(t?.['@_url']);
  for (const e of [].concat(raw.enclosure ?? [])) {
    if ((e?.['@_type'] ?? '').startsWith('image')) candidates.push(e['@_url']);
  }
  if (raw['media:group']) return pickImage(raw['media:group'], rawHtml);
  const img = /<img[^>]+src=["']([^"']+)["']/i.exec(rawHtml || '');
  if (img) candidates.push(decodeEntities(img[1]));

  for (const c of candidates) {
    const url = safeHttpUrl(c);
    if (url && !BAD_IMAGE.test(url)) return url.replace(/^http:/, 'https:');
  }
  return null;
}

// ---------------------------------------------------------------- marcas

const ALERT_RE = /\bCVE-\d{4}-\d{4,}\b|\bzero[- ]?days?\b|\b0-?days?\b|\bexploit(?:s|ed|ing|ation)?\b|\bcritical\b|\bd[ií]a cero\b|\bexplotad[ao]s?\b|\bexplotaci[oó]n activa\b|\bvulnerabilidad(?:es)? cr[ií]ticas?\b|\bfallo cr[ií]tico\b/i;

// Clasificación de noticias de medios generales (category: "auto").
// Se evalúan en este orden; si ninguna coincide, la noticia se descarta.
const AUTO_CATEGORIES = [
  ['security', /\b(ciberseguridad|ciberataques?|ciberdelincuen\w*|hacke(?:o|ado|ada|ar|r|rs)|ransomware|malware|phishing|smishing|troyanos?|spyware|botnets?|ddos|vulnerabilidad(?:es)?|exploits?|cve-\d{4}|brechas? de (?:datos|seguridad)|filtraci[oó]n de datos|d[ií]a cero|zero[- ]day|incibe|ccn-cert|infostealer|backdoor|puerta trasera|parche de seguridad)\b/i],
  ['linux', /\b(linux|ubuntu|debian|fedora|kernel|gnome|kde|plasma|arch linux|linux mint|opensuse|red hat|rhel|systemd|wayland|distro|distribuci[oó]n linux|torvalds|steamos)\b/i],
  ['java', /\b(java(?!script)|jdk|openjdk|jvm|spring boot|spring framework|graalvm|quarkus|jakarta ee|intellij|kotlin|maven|gradle)\b/i],
];

function classify(text) {
  for (const [cat, re] of AUTO_CATEGORIES) if (re.test(text)) return cat;
  return null;
}
// Artículos para aprender: tutoriales, guías, explicaciones (español e inglés)
const LEARN_RE = /\b(tutorial(?:es)?|gu[ií]as?|c[oó]mo (?:hacer|crear|usar|configurar|instalar|funciona|programar|empezar|proteger)|aprend(?:e|er|iendo)|introducci[oó]n|paso a paso|desde cero|qu[eé] es|explicad[oa]s?|explicaci[oó]n|buenas pr[aá]cticas|patr(?:[oó]n|ones) de dise[nñ]o|ejemplos? pr[aá]cticos?|curso|primeros pasos|trucos|consejos|entendiendo|todo lo que (?:debes|necesitas) saber|how to|how does|guide|explained|explainer|introduction|intro to|beginners?|learn(?:ing)?|deep[- ]dive|best practices|understanding|what is|tips|walkthrough|cheat ?sheet|step[- ]by[- ]step|from scratch|under the hood|lessons learned|eli5)\b/i;

// En IA también cuentan los prompts, las skills y los flujos de trabajo
const LEARN_IA_RE = /\b(prompts?|prompting|system prompt|plantillas?|skills?|agent skills|claude code|mcp|flujos? de trabajo|workflows?|casos de uso|use cases?|t[eé]cnicas?|techniques?|patterns?|patrones)\b/i;

function isLearn(title, summary = '', category = '') {
  if (LEARN_RE.test(title) || LEARN_RE.test(summary.slice(0, 200))) return true;
  return category === 'ia' && LEARN_IA_RE.test(title);
}

// Minutos de lectura del texto disponible; "+" si el texto se recortó
function readingTime(content) {
  const words = (content ?? []).join(' ').split(/\s+/).filter(Boolean).length;
  if (words < 180) return null;
  const chars = (content ?? []).reduce((n, p) => n + p.length, 0);
  return { min: Math.max(1, Math.round(words / 200)), more: chars >= CONTENT_LEN * 0.95 };
}

const CVE_RE = /\bCVE-\d{4}-\d{4,}\b/gi;
const PRERELEASE_RE = /(?:-|\s)(?:M\d+|RC\d+|rc\d+|SNAPSHOT|early[- ]access|preview|beta)\b/i;

const RELEASE_RULES = [
  {
    kind: 'jdk',
    patterns: [
      /\b(?:jdk|openjdk|java(?:\s?se)?)\s?\d{2}\b[^.!?]{0,60}?\b(?:released|is (?:now )?(?:available|here|out|ga)|now available|general availability|ga\b|arrives)/i,
      /\barrival of (?:java|jdk)\s?\d{2}\b/i,
      /\b(?:announcing|introducing|welcome)\s+(?:jdk|java)\s?\d{2}\b/i,
      /\b(?:jdk|java)\s?\d{2}\s+(?:release|ga)\b/i,
      /\b(?:jdk|openjdk|java)\s?\d{2}\b[^.!?]{0,40}?\b(?:ya (?:est[aá] )?disponible|ya est[aá] aqu[ií]|lanzad[oa]|publicad[oa]|llega)\b/i,
      /\b(?:llega|lanzamiento de|ya est[aá] aqu[ií]|disponible)\s+(?:el\s+)?(?:jdk|java)\s?\d{2}\b/i,
    ],
  },
  {
    kind: 'spring',
    patterns: [
      /\bspring\s+(?:boot|framework|security|cloud|data|ai|batch|integration|modulith|shell|session|kafka|amqp|graphql|authorization server)\b[^.!?]{0,40}?\b\d+\.\d+(?:\.\d+)?\b[^.!?]{0,40}?\b(?:available|released|ga|is out|ya disponible|disponible|lanzad[oa]|publicad[oa])\b/i,
    ],
  },
  {
    kind: 'kernel',
    patterns: [
      /\blinux(?:\s+kernel)?\s+\d\.\d{1,2}\b[^.!?]{0,40}?\b(?:released|is out|officially|now available|arrives|lands|is here)\b/i,
      /\btorvalds\b[^.!?]{0,30}?\b(?:releases?|lanza|publica)\b[^.!?]{0,30}?\blinux\s+\d\.\d{1,2}\b/i,
      /\blinux(?:\s+kernel)?\s+\d\.\d{1,2}\b[^.!?]{0,40}?\b(?:ya (?:est[aá] )?disponible|ya est[aá] aqu[ií]|lanzad[oa]|publicad[oa]|llega)\b/i,
      /\b(?:llega|lanzado|lanzamiento de|ya est[aá] aqu[ií]|disponible)\s+(?:el\s+)?(?:kernel\s+)?linux\s+\d\.\d{1,2}\b/i,
    ],
  },
];

function detectRelease(feed, title, summary) {
  // kernel.org: solo las versiones mainline estables (p. ej. "6.13: mainline")
  if (feed.id === 'kernel') return /^\d+\.\d+:\s*mainline/i.test(title) ? 'kernel' : null;
  if (PRERELEASE_RE.test(title)) return null;
  const hay = `${title}. ${summary}`;
  for (const rule of RELEASE_RULES) {
    if (rule.patterns.some((re) => re.test(title) || re.test(hay.slice(0, 400)))) return rule.kind;
  }
  return null;
}

// ---------------------------------------------------------------- parseo

function extractEntries(doc) {
  if (doc.rss?.channel) return { kind: 'rss', entries: [].concat(doc.rss.channel.item ?? []) };
  if (doc['rdf:RDF']) return { kind: 'rss', entries: [].concat(doc['rdf:RDF'].item ?? []) };
  if (doc.feed) return { kind: 'atom', entries: [].concat(doc.feed.entry ?? []) };
  throw new Error('Formato de feed no reconocido');
}

function atomLink(links) {
  const arr = [].concat(links ?? []);
  const alt = arr.find((l) => typeof l === 'object' && (!l['@_rel'] || l['@_rel'] === 'alternate'));
  return alt?.['@_href'] ?? (typeof arr[0] === 'string' ? arr[0] : arr[0]?.['@_href']);
}

function normalizeEntry(raw, kind, feed) {
  const title = cleanTitle(text(raw.title));
  let link;
  if (kind === 'atom') {
    link = atomLink(raw.link);
  } else {
    link = text(raw.link) || atomLink(raw.link) || raw.guid?.['@_isPermaLink'] !== 'false' && text(raw.guid);
  }
  link = safeHttpUrl(link);
  if (!title || !link) return null;

  const rawContent = text(raw['content:encoded']) || text(raw.content);
  const rawSummary = text(raw.description) || text(raw.summary) || text(raw['media:group']?.['media:description']); // YouTube: descripción del vídeo
  const rawHtml = rawContent || rawSummary;

  let paragraphs = htmlToParagraphs(rawContent || rawSummary);
  const summaryParas = rawSummary ? htmlToParagraphs(rawSummary) : paragraphs;
  const summarySource = (summaryParas.join(' ') || paragraphs.join(' ')).replace(/\s+/g, ' ');

  // limitar contenido para que news.json no crezca demasiado
  const content = [];
  let total = 0;
  for (const p of paragraphs) {
    if (total >= CONTENT_LEN) break;
    const chunk = truncate(p, CONTENT_LEN - total + 1);
    content.push(chunk);
    total += chunk.length;
  }

  const date = parseDate(raw.pubDate, raw['dc:date'], raw.published, raw.updated, raw.date);
  const summary = truncate(summarySource, SUMMARY_LEN);
  const url = normalizeUrl(link);
  const haystack = `${title} ${summarySource}`;
  const category = feed.category === 'auto' ? classify(`${title} ${summarySource.slice(0, 400)}`) : feed.category;
  if (!category) return null; // noticia de un medio general que no trata de Java, Linux o ciberseguridad

  const item = {
    id: hash(url),
    title,
    summary,
    content,
    url: link,
    source: feed.name,
    sourceId: feed.id,
    category,
    lang: feed.lang ?? 'en',
    date: date ? date.toISOString() : null,
    image: pickImage(raw, rawHtml),
    author: cleanTitle(text(raw['dc:creator']) || text(raw.author?.name) || text(raw.author)) || null,
  };

  if (category === 'security' && ALERT_RE.test(haystack)) {
    item.alert = true;
    const cves = [...new Set((haystack.match(CVE_RE) ?? []).map((c) => c.toUpperCase()))];
    if (cves.length) item.cves = cves.slice(0, 5);
  }
  const release = detectRelease(feed, title, summarySource);
  if (release) item.release = release;
  if (feed.learn || isLearn(title, summarySource, category)) item.learn = true;
  const rt = readingTime(content);
  if (rt) Object.assign(item, { readMin: rt.min, readMore: rt.more || undefined });
  return item;
}

// ---------------------------------------------------------------- Reddit (API oficial)
//
// Reddit bloquea las peticiones anónimas desde servidores como los de GitHub,
// así que se usa su API oficial con una app propia (gratis para uso personal):
// secretos REDDIT_CLIENT_ID y REDDIT_CLIENT_SECRET, y opcionalmente REDDIT_USERNAME.

const REDDIT_ENABLED = Boolean(process.env.REDDIT_CLIENT_ID && process.env.REDDIT_CLIENT_SECRET);
const REDDIT_UA = `github-actions:noticiastech:1.0 (by /u/${process.env.REDDIT_USERNAME || 'noticiastech'})`;
let redditToken;

function getRedditToken() {
  redditToken ??= (async () => {
    const auth = Buffer.from(`${process.env.REDDIT_CLIENT_ID}:${process.env.REDDIT_CLIENT_SECRET}`).toString('base64');
    const res = await fetch('https://www.reddit.com/api/v1/access_token', {
      method: 'POST',
      headers: { Authorization: `Basic ${auth}`, 'User-Agent': REDDIT_UA, 'Content-Type': 'application/x-www-form-urlencoded' },
      body: 'grant_type=client_credentials',
      signal: AbortSignal.timeout(15000),
    });
    if (!res.ok) throw new Error(`Reddit no ha dado acceso (HTTP ${res.status}). Revisa REDDIT_CLIENT_ID y REDDIT_CLIENT_SECRET`);
    const data = await res.json();
    if (!data.access_token) throw new Error(`Reddit no ha dado acceso: ${data.error ?? 'respuesta sin token'}`);
    return data.access_token;
  })();
  return redditToken;
}

// Markdown de Reddit → párrafos de texto plano
function markdownToParagraphs(md) {
  return (md ?? '')
    .replace(/```[\s\S]*?```/g, (m) => m.replace(/```\w*/g, '').trim())
    .replace(/\n[ \t]*(?:[-*+]|\d+[.)])[ \t]+/g, (m) => `\n\n${m.trim()} `) // cada punto de una lista, en su línea
    .split(/\n\s*\n/)
    .map((p) => p
      .replace(/!\[[^\]]*\]\([^)]*\)/g, '')
      .replace(/\[([^\]]+)\]\([^)]*\)/g, '$1')
      .replace(/^#{1,6}\s*/gm, '')
      .replace(/^>\s?/gm, '')
      .replace(/^\s*[-*+]\s+/gm, '• ')
      .replace(/(\*\*|__|~~)(.+?)\1/g, '$2')
      .replace(/`([^`]+)`/g, '$1')
      .replace(/&nbsp;|&#x200B;/g, ' ')
      .replace(/[ \t]+/g, ' ')
      .replace(/\s*\n\s*/g, ' ')
      .trim())
    .filter((p) => p && !/^(?:edit|update|editado)\s*:?\s*$/i.test(p));
}

async function processReddit(feed, settings) {
  const token = await getRedditToken();
  const sub = encodeURIComponent(feed.subreddit);
  const period = feed.period ?? 'day';
  const res = await fetch(`https://oauth.reddit.com/r/${sub}/top?t=${period}&limit=50&raw_json=1`, {
    headers: { Authorization: `Bearer ${token}`, 'User-Agent': REDDIT_UA },
    signal: AbortSignal.timeout(settings.timeoutMs),
  });
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const data = await res.json();
  const posts = (data?.data?.children ?? []).map((c) => c.data).filter(Boolean);
  const minScore = feed.minScore ?? 10;
  const items = [];
  for (const p of posts) {
    if (p.stickied || p.over_18 || p.removed_by_category || p.score < minScore) continue;
    const title = cleanTitle(p.title);
    const url = safeHttpUrl(`https://www.reddit.com${p.permalink}`);
    if (!title || !url) continue;

    const content = [];
    let total = 0;
    for (const para of markdownToParagraphs(p.selftext)) {
      if (total >= CONTENT_LEN) break;
      const chunk = truncate(para, CONTENT_LEN - total + 1);
      content.push(chunk);
      total += chunk.length;
    }
    const external = !p.is_self ? safeHttpUrl(p.url_overridden_by_dest || p.url) : null;
    const externalLink = external && !/^https:\/\/(?:www\.|old\.|i\.|v\.)?redd(?:it\.com|\.it)\//.test(external) ? external : null;
    const summaryText = content.join(' ') || (externalLink ? `Enlace a ${new URL(externalLink).hostname.replace(/^www\./, '')}` : '');

    const category = feed.category === 'auto' ? classify(`${title} ${summaryText.slice(0, 400)}`) : feed.category;
    if (!category) continue;

    let image = null;
    const prev = p.preview?.images?.[0];
    const res2 = prev?.resolutions?.filter((r) => r.width >= 320)?.[0] ?? prev?.source;
    if (res2?.url) image = safeHttpUrl(res2.url);
    if (!image && /^https:\/\//.test(p.thumbnail ?? '')) image = safeHttpUrl(p.thumbnail);

    const item = {
      id: hash(normalizeUrl(url)),
      title,
      summary: truncate(summaryText.replace(/\s+/g, ' '), SUMMARY_LEN),
      content,
      url,
      source: feed.name,
      sourceId: feed.id,
      category,
      lang: feed.lang ?? 'en',
      date: new Date(p.created_utc * 1000).toISOString(),
      image,
      imageChecked: true,
      author: p.author && p.author !== '[deleted]' ? `u/${p.author}` : null,
      kind: 'discussion',
      score: p.score,
      comments: p.num_comments,
    };
    if (externalLink) item.link = externalLink;
    if (p.link_flair_text) item.flair = truncate(cleanTitle(p.link_flair_text), 30);
    if (category === 'security' && ALERT_RE.test(`${title} ${summaryText}`)) item.alert = true;
    if (feed.learn || isLearn(title, summaryText, category)) item.learn = true;
    const rt = readingTime(content);
    if (rt) Object.assign(item, { readMin: rt.min, readMore: rt.more || undefined });
    items.push(item);
    if (items.length >= (feed.maxItems ?? 8)) break;
  }
  return items;
}

// ---------------------------------------------------------------- red

async function fetchText(url, timeoutMs, attempts = 2) {
  let lastErr;
  for (let i = 0; i < attempts; i++) {
    try {
      const res = await fetch(url, {
        headers: {
          'User-Agent': USER_AGENT,
          Accept: 'application/rss+xml, application/atom+xml, application/xml;q=0.9, text/xml;q=0.8, */*;q=0.5',
        },
        redirect: 'follow',
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      return await res.text();
    } catch (err) {
      lastErr = err;
      if (i < attempts - 1) await new Promise((r) => setTimeout(r, 1500));
    }
  }
  throw lastErr;
}

async function processFeed(feed, settings) {
  if (feed.type === 'reddit') return processReddit(feed, settings);
  const xml = await fetchText(feed.url, settings.timeoutMs);
  const doc = parser.parse(xml);
  const { kind, entries } = extractEntries(doc);
  const max = feed.maxItems ?? 25;
  // En los medios generales se revisan más entradas, porque solo se queda una parte
  return entries
    .slice(0, feed.category === 'auto' || feed.onlyLearn ? 100 : max)
    .map((e) => {
      try { return normalizeEntry(e, kind, feed); } catch { return null; }
    })
    .filter(Boolean)
    .filter((i) => !feed.onlyReleases || i.release) // p. ej. kernel.org: solo versiones principales
    .filter((i) => !feed.onlyLearn || i.learn) // p. ej. medios de IA: solo guías, prompts y trucos
    .slice(0, max);
}

async function mapLimit(items, limit, fn) {
  const results = new Array(items.length);
  let next = 0;
  const workers = Array.from({ length: Math.min(limit, items.length) }, async () => {
    while (next < items.length) {
      const i = next++;
      results[i] = await fn(items[i], i);
    }
  });
  await Promise.all(workers);
  return results;
}

// ---------------------------------------------------------------- fotos de portada

const OG_RE = [
  /<meta[^>]+(?:property|name)=["'](?:og:image(?::secure_url)?|twitter:image(?::src)?)["'][^>]*content=["']([^"']+)["']/i,
  /<meta[^>]+content=["']([^"']+)["'][^>]*(?:property|name)=["'](?:og:image(?::secure_url)?|twitter:image(?::src)?)["']/i,
];

/** Busca la imagen de portada (og:image) en la web de cada noticia que no trae foto en el feed. */
async function findCoverImages(items, { max = 150, timeoutMs = 8000 } = {}) {
  const pending = items.filter((i) => !i.image && !i.imageChecked).slice(0, max);
  let found = 0;
  await mapLimit(pending, 8, async (item) => {
    item.imageChecked = true;
    try {
      const res = await fetch(item.url, {
        headers: { 'User-Agent': USER_AGENT, Accept: 'text/html,application/xhtml+xml' },
        redirect: 'follow',
        signal: AbortSignal.timeout(timeoutMs),
      });
      if (!res.ok || !(res.headers.get('content-type') ?? '').includes('html')) return;
      const html = (await res.text()).slice(0, 300_000);
      for (const re of OG_RE) {
        const m = re.exec(html);
        if (!m) continue;
        const abs = safeHttpUrl(new URL(decodeEntities(m[1]), res.url).toString());
        if (abs && !BAD_IMAGE.test(abs)) {
          item.image = abs.replace(/^http:/, 'https:');
          found++;
        }
        break;
      }
    } catch { /* sin foto, no pasa nada */ }
  });
  if (pending.length) console.log(`🖼  Fotos de portada: ${found} de ${pending.length} noticias sin imagen`);
}

async function loadPrevious() {
  const sources = [];
  if (process.env.PREVIOUS_NEWS_URL) sources.push(['url', process.env.PREVIOUS_NEWS_URL]);
  sources.push(['file', OUTPUT_PATH]);
  for (const [type, where] of sources) {
    try {
      const raw = type === 'url' ? await fetchText(where, 15000, 1) : await readFile(where, 'utf8');
      const data = JSON.parse(raw);
      if (Array.isArray(data.items)) {
        console.log(`↺ Histórico cargado desde ${type === 'url' ? where : 'news.json local'} (${data.items.length} noticias)`);
        return data.items;
      }
    } catch {
      /* sin histórico, no pasa nada */
    }
  }
  return [];
}

// ---------------------------------------------------------------- main

async function main() {
  const config = JSON.parse(await readFile(CONFIG_PATH, 'utf8'));
  const settings = { keepDays: 14, maxItemsTotal: 600, timeoutMs: 15000, ...(config.settings ?? {}) };
  const translating = Boolean(process.env.ANTHROPIC_API_KEY);
  let redditSkipped = 0;
  const feeds = (config.feeds ?? []).filter((f) => {
    if (f.type === 'reddit' && !REDDIT_ENABLED) { redditSkipped++; return false; }
    if (!translating && (f.lang ?? 'en') !== 'es' && !f.always) return false; // fuentes en inglés: solo con traducción
    const ok = f.id && f.name && (f.url || (f.type === 'reddit' && f.subreddit)) && VALID_CATEGORIES.has(f.category) && f.enabled !== false;
    if (!ok && f.enabled !== false) console.warn(`⚠︎ Feed ignorado (config incompleta): ${JSON.stringify(f)}`);
    return ok;
  });

  if (redditSkipped) console.log(`ⓘ Reddit desactivado (${redditSkipped} subreddits): faltan los secretos REDDIT_CLIENT_ID y REDDIT_CLIENT_SECRET.`);

  const now = new Date();
  const status = [];
  const fresh = [];

  await mapLimit(feeds, CONCURRENCY, async (feed) => {
    const t0 = Date.now();
    try {
      const items = await processFeed(feed, settings);
      fresh.push(...items);
      status.push({ id: feed.id, name: feed.name, category: feed.category, ok: true, count: items.length });
      console.log(`✓ ${feed.name.padEnd(22)} ${String(items.length).padStart(3)} noticias  (${Date.now() - t0} ms)`);
    } catch (err) {
      status.push({ id: feed.id, name: feed.name, category: feed.category, ok: false, count: 0, error: String(err.message ?? err) });
      console.warn(`✗ ${feed.name.padEnd(22)} ERROR: ${err.message ?? err}`);
    }
  });

  const previous = await loadPrevious();
  const feedById = new Map(feeds.map((f) => [f.id, f]));
  const prevById = new Map(previous.map((p) => [p.id, p]));

  // Fechas: si falta o está en el futuro, usar la anterior conocida o "ahora"
  for (const item of fresh) {
    const prev = prevById.get(item.id);
    // Reutiliza la traducción ya hecha en ejecuciones anteriores
    if (prev?.translated) {
      Object.assign(item, {
        title: prev.title, summary: prev.summary, content: prev.content,
        originalTitle: prev.originalTitle, translated: true,
      });
    }
    if (!item.image && prev?.image) item.image = prev.image;
    if (prev?.imageChecked) item.imageChecked = true;
    const prevDate = prev?.date;
    const d = item.date ? new Date(item.date) : null;
    if (!d || d > now) item.date = prevDate ?? now.toISOString();
  }

  // Mezclar: lo nuevo primero (gana), luego el histórico de feeds que siguen configurados
  const merged = [
    ...fresh,
    ...previous.filter((p) => feedById.has(p.sourceId)).map((p) => {
      const feed = feedById.get(p.sourceId);
      const out = { ...p, source: feed.name, category: feed.category === 'auto' ? p.category : feed.category, lang: p.lang ?? feed.lang ?? 'en' };
      if (out.learn === undefined && (feed.learn || isLearn(out.originalTitle ?? out.title, out.summary ?? '', out.category))) out.learn = true;
      if (out.readMin === undefined) {
        const rt = readingTime(out.content);
        if (rt) Object.assign(out, { readMin: rt.min, readMore: rt.more || undefined });
      }
      return out;
    }),
  ];

  const cutoff = now.getTime() - settings.keepDays * 86400_000;
  const seenUrl = new Set();
  const seenTitle = new Set();
  const items = [];
  for (const item of merged.sort((a, b) => new Date(b.date) - new Date(a.date))) {
    if (new Date(item.date).getTime() < cutoff) continue;
    const urlKey = normalizeUrl(item.url);
    const titleKey = `${item.category}:${item.title.toLowerCase().replace(/[^\p{L}\p{N}]+/gu, '')}`;
    if (seenUrl.has(urlKey) || seenTitle.has(titleKey) || seenUrl.has(item.id)) continue;
    seenUrl.add(urlKey);
    seenUrl.add(item.id);
    seenTitle.add(titleKey);
    items.push(item);
    if (items.length >= settings.maxItemsTotal) break;
  }

  if (items.length === 0) {
    console.error('✗ No se obtuvo ninguna noticia. No se sobrescribe news.json.');
    process.exit(1);
  }

  await findCoverImages(items);
  await translateItems(items);

  status.sort((a, b) => feeds.findIndex((f) => f.id === a.id) - feeds.findIndex((f) => f.id === b.id));
  const output = { generatedAt: now.toISOString(), count: items.length, sources: status, items };
  await mkdir(dirname(OUTPUT_PATH), { recursive: true });
  await writeFile(OUTPUT_PATH, JSON.stringify(output));

  const ok = status.filter((s) => s.ok).length;
  const alerts = items.filter((i) => i.alert).length;
  const releases = items.filter((i) => i.release).length;
  const es = items.filter((i) => i.lang === 'es' || i.translated).length;
  const learn = items.filter((i) => i.learn).length;
  const talks = items.filter((i) => i.kind === 'discussion').length;
  console.log(`\n→ news.json: ${items.length} noticias (${es} en español) · ${ok}/${status.length} fuentes OK · ${alerts} alertas · ${releases} lanzamientos · ${learn} para aprender · ${talks} de Reddit`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
