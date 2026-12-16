#!/usr/bin/env node
/*
 * build-progetti.mjs — genera una pagina per ogni progetto: /portfolio/<slug>
 *
 * Legge:   contenuti.json (testi, tag, slug, nome, ordine)  +  index.html (i video di ogni slide)
 * Scrive:  portfolio/<slug>.html  per ogni progetto
 *          sitemap.xml            (aggiorna solo il blocco tra i marcatori "progetti")
 *
 * Uso:  node build-progetti.mjs
 * Non servono librerie esterne (solo Node 18+).
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SITE = 'https://www.valentinocastiglione.com';
const OUT_DIR = path.join(ROOT, 'portfolio');
const MARK = '<!-- generato da build-progetti.mjs: non modificare a mano, modifica contenuti.json -->';
const TYPE_TAGS = ['documentario', 'fiction', 'social-ad', 'music-video'];   // gruppo "Tipo"
const AUDIENCE_TAGS = ['b2b', 'b2c'];                                          // gruppo "Pubblico"

// anteprima: node build-progetti.mjs --anteprima <slug>  → crea anteprima/<slug>.html con immagini segnaposto
const PV = process.argv.includes('--anteprima');
const HREF = h => PV ? '#' : h;
const ph = (label, n) => {
  const hues = [210, 15, 160, 280, 40, 330, 190, 90];
  const h = hues[Math.abs(n) % hues.length];
  const svg = `<svg xmlns="http://www.w3.org/2000/svg" width="960" height="600"><defs><linearGradient id="g" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="hsl(${h},35%,22%)"/><stop offset="1" stop-color="hsl(${(h + 40) % 360},40%,8%)"/></linearGradient></defs><rect width="960" height="600" fill="url(#g)"/><text x="480" y="310" fill="rgba(255,255,255,.35)" font-family="sans-serif" font-size="30" text-anchor="middle">${String(label).replace(/[<>&"]/g, '')}</text></svg>`;
  return 'data:image/svg+xml;charset=utf-8,' + encodeURIComponent(svg);
};

// ───────────────────────── utilità ─────────────────────────
const read = f => fs.readFileSync(path.join(ROOT, f), 'utf8');
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const slugify = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const L = (v, lang) => (v && typeof v === 'object') ? (v[lang] ?? v.it ?? v.en ?? '') : (v ?? '');
const fixSpaces = s => String(s).replace(/(?<=[a-z]{2}[.!?])(?=[A-Z])/g, ' ');   // "show.We" -> "show. We"

function paragraphsHtml(text) {
  const t = fixSpaces(String(text || '')).replace(/\r/g, '').trim();
  if (!t) return '';
  return t.split(/\n{2,}/).map(p => `<p>${esc(p.trim()).replace(/\n/g, '<br>')}</p>`).join('');
}
function metaDescription(text, max = 158) {
  const flat = fixSpaces(String(text || '')).replace(/\s+/g, ' ').trim();
  if (flat.length <= max) return flat;
  const sentences = flat.split(/(?<=[.!?])\s+/);
  let out = '';
  for (const s of sentences) {
    if ((out + ' ' + s).trim().length > max) break;
    out = (out + ' ' + s).trim();
    if (out.length >= 110) break;
  }
  if (out.length >= 60) return out;
  const cut = flat.slice(0, max - 1);
  return cut.slice(0, cut.lastIndexOf(' ')) + '…';
}
const ytId = u => { const m = String(u || '').match(/(?:youtu\.be\/|[?&]v=|\/embed\/|\/shorts\/)([A-Za-z0-9_-]{11})/); return m ? m[1] : ''; };
const assetUrl = p => /^(https?:)?\/\//.test(p) || p.startsWith('/') ? p : '/' + p;

// ───────────────────────── dati ─────────────────────────
const data = JSON.parse(read('contenuti.json'));
const indexHtml = read('index.html');
const UI = data.ui || {};
const ui = (key, fallback) => (UI[key] && typeof UI[key] === 'object') ? UI[key] : { it: fallback, en: fallback };
const tagLabel = (id, lang) => {
  const k = 'tag_' + id.replace(/[^a-z0-9]+/gi, '_').toLowerCase();
  if (UI[k]) return L(UI[k], lang);
  return id.replace(/[-_]+/g, ' ').replace(/\b\w/g, c => c.toUpperCase());
};

// video di ogni slide, letti da index.html (la fonte resta la home)
const videosByTitle = new Map();
for (const m of indexHtml.matchAll(/<section class="slide[^"]*"[\s\S]*?<\/section>/g)) {
  const block = m[0];
  const t = block.match(/slide-title-chip">([^<]+)</);
  const v = block.match(/data-videos=(?:'([^']*)'|"([^"]*)")/);
  if (!t || !v) continue;
  try { videosByTitle.set(t[1].trim(), JSON.parse((v[1] ?? v[2]).replace(/&quot;/g, '"'))); } catch { /* ignora */ }
}

