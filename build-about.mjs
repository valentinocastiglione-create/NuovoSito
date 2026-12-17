#!/usr/bin/env node
/*
 * build-about.mjs — genera la pagina /about ("About me") con la sezione Contatti in fondo (#contatti)
 *
 * Legge:   contenuti.json  (blocco "about" + "profilo" + "ui")
 * Scrive:  about.html
 * Uso:     node build-about.mjs        (Node 18+, nessuna libreria)
 * La foto è il file indicato in about.foto: se non esiste, la pagina esce senza foto.
 */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.dirname(fileURLToPath(import.meta.url));
const SITE = 'https://www.valentinocastiglione.com';
const MARK = '<!-- generato da build-about.mjs: non modificare a mano, modifica contenuti.json -->';
const esc = s => String(s ?? '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;');
const L = (v, lang) => (v && typeof v === 'object') ? (v[lang] ?? v.it ?? v.en ?? '') : (v ?? '');
const data = JSON.parse(fs.readFileSync(path.join(ROOT, 'contenuti.json'), 'utf8'));
const A = data.about || {};
const P = data.profilo || {};
const C = P.contatti || {};
const bi = (it, en, tag = 'span', attrs = '') => `<${tag}${attrs} data-it="${esc(it)}" data-en="${esc(en)}">${esc(it)}</${tag}>`;
const paras = t => String(t || '').replace(/\r/g, '').trim().split(/\n{2,}/).filter(Boolean).map(x => `<p>${esc(x.trim()).replace(/\n/g, '<br>')}</p>`).join('');
const bih = (it, en, tag, attrs) => `<${tag}${attrs} data-html-it="${esc(paras(it))}" data-html-en="${esc(paras(en))}">${paras(it)}</${tag}>`;

