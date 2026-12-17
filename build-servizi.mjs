#!/usr/bin/env node
/*
 * build-servizi.mjs — genera la pagina /servizi (tutti i servizi in un'unica pagina)
 *
 * Legge:   contenuti.json (blocco "servizi_pagina", i progetti e "ui") + index.html (video di ogni slide, per le copertine)
 * Scrive:  servizi.html
 * Uso:     node build-servizi.mjs        (Node 18+, nessuna libreria)
 *
 * Ogni sezione in "servizi_pagina.sezioni" mostra i progetti che hanno il suo "tag",
 * oppure quelli elencati in "progetti" (slug). Il primo progetto è l'immagine grande;
 * con "immagine" (percorso di una foto) si sceglie un'altra immagine per quella sezione.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SITE = 'https://www.valentinocastiglione.com';
const MARK = '<!-- generato da build-servizi.mjs: non modificare a mano, modifica contenuti.json -->';
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const L = (v, lang) => (v && typeof v === 'object') ? (v[lang] ?? v.it ?? v.en ?? '') : (v ?? '');
const slugify = s => String(s).normalize('NFD').replace(/[̀-ͯ]/g, '').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '');
const bi = (it, en, tag = 'span', attrs = '') => `<${tag}${attrs} data-it="${esc(it)}" data-en="${esc(en)}">${esc(it)}</${tag}>`;
const assetUrl = s => (/^https?:\/\//.test(s) ? s : '/' + String(s).replace(/^\/+/, ''));
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'contenuti.json'), 'utf8'));
const indexHtml = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
const S = data.servizi_pagina || {};
const UI = data.ui || {};
const tagLabel = (id, lang) => UI['tag_' + id.replace(/[^a-z0-9]+/gi, '_').toLowerCase()] ? L(UI['tag_' + id.replace(/[^a-z0-9]+/gi, '_').toLowerCase()], lang) : id;
const PV = process.argv.includes('--anteprima');   // solo per i miei test: usa le foto di galleria come copertine
const OUT = PV ? process.argv[process.argv.indexOf('--anteprima') + 1] : ROOT;
const tel = (data.about && data.about.telefono) || '+39 346 7119244';

// video di ogni slide (per le copertine)
const videosByTitle = new Map();
for (const m of indexHtml.matchAll(/<section class="slide[^"]*"[\s\S]*?<\/section>/g)) {
  const t = m[0].match(/slide-title-chip">([^<]+)</), v = m[0].match(/data-videos=(?:'([^']*)'|"([^"]*)")/);
  if (!t || !v) continue;
  try { videosByTitle.set(t[1].trim(), JSON.parse((v[1] ?? v[2]).replace(/&quot;/g, '"'))); } catch { /* ignora */ }
}
const projects = (data.progetti || []).map((p, i) => {
  const vids = videosByTitle.get(String(p.titolo).trim()) || [];
  const galFirst = (p.galleria || []).map(g => g && g.src).find(f => f && fs.existsSync(path.join(ROOT, f)));
  const cover = (PV && galFirst) ? assetUrl(galFirst) : p.miniatura ? assetUrl(p.miniatura) : (vids[0] ? vids[0].replace(/\/playlist\.m3u8.*$/, '') + '/thumbnail.jpg' : '');
  return { i, slug: p.slug ? slugify(p.slug) : slugify(p.titolo), nome: p.nome || { it: p.titolo, en: p.titolo },
    anno: p.anno || '', tags: Array.isArray(p.tag) ? p.tag : [], personale: !!p.personale, cover,
    ordine: (p.ordine !== undefined && p.ordine !== '' && !isNaN(Number(p.ordine))) ? Number(p.ordine) : 999 };
}).sort((a, b) => a.ordine - b.ordine || (parseInt(b.anno) || 0) - (parseInt(a.anno) || 0));

const sections = (S.sezioni || []).map(sec => {
  let list = [];
  if (Array.isArray(sec.progetti)) list = sec.progetti.map(s => projects.find(p => p.slug === s)).filter(Boolean);
  else if (sec.tag) list = projects.filter(p => p.tags.includes(sec.tag) && !p.personale);
  if (!list.length) console.warn('⚠ nessun progetto per la sezione "' + sec.id + '"');
  const img = sec.immagine && fs.existsSync(path.join(ROOT, sec.immagine)) ? assetUrl(sec.immagine) : '';
  return { ...sec, list, img };
});