const projects = (data.progetti || []).map((p, i) => {
  const tags = Array.isArray(p.tag) ? p.tag.map(x => String(x).trim()).filter(Boolean) : [];
  const nome = p.nome || { it: p.titolo, en: p.titolo };
  return {
    i, titolo: p.titolo, slug: p.slug ? slugify(p.slug) : slugify(p.titolo),
    nome, anno: p.anno || '', cliente: p.cliente || '',
    desc: p.descrizione || { it: '', en: '' },
    tags, ordine: (p.ordine !== undefined && p.ordine !== null && p.ordine !== '' && !isNaN(Number(p.ordine))) ? Number(p.ordine) : null,
    galleria: Array.isArray(p.galleria) ? p.galleria : [],
    youtube: p.youtube || '', miniatura: p.miniatura || '',
    videos: videosByTitle.get(String(p.titolo).trim()) || []
  };
});
projects.sort((a, b) => {
  const ka = a.ordine ?? Infinity, kb = b.ordine ?? Infinity;
  if (ka !== kb) return ka < kb ? -1 : 1;
  const ya = parseInt(a.anno, 10) || 0, yb = parseInt(b.anno, 10) || 0;
  return yb - ya || a.i - b.i;
});
const seen = new Set();
for (const p of projects) {
  if (seen.has(p.slug)) throw new Error('Slug duplicato: ' + p.slug + ' (controlla "slug" in contenuti.json)');
  seen.add(p.slug);
  if (!p.videos.length) console.warn('⚠ nessun video trovato in index.html per "' + p.titolo + '" (il titolo della slide deve coincidere)');
}