const fotoPath = A.foto && fs.existsSync(path.join(ROOT, A.foto)) ? '/' + A.foto.replace(/^\/+/, '') : '';
if (A.foto && !fotoPath) console.warn('⚠ foto non trovata (' + A.foto + '): la pagina esce senza foto');
const roleIt = L(P.ruolo, 'it') || 'Regista & DOP', roleEn = L(P.ruolo, 'en') || roleIt;
const name = P.nome || 'Valentino Castiglione';
const descIt = 'Valentino Castiglione, regista e direttore della fotografia di Maniago (Pordenone). Video per aziende, musica e documentari, riprese con drone. Scrivimi per un preventivo.';
const descEn = 'Valentino Castiglione, director and cinematographer from Maniago (Pordenone, Italy). Videos for businesses, music and documentaries, drone cinematography. Get in touch for a quote.';
const titleIt = 'About me | Valentino Castiglione, videomaker Pordenone';
const titleEn = 'About me | Valentino Castiglione, videomaker Pordenone, Italy';
const wa = String(A.whatsapp || '').replace(/\D/g, '');
const tel = A.telefono || '+39 346 7119244';
const [mailUser, mailDomain] = String(C.email || 'info@valentinocastiglione.com').split('@');
const social = [['Instagram', C.instagram], ['LinkedIn', C.linkedin]].filter(x => /^https?:\/\//.test(x[1] || ''));

const ld = {
  '@context': 'https://schema.org',
  '@graph': [
    { '@type': 'Person', '@id': SITE + '/#persona', name, url: SITE + '/about', jobTitle: roleIt,
      address: { '@type': 'PostalAddress', streetAddress: 'Via Mantellin, 3', postalCode: '33085', addressLocality: 'Maniago', addressRegion: 'PN', addressCountry: 'IT' },
      telephone: tel, sameAs: social.map(s => s[1]), ...(fotoPath ? { image: SITE + fotoPath } : {}) },
    { '@type': 'BreadcrumbList', itemListElement: [
      { '@type': 'ListItem', position: 1, name, item: SITE + '/' },
      { '@type': 'ListItem', position: 2, name: 'About me', item: SITE + '/about' } ] }
  ]
};

const types = [['documentario', 'Documentario', 'Documentary'], ['fiction', 'Fiction', 'Fiction'], ['social-ad', 'Social Ad', 'Social Ad'], ['music-video', 'Music Video', 'Music Video'], ['drone', 'Riprese drone', 'Drone cinematography'], ['altro', 'Altro', 'Other']];
const typeBtns = types.map(([id, it, en]) => `<label class="opt"><input type="radio" name="tipo_progetto" value="${esc(it)}" data-id="${id}"><span data-it="${esc(it)}" data-en="${esc(en)}">${esc(it)}</span></label>`).join('');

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
<meta name="author" content="${esc(name)}">
<link rel="canonical" href="${SITE}/about">
<meta property="og:type" content="profile">
<meta property="og:locale" content="it_IT">
<meta property="og:site_name" content="${esc(name)}">
<meta property="og:title" content="${esc(titleIt)}">
<meta property="og:description" content="${esc(descIt)}">
<meta property="og:url" content="${SITE}/about">
<meta property="og:image" content="${SITE}${fotoPath || '/CONTENUTI_SITO/og-image.png'}">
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
  .navlink { font-size:11px; font-weight:500; letter-spacing:.1em; text-transform:uppercase; text-decoration:none; text-shadow:0 1px 6px rgba(0,0,0,.7); opacity:.85; }
  .navlink:hover { opacity:1; }

  main { max-width:1080px; margin:0 auto; padding:104px 32px 0; }
  .intro-grid { display:grid; grid-template-columns:minmax(0,5fr) minmax(0,7fr); gap:56px; align-items:start; }
  .intro-grid.nophoto { grid-template-columns:1fr; }
  .portrait { width:100%; aspect-ratio:4/5; border-radius:6px; overflow:hidden; background:#0b0b0b; position:sticky; top:96px; }
  .portrait img { width:100%; height:100%; object-fit:cover; object-position:50% 25%; display:block; filter:grayscale(1) contrast(1.04); }
  .claim { display:block; font-size:11px; font-weight:500; letter-spacing:.28em; text-transform:uppercase; color:var(--fg-muted); margin-bottom:18px; }
  .sec2 { margin-top:56px; padding-top:40px; border-top:1px solid var(--line); max-width:680px; }
  .sec2 h2 { font-size:clamp(22px,2.4vw,30px); font-weight:600; letter-spacing:-.02em; line-height:1.15; text-transform:uppercase; }
  .sec2 .bio { margin-top:22px; }
  h1 { font-size:clamp(28px,3.6vw,46px); font-weight:600; letter-spacing:-.025em; line-height:1.08; }
  .role { margin-top:10px; font-size:12px; letter-spacing:.18em; text-transform:uppercase; color:var(--fg-muted); }
  .bio { margin-top:36px; max-width:680px; font-size:16px; line-height:1.75; color:rgba(242,242,242,.86); }
  .bio p + p { margin-top:1.2em; }

  #contatti { margin-top:120px; padding:64px 0 80px; border-top:1px solid var(--line); scroll-margin-top:24px; }
  .label { display:block; font-size:10px; letter-spacing:.2em; text-transform:uppercase; opacity:.6; margin-bottom:16px; }
  #contatti h2 { font-size:clamp(24px,2.6vw,34px); font-weight:600; letter-spacing:-.02em; margin-bottom:10px; }
  .intro { color:var(--fg-muted); font-size:15px; line-height:1.6; margin-bottom:44px; max-width:560px; }
  .cols { display:grid; grid-template-columns:repeat(3,1fr); gap:40px; }
  .cols ul { list-style:none; font-size:15px; line-height:2; }
  .cols a { text-decoration:none; border-bottom:1px solid rgba(255,255,255,.25); padding-bottom:1px; transition:border-color .2s; }
  .cols a:hover { border-color:#fff; }
  .addr { font-size:15px; line-height:1.8; color:var(--fg-muted); }
  .addr b { color:var(--fg); font-weight:500; }
  .quote-cta { margin-top:56px; }
  .btn { display:inline-flex; align-items:center; height:48px; padding:0 28px; border-radius:100px; border:1px solid rgba(255,255,255,.92); background:rgba(255,255,255,.92); color:#000; font:500 13px 'Poppins',sans-serif; letter-spacing:.06em; cursor:pointer; transition:opacity .2s; }
  .btn:hover { opacity:.8; }
  .btn.ghost { background:transparent; color:#fff; border-color:var(--chip-border); }
  .btn[disabled] { opacity:.5; cursor:default; }

  #quote-form { display:none; margin-top:32px; max-width:620px; border:1px solid var(--line); border-radius:10px; padding:28px; }
  #quote-form.open { display:block; }
  .step { display:none; } .step.on { display:block; }
  .progress { font-size:10px; letter-spacing:.2em; text-transform:uppercase; opacity:.6; margin-bottom:6px; }
  .step h3 { font-size:20px; font-weight:600; letter-spacing:-.015em; margin-bottom:20px; }
  .opts { display:flex; flex-wrap:wrap; gap:8px; margin-bottom:22px; }
  .opt input { position:absolute; opacity:0; pointer-events:none; }
  .opt span { display:inline-flex; align-items:center; height:34px; padding:0 15px; border:1px solid var(--chip-border); border-radius:100px; font-size:12px; font-weight:500; color:var(--fg-muted); cursor:pointer; transition:all .2s; }
  .opt:hover span { color:var(--fg); border-color:rgba(255,255,255,.4); }
  .opt input:checked + span { background:#fff; color:#000; border-color:#fff; }
  .opt input:focus-visible + span { outline:2px solid #fff; outline-offset:2px; }
  .fld { margin-bottom:18px; }
  .fld label { display:block; font-size:12px; color:var(--fg-muted); margin-bottom:6px; }
  .fld input[type=text], .fld input[type=email], .fld input[type=tel], .fld textarea { width:100%; background:transparent; border:1px solid var(--line); border-radius:6px; color:var(--fg); font:400 15px 'Poppins',sans-serif; padding:11px 13px; }
  .fld textarea { resize:vertical; min-height:130px; }
  .fld input:focus, .fld textarea:focus { outline:none; border-color:rgba(255,255,255,.6); }
  .chk { display:flex; gap:10px; align-items:flex-start; font-size:12px; line-height:1.5; color:var(--fg-muted); margin-bottom:22px; }
  .chk input { margin-top:3px; }
  .nav-row { display:flex; gap:10px; align-items:center; }
  .hp { position:absolute; left:-9999px; width:1px; height:1px; overflow:hidden; }
  #form-msg { margin-top:16px; font-size:14px; line-height:1.6; }
  #form-msg.err { color:#ff9a9a; }
  #sent { display:none; padding:8px 0; } #sent h3 { font-size:22px; font-weight:600; margin-bottom:10px; } #sent p { color:var(--fg-muted); line-height:1.6; }

  footer { border-top:1px solid var(--line); padding:20px 32px 28px; display:flex; flex-wrap:wrap; justify-content:space-between; gap:8px 24px; font-size:11px; color:rgba(242,242,242,.55); }
  footer a { text-decoration:none; border-bottom:1px solid rgba(255,255,255,.25); }
  @media (max-width:760px) {
    main { padding:92px 20px 0; } #header { padding:14px 14px; }
    .intro-grid { grid-template-columns:1fr; gap:32px; } .portrait { position:static; }
    .cols { grid-template-columns:1fr; gap:30px; }
    #contatti { margin-top:80px; padding:48px 0 60px; }
    #quote-form { padding:20px; } footer { padding:18px 20px 24px; }
    .navlink { display:none; }
  }
</style>
</head>
<body data-title-it="${esc(titleIt)}" data-title-en="${esc(titleEn)}" data-desc-it="${esc(descIt)}" data-desc-en="${esc(descEn)}">

<header id="header">
  <a class="chip" href="/">${bi('← Home', '← Home')}</a>
  <div class="hr">
    <a class="navlink" href="#contatti">${bi('Contatti ↓', 'Contact ↓')}</a>
    <button id="lang-btn" type="button" aria-label="Cambia lingua / Switch language"><span id="lang-it" class="lang-on">IT</span><span class="lang-sep">|</span><span id="lang-en" class="lang-off">EN</span></button>
  </div>
</header>

<main>
  <div class="intro-grid${fotoPath ? '' : ' nophoto'}">
${fotoPath ? `    <div class="portrait"><img src="${esc(fotoPath)}" alt="${esc(L(A.fotoAlt, 'it') || name)}" data-alt-it="${esc(L(A.fotoAlt, 'it') || name)}" data-alt-en="${esc(L(A.fotoAlt, 'en') || name)}" width="1200" height="1800" fetchpriority="high"></div>
` : ''}    <div class="intro-text">
${A.claim ? `      <span class="claim">${bi(L(A.claim, 'it'), L(A.claim, 'en'))}</span>\n` : ''}      <h1>${esc(name)}</h1>
      <p class="role">${bi(roleIt, roleEn)}</p>
      ${bih(L(A.testo, 'it'), L(A.testo, 'en'), 'div', ' class="bio"')}
${A.sezione2 ? `      <div class="sec2">
        <h2>${bi(L(A.sezione2.titolo, 'it'), L(A.sezione2.titolo, 'en'))}</h2>
        ${bih(L(A.sezione2.testo, 'it'), L(A.sezione2.testo, 'en'), 'div', ' class="bio"')}
      </div>\n` : ''}    </div>
  </div>

  <section id="contatti" aria-labelledby="contatti-t">
    <span class="label">${bi('Contatti', 'Contact')}</span>
    <h2 id="contatti-t">${bi('Parliamo del tuo progetto', "Let's talk about your project")}</h2>
    <p class="intro">${bi(L(A.contattiIntro, 'it'), L(A.contattiIntro, 'en'))}</p>
    <div class="cols">
      <div>
        <span class="label">${bi('Scrivimi', 'Write to me')}</span>
        <ul>
          <li><a href="#" id="mail" data-u="${esc(mailUser)}" data-d="${esc(mailDomain)}">${bi('Email', 'Email')}</a></li>
${wa ? `          <li><a href="https://wa.me/${wa}" target="_blank" rel="noopener noreferrer">WhatsApp</a></li>\n` : ''}          <li><a href="tel:${esc(tel.replace(/[^+\d]/g, ''))}">${esc(tel)}</a></li>
        </ul>
      </div>
      <div>
        <span class="label">${bi('Dove', 'Where')}</span>
        <p class="addr"><b>Maniago (PN)</b><br>Via Mantellin, 3<br>33085 Maniago, ${bi('Friuli Venezia Giulia', 'Friuli Venezia Giulia, Italy')}</p>
      </div>
      <div>
        <span class="label">${bi('Seguimi', 'Follow')}</span>
        <ul>
${social.map(([n, u]) => `          <li><a href="${esc(u)}" target="_blank" rel="noopener noreferrer">${n}</a></li>`).join('\n')}
        </ul>
      </div>
    </div>

    <div class="quote-cta">
      <button type="button" class="btn" id="open-form" aria-expanded="false" aria-controls="quote-form">${bi('Richiedi un preventivo', 'Request a quote')}</button>
    </div>

    <form id="quote-form" action="https://formspree.io/f/mvzyvpdq" method="POST" novalidate>
      <input type="hidden" name="_subject" value="Richiesta preventivo dal sito (About me)">
      <div class="hp" aria-hidden="true"><label>Non compilare <input type="text" name="_gotcha" tabindex="-1" autocomplete="off"></label></div>

      <div class="step on" data-step="1">
        <div class="progress">${bi('Passo 1 di 3', 'Step 1 of 3')}</div>
        <h3>${bi('Che progetto hai in mente?', 'What project do you have in mind?')}</h3>
        <div class="opts" role="radiogroup" aria-label="Tipo di progetto">${typeBtns}</div>
        <div class="fld"><label for="f-desc">${bi("Raccontami l'idea", 'Tell me your idea')} *</label><textarea id="f-desc" name="descrizione" maxlength="1500" required></textarea></div>
        <div class="nav-row"><button type="button" class="btn" data-next>${bi('Avanti', 'Next')}</button></div>
      </div>

      <div class="step" data-step="2">
        <div class="progress">${bi('Passo 2 di 3', 'Step 2 of 3')}</div>
        <h3>${bi('Quando e dove?', 'When and where?')}</h3>
        <div class="fld"><label for="f-when">${bi('Tempistiche (facoltativo)', 'Timing (optional)')}</label><input type="text" id="f-when" name="tempistiche" maxlength="200"></div>
        <div class="fld"><label for="f-where">${bi('Dove si gira?', 'Where will it be filmed?')}</label><input type="text" id="f-where" name="luogo" maxlength="200"></div>
        <div class="nav-row"><button type="button" class="btn ghost" data-prev>${bi('Indietro', 'Back')}</button><button type="button" class="btn" data-next>${bi('Avanti', 'Next')}</button></div>
      </div>

      <div class="step" data-step="3">
        <div class="progress">${bi('Passo 3 di 3', 'Step 3 of 3')}</div>
        <h3>${bi('Come ti contatto?', 'How do I reach you?')}</h3>
        <div class="fld"><label for="f-name">${bi('Nome', 'Name')} *</label><input type="text" id="f-name" name="nome" maxlength="120" autocomplete="name" required></div>
        <div class="fld"><label for="f-mail">Email *</label><input type="email" id="f-mail" name="email" maxlength="200" autocomplete="email" required></div>
        <div class="fld"><label for="f-tel">${bi('Telefono (facoltativo)', 'Phone (optional)')}</label><input type="tel" id="f-tel" name="telefono" maxlength="40" autocomplete="tel"></div>
        <label class="chk"><input type="checkbox" name="privacy" id="f-priv" required><span data-html-it="${esc('Acconsento al trattamento dei miei dati secondo la <a href="/#privacy">Privacy Policy</a>. *')}" data-html-en="${esc('I agree to the processing of my data according to the <a href="/#privacy">Privacy Policy</a>. *')}">Acconsento al trattamento dei miei dati secondo la <a href="/#privacy">Privacy Policy</a>. *</span></label>
        <div class="nav-row"><button type="button" class="btn ghost" data-prev>${bi('Indietro', 'Back')}</button><button type="submit" class="btn" id="send">${bi('Invia richiesta', 'Send request')}</button></div>
        <p id="form-msg" role="status" aria-live="polite"></p>
      </div>

      <div id="sent" tabindex="-1">
        <h3>${bi('Messaggio inviato.', 'Message sent.')}</h3>
        <p>${bi('Grazie per avermi scritto. Ti rispondo entro 48 ore.', "Thank you for getting in touch. I'll reply within 48 hours.")}</p>
      </div>
    </form>
  </section>
</main>

<footer>
  <span>© 2026 ${esc(name)} — P.IVA 01904320932</span>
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
    document.querySelectorAll('[data-html-it]').forEach(function (el) { var v = el.getAttribute('data-html-' + l); if (v != null) el.innerHTML = v; });
    document.querySelectorAll('img[data-alt-it]').forEach(function (el) { el.alt = el.getAttribute('data-alt-' + l); });
    document.title = body.getAttribute('data-title-' + l) || document.title;
    var md = document.querySelector('meta[name="description"]');
    if (md) md.setAttribute('content', body.getAttribute('data-desc-' + l) || md.getAttribute('content'));
  }
  document.getElementById('lang-btn').addEventListener('click', function () { applyLang(lang === 'it' ? 'en' : 'it'); });
  if (lang !== 'it') applyLang(lang);

  // email: composta solo nel browser, non scritta nel codice della pagina
  var mail = document.getElementById('mail');
  var addr = mail.getAttribute('data-u') + '@' + mail.getAttribute('data-d');
  mail.href = 'mailto:' + addr;
  mail.title = addr;

  // form in 3 passaggi
  var form = document.getElementById('quote-form'), openBtn = document.getElementById('open-form');
  var steps = [].slice.call(form.querySelectorAll('.step')), cur = 0;
  function show(n) {
    cur = n;
    steps.forEach(function (s, i) { s.classList.toggle('on', i === n); });
    var f = steps[n].querySelector('textarea, input[type=text], input[type=email]');
    if (f && form.classList.contains('open')) f.focus({ preventScroll: true });
  }
  function openForm(focus) {
    form.classList.add('open'); openBtn.setAttribute('aria-expanded', 'true');
    if (focus) show(cur);
  }
  openBtn.addEventListener('click', function () {
    if (form.classList.contains('open')) { form.classList.remove('open'); openBtn.setAttribute('aria-expanded', 'false'); }
    else openForm(true);
  });
  function valid(n) {
    var fields = [].slice.call(steps[n].querySelectorAll('input, textarea'));
    for (var i = 0; i < fields.length; i++) if (!fields[i].checkValidity()) { fields[i].reportValidity(); return false; }
    return true;
  }
  form.addEventListener('click', function (e) {
    var t = e.target.closest('[data-next], [data-prev]'); if (!t) return;
    if (t.hasAttribute('data-next')) { if (valid(cur)) show(cur + 1); } else show(cur - 1);
  });
  // tipo progetto precompilato da ?tipo=documentario (arriva dalle pagine progetto)
  var q = new URLSearchParams(location.search).get('tipo');
  if (q) {
    var ids = { 'documentary': 'documentario', 'music_video': 'music-video', 'social_ad': 'social-ad' };
    q = (ids[q] || q).toLowerCase();
    var r = form.querySelector('input[data-id="' + q + '"]');
    if (r) { r.checked = true; openForm(false); }
  }
  form.addEventListener('submit', function (e) {
    e.preventDefault();
    if (!valid(2)) return;
    var btn = document.getElementById('send'), msg = document.getElementById('form-msg');
    btn.disabled = true; msg.className = ''; msg.textContent = '';
    fetch(form.action, { method: 'POST', body: new FormData(form), headers: { 'Accept': 'application/json' } })
      .then(function (res) {
        if (!res.ok) throw new Error('http');
        steps.forEach(function (s) { s.classList.remove('on'); });
        var ok = document.getElementById('sent'); ok.style.display = 'block'; ok.focus();
      })
      .catch(function () {
        btn.disabled = false; msg.className = 'err';
        msg.textContent = lang === 'en' ? 'Something went wrong. Please try again or write to me by email.' : "Qualcosa non ha funzionato. Riprova o scrivimi via email.";
      });
  });
})();
</script>
</body>
</html>
`;
fs.writeFileSync(path.join(ROOT, 'about.html'), html);
console.log('✔ about.html generata' + (fotoPath ? '' : ' (senza foto)'));