const card = p => `<a class="card" href="/portfolio/${p.slug}" style="${p.cover ? `background-image:url('${esc(p.cover)}')` : ''}"><span class="txt"><strong data-it="${esc(L(p.nome, 'it'))}" data-en="${esc(L(p.nome, 'en'))}">${esc(L(p.nome, 'it'))}</strong><small>${esc(p.anno)}</small></span></a>`;
const secHtml = (sec, n) => {
  const hero = sec.list[0], rest = sec.list.slice(1);
  return `
  <section class="srv" id="${esc(sec.id)}" aria-labelledby="${esc(sec.id)}-t">
    <div class="srv-grid">
      <div class="srv-text">
        <span class="num">0${n + 1}</span>
        <h2 id="${esc(sec.id)}-t">${bi(L(sec.titolo, 'it'), L(sec.titolo, 'en'))}</h2>
        <p>${bi(L(sec.testo, 'it'), L(sec.testo, 'en'))}</p>
        <a class="btn ghost" href="/about?tipo=${encodeURIComponent(sec.tipo || 'altro')}#contatti">${bi('Richiedi un preventivo', 'Request a quote')}</a>
      </div>
${hero ? `      <a class="srv-img" href="/portfolio/${hero.slug}" style="${(sec.img || hero.cover) ? `background-image:url('${esc(sec.img || hero.cover)}')` : ''}" aria-label="${esc(L(hero.nome, 'it'))}"><span class="cap"><strong data-it="${esc(L(hero.nome, 'it'))}" data-en="${esc(L(hero.nome, 'en'))}">${esc(L(hero.nome, 'it'))}</strong><small>${esc(hero.anno)}</small></span></a>` : ''}
    </div>
${rest.length ? `    <div class="cards">${rest.map(card).join('')}</div>` : ''}
  </section>`;
};

const titleIt = (L(S.titolo, 'it') || 'Servizi video') + ' | Valentino Castiglione';
const titleEn = (L(S.titolo, 'en') || 'Video services') + ' | Valentino Castiglione';
const descIt = 'Servizi di produzione video in Friuli Venezia Giulia, Veneto e Nord Italia: video corporate B2B, video prodotto, video musicali, documentari e riprese aeree con drone. Richiedi un preventivo.';
const descEn = 'Video production services in Friuli Venezia Giulia, Veneto and Northern Italy: corporate B2B videos, product videos, music videos, documentaries and aerial drone footage. Request a quote.';
const ld = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'ProfessionalService', '@id': SITE + '/servizi#servizi', name: 'Valentino Castiglione', url: SITE + '/servizi', telephone: tel,
      areaServed: [{ '@type': 'AdministrativeArea', name: 'Friuli Venezia Giulia' }, { '@type': 'AdministrativeArea', name: 'Veneto' }, { '@type': 'Place', name: 'Nord Italia' }],
      address: { '@type': 'PostalAddress', streetAddress: 'Via Mantellin, 3', postalCode: '33085', addressLocality: 'Maniago', addressRegion: 'PN', addressCountry: 'IT' },
      hasOfferCatalog: { '@type': 'OfferCatalog', name: 'Servizi video', itemListElement: sections.map(s => ({ '@type': 'Offer', itemOffered: { '@type': 'Service', name: L(s.titolo, 'it'), url: SITE + '/servizi#' + s.id } })) } },
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name: 'Valentino Castiglione', item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: 'Servizi', item: SITE + '/servizi' } ] }
  ]
};
const firstCover = (sections.find(s => s.list[0] && s.list[0].cover) || {list: [{}]}).list[0].cover;

