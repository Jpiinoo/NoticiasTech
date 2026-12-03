/* Tech News — app (sin dependencias). Todo el texto se inserta con textContent. */
'use strict';

(() => {
  // ------------------------------------------------------------ constantes

  const TABS = {
    today:    { label: 'Hoy' },
    java:     { label: 'Java' },
    linux:    { label: 'Linux' },
    security: { label: 'Ciberseguridad' },
    ia:       { label: 'IA' },
    saved:    { label: 'Guardados' },
  };
  const CAT_LABEL = { java: 'Java', linux: 'Linux', security: 'Ciberseguridad', ia: 'IA' };

  // Guías fijas de la pestaña IA (enlaces comprobados)
  const GUIDES = [
    { title: 'Guía de ingeniería de prompts', desc: 'Técnicas de prompting explicadas paso a paso, con ejemplos.', url: 'https://www.promptingguide.ai/es', lang: 'es' },
    { title: 'Learn Prompting', desc: 'Curso gratuito de prompts, desde lo básico hasta agentes.', url: 'https://learnprompting.org/es/docs/introduction', lang: 'es' },
    { title: 'Cómo escribir prompts para Claude', desc: 'La guía oficial de Anthropic: claridad, ejemplos, XML, razonamiento.', url: 'https://platform.claude.com/docs/en/build-with-claude/prompt-engineering/overview', lang: 'en' },
    { title: 'Tutorial interactivo de prompts', desc: 'Curso práctico de Anthropic en 9 capítulos, con ejercicios.', url: 'https://github.com/anthropics/prompt-eng-interactive-tutorial', lang: 'en' },
    { title: 'Agent Skills: qué son y cómo crearlas', desc: 'Documentación oficial de las skills de Claude.', url: 'https://platform.claude.com/docs/en/agents-and-tools/agent-skills/overview', lang: 'en' },
    { title: 'Skills oficiales de Anthropic', desc: 'Repositorio con skills de ejemplo listas para leer y copiar.', url: 'https://github.com/anthropics/skills', lang: 'en' },
    { title: 'Claude Code', desc: 'Documentación del asistente de programación de Claude.', url: 'https://code.claude.com/docs/en/overview', lang: 'en' },
    { title: 'Claude Cookbooks', desc: 'Recetas de código para casos reales: RAG, agentes, herramientas…', url: 'https://github.com/anthropics/claude-cookbooks', lang: 'en' },
    { title: 'Claude Academy', desc: 'Cursos gratuitos de Anthropic para aprender a usar Claude.', url: 'https://academy.claude.com/', lang: 'en' },
    { title: 'Blog de ingeniería de Anthropic', desc: 'Artículos técnicos sobre agentes, contexto y herramientas.', url: 'https://www.anthropic.com/engineering', lang: 'en' },
  ];
  const GUIDES_PREVIEW = 4;
  const RELEASE_LABEL = { jdk: 'JDK', spring: 'Spring', kernel: 'Kernel' };
  const KEYS = { read: 'tn.read.v1', saved: 'tn.saved.v1', tab: 'tn.tab.v1' };
  const PAGE = 60;
  const READ_TTL_DAYS = 45;
  const AUTO_REFRESH_MS = 10 * 60 * 1000;
  const HIGHLIGHT_DAYS = 4;

  // Iconos de línea (Lucide, licencia ISC)
  const ICONS = {
    newspaper: '<path d="M4 22h16a2 2 0 0 0 2-2V4a2 2 0 0 0-2-2H8a2 2 0 0 0-2 2v16a2 2 0 0 1-2 2Zm0 0a2 2 0 0 1-2-2v-9c0-1.1.9-2 2-2h2"/><path d="M18 14h-8"/><path d="M15 18h-5"/><path d="M10 6h8v4h-8V6Z"/>',
    coffee: '<path d="M10 2v2"/><path d="M14 2v2"/><path d="M16 8a1 1 0 0 1 1 1v8a4 4 0 0 1-4 4H7a4 4 0 0 1-4-4V9a1 1 0 0 1 1-1h14a4 4 0 1 1 0 8h-1"/><path d="M6 2v2"/>',
    terminal: '<path d="m4 17 6-6-6-6"/><path d="M12 19h8"/>',
    shield: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/>',
    shieldalert: '<path d="M20 13c0 5-3.5 7.5-7.66 8.95a1 1 0 0 1-.67-.01C7.5 20.5 4 18 4 13V6a1 1 0 0 1 1-1c2 0 4.5-1.2 6.24-2.72a1.17 1.17 0 0 1 1.52 0C14.51 3.81 17 5 19 5a1 1 0 0 1 1 1z"/><path d="M12 8v4"/><path d="M12 16h.01"/>',
    sparkles: '<path d="M11.017 2.814a1 1 0 0 1 1.966 0l1.051 5.558a2 2 0 0 0 1.594 1.594l5.558 1.051a1 1 0 0 1 0 1.966l-5.558 1.051a2 2 0 0 0-1.594 1.594l-1.051 5.558a1 1 0 0 1-1.966 0l-1.051-5.558a2 2 0 0 0-1.594-1.594l-5.558-1.051a1 1 0 0 1 0-1.966l5.558-1.051a2 2 0 0 0 1.594-1.594z"/><path d="M20 2v4"/><path d="M22 4h-4"/><circle cx="4" cy="20" r="2"/>',
    bookmark: '<path d="m19 21-7-4-7 4V5a2 2 0 0 1 2-2h10a2 2 0 0 1 2 2v16z"/>',
    search: '<circle cx="11" cy="11" r="8"/><path d="m21 21-4.3-4.3"/>',
    xcircle: '<circle cx="12" cy="12" r="10"/><path d="m15 9-6 6"/><path d="m9 9 6 6"/>',
    chevleft: '<path d="m15 18-6-6 6-6"/>',
    chevdown: '<path d="m6 9 6 6 6-6"/>',
    share: '<path d="M12 2v13"/><path d="m16 6-4-4-4 4"/><path d="M4 12v8a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-8"/>',
    arrowupright: '<path d="M7 7h10v10"/><path d="M7 17 17 7"/>',
    filter: '<path d="M3 6h18"/><path d="M7 12h10"/><path d="M10 18h4"/>',
    checkcheck: '<path d="M18 6 7 17l-5-5"/><path d="m22 10-7.5 7.5L13 16"/>',
    refresh: '<path d="M21 12a9 9 0 1 1-9-9c2.52 0 4.93 1 6.74 2.74L21 8"/><path d="M21 3v5h-5"/>',
    rocket: '<path d="M4.5 16.5c-1.5 1.26-2 5-2 5s3.74-.5 5-2c.71-.84.7-2.13-.09-2.91a2.18 2.18 0 0 0-2.91-.09z"/><path d="m12 15-3-3a22 22 0 0 1 2-3.95A12.88 12.88 0 0 1 22 2c0 2.72-.78 7.5-6 11a22.35 22.35 0 0 1-4 2z"/><path d="M9 12H4s.55-3.03 2-4c1.62-1.08 5 0 5 0"/><path d="M12 15v5s3.03-.55 4-2c1.08-1.62 0-5 0-5"/>',
    inbox: '<path d="M22 12h-6l-2 3h-4l-2-3H2"/><path d="M5.45 5.11 2 12v6a2 2 0 0 0 2 2h16a2 2 0 0 0 2-2v-6l-3.45-6.89A2 2 0 0 0 16.76 4H7.24a2 2 0 0 0-1.79 1.11z"/>',
    wifioff: '<path d="M12 20h.01"/><path d="M8.5 16.43a5 5 0 0 1 7 0"/><path d="M2 8.82a15 15 0 0 1 4.17-2.65"/><path d="M10.66 5c4.01-.36 8.14.9 11.34 3.76"/><path d="M16.85 11.25a10 10 0 0 1 2.22 1.68"/><path d="M5 13a10 10 0 0 1 5.24-2.76"/><path d="m2 2 20 20"/>',
  };

  // ------------------------------------------------------------ utilidades

  const $ = (id) => document.getElementById(id);
  const svgNS = 'http://www.w3.org/2000/svg';
  const iconTpl = document.createElement('template');

  function icon(name) {
    iconTpl.innerHTML = `<svg class="i" viewBox="0 0 24 24" aria-hidden="true">${ICONS[name] ?? ''}</svg>`; // markup estático propio
    return iconTpl.content.firstElementChild.cloneNode(true);
  }

  function el(tag, props = {}, ...children) {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props)) {
      if (v == null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k === 'dataset') Object.assign(node.dataset, v);
      else node.setAttribute(k, v === true ? '' : v);
    }
    for (const c of children.flat()) if (c != null && c !== false) node.append(c);
    return node;
  }

  const store = {
    get(k, d) { try { return JSON.parse(localStorage.getItem(k)) ?? d; } catch { return d; } },
    set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch { /* cuota llena o modo privado */ } },
  };

  const safeUrl = (u, httpsOnly = false) => {
    // Las imágenes también pueden venir incrustadas (data:image/…), p. ej. en la vista previa
    if (httpsOnly && typeof u === 'string' && /^data:image\/(png|jpe?g|webp|gif|svg\+xml)[;,]/i.test(u)) return u;
    try {
      const url = new URL(u);
      if (url.protocol === 'https:' || (!httpsOnly && url.protocol === 'http:')) return url.href;
    } catch { /* noop */ }
    return null;
  };

  const norm = (s) => (s || '').toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');

  const rtf = new Intl.RelativeTimeFormat('es', { numeric: 'auto', style: 'short' });
  const fmtShort = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'short' });
  const fmtLong = new Intl.DateTimeFormat('es', { weekday: 'long', day: 'numeric', month: 'long' });
  const fmtFull = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long', year: 'numeric', hour: '2-digit', minute: '2-digit' });
  const fmtWeekday = new Intl.DateTimeFormat('es', { weekday: 'long' });
  const fmtDayMonth = new Intl.DateTimeFormat('es', { day: 'numeric', month: 'long' });
  const cap = (s) => s.charAt(0).toUpperCase() + s.slice(1);

  function ago(iso) {
    const d = new Date(iso);
    const s = (Date.now() - d.getTime()) / 1000;
    if (s < 60) return 'ahora';
    if (s < 3600) return rtf.format(-Math.floor(s / 60), 'minute');
    if (s < 86400) return rtf.format(-Math.floor(s / 3600), 'hour');
    if (s < 7 * 86400) return rtf.format(-Math.floor(s / 86400), 'day');
    return fmtShort.format(d);
  }

  function dayLabel(iso) {
    const d = new Date(iso);
    const start = (x) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
    const diff = Math.round((start(new Date()) - start(d)) / 86400000);
    if (diff <= 0) return 'Hoy';
    if (diff === 1) return 'Ayer';
    if (diff < 7) return cap(fmtWeekday.format(d));
    return cap(fmtDayMonth.format(d));
  }

  // ------------------------------------------------------------ estado

  const state = {
    items: [],
    byId: new Map(),
    sources: [],
    generatedAt: null,
    tab: TABS[store.get(KEYS.tab, 'today')] ? store.get(KEYS.tab, 'today') : 'today',
    filter: 'all',
    source: '',
    query: '',
    read: store.get(KEYS.read, {}),
    saved: store.get(KEYS.saved, []), // [{ item, savedAt }]
    scroll: {},
    visible: [],
    rendered: 0,
    loading: false,
    loaded: false,
    offline: false,
    lastFetch: 0,
    reader: null,
  };

  // Limpia lecturas antiguas
  (() => {
    const cutoff = Date.now() - READ_TTL_DAYS * 86400000;
    let changed = false;
    for (const [id, t] of Object.entries(state.read)) if (t < cutoff) { delete state.read[id]; changed = true; }
    if (changed) store.set(KEYS.read, state.read);
  })();

  const isSaved = (id) => state.saved.some((s) => s.item.id === id);
  const isRead = (id) => Boolean(state.read[id]);

  function markRead(ids) {
    const now = Date.now();
    for (const id of ids) state.read[id] = now;
    store.set(KEYS.read, state.read);
    for (const id of ids) {
      document.querySelectorAll(`.row[data-id="${CSS.escape(id)}"]`).forEach((c) => c.classList.add('read'));
    }
  }

  function toggleSave(item) {
    const i = state.saved.findIndex((s) => s.item.id === item.id);
    if (i >= 0) state.saved.splice(i, 1);
    else state.saved.unshift({ item, savedAt: Date.now() });
    store.set(KEYS.saved, state.saved);
    const on = i < 0;
    document.querySelectorAll(`.card-save[data-id="${CSS.escape(item.id)}"]`).forEach((b) => {
      b.classList.toggle('on', on);
      b.setAttribute('aria-label', on ? 'Quitar de guardados' : 'Guardar');
    });
    if (state.reader?.id === item.id) syncReaderSave();
    toast(on ? 'Guardada' : 'Eliminada de Guardados');
    if (state.tab === 'saved' && !on) render({ keepScroll: true });
    return on;
  }

  // ------------------------------------------------------------ datos

  async function loadNews({ silent = false } = {}) {
    if (state.loading) return;
    state.loading = true;
    const before = new Set(state.items.map((i) => i.id));
    try {
      const res = await fetch('news.json', { cache: 'no-cache' });
      if (!res.ok) throw new Error(`HTTP ${res.status}`);
      const data = await res.json();
      state.offline = res.headers.get('X-From-Cache') === '1';
      state.items = Array.isArray(data.items) ? data.items : [];
      state.byId = new Map(state.items.map((i) => [i.id, i]));
      state.sources = Array.isArray(data.sources) ? data.sources : [];
      state.generatedAt = data.generatedAt ?? null;
      state.demo = Boolean(data.demo);
      state.lastFetch = Date.now();
      state.loaded = true;
      const fresh = state.loaded && before.size ? state.items.filter((i) => !before.has(i.id)).length : 0;
      render({ keepScroll: silent || before.size > 0 });
      if (fresh > 0) toast(fresh === 1 ? '1 noticia nueva' : `${fresh} noticias nuevas`);
      else if (!silent && before.size) toast('Todo al día');
    } catch (err) {
      state.offline = true;
      if (!state.loaded) {
        state.loaded = true;
        render();
      } else {
        updateHeader();
        toast('Sin conexión');
      }
    } finally {
      state.loading = false;
    }
  }

  function baseItems() {
    if (state.tab === 'saved') return state.saved.map((s) => state.byId.get(s.item.id) ?? s.item);
    if (state.tab === 'today') return state.items;
    return state.items.filter((i) => i.category === state.tab);
  }

  function applyFilters(items) {
    const q = norm(state.query.trim());
    const terms = q ? q.split(/\s+/) : [];
    return items.filter((i) => {
      if (state.filter === 'unread' && isRead(i.id)) return false;
      if (state.filter === 'learn' && !i.learn) return false;
      if (state.filter === 'talk' && i.kind !== 'discussion') return false;
      if (state.source && i.sourceId !== state.source) return false;
      if (terms.length) {
        const hay = norm(`${i.title} ${i.originalTitle ?? ''} ${i.summary} ${i.source} ${(i.cves || []).join(' ')} ${i.release ? 'lanzamiento release' : ''} ${i.alert ? 'alerta' : ''} ${i.learn ? 'aprender tutorial guia' : ''} ${i.kind === 'discussion' ? 'reddit foro' : ''} ${i.flair ?? ''}`);
        return terms.every((t) => hay.includes(t));
      }
      return true;
    });
  }

  // ------------------------------------------------------------ render

  const list = $('list');

  function flagFor(item) {
    if (item.alert) {
      const txt = item.cves?.length ? item.cves[0] + (item.cves.length > 1 ? ` +${item.cves.length - 1}` : '') : 'Alerta';
      return el('span', { class: 'flag flag-alert', text: txt });
    }
    if (item.release) return el('span', { class: 'flag flag-release', text: `Nueva versión${RELEASE_LABEL[item.release] ? ' · ' + RELEASE_LABEL[item.release] : ''}` });
    return null;
  }

  const nf = new Intl.NumberFormat('es-ES', { notation: 'compact', maximumFractionDigits: 1 });

  function readLabel(item) {
    return item.readMin ? `${item.readMin}${item.readMore ? '+' : ''} min de lectura` : null;
  }

  function footFor(item) {
    const parts = [];
    if (item.kind === 'discussion') {
      parts.push(el('span', { class: 'score', text: `▲ ${nf.format(item.score ?? 0)}` }));
      parts.push(el('span', { text: `${nf.format(item.comments ?? 0)} comentarios` }));
      if (item.flair) parts.push(el('span', { class: 'flair', text: item.flair }));
    } else if (readLabel(item)) {
      parts.push(el('span', { text: readLabel(item) }));
    }
    if (item.learn) parts.push(el('span', { class: 'learn', text: 'Para aprender' }));
    if (!parts.length) return null;
    const foot = el('div', { class: 'row-foot' });
    parts.forEach((p, n) => { if (n) foot.append(el('span', { class: 'sep', text: '·' })); foot.append(p); });
    return foot;
  }

  function rowFor(item, featured = false) {
    const img = safeUrl(item.image, true);
    let thumb = null;
    if (img) {
      thumb = el('img', { class: featured ? 'hero' : 'thumb', src: img, alt: '', loading: 'lazy', decoding: 'async', referrerpolicy: 'no-referrer' });
      thumb.addEventListener('error', () => thumb.remove(), { once: true });
    }
    const showCat = state.tab === 'today' || state.tab === 'saved';
    const flag = flagFor(item);
    return el('article', {
      class: `row cat-${item.category}${featured ? ' featured' : ''}${isRead(item.id) ? ' read' : ''}`,
      dataset: { id: item.id }, tabindex: '0', 'aria-label': item.title,
    },
      featured ? thumb : null,
      el('div', { class: 'row-text' },
        el('div', { class: 'row-meta' },
          showCat ? el('span', { class: 'dot', title: CAT_LABEL[item.category] }) : null,
          el('span', { class: 'source', text: item.source }),
          item.lang !== 'es' && !item.translated ? el('span', { class: 'lang', text: 'EN', title: 'En inglés' }) : null,
          el('time', { datetime: item.date, text: ago(item.date) }),
        ),
        flag ? el('div', { class: 'row-flag' }, flag) : null,
        el('h2', { class: 'row-title', text: item.title }),
        item.summary ? el('p', { class: 'row-summary', text: item.summary }) : null,
        footFor(item),
      ),
      featured ? null : thumb,
    );
  }

  function badgesFor(item) {
    const wrap = el('div', { class: 'badges' });
    if (item.alert) {
      wrap.append(el('span', { class: 'flag flag-alert', text: item.cves?.length ? item.cves.join(' · ') : 'Alerta de seguridad' }));
    }
    if (item.release) {
      wrap.append(el('span', { class: 'flag flag-release', text: `Nueva versión${RELEASE_LABEL[item.release] ? ' · ' + RELEASE_LABEL[item.release] : ''}` }));
    }
    return wrap;
  }


  function skeleton() {
    const frag = el('section', { class: 'group skeleton', 'aria-hidden': 'true' });
    for (let n = 0; n < 5; n++) {
      const c = el('div', { class: 'row' });
      const widths = ['35%', '92%', '70%', '100%', '60%'];
      const heights = [12, 18, 18, 13, 13];
      widths.forEach((w, i) => {
        const b = el('div', { class: 'sk' });
        b.style.width = w;
        b.style.height = `${heights[i]}px`;
        c.append(b);
      });
      frag.append(c);
    }
    return frag;
  }

  function emptyState() {
    let ic = 'inbox', title = 'No hay noticias', text = 'Desliza hacia abajo para actualizar.';
    if (state.tab === 'saved' && !state.saved.length) {
      ic = 'bookmark'; title = 'Sin guardados'; text = 'Toca el marcador de una noticia para leerla más tarde.';
    } else if (state.query) {
      ic = 'search'; title = 'Sin resultados'; text = `No hay coincidencias para «${state.query.trim()}».`;
    } else if (state.filter === 'learn') {
      ic = 'inbox'; title = 'Nada para aprender aquí'; text = 'Aquí salen tutoriales, guías y explicaciones. Prueba en otra sección.';
    } else if (state.filter === 'talk') {
      ic = 'inbox'; title = 'Sin conversaciones'; text = 'Aquí salen los hilos de Reddit más votados.';
    } else if (state.filter === 'unread') {
      ic = 'checkcheck'; title = 'Todo leído'; text = 'Estás al día en esta sección.';
    } else if (state.offline && !state.items.length) {
      ic = 'wifioff'; title = 'Sin conexión'; text = 'Conéctate a internet para descargar las noticias.';
    }
    return el('div', { class: 'empty' },
      el('div', { class: 'empty-icon' }, icon(ic)),
      el('h3', { text: title }),
      el('p', { text }),
    );
  }

  let guidesOpen = false;

  function guidesBlock() {
    if (state.tab !== 'ia' || state.query || state.source || !['all', 'learn'].includes(state.filter)) return null;
    const wrap = el('div', { class: 'guides' });
    wrap.append(el('h2', { class: 'day-header', text: 'Guías para aprender' }));
    const group = el('section', { class: 'group' });
    const shown = guidesOpen ? GUIDES : GUIDES.slice(0, GUIDES_PREVIEW);
    for (const g of shown) {
      const href = safeUrl(g.url);
      if (!href) continue;
      group.append(el('a', { class: 'guide-row', href, target: '_blank', rel: 'noopener noreferrer' },
        el('div', { class: 'guide-text' },
          el('div', { class: 'guide-title' },
            el('span', { text: g.title }),
            g.lang !== 'es' ? el('span', { class: 'lang', text: 'EN', title: 'En inglés' }) : null,
          ),
          el('p', { class: 'guide-desc', text: g.desc }),
        ),
        icon('arrowupright'),
      ));
    }
    if (GUIDES.length > GUIDES_PREVIEW) {
      const more = el('button', { type: 'button', class: 'guide-more', text: guidesOpen ? 'Ver menos' : `Ver las ${GUIDES.length} guías` });
      more.addEventListener('click', () => { guidesOpen = !guidesOpen; render({ keepScroll: true }); });
      group.append(more);
    }
    wrap.append(group);
    return wrap;
  }

  function appendPage() {
    const slice = state.visible.slice(state.rendered, state.rendered + PAGE);
    if (!slice.length) return;
    const frag = document.createDocumentFragment();
    let lastLabel = list.dataset.lastLabel || '';
    // Si la página anterior terminó en el mismo día, se sigue llenando su grupo
    let group = list.lastElementChild?.classList.contains('group') ? list.lastElementChild : null;
    for (const item of slice) {
      if (state.tab !== 'saved') {
        let label = dayLabel(item.date);
        if (label === 'Hoy' && state.tab === 'today') label = 'Últimas noticias';
        if (label !== lastLabel) {
          frag.append(el('h2', { class: 'day-header', text: label }));
          lastLabel = label;
          group = null;
        }
      }
      let featured = false;
      if (!group) {
        group = el('section', { class: 'group' });
        frag.append(group);
        featured = Boolean(safeUrl(item.image, true)); // la primera noticia del día, en grande si tiene foto
      }
      group.append(rowFor(item, featured));
    }
    list.dataset.lastLabel = lastLabel;
    list.append(frag);
    state.rendered += slice.length;
  }

  function updateSourcePicker() {
    const select = $('sourceSelect');
    const base = baseItems();
    const counts = new Map();
    for (const i of base) counts.set(i.sourceId, (counts.get(i.sourceId) ?? 0) + 1);
    const names = new Map(base.map((i) => [i.sourceId, i.source]));
    const opts = [...names.entries()].sort((a, b) => a[1].localeCompare(b[1], 'es'));
    if (state.source && !names.has(state.source)) state.source = '';
    select.replaceChildren(
      el('option', { value: '', text: 'Todas las fuentes' }),
      ...opts.map(([id, name]) => el('option', { value: id, text: `${name} (${counts.get(id)})` })),
    );
    select.value = state.source;
    $('sourceLabel').textContent = state.source ? `Fuente: ${names.get(state.source)}` : '';
    $('activeFilter').hidden = !state.source;
    $('filterBtn').classList.toggle('on', Boolean(state.source));
  }

  function updateHeader() {
    const title = TABS[state.tab].label;
    $('largeTitle').textContent = title;
    $('navTitle').textContent = title;
    $('eyebrow').textContent = fmtLong.format(new Date());
    $('offlinePill').hidden = !state.offline;
    $('demoPill').hidden = !state.demo;
    document.title = state.tab === 'today' ? 'Tech News' : `${title} · Tech News`;
    document.documentElement.dataset.tab = state.tab;
    $('savedBtn').classList.toggle('on', state.tab === 'saved');
    $('savedBtn').setAttribute('aria-pressed', String(state.tab === 'saved'));
    for (const b of document.querySelectorAll('.tabbar button')) {
      if (b.dataset.tab === state.tab) b.setAttribute('aria-current', 'page');
      else b.removeAttribute('aria-current');
    }

    const footer = $('footer');
    footer.replaceChildren();
    if (state.generatedAt) {
      const ok = state.sources.filter((s) => s.ok).length;
      footer.append(el('div', { text: `Actualizado ${ago(state.generatedAt)} · ${ok} de ${state.sources.length} fuentes` }));
      const failed = state.sources.filter((s) => !s.ok).map((s) => s.name);
      if (failed.length) footer.append(el('div', { class: 'failed', text: `No disponibles: ${failed.join(', ')}` }));
    }
  }

  function render({ keepScroll = false } = {}) {
    updateHeader();
    updateSourcePicker();

    if (!state.loaded) {
      list.replaceChildren(skeleton());
      return;
    }

    state.visible = applyFilters(baseItems());
    if (state.tab !== 'saved') state.visible.sort((a, b) => new Date(b.date) - new Date(a.date));
    state.rendered = 0;
    list.dataset.lastLabel = '';
    list.replaceChildren();

    const n = state.visible.length;

    const guides = guidesBlock();
    if (guides) list.append(guides);
    if (!n) list.append(emptyState());
    else appendPage();

    if (!keepScroll) window.scrollTo(0, state.scroll[state.tab] ?? 0);
    onScroll();
  }

  // Scroll infinito
  new IntersectionObserver((entries) => {
    if (entries.some((e) => e.isIntersecting) && state.rendered < state.visible.length) appendPage();
  }, { rootMargin: '800px 0px' }).observe($('sentinel'));

  // ------------------------------------------------------------ navbar (large title)

  const navbar = $('navbar');
  const largeTitle = $('largeTitle');
  let ticking = false;

  function onScroll() {
    if (ticking) return;
    ticking = true;
    requestAnimationFrame(() => {
      ticking = false;
      const y = window.scrollY;
      const navBottom = navbar.getBoundingClientRect().bottom;
      const titleRect = largeTitle.getBoundingClientRect();
      navbar.classList.toggle('scrolled', y > 2);
      navbar.classList.toggle('collapsed', titleRect.bottom - 6 < navBottom);
      // Ligero "encogimiento" del título grande al subir
      const progress = Math.min(Math.max((navBottom - titleRect.top) / titleRect.height, 0), 1);
      largeTitle.style.transform = progress > 0 ? `scale(${1 - progress * 0.08})` : '';
      largeTitle.style.opacity = progress > 0 ? String(1 - progress * 0.9) : '';
    });
  }
  window.addEventListener('scroll', onScroll, { passive: true });

  // ------------------------------------------------------------ tabs

  function switchTab(tab) {
    if (!TABS[tab]) return;
    if (tab === state.tab) {
      window.scrollTo({ top: 0, behavior: matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth' });
      return;
    }
    state.scroll[state.tab] = window.scrollY;
    if (tab === 'saved' && state.tab !== 'saved') state.prevTab = state.tab;
    state.tab = tab;
    state.source = '';
    store.set(KEYS.tab, tab);
    render();
  }

  $('tabbar').addEventListener('click', (e) => {
    const b = e.target.closest('button[data-tab]');
    if (b) switchTab(b.dataset.tab);
  });

  // ------------------------------------------------------------ filtros y búsqueda

  const seg = $('segmented');
  seg.addEventListener('click', (e) => {
    const b = e.target.closest('button[data-filter]');
    if (!b || b.dataset.filter === state.filter) return;
    const buttons = [...seg.querySelectorAll('button')];
    buttons.forEach((x) => x.setAttribute('aria-checked', String(x === b)));
    seg.dataset.index = String(buttons.indexOf(b));
    seg.style.setProperty('--i', String(buttons.indexOf(b)));
    state.filter = b.dataset.filter;
    render({ keepScroll: true });
  });

  $('sourceSelect').addEventListener('change', (e) => {
    state.source = e.target.value;
    render({ keepScroll: true });
  });

  const search = $('search');
  const searchBox = $('searchBox');
  let searchTimer;
  search.addEventListener('input', () => {
    $('searchClear').hidden = !search.value;
    clearTimeout(searchTimer);
    searchTimer = setTimeout(() => {
      state.query = search.value;
      render({ keepScroll: true });
    }, 140);
  });
  search.addEventListener('focus', () => searchBox.classList.add('focused'));
  search.addEventListener('blur', () => { if (!search.value) searchBox.classList.remove('focused'); });
  search.addEventListener('keydown', (e) => { if (e.key === 'Enter') search.blur(); });
  $('searchClear').addEventListener('click', () => {
    search.value = '';
    search.dispatchEvent(new Event('input'));
    search.focus();
  });
  $('searchCancel').addEventListener('click', () => {
    search.value = '';
    $('searchClear').hidden = true;
    searchBox.classList.remove('focused');
    search.blur();
    if (state.query) { state.query = ''; render({ keepScroll: true }); }
  });

  // ------------------------------------------------------------ acciones navbar

  $('markAllBtn').addEventListener('click', () => {
    const ids = state.visible.filter((i) => !isRead(i.id)).map((i) => i.id);
    if (!ids.length) { toast('No hay nada por leer'); return; }
    markRead(ids);
    toast(ids.length === 1 ? '1 marcada como leída' : `${ids.length} marcadas como leídas`);
    if (state.filter === 'unread') render({ keepScroll: true });
  });
  $('refreshBtn').addEventListener('click', () => loadNews());
  $('savedBtn').addEventListener('click', () => switchTab(state.tab === 'saved' ? (state.prevTab ?? 'today') : 'saved'));

  // ------------------------------------------------------------ clicks en tarjetas

  function findItem(id) {
    return state.byId.get(id) ?? state.saved.find((s) => s.item.id === id)?.item;
  }

  function onCardActivate(e) {
    const saveBtn = e.target.closest('[data-action="save"]');
    if (saveBtn) {
      e.stopPropagation();
      const item = findItem(saveBtn.dataset.id);
      if (item) toggleSave(item);
      return;
    }
    const card = e.target.closest('[data-id]');
    if (!card) return;
    const item = findItem(card.dataset.id);
    if (item) openReader(item);
  }
  list.addEventListener('click', onCardActivate);
  $('clearSource').addEventListener('click', () => { state.source = ''; render({ keepScroll: true }); });
  for (const root of [list]) {
    root.addEventListener('keydown', (e) => {
      if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('[data-id]:not(button)')) {
        e.preventDefault();
        onCardActivate(e);
      }
    });
  }

  // ------------------------------------------------------------ lector

  const reader = $('reader');
  const scrim = $('scrim');
  let lastFocus = null;

  function syncReaderSave() {
    const on = isSaved(state.reader.id);
    const b = $('readerSave');
    b.classList.toggle('on', on);
    b.setAttribute('aria-label', on ? 'Quitar de guardados' : 'Guardar');
  }

  function openReader(item, { push = true } = {}) {
    state.reader = item;
    lastFocus = document.activeElement;

    reader.className = `reader cat-${item.category}`;
    $('readerBackLabel').textContent = TABS[state.tab].label;
    $('readerCat').textContent = (CAT_LABEL[item.category] ?? '').toUpperCase();
    $('readerSource').textContent = item.source;
    $('readerTitle').textContent = item.title;
    const meta = [fmtFull.format(new Date(item.date))];
    if (item.author) meta.push(item.author);
    if (item.kind === 'discussion') meta.push(`▲ ${nf.format(item.score ?? 0)} · ${nf.format(item.comments ?? 0)} comentarios`);
    else if (readLabel(item)) meta.push(readLabel(item));
    $('readerMeta').textContent = meta.join(' · ');
    $('readerBadges').replaceWith(Object.assign(badgesFor(item), { id: 'readerBadges' }));

    const hero = $('readerHero');
    const img = safeUrl(item.image, true);
    hero.hidden = !img;
    if (img) {
      hero.onerror = () => { hero.hidden = true; };
      hero.src = img;
    } else hero.removeAttribute('src');

    const paras = item.content?.length ? item.content : [item.summary].filter(Boolean);
    $('readerBody').replaceChildren(...paras.map((p) => el('p', { text: p })));

    const link = safeUrl(item.url);
    const a = $('readerLink');
    a.href = link ?? '#';
    const discussion = item.kind === 'discussion';
    const video = /^https:\/\/(?:www\.)?youtube\.com\//.test(item.url ?? '');
    $('readerLinkLabel').textContent = discussion ? 'Ver conversación en Reddit' : video ? 'Ver el vídeo en YouTube' : `Leer en ${item.source}`;
    const ext = discussion ? safeUrl(item.link) : null;
    const extA = $('readerExternal');
    extA.hidden = !ext;
    extA.href = ext ?? '#';
    if (ext) { try { $('readerExternalLabel').textContent = `Abrir ${new URL(ext).hostname.replace(/^www\./, '')}`; } catch { /* url ya validada */ } }
    $('readerNote').textContent = discussion
      ? `Publicación de ${item.source}${item.lang !== 'es' ? ' (en inglés)' : ''}. Lo interesante suele estar en los comentarios: ábrela en Reddit para leerlos.`
      : item.translated
      ? `Traducción automática del inglés. Título original: «${item.originalTitle}». El artículo completo está en la web original.`
      : 'Vista previa del feed. El artículo completo está en la web original.';
    syncReaderSave();

    $('readerScroll').scrollTop = 0;
    reader.setAttribute('aria-hidden', 'false');
    document.querySelectorAll('.navbar, .main, .tabbar').forEach((n) => n.setAttribute('inert', ''));
    document.documentElement.classList.add('reader-open');
    // forzar reflow para que la transición arranque desde fuera de pantalla
    void reader.offsetWidth;
    reader.classList.add('open');
    setTimeout(() => $('readerBack').focus({ preventScroll: true }), 60);

    if (!isRead(item.id)) markRead([item.id]);
    if (push) { try { history.pushState({ reader: item.id }, ''); } catch { /* marco sin historial */ } }
  }

  function closeReader() {
    if (!state.reader) return;
    state.reader = null;
    reader.classList.remove('open', 'dragging');
    scrim.classList.remove('dragging');
    reader.style.transform = '';
    scrim.style.opacity = '';
    reader.classList.add('closing');
    reader.setAttribute('aria-hidden', 'true');
    document.documentElement.classList.remove('reader-open');
    document.querySelectorAll('.navbar, .main, .tabbar').forEach((n) => n.removeAttribute('inert'));
    setTimeout(() => reader.classList.remove('closing'), 500);
    if (state.filter === 'unread') render({ keepScroll: true });
    lastFocus?.focus?.({ preventScroll: true });
  }

  function requestClose() {
    let viaHistory = false;
    try { viaHistory = Boolean(history.state?.reader); } catch { /* noop */ }
    if (viaHistory) history.back();
    else closeReader();
  }

  window.addEventListener('popstate', () => { if (state.reader) closeReader(); });
  $('readerBack').addEventListener('click', requestClose);
  document.addEventListener('keydown', (e) => { if (e.key === 'Escape' && state.reader) requestClose(); });
  $('readerSave').addEventListener('click', () => state.reader && toggleSave(state.reader));
  $('readerShare').addEventListener('click', async () => {
    const item = state.reader;
    if (!item) return;
    const url = safeUrl(item.url);
    try {
      if (navigator.share) await navigator.share({ title: item.title, url });
      else { await navigator.clipboard.writeText(url); toast('Enlace copiado'); }
    } catch { /* cancelado */ }
  });

  // Deslizar desde el borde izquierdo para volver (como en iOS)
  (() => {
    let startX = null, startY = 0, dx = 0, startT = 0, locked = null;
    reader.addEventListener('touchstart', (e) => {
      const t = e.touches[0];
      if (t.clientX > 28) return;
      startX = t.clientX; startY = t.clientY; dx = 0; startT = performance.now(); locked = null;
    }, { passive: true });
    reader.addEventListener('touchmove', (e) => {
      if (startX == null) return;
      const t = e.touches[0];
      const mx = t.clientX - startX, my = t.clientY - startY;
      if (locked == null && (Math.abs(mx) > 8 || Math.abs(my) > 8)) locked = Math.abs(mx) > Math.abs(my);
      if (!locked) return;
      dx = Math.max(0, mx);
      reader.classList.add('dragging');
      scrim.classList.add('dragging');
      reader.style.transform = `translate3d(${dx}px,0,0)`;
      scrim.style.opacity = String(1 - dx / window.innerWidth);
    }, { passive: true });
    reader.addEventListener('touchend', () => {
      if (startX == null) return;
      const v = dx / Math.max(1, performance.now() - startT);
      startX = null;
      reader.classList.remove('dragging');
      scrim.classList.remove('dragging');
      if (locked && (dx > window.innerWidth * 0.33 || v > 0.6)) {
        reader.style.transform = '';
        requestClose();
      } else {
        reader.style.transform = '';
        scrim.style.opacity = '';
      }
    });
  })();

  // ------------------------------------------------------------ desliza para actualizar

  (() => {
    const main = $('main');
    const ptr = $('ptr');
    const THRESHOLD = 72;
    let startY = null, dist = 0;

    const setPull = (d) => {
      main.style.transform = d ? `translate3d(0,${d}px,0)` : '';
      ptr.style.opacity = String(Math.min(d / THRESHOLD, 1));
      ptr.style.transform = `rotate(${d * 3}deg)`;
    };

    window.addEventListener('touchstart', (e) => {
      if (state.reader || state.loading || window.scrollY > 0 || e.touches.length > 1) return;
      if (e.target.closest('.tabbar, .navbar')) return;
      startY = e.touches[0].clientY;
      dist = 0;
      main.classList.remove('releasing');
    }, { passive: true });

    window.addEventListener('touchmove', (e) => {
      if (startY == null) return;
      const dy = e.touches[0].clientY - startY;
      if (dy <= 0 || window.scrollY > 0) { dist = 0; setPull(0); return; }
      dist = Math.min(130, dy * 0.5);
      setPull(dist);
    }, { passive: true });

    window.addEventListener('touchend', async () => {
      if (startY == null) return;
      startY = null;
      main.classList.add('releasing');
      if (dist >= THRESHOLD) {
        setPull(52);
        ptr.style.transform = '';
        ptr.classList.add('spinning');
        const t0 = performance.now();
        await loadNews();
        const wait = Math.max(0, 600 - (performance.now() - t0)); // que el spinner se vea
        setTimeout(() => {
          ptr.classList.remove('spinning');
          setPull(0);
        }, wait);
      } else {
        setPull(0);
      }
      dist = 0;
    });
  })();

  // ------------------------------------------------------------ toast

  let toastTimer;
  function toast(msg) {
    const t = $('toast');
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => t.classList.remove('show'), 2200);
  }

  // ------------------------------------------------------------ arranque

  // Iconos estáticos del HTML
  document.querySelectorAll('[data-icon]').forEach((n) => n.prepend(icon(n.dataset.icon)));

  // Habilita :active en iOS
  document.addEventListener('touchstart', () => {}, { passive: true });

  // Restaura el filtro segmentado
  seg.dataset.index = '0';

  try { history.replaceState(null, ''); } catch { /* noop */ }
  render();
  loadNews({ silent: true });

  document.addEventListener('visibilitychange', () => {
    if (document.visibilityState === 'visible' && Date.now() - state.lastFetch > AUTO_REFRESH_MS) {
      loadNews({ silent: true });
    }
  });
  window.addEventListener('online', () => loadNews({ silent: true }));
  window.addEventListener('offline', () => { state.offline = true; updateHeader(); });

  // Actualiza "hace X min" cada minuto sin re-renderizar todo
  setInterval(() => {
    document.querySelectorAll('.row-meta time').forEach((t) => { t.textContent = ago(t.getAttribute('datetime')); });
    updateHeader();
  }, 60000);

  if ('serviceWorker' in navigator) {
    // Si llega una versión nueva de la app, recarga una vez para mostrarla
    const hadController = Boolean(navigator.serviceWorker.controller);
    let reloaded = false;
    navigator.serviceWorker.addEventListener('controllerchange', () => {
      if (!hadController || reloaded || state.reader) return;
      reloaded = true;
      location.reload();
    });
    window.addEventListener('load', () => {
      navigator.serviceWorker.register('sw.js', { updateViaCache: 'none' })
        .then((reg) => {
          // Comprueba si hay versión nueva cada vez que vuelves a la app
          document.addEventListener('visibilitychange', () => { if (!document.hidden) reg.update().catch(() => {}); });
        })
        .catch(() => {});
    });
  }
})();