// ───────────────────────── pagina ─────────────────────────
function page(p, idx) {
  const prev = projects[(idx - 1 + projects.length) % projects.length];
  const next = projects[(idx + 1) % projects.length];
  const url = `${SITE}/portfolio/${p.slug}`;
  const typeTags = p.tags.filter(t => TYPE_TAGS.includes(t));
  const otherTags = p.tags.filter(t => !TYPE_TAGS.includes(t));
  const typesIt = typeTags.map(t => tagLabel(t, 'it')).join(' / ');
  const typesEn = typeTags.map(t => tagLabel(t, 'en')).join(' / ');
  const titleIt = `${L(p.nome, 'it')}${typesIt ? ' — ' + typesIt : ''} | Valentino Castiglione`;
  const titleEn = `${L(p.nome, 'en')}${typesEn ? ' — ' + typesEn : ''} | Valentino Castiglione`;
  const descIt = metaDescription(L(p.desc, 'it'));
  const descEn = metaDescription(L(p.desc, 'en'));
  const poster = p.miniatura ? assetUrl(p.miniatura) : '';
  const base = u => u.replace(/\/playlist\.m3u8.*$/, '');
  const posterOf = (u) => PV ? ph(L(p.nome, 'it'), p.i) : (poster || (u ? base(u) + '/thumbnail.jpg' : ''));
  const ytLabel = ui('watch_youtube', 'Watch on YouTube');
  const bi = (it, en, tag = 'span', attrs = '') => `<${tag}${attrs} data-it="${esc(it)}" data-en="${esc(en)}">${esc(it)}</${tag}>`;
  const bih = (itHtml, enHtml, tag = 'div', attrs = '') => `<${tag}${attrs} data-html-it="${esc(itHtml)}" data-html-en="${esc(enHtml)}">${itHtml}</${tag}>`;

  const videosHtml = p.videos.slice(1).map((u, k) => `
        <div class="vbox" data-src="${esc(u)}" data-poster="${esc(posterOf(u))}" style="--poster:url('${esc(posterOf(u))}')">
          <video playsinline preload="none" aria-label="${esc(L(p.nome, 'it'))} — video ${k + 2}"></video>
          <button type="button" class="vplay" aria-label="Riproduci / Play"><svg width="22" height="22" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="6 4 20 12 6 20 6 4"/></svg></button>
        </div>`).join('');

  const galleryHtml = p.galleria.filter(g => g && g.src).map(g =>
    `<figure><img src="${esc(PV ? ph('Foto ' + (g.alt || '').slice(0, 18), p.i + 3 + Math.floor(Math.random() * 0)) : assetUrl(g.src))}" alt="${esc(g.alt || L(p.nome, 'it'))}" loading="lazy" decoding="async"></figure>`).join('');

  const chips = p.tags.map(t => `<span class="tag">${bi(tagLabel(t, 'it'), tagLabel(t, 'en'))}</span>`).join('');
  const dl = [
    p.cliente ? `<div><dt>${bi('Cliente', 'Client', 'span')}</dt><dd>${esc(p.cliente)}</dd></div>` : '',
    p.anno ? `<div><dt>${bi('Anno', 'Year', 'span')}</dt><dd>${esc(p.anno)}</dd></div>` : '',
    p.tags.length ? `<div><dt>${bi('Categoria', 'Category', 'span')}</dt><dd>${p.tags.map(t => bi(tagLabel(t, 'it'), tagLabel(t, 'en'))).join(', ')}</dd></div>` : ''
  ].join('');

  const ld = {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'CreativeWork', '@id': url + '#opera', name: L(p.nome, 'it'), url, inLanguage: 'it',
        description: descIt, dateCreated: p.anno || undefined,
        genre: typeTags.map(t => tagLabel(t, 'it')),
        creator: { '@type': 'Person', name: 'Valentino Castiglione', url: SITE + '/' },
        ...(p.cliente ? { sponsor: { '@type': 'Organization', name: p.cliente } } : {}),
        ...(p.youtube ? { sameAs: [p.youtube] } : {})
      },
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'Valentino Castiglione', item: SITE + '/' },
          { '@type': 'ListItem', position: 2, name: L(p.nome, 'it'), item: url }
        ]
      }
    ]
  };

  const first = p.videos[0] || '';
  const YT = ytId(p.youtube);
  const others = [];
  for (let k = 1; k < projects.length && others.length < 6; k++) others.push(projects[(idx + k) % projects.length]);
  const cardsHtml = others.map(o => {
    const ov = o.videos[0] || '';
    const bg = o.miniatura ? assetUrl(o.miniatura) : (ov ? ov.replace(/\/playlist\.m3u8.*$/, '') + '/thumbnail.jpg' : '');
    const ot = o.tags.filter(t => TYPE_TAGS.includes(t));
    const sub = (l) => ot.map(t => tagLabel(t, l)).join(' / ');
    return `<a class="card" href="${HREF('/portfolio/' + o.slug)}" style="${bg ? `background-image:url('${esc(PV ? ph(L(o.nome, 'it'), o.i) : bg)}')` : ''}"><span class="txt"><strong data-it="${esc(L(o.nome, 'it'))}" data-en="${esc(L(o.nome, 'en'))}">${esc(L(o.nome, 'it'))}</strong><small data-it="${esc(sub('it'))}" data-en="${esc(sub('en'))}">${esc(sub('it'))}</small></span></a>`;
  }).join('');
  return `<!DOCTYPE html>
<html lang="it">
<head>
<meta charset="UTF-8">
${MARK}
<link rel="icon" type="image/png" sizes="32x32" href="/favicon-32.png">
<link rel="icon" type="image/png" sizes="192x192" href="/favicon-192.png">
<link rel="icon" type="image/png" sizes="512x512" href="/favicon.png">
<link rel="apple-touch-icon" sizes="180x180" href="/apple-touch-icon.png">
<meta http-equiv="X-Content-Type-Options" content="nosniff">
<meta http-equiv="Referrer-Policy" content="strict-origin-when-cross-origin">
<meta name="viewport" content="width=device-width, initial-scale=1.0">
<title>${esc(titleIt)}</title>
<meta name="description" content="${esc(descIt)}">
<meta name="robots" content="index, follow">
<meta name="author" content="Valentino Castiglione">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:locale" content="it_IT">
<meta property="og:site_name" content="Valentino Castiglione">
<meta property="og:title" content="${esc(titleIt)}">
<meta property="og:description" content="${esc(descIt)}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${poster ? esc(SITE + assetUrl(poster)) : SITE + '/CONTENUTI_SITO/og-image.png'}">
<meta name="twitter:card" content="summary_large_image">
<link rel="preconnect" href="https://fonts.googleapis.com">
<link rel="preconnect" href="https://fonts.gstatic.com" crossorigin>
<link rel="preload" href="https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,400;0,500;0,700;1,400&display=swap" as="style" onload="this.onload=null;this.rel='stylesheet'">
<noscript><link href="https://fonts.googleapis.com/css2?family=Poppins:ital,wght@0,400;0,500;0,700;1,400&display=swap" rel="stylesheet"></noscript>
<script type="application/ld+json">
${JSON.stringify(ld, null, 2)}
</script>
<style>
  *, *::before, *::after { box-sizing: border-box; margin: 0; padding: 0; }
  :root { --bg:#101010; --fg:#f2f2f2; --fg-muted:rgba(242,242,242,0.6); --chip-bg:rgba(0,0,0,0.92); --chip-border:rgba(255,255,255,0.15); }
  html, body { min-height:100%; background:var(--bg); color:var(--fg); font-family:'Poppins',sans-serif; letter-spacing:-0.01em; }
  a { color:inherit; }

  #header { position:fixed; top:0; left:0; right:0; z-index:100; padding:20px 24px; display:flex; align-items:center; justify-content:space-between; gap:8px; pointer-events:none; }
  #header > * { pointer-events:auto; }
  .chip { display:inline-flex; align-items:center; height:38px; padding:0 16px; border:1px solid var(--chip-border); border-radius:100px; background:var(--chip-bg); font:700 13px 'Poppins',sans-serif; color:#fff; text-decoration:none; cursor:pointer; transition:opacity .2s; }
  .chip:hover { opacity:.75; }
  .chip-back { font-size:11px; font-weight:400; letter-spacing:.05em; }
  #lang-btn { display:inline-flex; align-items:center; gap:6px; height:38px; padding:0 14px; border:1px solid var(--chip-border); border-radius:100px; background:var(--chip-bg); font:500 11px 'Poppins',sans-serif; letter-spacing:.08em; color:#fff; cursor:pointer; user-select:none; transition:opacity .2s; }
  #lang-btn:hover { opacity:.75; }
  #lang-btn .lang-on { opacity:1; } #lang-btn .lang-off { opacity:.35; } #lang-btn .lang-sep { opacity:.3; }

  /* ── ZONA SCURA: titolo a sinistra, video a destra ── */
  .top { max-width:1400px; margin:0 auto; padding:92px 40px 0; display:grid; grid-template-columns:minmax(220px,1fr) minmax(0,2.4fr); grid-template-areas:"info video" ". desc"; column-gap:56px; row-gap:36px; }
  .info { grid-area:info; padding-top:6px; }
  .video-col { grid-area:video; }
  .desc-dark { grid-area:desc; padding-bottom:72px; }
  .head-label { display:block; font-size:10px; letter-spacing:.2em; text-transform:uppercase; color:var(--fg); opacity:.7; margin-bottom:14px; }
  .info h1 { font-size:clamp(26px,2.9vw,42px); font-weight:600; line-height:1.08; letter-spacing:-.025em; margin-bottom:22px; }
  .credits { font-size:14px; line-height:1.7; color:var(--fg-muted); margin-bottom:22px; }
  .credits b { color:var(--fg); font-weight:500; }
  .tags { display:flex; flex-wrap:wrap; gap:8px; }
  .tag { display:inline-flex; align-items:center; height:28px; padding:0 13px; border:1px solid var(--chip-border); border-radius:100px; font-size:11px; font-weight:500; letter-spacing:.04em; color:var(--fg-muted); }

  .hero-frame { position:relative; width:100%; aspect-ratio:16/9; border-radius:6px; overflow:hidden; background:#0b0b0b center/cover no-repeat; }
  .hero-frame video { position:absolute; inset:0; width:100%; height:100%; object-fit:cover; background:transparent; }
  .hero-frame.sound { background-color:#000; background-image:none !important; }
  .hero-frame.sound video { object-fit:contain; }
  .hero-frame .vignette { position:absolute; inset:0; pointer-events:none; background:linear-gradient(to top, rgba(0,0,0,.45), transparent 35%); }
  .hero-frame.sound .vignette { display:none; }
  .sound-btn { position:absolute; left:16px; bottom:16px; z-index:2; display:inline-flex; align-items:center; gap:8px; height:38px; padding:0 18px; border:1px solid var(--chip-border); border-radius:100px; background:var(--chip-bg); color:#fff; font:500 12px 'Poppins',sans-serif; letter-spacing:.04em; cursor:pointer; transition:opacity .2s; }
  .sound-btn:hover { opacity:.75; }
  .hero-frame.sound .sound-btn { display:none; }

  .hero-frame.yt { cursor:pointer; }
  .hero-frame.yt iframe { position:absolute; inset:0; width:100%; height:100%; border:0; }
  .yt-play { position:absolute; inset:0; margin:auto; width:76px; height:76px; border-radius:50%; border:1px solid rgba(255,255,255,.45); background:rgba(0,0,0,.55); color:#fff; display:flex; align-items:center; justify-content:center; cursor:pointer; transition:transform .2s; }
  .yt-play:hover { transform:scale(1.07); }
  .yt-note { position:absolute; left:16px; right:16px; bottom:12px; font-size:10px; letter-spacing:.03em; color:rgba(255,255,255,.6); text-shadow:0 1px 4px rgba(0,0,0,.8); pointer-events:none; }
  .desc p { font-size:16px; line-height:1.85; color:rgba(242,242,242,.82); margin-bottom:16px; text-align:left; }
  .desc p:last-child { margin-bottom:0; }

  /* ── PANNELLO CHIARO ── */
  .content-wrap { color:var(--fg); padding:24px 40px 80px; }
  .content-inner { max-width:1320px; margin:0 auto; }
  .section-label { font-size:10px; letter-spacing:.18em; text-transform:uppercase; color:rgba(242,242,242,.45); margin-bottom:18px; padding-bottom:12px; border-bottom:1px solid rgba(255,255,255,.18); }
  .block { margin-bottom:56px; }
  .more-videos { display:grid; grid-template-columns:repeat(auto-fill,minmax(320px,1fr)); gap:10px; }
  .vbox { position:relative; aspect-ratio:16/9; border-radius:4px; overflow:hidden; background:#101010 var(--poster) center/cover no-repeat; }
  .vbox video { position:absolute; inset:0; width:100%; height:100%; object-fit:contain; background:transparent; }
  .vbox.playing { background-image:none; background-color:#000; }
  .vplay { position:absolute; inset:0; margin:auto; width:64px; height:64px; border-radius:50%; border:1px solid rgba(255,255,255,.35); background:rgba(0,0,0,.55); color:#fff; display:flex; align-items:center; justify-content:center; cursor:pointer; transition:transform .2s; }
  .vplay:hover { transform:scale(1.06); }
  .vbox.playing .vplay { display:none; }
  .gallery { display:grid; grid-template-columns:repeat(3,1fr); gap:10px; }
  .gallery figure { margin:0; aspect-ratio:3/2; overflow:hidden; background:rgba(255,255,255,.06); border-radius:4px; cursor:zoom-in; }
  .gallery img { display:block; width:100%; height:100%; object-fit:cover; transition:transform .5s; }
  .gallery figure:hover img { transform:scale(1.04); }

  .cta-block { margin:0 0 64px; padding:40px; background:rgba(255,255,255,.05); border:1px solid rgba(255,255,255,.1); border-radius:20px; display:flex; align-items:center; justify-content:space-between; gap:24px; flex-wrap:wrap; }
  .cta-block h3 { font-size:clamp(20px,3vw,28px); font-weight:700; color:#f2f2f2; letter-spacing:-.02em; line-height:1.2; }
  .cta-block p { font-size:13px; color:rgba(242,242,242,.5); margin-top:6px; }
  .cta-btn { display:inline-flex; align-items:center; height:48px; padding:0 28px; background:#f2f2f2; color:#101010; border-radius:100px; font:600 12px 'Poppins',sans-serif; letter-spacing:.08em; text-transform:uppercase; text-decoration:none; white-space:nowrap; flex-shrink:0; transition:opacity .2s; }
  .cta-btn:hover { opacity:.8; }

  /* ── ALTRI PROGETTI ── */
  .more-head { display:flex; align-items:baseline; justify-content:space-between; gap:16px; margin-bottom:18px; }
  .more-head h2 { font-size:clamp(20px,2.4vw,28px); font-weight:600; letter-spacing:-.02em; }
  .more-head a, .to-top { font-size:12px; letter-spacing:.06em; color:rgba(242,242,242,.6); text-decoration:none; cursor:pointer; background:none; border:0; font-family:inherit; }
  .more-head a:hover, .to-top:hover { color:#f2f2f2; }
  .cards { display:grid; grid-template-columns:repeat(6,1fr); gap:10px; }
  @media (max-width:1100px) { .cards { grid-template-columns:repeat(3,1fr); } }
  @media (max-width:560px) { .cards { grid-template-columns:repeat(2,1fr); } }
  .card { position:relative; display:block; aspect-ratio:16/10; border-radius:4px; overflow:hidden; background:#111 center/cover no-repeat; color:#fff; text-decoration:none; }
  .card::after { content:""; position:absolute; inset:0; background:linear-gradient(to top, rgba(0,0,0,.78), transparent 55%); transition:opacity .3s; }
  .card:hover::after { opacity:.75; }
  .card .txt { position:absolute; left:12px; right:12px; bottom:10px; z-index:1; }
  .card strong { display:block; font-size:13px; font-weight:600; letter-spacing:-.01em; line-height:1.25; }
  .card small { display:block; font-size:11px; opacity:.75; margin-top:2px; }
  .to-top-row { text-align:right; margin-top:28px; }

  /* ── INGRANDIMENTO FOTO ── */
  #lb { position:fixed; inset:0; z-index:300; background:rgba(0,0,0,.94); display:none; align-items:center; justify-content:center; padding:56px 56px 40px; }
  #lb.on { display:flex; }
  #lb img { max-width:100%; max-height:100%; object-fit:contain; border-radius:4px; }
  #lb button { position:absolute; width:44px; height:44px; border-radius:50%; border:1px solid var(--chip-border); background:var(--chip-bg); color:#fff; font-size:20px; cursor:pointer; }
  #lb .x { top:16px; right:16px; } #lb .pv { left:12px; top:50%; } #lb .nx { right:12px; top:50%; }

  #site-footer { padding:16px 24px; font-size:9px; letter-spacing:.04em; color:rgba(242,242,242,.25); display:flex; justify-content:space-between; flex-wrap:wrap; gap:8px; background:var(--bg); }
  #site-footer a { color:inherit; text-decoration:none; }
  #site-footer a:hover { color:rgba(242,242,242,.6); }

  @media (max-width:900px) {
    .top { grid-template-columns:1fr; grid-template-areas:"video" "info" "desc"; padding:76px 12px 0; row-gap:28px; }
    .info, .desc-dark { padding-left:8px; padding-right:8px; }
    .desc-dark { padding-bottom:48px; }
    .content-wrap { padding:44px 14px 64px; }
    .gallery { grid-template-columns:repeat(2,1fr); }
    .cta-block { padding:28px 24px; }
    #header { padding:14px 16px; }
    #lb { padding:56px 12px 24px; }
  }
  @media (prefers-reduced-motion: reduce) { .vplay, .chip, .cta-btn { transition:none; } }
</style>
</head>
<body data-title-it="${esc(titleIt)}" data-title-en="${esc(titleEn)}" data-desc-it="${esc(descIt)}" data-desc-en="${esc(descEn)}">

<header id="header">
  <a class="chip chip-back" href="${HREF('/#griglia')}">${bi('← Tutti i progetti', '← All projects')}</a>
  <button id="lang-btn" type="button" aria-label="Cambia lingua / Switch language">
    <span id="lang-it" class="lang-on">IT</span><span class="lang-sep">|</span><span id="lang-en" class="lang-off">EN</span>
  </button>
</header>

<main>
<div class="top">
  <section class="video-col">
    ${YT ? `<div class="hero-frame yt" id="hero-frame" data-yt="${YT}" style="${posterOf(first) ? `background-image:url('${esc(posterOf(first))}')` : ''}">
      <div class="vignette"></div>
      <button type="button" class="yt-play" id="yt-play" aria-label="Riproduci video / Play video"><svg width="26" height="26" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true"><polygon points="7 4 20 12 7 20 7 4"/></svg></button>
      <span class="yt-note" data-it="Cliccando su play il video viene caricato da YouTube." data-en="Clicking play loads the video from YouTube.">Cliccando su play il video viene caricato da YouTube.</span>
    ` : `<div class="hero-frame" id="hero-frame" ${first ? `data-src="${esc(first)}"` : ''} style="${posterOf(first) ? `background-image:url('${esc(posterOf(first))}')` : ''}">
      ${first ? '<video id="hero-video" muted loop playsinline preload="metadata" aria-label="' + esc(L(p.nome, 'it')) + '"></video>' : ''}
      <div class="vignette"></div>
      ${first ? `<button type="button" class="sound-btn" id="sound-btn"><svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="11 5 6 9 2 9 2 15 6 15 11 19 11 5"/><path d="M15.5 8.5a5 5 0 0 1 0 7"/><path d="M19 5a10 10 0 0 1 0 14"/></svg>${bi('Guarda con audio', 'Watch with sound')}</button>` : ''}
    `}
    </div>
  </section>

  <section class="info">
    <span class="head-label">${bi(typesIt || 'Progetto', typesEn || 'Project')}${p.anno ? ' · ' + esc(p.anno) : ''}</span>
    <h1 data-it="${esc(L(p.nome, 'it'))}" data-en="${esc(L(p.nome, 'en'))}">${esc(L(p.nome, 'it'))}</h1>
    <div class="credits">
      ${p.cliente ? `<div>${bi('Cliente', 'Client')}: <b>${esc(p.cliente)}</b></div>` : ''}
      ${p.anno ? `<div>${bi('Anno', 'Year')}: <b>${esc(p.anno)}</b></div>` : ''}
      <div>${bi('Video', 'Video')}: <b>Valentino Castiglione</b></div>
    </div>
    <div class="tags">${chips}</div>
  </section>

  <section class="desc-dark">
    ${bih(paragraphsHtml(L(p.desc, 'it')), paragraphsHtml(L(p.desc, 'en')), 'div', ' class="desc"')}
  </section>
</div>

<div class="content-wrap">
  <div class="content-inner">
${videosHtml ? `
    <div class="block">
      <p class="section-label">${bi('Altri video del progetto', 'More videos from this project')}</p>
      <div class="more-videos">${videosHtml}
      </div>
    </div>` : ''}
${galleryHtml ? `
    <div class="block">
      <p class="section-label">${bi('Galleria', 'Gallery')}</p>
      <div class="gallery" id="gallery">${galleryHtml}</div>
    </div>` : ''}

    <div class="cta-block">
      <div>
        <h3>${bi('Hai un progetto simile?', 'Have a similar project?')}</h3>
        <p>${bi('Raccontami la tua idea e ricevi un preventivo.', 'Tell me your idea and get a quote.')}</p>
      </div>
      <a class="cta-btn" href="${HREF('/contact')}">${bi('Richiedi un preventivo', 'Request a quote')}</a>
    </div>

    <div class="more-head">
      <h2>${bi('Altri progetti', 'More projects')}</h2>
      <a href="${HREF('/#griglia')}">${bi('Vedi tutti →', 'View all →')}</a>
    </div>
    <div class="cards">${cardsHtml}</div>
    <div class="to-top-row"><button type="button" class="to-top" id="to-top">${bi('↑ Torna su', '↑ Back to top')}</button></div>
  </div>
</div>
</main>
<div id="lb" role="dialog" aria-modal="true" aria-label="Galleria"><button class="x" aria-label="Chiudi">✕</button><button class="pv" aria-label="Precedente">‹</button><img alt=""><button class="nx" aria-label="Successivo">›</button></div>

<footer id="site-footer">
  <span>© 2026 Valentino Castiglione — P.IVA 01904320932</span>
  <span>Via Mantellin, 3 — 33085 Maniago (PN) — Tel. 346 7119244 — <a href="${HREF('/#privacy')}">Privacy Policy</a></span>
</footer>

<script defer src="https://cdn.jsdelivr.net/npm/hls.js@1.5.15/dist/hls.min.js"></script>
<script>
(function () {
  var lang = localStorage.getItem('vc-lang') || 'it';
  var body = document.body;

  function applyLang(l) {
    lang = l;
    try { localStorage.setItem('vc-lang', l); } catch (e) {}
    document.documentElement.lang = l;
    document.getElementById('lang-it').className = l === 'it' ? 'lang-on' : 'lang-off';
    document.getElementById('lang-en').className = l === 'en' ? 'lang-on' : 'lang-off';
    document.querySelectorAll('[data-it]').forEach(function (el) {
      var v = el.getAttribute('data-' + l);
      if (v != null) el.textContent = v;
    });
    document.querySelectorAll('[data-html-it]').forEach(function (el) {
      var v = el.getAttribute('data-html-' + l);
      if (v != null) el.innerHTML = v;
    });
    document.title = body.getAttribute('data-title-' + l) || document.title;
    var md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute('content', body.getAttribute('data-desc-' + l) || md.getAttribute('content'));
  }
  document.getElementById('lang-btn').addEventListener('click', function () { applyLang(lang === 'it' ? 'en' : 'it'); });
  if (lang !== 'it') applyLang(lang);

  // ── Video (stesse impostazioni di qualità della home) ──
  // hls.js è caricato con defer: si parte a DOMContentLoaded, quando è già disponibile
  function initVideo() {
  function useNative(v) {
    if (!v.canPlayType('application/vnd.apple.mpegurl')) return false;
    var ua = navigator.userAgent;
    var apple = /iPad|iPhone|iPod/.test(ua) || (/Safari/.test(ua) && !/Chrome|Chromium|CriOS|Edg|OPR|Android/.test(ua)) ||
                (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
    return apple || !(window.Hls && Hls.isSupported());
  }
  function attach(v, src, ready) {
    if (v._hls) { v._hls.destroy(); v._hls = null; }
    if (useNative(v)) {
      v.src = src;
      if (ready) v.addEventListener('loadedmetadata', ready, { once: true });
    } else if (window.Hls && Hls.isSupported()) {
      var h = new Hls({ capLevelToPlayerSize: false, startLevel: -1, abrEwmaDefaultEstimate: 12000000, abrEwmaFastVoD: 2.0, abrBandWidthUpFactor: 0.85 });
      v._hls = h; h.loadSource(src); h.attachMedia(v);
      if (ready) h.on(Hls.Events.MANIFEST_PARSED, ready);
    } else {
      v.src = src;
      if (ready) v.addEventListener('loadedmetadata', ready, { once: true });
    }
  }
  function whenHls(fn) {
    if (window.Hls || useNative(document.createElement('video'))) return fn();
    var n = 0, t = setInterval(function () { if (window.Hls || ++n > 60) { clearInterval(t); fn(); } }, 100);
  }

  // Video principale: parte muto in loop, "Guarda con audio" lo riavvia con i controlli
  var frame = document.getElementById('hero-frame');
  var hero = document.getElementById('hero-video');
  var ytId = frame && frame.getAttribute('data-yt');
  if (ytId) {
    var loadYT = function () {
      if (frame.querySelector('iframe')) return;
      var f = document.createElement('iframe');
      f.src = 'https://www.youtube-nocookie.com/embed/' + ytId + '?autoplay=1&rel=0&modestbranding=1&playsinline=1';
      f.title = document.querySelector('h1').textContent;
      f.allow = 'accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; fullscreen';
      f.allowFullscreen = true;
      frame.appendChild(f);
      frame.style.backgroundImage = 'none';
      ['yt-play', 'yt-note'].forEach(function (c) { var e = frame.querySelector('.' + c) || document.getElementById(c); if (e) e.remove(); });
      var v = frame.querySelector('.vignette'); if (v) v.remove();
    };
    frame.addEventListener('click', loadYT);
  }
  if (frame && hero) {
    var src = frame.getAttribute('data-src');
    var reduce = window.matchMedia && matchMedia('(prefers-reduced-motion: reduce)').matches;
    var btn = document.getElementById('sound-btn');
    function startHero(withSound) {
      whenHls(function () {
        attach(hero, src, function () {
          if (withSound) { hero.muted = false; hero.controls = true; hero.loop = false; hero.currentTime = 0; frame.classList.add('sound'); }
          var pr = hero.play();
          if (pr && pr.catch) pr.catch(function () { hero.muted = true; hero.play().catch(function () {}); });
        });
      });
    }
    if (!reduce) startHero(false);
    btn.addEventListener('click', function () {
      if (hero._hls || hero.src) {
        hero.muted = false; hero.controls = true; hero.loop = false; hero.currentTime = 0;
        frame.classList.add('sound'); hero.play().catch(function () {});
      } else startHero(true);
    });
  }

  // Altri video: si caricano solo al clic
  document.querySelectorAll('.vbox').forEach(function (box) {
    var v = box.querySelector('video');
    box.querySelector('.vplay').addEventListener('click', function () {
      whenHls(function () {
        attach(v, box.getAttribute('data-src'), function () { v.controls = true; box.classList.add('playing'); v.play().catch(function () {}); });
      });
    });
  });
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', initVideo); else initVideo();

  // Torna su
  var tt = document.getElementById('to-top');
  if (tt) tt.addEventListener('click', function () { window.scrollTo({ top: 0, behavior: 'smooth' }); });

  // Ingrandimento foto della galleria
  var lb = document.getElementById('lb'), imgs = Array.prototype.slice.call(document.querySelectorAll('#gallery img')), cur = 0;
  function show(i) { cur = (i + imgs.length) % imgs.length; lb.querySelector('img').src = imgs[cur].src; lb.querySelector('img').alt = imgs[cur].alt; lb.classList.add('on'); }
  function hide() { lb.classList.remove('on'); }
  imgs.forEach(function (im, i) { im.parentNode.addEventListener('click', function () { show(i); }); });
  lb.querySelector('.x').addEventListener('click', hide);
  lb.querySelector('.pv').addEventListener('click', function (e) { e.stopPropagation(); show(cur - 1); });
  lb.querySelector('.nx').addEventListener('click', function (e) { e.stopPropagation(); show(cur + 1); });
  lb.addEventListener('click', function (e) { if (e.target === lb) hide(); });
  document.addEventListener('keydown', function (e) {
    if (!lb.classList.contains('on')) return;
    if (e.key === 'Escape') hide(); else if (e.key === 'ArrowLeft') show(cur - 1); else if (e.key === 'ArrowRight') show(cur + 1);
  });
})();
</script>
</body>
</html>
`;
}