const html = `<!DOCTYPE html>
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
<link rel="canonical" href="${SITE}/servizi">
<meta property="og:type" content="website">
<meta property="og:locale" content="it_IT">
<meta property="og:site_name" content="Valentino Castiglione">
<meta property="og:title" content="${esc(titleIt)}">
<meta property="og:description" content="${esc(descIt)}">
<meta property="og:url" content="${SITE}/servizi">
<meta property="og:image" content="${SITE}/CONTENUTI_SITO/og-image.png">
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
  :root { --bg:#101010; --fg:#f2f2f2; --fg-muted:rgba(242,242,242,0.6); --line:rgba(255,255,255,0.14); --chip-bg:rgba(0,0,0,0.92); --chip-border:rgba(255,255,255,0.15); }
  html { scroll-behavior:smooth; }
  html, body { min-height:100%; background:var(--bg); color:var(--fg); font-family:'Poppins',sans-serif; letter-spacing:-0.01em; }
  a { color:inherit; }
  #header { position:fixed; top:0; left:0; right:0; z-index:100; padding:20px 24px; display:flex; align-items:center; justify-content:space-between; gap:12px; pointer-events:none; background:linear-gradient(to bottom, rgba(16,16,16,.95), rgba(16,16,16,0)); }
  #header > * { pointer-events:auto; }
  .hr { display:flex; align-items:center; gap:18px; }
  .chip, #lang-btn { display:inline-flex; align-items:center; height:38px; padding:0 16px; border:1px solid var(--chip-border); border-radius:100px; background:var(--chip-bg); font:400 11px 'Poppins',sans-serif; letter-spacing:.05em; color:#fff; text-decoration:none; cursor:pointer; transition:opacity .2s; }
  .chip:hover, #lang-btn:hover { opacity:.75; }
  #lang-btn { gap:6px; padding:0 14px; font-weight:500; letter-spacing:.08em; }
  #lang-btn .lang-on { opacity:1; } #lang-btn .lang-off { opacity:.35; } #lang-btn .lang-sep { opacity:.3; }
  .navlink { font-size:11px; font-weight:500; letter-spacing:.1em; text-transform:uppercase; text-decoration:none; opacity:.85; }
  .navlink:hover { opacity:1; }

  main { max-width:1180px; margin:0 auto; padding:120px 32px 0; }
  h1 { font-size:clamp(28px,3.6vw,46px); font-weight:600; letter-spacing:-.025em; line-height:1.1; max-width:800px; }
  .lead { margin-top:18px; max-width:620px; font-size:17px; line-height:1.65; color:var(--fg-muted); }
  .jump { margin-top:36px; display:flex; flex-wrap:wrap; gap:8px; }
  .jump a { display:inline-flex; align-items:center; height:32px; padding:0 14px; border:1px solid var(--chip-border); border-radius:100px; font-size:11px; font-weight:500; letter-spacing:.04em; color:var(--fg-muted); text-decoration:none; transition:all .2s; }
  .jump a:hover { color:var(--fg); border-color:rgba(255,255,255,.4); }

  .srv { margin-top:96px; padding-top:48px; border-top:1px solid var(--line); scroll-margin-top:72px; }
  .srv-grid { display:grid; grid-template-columns:minmax(0,5fr) minmax(0,7fr); gap:56px; align-items:center; }
  .srv:nth-of-type(even) .srv-grid { grid-template-columns:minmax(0,7fr) minmax(0,5fr); }
  .srv:nth-of-type(even) .srv-text { order:2; }
  .num { display:block; font-size:11px; letter-spacing:.2em; opacity:.55; margin-bottom:14px; }
  .srv h2 { font-size:clamp(24px,2.6vw,36px); font-weight:600; letter-spacing:-.02em; line-height:1.12; }
  .srv-text p { margin:18px 0 28px; font-size:16px; line-height:1.7; color:rgba(242,242,242,.82); max-width:460px; }
  .srv-img { position:relative; display:block; aspect-ratio:16/10; border-radius:6px; overflow:hidden; background:#0b0b0b center/cover no-repeat; text-decoration:none; }
  .srv-img::after { content:""; position:absolute; inset:0; background:linear-gradient(to top, rgba(0,0,0,.65), transparent 45%); transition:opacity .3s; }
  .srv-img:hover::after { opacity:.7; }
  .srv-img .cap { position:absolute; left:18px; bottom:14px; z-index:1; }
  .srv-img strong { display:block; font-size:15px; font-weight:600; }
  .srv-img small, .card small { display:block; font-size:11px; opacity:.75; margin-top:2px; }
  .cards { margin-top:14px; display:grid; grid-template-columns:repeat(4,1fr); gap:10px; }
  .card { position:relative; display:block; aspect-ratio:16/10; border-radius:4px; overflow:hidden; background:#111 center/cover no-repeat; color:#fff; text-decoration:none; }
  .card::after { content:""; position:absolute; inset:0; background:linear-gradient(to top, rgba(0,0,0,.88), rgba(0,0,0,.35) 45%, transparent 70%); transition:opacity .3s; }
  .card:hover::after { opacity:.75; }
  .card .txt { position:absolute; left:12px; right:12px; bottom:10px; z-index:1; }
  .card strong, .srv-img strong { text-shadow:0 1px 8px rgba(0,0,0,.6); }
  .card strong { display:block; font-size:13px; font-weight:600; letter-spacing:-.01em; line-height:1.25; }
  .btn { display:inline-flex; align-items:center; height:44px; padding:0 24px; border-radius:100px; border:1px solid rgba(255,255,255,.92); background:rgba(255,255,255,.92); color:#000; font:500 12px 'Poppins',sans-serif; letter-spacing:.06em; text-decoration:none; transition:opacity .2s; }
  .btn:hover { opacity:.8; }
  .btn.ghost { background:transparent; color:#fff; border-color:rgba(255,255,255,.35); }
  .btn.ghost:hover { background:#fff; color:#000; opacity:1; }

  .closing { margin-top:110px; padding:64px 0 90px; border-top:1px solid var(--line); text-align:center; }
  .closing h2 { font-size:clamp(24px,2.8vw,38px); font-weight:600; letter-spacing:-.02em; }
  .closing p { margin:12px 0 28px; color:var(--fg-muted); font-size:16px; }
  footer { border-top:1px solid var(--line); padding:20px 32px 28px; display:flex; flex-wrap:wrap; justify-content:space-between; gap:8px 24px; font-size:11px; color:rgba(242,242,242,.55); }
  footer a { text-decoration:none; border-bottom:1px solid rgba(255,255,255,.25); }
  @media (max-width:900px) {
    main { padding:96px 20px 0; } #header { padding:14px; } .navlink { display:none; }
    .srv { margin-top:64px; padding-top:36px; }
    .srv-grid, .srv:nth-of-type(even) .srv-grid { grid-template-columns:1fr; gap:24px; }
    .srv:nth-of-type(even) .srv-text { order:0; }
    .cards { grid-template-columns:repeat(2,1fr); }
    .closing { margin-top:70px; padding:48px 0 70px; } footer { padding:18px 20px 24px; }
  }
  @media (prefers-reduced-motion: reduce) { html { scroll-behavior:auto; } }
</style>
</head>
<body data-title-it="${esc(titleIt)}" data-title-en="${esc(titleEn)}" data-desc-it="${esc(descIt)}" data-desc-en="${esc(descEn)}">

<header id="header">
  <a class="chip" href="/">${bi('← Home', '← Home')}</a>
  <div class="hr">
    <a class="navlink" href="/about">About me</a>
    <a class="navlink" href="/about#contatti">${bi('Contatti', 'Contact')}</a>
    <button id="lang-btn" type="button" aria-label="Cambia lingua / Switch language"><span id="lang-it" class="lang-on">IT</span><span class="lang-sep">|</span><span id="lang-en" class="lang-off">EN</span></button>
  </div>
</header>

<main>
  <h1>${bi(L(S.titolo, 'it'), L(S.titolo, 'en'))}</h1>
  <p class="lead">${bi(L(S.intro, 'it'), L(S.intro, 'en'))}</p>
  <nav class="jump" aria-label="Servizi">${sections.map(s => `<a href="#${esc(s.id)}">${bi(L(s.titolo, 'it'), L(s.titolo, 'en'))}</a>`).join('')}</nav>
${sections.map(secHtml).join('\n')}

  <section class="closing">
    <h2>${bi(L(S.chiusura && S.chiusura.titolo, 'it'), L(S.chiusura && S.chiusura.titolo, 'en'))}</h2>
    <p>${bi(L(S.chiusura && S.chiusura.testo, 'it'), L(S.chiusura && S.chiusura.testo, 'en'))}</p>
    <a class="btn" href="/about#contatti">${bi('Richiedi un preventivo', 'Request a quote')}</a>
  </section>
</main>

<footer>
  <span>© 2026 Valentino Castiglione — P.IVA 01904320932</span>
  <span>Via Mantellin, 3 — 33085 Maniago (PN) — Tel. ${esc(tel.replace('+39 ', ''))} — <a href="/#privacy">Privacy Policy</a></span>
</footer>

<script>
(function () {
  var lang = 'it', body = document.body;
  try { lang = localStorage.getItem('vc-lang') || 'it'; } catch (e) {}
  function applyLang(l) {
    lang = l;
    try { localStorage.setItem('vc-lang', l); } catch (e) {}
    document.documentElement.lang = l;
    document.getElementById('lang-it').className = l === 'it' ? 'lang-on' : 'lang-off';
    document.getElementById('lang-en').className = l === 'en' ? 'lang-on' : 'lang-off';
    document.querySelectorAll('[data-it]').forEach(function (el) { var v = el.getAttribute('data-' + l); if (v != null) el.textContent = v; });
    document.title = body.getAttribute('data-title-' + l) || document.title;
    var md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute('content', body.getAttribute('data-desc-' + l) || md.getAttribute('content'));
  }
  document.getElementById('lang-btn').addEventListener('click', function () { applyLang(lang === 'it' ? 'en' : 'it'); });
  if (lang !== 'it') applyLang(lang);
})();
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(OUT, 'servizi.html'), html);
console.log('✔ servizi.html generata (' + sections.map(s => s.id + ':' + s.list.length).join(', ') + ')');