// ───────────────────────── scrittura ─────────────────────────
if (PV) {
  const want = process.argv[process.argv.indexOf('--anteprima') + 1];
  const dir = path.join(ROOT, 'anteprima'); fs.mkdirSync(dir, { recursive: true });
  const idx = Math.max(0, projects.findIndex(x => x.slug === want));
  fs.writeFileSync(path.join(dir, projects[idx].slug + '.html'), page(projects[idx], idx));
  console.log('anteprima: anteprima/' + projects[idx].slug + '.html');
  process.exit(0);
}
fs.mkdirSync(OUT_DIR, { recursive: true });
const wanted = new Set();
projects.forEach((p, idx) => {
  const f = path.join(OUT_DIR, p.slug + '.html');
  fs.writeFileSync(f, page(p, idx));
  wanted.add(p.slug + '.html');
});
// elimina pagine generate in passato per progetti che non esistono più
for (const f of fs.readdirSync(OUT_DIR)) {
  if (!f.endsWith('.html') || wanted.has(f)) continue;
  const full = path.join(OUT_DIR, f);
  if (fs.readFileSync(full, 'utf8').includes(MARK)) { fs.unlinkSync(full); console.log('rimossa pagina non più usata:', f); }
}

// sitemap: aggiorna solo il blocco dei progetti
const smPath = path.join(ROOT, 'sitemap.xml');
if (fs.existsSync(smPath)) {
  let sm = fs.readFileSync(smPath, 'utf8');
  const block = '  <!-- progetti:start -->\n' +
    projects.map(p => `  <url>\n    <loc>${SITE}/portfolio/${p.slug}</loc>\n  </url>`).join('\n') +
    '\n  <!-- progetti:end -->\n';
  if (sm.includes('<!-- progetti:start -->')) sm = sm.replace(/ *<!-- progetti:start -->[\s\S]*?<!-- progetti:end -->\n?/, block);
  else sm = sm.replace('</urlset>', block + '</urlset>');
  fs.writeFileSync(smPath, sm);
}
console.log(`✔ ${projects.length} pagine progetto generate in /portfolio e sitemap aggiornata`);
