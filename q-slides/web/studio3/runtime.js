/* The code every activity carries inside the slide, plus the builder that turns
   activity data into one self-contained HTML file. */
(() => {
'use strict';

function studioRuntime(makeQR) {
  const data = JSON.parse(document.getElementById('studio-data').textContent);
  const app = document.getElementById('app');
  const S = {data, settings: data.settings, items: data.items, save() {}};

  const el = S.el = (tag, props, ...kids) => {
    const node = document.createElement(tag);
    for (const [k, v] of Object.entries(props || {})) {
      if (v === undefined || v === null || v === false) continue;
      if (k === 'class') node.className = v;
      else if (k === 'text') node.textContent = v;
      else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
      else node.setAttribute(k, v === true ? '' : v);
    }
    for (const kid of kids.flat()) if (kid !== null && kid !== undefined && kid !== false) node.append(kid.nodeType ? kid : String(kid));
    return node;
  };
  S.button = (label, onclick, props = {}) => el('button', {type: 'button', onclick, ...props}, label);

  if (data.phone) document.body.classList.add('phone-player');
  S.phoneAnswer = (answers, index) => {
    if (!data.phone) return null;
    const input = el('textarea', {rows: 3, 'aria-label': 'Your answer', placeholder: 'Try the question before checking the answer.',
      oninput: event => { answers[index] = event.target.value; S.save(); }});
    input.value = answers[index] || '';
    return el('label', {class: 'phone-answer'}, 'Your answer (optional)', input);
  };

  const heading = el('h1', {text: data.title});
  const meta = el('p', {class: 'meta', 'aria-live': 'polite'});
  S.header = el('header', {}, heading, meta);
  S.stage = el('main', {class: 'stage'});
  S.bar = el('footer', {class: 'bar'});
  app.append(S.header, S.stage, S.bar);
  S.meta = text => { meta.textContent = text; };

  S.shuffle = list => {
    const out = list.slice();
    for (let i = out.length - 1; i > 0; i--) { const j = Math.floor(Math.random() * (i + 1)); [out[i], out[j]] = [out[j], out[i]]; }
    return out;
  };
  S.time = seconds => {
    const s = Math.max(0, Math.round(seconds)), h = Math.floor(s / 3600), m = Math.floor(s / 60) % 60, r = String(s % 60).padStart(2, '0');
    return h ? `${h}:${String(m).padStart(2, '0')}:${r}` : `${m}:${r}`;
  };

  /* Shrink type until a box fits, so there is nothing to scroll. */
  /* Shrink text until it fits, but never below a readable size: past that, the box scrolls instead. */
  S.floor = min => Math.max(min, Math.min(1, 9 / (parseFloat(getComputedStyle(document.documentElement).fontSize) * 1.15)));
  S.fit = (box, min = 0.4) => {
    let scale = 1;
    const floor = S.floor(min);
    const spills = () => box.scrollHeight > box.clientHeight + 1 || box.scrollWidth > box.clientWidth + 1;
    box.classList.remove('spills');
    box.style.setProperty('--fit', '1');
    while (scale > floor && spills()) {
      scale = Math.max(floor, scale - 0.05);
      box.style.setProperty('--fit', scale.toFixed(2));
    }
    box.classList.toggle('spills', box.scrollHeight > box.clientHeight + 1);
  };
  S.onResize = fn => {
    let frame = 0;
    window.addEventListener('resize', () => { cancelAnimationFrame(frame); frame = requestAnimationFrame(fn); });
  };

  /* A scrolling area with its own up and down buttons, for show screens where the wheel does not arrive. */
  S.pager = box => {
    box.classList.add('scroll');
    const move = direction => { box.scrollBy({top: direction * box.clientHeight * 0.8, behavior: 'smooth'}); };
    const up = S.button('▲', () => move(-1), {class: 'page-up', 'aria-label': 'Scroll up'});
    const down = S.button('▼', () => move(1), {class: 'page-down', 'aria-label': 'Scroll down'});
    const nav = el('div', {class: 'pager'}, up, down);
    const update = () => {
      nav.hidden = box.scrollHeight <= box.clientHeight + 2;
      up.disabled = box.scrollTop <= 1;
      down.disabled = box.scrollTop + box.clientHeight >= box.scrollHeight - 2;
    };
    box.addEventListener('scroll', update, {passive: true});
    S.onResize(update);
    return {nav, update: () => requestAnimationFrame(update)};
  };

  /* The wheel scrolls what is under the pointer and never travels on to the slide show. */
  window.addEventListener('wheel', event => {
    if (event.ctrlKey || data.phone) return;
    event.preventDefault();
    const unit = event.deltaMode === 1 ? 18 : event.deltaMode === 2 ? window.innerHeight : 1;
    for (let node = event.target; node && node.nodeType === 1; node = node.parentElement) {
      if (node.scrollHeight <= node.clientHeight + 1) continue;
      if (!/(auto|scroll)/.test(getComputedStyle(node).overflowY)) continue;
      node.scrollTop += event.deltaY * unit;
      break;
    }
  }, {passive: false});

  let toastNode, toastTimer;
  S.toast = text => {
    toastNode?.remove();
    clearTimeout(toastTimer);
    toastNode = el('div', {class: 'toast', role: 'status'}, text);
    document.body.append(toastNode);
    toastTimer = setTimeout(() => toastNode.remove(), 3500);
  };

  const open = [];
  S.sheet = (title, ...kids) => {
    const back = document.activeElement;
    const sheet = el('div', {class: 'sheet', role: 'dialog', 'aria-modal': 'true', 'aria-label': title}, el('h2', {text: title}), ...kids);
    const veil = el('div', {class: 'veil'}, sheet);
    const close = () => {
      veil.remove();
      const i = open.indexOf(close);
      if (i >= 0) open.splice(i, 1);
      if (back && back !== document.body) back.focus?.();
    };
    veil.addEventListener('click', event => { if (event.target === veil) close(); });
    open.push(close);
    document.body.append(veil);
    return {close, sheet};
  };

  S.report = (title, rows) => {
    const list = el('ol', {class: 'report-list'}, rows.map(([heading, ...details]) =>
      el('li', {}, el('b', {text: heading}), details.filter(Boolean).map(text => el('p', {text})))));
    const panel = S.sheet(title, list);
    if (data.phone && data.type === 'detective') {
      panel.sheet.classList.add('print-report');
      panel.sheet.prepend(el('h1', {class: 'print-title', text: data.title || 'Source detective'}));
      panel.sheet.append(S.button('Print or save PDF', () => window.print()));
    }
    const copy = S.button('Select report to copy', () => {
      const range = document.createRange();
      range.selectNodeContents(list);
      const selection = window.getSelection();
      selection.removeAllRanges();
      selection.addRange(range);
      S.toast('Press Command+C or Ctrl+C to copy the report.');
    });
    const close = S.button('Close', panel.close);
    panel.sheet.append(el('div', {class: 'row'}, copy, close));
    close.focus();
  };

  /* Escape closes anything open here. Otherwise it is left alone so PowerPoint can receive it. */
  window.addEventListener('keydown', event => {
    if (event.key !== 'Escape' || event.repeat) return;
    if (open.length) { event.preventDefault(); event.stopPropagation(); open[open.length - 1](); return; }
    document.activeElement?.blur?.();
    try { window.parent.focus(); } catch { /* The host may not allow it. */ }
    S.toast('Keyboard released. Press Esc again, or choose End show under the slide.');
  }, true);

  /* A clicked button must not stay armed for a presenter remote's Enter or Space. */
  document.addEventListener('click', event => {
    if (event.detail > 0) event.target.closest?.('button')?.blur();
  });

  let audio;
  const wake = () => {
    try { audio ||= new (window.AudioContext || window.webkitAudioContext)(); audio.resume?.(); } catch { /* No sound available. */ }
  };
  document.addEventListener('pointerdown', wake, {once: true});
  S.chime = (times = 1) => {
    wake();
    if (!audio) return;
    for (let i = 0; i < times; i++) {
      const at = audio.currentTime + i * 0.45;
      for (const [frequency, level] of [[880, 0.22], [1318, 0.1]]) {
        const tone = audio.createOscillator(), gain = audio.createGain();
        tone.frequency.value = frequency;
        gain.gain.setValueAtTime(0.0001, at);
        gain.gain.exponentialRampToValueAtTime(level, at + 0.02);
        gain.gain.exponentialRampToValueAtTime(0.0001, at + 0.4);
        tone.connect(gain).connect(audio.destination);
        tone.start(at);
        tone.stop(at + 0.42);
      }
    }
  };

  /* Save work done on the slide, through the player's saved-progress channel. */
  S.persist = ({snapshot, restore, reset}) => {
    if (data.phone) {
      const key = 'qslides-phone-v1:' + location.pathname + location.search + location.hash;
      try { const saved = localStorage.getItem(key); if (saved) restore(JSON.parse(saved)); } catch { /* Fresh session. */ }
      S.save = () => {
        try { localStorage.setItem(key, JSON.stringify(snapshot())); }
        catch { S.toast('Your browser could not save this progress. Take a screenshot to keep it.'); }
      };
      return;
    }
    const token = document.documentElement.dataset.qslidesResume;
    let port = null, last = JSON.stringify(snapshot()), timer;
    S.save = () => {
      clearTimeout(timer);
      timer = setTimeout(() => {
        const state = snapshot(), text = JSON.stringify(state);
        if (text === last) return;
        last = text;
        if (text.length > 64000) { S.toast('This slide is too full to save any more.'); return; }
        port?.postMessage({type: 'save', state});
      }, 350);
    };
    if (!token || window.parent === window) return;
    window.addEventListener('message', event => {
      if (port || event.source !== window.parent || event.data?.type !== 'qslides-progress-connect' || !event.ports[0]) return;
      port = event.ports[0];
      port.onmessage = ({data: message}) => {
        if (message?.type === 'restore' && message.state) { try { restore(message.state); last = JSON.stringify(snapshot()); } catch { reset(); } }
        if (message?.type === 'reset') { reset(); S.save(); }
      };
    });
    window.parent.postMessage({type: 'qslides-progress-ready', kind: 'qblit', token}, '*');
  };

  if (makeQR) S.qr = text => {
    const grid = makeQR(text), size = grid.length, ns = 'http://www.w3.org/2000/svg';
    let path = '';
    grid.forEach((row, y) => row.forEach((dark, x) => { if (dark) path += `M${x} ${y}h1v1h-1z`; }));
    const svg = document.createElementNS(ns, 'svg');
    svg.setAttribute('viewBox', `-4 -4 ${size + 8} ${size + 8}`);
    svg.setAttribute('class', 'qr');
    svg.setAttribute('role', 'img');
    svg.setAttribute('aria-label', 'QR code');
    svg.setAttribute('shape-rendering', 'crispEdges');
    const back = document.createElementNS(ns, 'rect');
    for (const [k, v] of [['x', -4], ['y', -4], ['width', size + 8], ['height', size + 8], ['fill', '#fff']]) back.setAttribute(k, v);
    const marks = document.createElementNS(ns, 'path');
    marks.setAttribute('d', path);
    marks.setAttribute('fill', '#000');
    svg.append(back, marks);
    return svg;
  };
  S.studentLink = url => {
    const input = el('input', {value: url, readonly: true, 'aria-label': 'Audience activity link', onfocus: e => e.target.select()});
    return el('details', {class: 'student-link'}, el('summary', {text: 'Copy the audience link'}),
      el('p', {text: 'Select the link and copy it into your course or meeting chat.'}), input);
  };
  S.showQR = url => {
    const graphic = el('div', {style:'width:min(70vw,58vh);aspect-ratio:1;margin:auto'}, S.qr(url));
    const dialog = S.sheet('Scan for your own copy', graphic, el('p', {text:'Use the activity on your device. Your responses stay with you.'}), S.studentLink(url));
    const close = S.button('Close', dialog.close);
    dialog.sheet.append(close);
    close.focus();
  };
  if (data.joinUrl && data.type !== 'bingo') S.header.append(S.button('Share a personal copy', () => S.showQR(data.joinUrl)));
  return S;
}

const THEME_VARS = {
  paper: ['#ffffff', '#ffffff', '#192143', '#515b75', '#c4cad9', '#48398f', '#ffffff'],
  midnight: ['#10142e', '#1b2147', '#f3f4ff', '#a9aed3', '#343c6e', '#9d94ff', '#12163a'],
  lightwave: ['linear-gradient(135deg,#efe9ff 0%,#e4f6ff 60%,#effff6 100%)', '#ffffff', '#1d1b45', '#585782', '#d5d2f0', '#5b3fe6', '#ffffff'],
  ocean: ['#07374d', '#0d4a64', '#ecfaff', '#a4cfdd', '#1f6a85', '#3fd8c9', '#042a33'],
  forest: ['#10291f', '#193a2c', '#f0faf3', '#a9ccb7', '#2d5a45', '#8be39a', '#0c2418'],
  sunset: ['#2c1434', '#40204a', '#fff2ec', '#dcb4c6', '#653a6c', '#ff9466', '#33120a'],
  crimson: ['#fffafa', '#ffffff', '#3b0b15', '#7d4a54', '#efd3d8', '#b3163a', '#ffffff'],
  lavender: ['#f2eefb', '#ffffff', '#2d2452', '#675e8c', '#dbd2f2', '#6f4fd0', '#ffffff'],
  citrus: ['#fff8dc', '#fffef6', '#30290a', '#6f6636', '#ecdf9f', '#a95e00', '#ffffff'],
  slate: ['#2b3242', '#384157', '#eff2f8', '#b4bccd', '#505b76', '#8dbcff', '#101c33'],
  chalk: ['#233a31', '#2d4a3f', '#f5f6ee', '#b9cabd', '#4e6f60', '#ffe27d', '#2b2a10'],
  contrast: ['#000000', '#000000', '#ffffff', '#ffffff', '#ffffff', '#ffeb00', '#000000']
};

const HEX = /^#[0-9a-f]{6}$/i;
const rgb = hex => [1, 3, 5].map(i => parseInt(hex.slice(i, i + 2), 16));
const mix = (a, b, share) => '#' + rgb(a).map((v, i) => Math.round(v * share + rgb(b)[i] * (1 - share)).toString(16).padStart(2, '0')).join('');
const brightness = hex => rgb(hex).map(v => { v /= 255; return v <= 0.03928 ? v / 12.92 : ((v + 0.055) / 1.055) ** 2.4; })
  .reduce((sum, v, i) => sum + v * [0.2126, 0.7152, 0.0722][i], 0);
const contrast = (a, b) => { const [hi, lo] = [brightness(a), brightness(b)].sort((x, y) => y - x); return (hi + 0.05) / (lo + 0.05); };
const readable = bg => contrast(bg, '#111322') >= contrast(bg, '#ffffff') ? '#111322' : '#ffffff';

/* The seven colours of a theme. "custom" takes "background text accent" and keeps text readable. */
function palette(settings = {}) {
  if (settings.theme !== 'custom') return Object.hasOwn(THEME_VARS, settings.theme) ? THEME_VARS[settings.theme] : THEME_VARS.paper;
  let [bg, ink, accent] = String(settings.colours || '').trim().split(/\s+/);
  if (![bg, ink, accent].every(c => HEX.test(c || ''))) return THEME_VARS.paper;
  if (contrast(bg, ink) < 4.5) ink = readable(bg);
  if (contrast(bg, accent) < 2) accent = mix(accent, ink, 0.45);
  const light = brightness(bg) > 0.35;
  const panel = light ? mix('#ffffff', bg, 0.65) : mix('#ffffff', bg, 0.07);
  return [bg, panel, ink, mix(ink, bg, 0.72), mix(ink, bg, 0.18), accent, readable(accent)];
}

function themeCSS(settings = {}, publicSample = false) {
  const [bg, panel, ink, muted, line, themeAccent, accentInk] = palette(settings);
  const accent = publicSample && settings.theme === 'paper' ? '#145cc4' : themeAccent;
  const solid = bg.startsWith('#') ? bg : '#f1efff';
  const light = !solid.startsWith('#') || brightness(solid) > 0.35;
  return `:root{--page:${bg};--bg:${solid};--panel:${panel};--ink:${ink};--muted:${muted};--line:${line};--accent:${accent};--accent-ink:${accentInk};` +
    `--good:${light ? '#137a4b' : '#6ee7a8'};--warn:${light ? '#a35c00' : '#ffc857'};--bad:${light ? '#c0233f' : '#ff8095'};color-scheme:${light ? 'light' : 'dark'}}`;
}

const BASE_CSS = `
html:has(.phone-player){font-size:16px}
body.phone-player,.phone-player #app{height:auto;min-height:100%;overflow:visible}
.phone-player #app{padding:1rem;gap:.85rem}
.phone-player header{align-items:flex-start;flex-wrap:wrap}
.phone-player h1{white-space:normal;overflow-wrap:anywhere}
.phone-player .phone-answer{display:grid;gap:.35rem;width:100%;font-weight:600}
.phone-player .phone-answer textarea{font:inherit;font-weight:400;color:var(--ink);background:var(--panel);padding:.6rem;border:1px solid var(--line);border-radius:.4rem;resize:vertical;width:100%}
.phone-player .bar button{min-height:44px}

:is(.a-flashcards,.a-quiz) .stage>.done{
  min-height:0;overflow:auto;display:flex;flex-flow:row wrap;
  align-content:safe center;align-items:center;justify-content:center;
  gap:.45rem .55rem;padding:.3rem;text-align:center
}
:is(.a-flashcards,.a-quiz) .done>strong{flex:0 0 100%;font-size:min(2.8rem,12vh)}
:is(.a-flashcards,.a-quiz) .done>p{flex:0 0 100%;margin:0 0 .25rem}
:is(.a-flashcards,.a-quiz) .done>button{max-width:100%;white-space:normal;font-size:.92rem}

.report-list{max-height:50vh;overflow:auto;padding-left:1.6em;text-align:left;overflow-wrap:anywhere}.report-list li{padding:.6em 0;border-bottom:1px solid var(--line)}.report-list p{margin:.25em 0;white-space:pre-wrap}.report-list,.report-list *{user-select:text;-webkit-user-select:text}
*{box-sizing:border-box;margin:0;padding:0}
html{height:100%;font-size:max(9px,min(1.6vw,2.844vh));overscroll-behavior:none}
body{height:100%;overflow:hidden;overscroll-behavior:none;background:var(--page);color:var(--ink);line-height:1.35;
font-family:"Avenir Next","Segoe UI Variable Display","Segoe UI",system-ui,-apple-system,Roboto,sans-serif;-webkit-font-smoothing:antialiased}
#app{height:100%;display:flex;flex-direction:column;gap:.8rem;padding:1.1rem 1.4rem .9rem}
header{display:flex;align-items:baseline;gap:1rem;min-height:0}
h1{font-size:1.45rem;font-weight:700;letter-spacing:-.01em;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}
h2{font-size:1.2rem}
.meta{margin-left:auto;font-size:1rem;color:var(--muted);white-space:nowrap;font-variant-numeric:tabular-nums}
.stage{flex:1;min-height:0;position:relative;display:flex;flex-direction:column;gap:.7rem}
.bar{display:flex;gap:.55rem;align-items:center;justify-content:center;flex-wrap:wrap}
.spacer{flex:1}
button{font:inherit;font-size:1.02rem;font-weight:600;color:var(--ink);background:var(--panel);border:.1rem solid var(--line);
border-radius:.6rem;padding:.4rem 1rem;min-height:2.4rem;cursor:pointer;touch-action:manipulation}
button:hover:not(:disabled){border-color:var(--accent)}
button:focus-visible,textarea:focus-visible,input:focus-visible,select:focus-visible{outline:.2rem solid var(--accent);outline-offset:.12rem}
button.primary{background:var(--accent);border-color:var(--accent);color:var(--accent-ink)}
button:disabled{opacity:.35;cursor:default}
button.quiet{background:transparent;border-color:transparent;color:var(--muted)}
textarea,input,select{font:inherit;font-size:1rem;color:var(--ink);background:var(--panel);border:.1rem solid var(--line);border-radius:.5rem;padding:.45rem .6rem}
textarea{resize:none;width:100%}
.scroll{overflow-y:auto;overscroll-behavior:contain}
.scroll::-webkit-scrollbar{width:1.1rem}
.scroll::-webkit-scrollbar-thumb{background:var(--muted);border-radius:1rem;border:.25rem solid var(--bg)}
.pager{display:flex;gap:.35rem;justify-content:flex-end}
.toast{position:fixed;left:50%;bottom:4.2rem;transform:translateX(-50%);z-index:30;background:var(--ink);color:var(--bg);
padding:.55rem 1rem;border-radius:.5rem;font-size:.95rem;max-width:92%;text-align:center}
.veil{position:fixed;inset:0;z-index:20;display:grid;place-items:center;padding:1.2rem;background:rgba(8,10,26,.62)}
.sheet{background:var(--bg);color:var(--ink);border:.1rem solid var(--line);border-radius:.9rem;padding:1.1rem 1.2rem;
width:min(34rem,100%);max-height:100%;min-height:0;display:flex;flex-direction:column;gap:.65rem}
.sheet .row{display:flex;gap:.5rem;justify-content:flex-end;flex-wrap:wrap}
.print-title{display:none}
@media print {
  html:has(.print-report),body:has(.print-report){height:auto!important;overflow:visible!important;background:white;color:black;font:12pt/1.45 sans-serif}
  body:has(.print-report)>:not(.veil),.print-report button,.print-report .row{display:none!important}
  .veil:has(.print-report),.sheet.print-report,.print-report .report-list{position:static;display:block;width:auto;height:auto;max-height:none;padding:0;overflow:visible;border:0;background:white;color:black}
  .print-report .print-title{display:block;color:black;margin-bottom:8pt}
  .print-report .report-list{padding-left:1.5em}
  .print-report li{break-inside:avoid;margin:1em 0}
  .print-report p{white-space:pre-wrap;overflow-wrap:anywhere}
}
.student-link{width:100%}.student-link summary{cursor:pointer;font-weight:600}.student-link input{width:100%;margin:.3rem 0}
.qr{display:block;width:100%;height:100%;border-radius:.6rem}
[hidden]{display:none!important}
.spills{overflow-y:auto!important;overscroll-behavior:contain}
.spills>*{flex-shrink:0}
.p-dots #app{background-image:radial-gradient(color-mix(in srgb,var(--ink) 16%,transparent) .1rem,transparent .12rem);background-size:1.5rem 1.5rem}
.p-stripes #app{background-image:repeating-linear-gradient(135deg,transparent 0 1.6rem,color-mix(in srgb,var(--accent) 9%,transparent) 1.6rem 3.2rem)}
.p-glow #app{background-image:radial-gradient(60% 75% at 50% 42%,color-mix(in srgb,var(--accent) 28%,transparent),transparent)}
@media (prefers-reduced-motion:reduce){*{animation:none!important;transition:none!important;scroll-behavior:auto!important}}
/* Tall and square slides: size type by the height too, so it can still be read from the back of a room. */
@media (max-aspect-ratio:1/1){html{font-size:max(10px,min(2.7vw,2vh))}#app{padding:.9rem .9rem .8rem}h1{font-size:1.3rem}}
`;

const escapeHTML = value => String(value ?? '').replace(/[&<>"]/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;'}[c]));

// Embedded in exported activities and applied by the viewer to earlier Studio slides.
const brandStops = ['#ff6683', '#8950dc', '#436ef5', '#28bfc7', '#79cd62'];
const brandCSS = `
#app {
  border-top: clamp(3px, .34vw, 6px) solid transparent;
  border-image: linear-gradient(90deg, ${brandStops.join(',')}) 1;
}
header h1, .stage h2 {letter-spacing: -.025em}
body:not(.phone-player) .bar {border-top: 1px solid var(--line)}
.a-flashcards .card:not(.back), .a-bingo .caller, .sheet {
  background-color:var(--panel);
  background-image:radial-gradient(ellipse at top right,color-mix(in srgb,var(--accent) 8%,transparent),transparent 45%);
}
.phone-player.a-flashcards .card {padding:1.25rem}
.phone-player.a-flashcards .card .face {font-size:clamp(1.4rem, 5.5vw, 2rem)}
@media (forced-colors: active) {#app {border-image:none;border-top-color:CanvasText}}
`;
const presenterStyle = `<style id="studio-presenter-layout" data-brand="qslides" data-layout-version="2">
${brandCSS}
body:not(.phone-player) .bar {
  flex: 0 0 auto; flex-wrap: nowrap; justify-content: safe center;
  gap: .35rem; min-width: 0; overflow-x: auto; padding: .22rem;
}
body:not(.phone-player) .bar button {
  flex: 0 0 auto; white-space: nowrap; font-size: max(11px, .83rem);
  min-height: 2rem; padding: .28rem .62rem; line-height: 1.2;
}
body:not(.phone-player) .bar button:focus-visible {outline-offset: -.18rem}
.a-flipbook:not(.phone-player) .picture img {width:100%;height:100%;object-fit:contain}
.a-flipbook:not(.phone-player) .dots button {width:.85rem;height:.85rem;min-height:0;padding:0}
.a-bingo .caller {justify-content: safe center; padding: 1rem 1.8rem; gap: .55rem}
.a-bingo .caller .clue {font-size: calc(2.25rem * var(--fit, 1)); overflow-wrap: anywhere}
.a-bingo .caller .answer:empty {display: none}
.a-flashcards .card .face {font-size: calc(2.45rem * var(--fit, 1))}
.a-flashcards .card {justify-content: safe center}
.a-quiz .wrap .q {font-size: calc(2rem * var(--fit, 1)); overflow-wrap: anywhere}
</style>`;

const sampleStyles = `<style>
@media (max-width: 420px) {
  header {flex-wrap:wrap; align-items:center; gap:4px 8px}
  header h1 {flex:1 1 100%; white-space:normal; line-height:1.25}
  header .tabs button {min-height:28px}
  body:not(.phone-player) .bar {flex-wrap:wrap; justify-content:center; gap:4px; overflow:visible}
  body:not(.phone-player) .bar > button {flex:1 1 auto; max-width:100%; min-height:28px; white-space:normal}
  body:not(.phone-player) .bar > .spacer {display:none}
}
</style>`;

const tourStyles = `<style>
@media (forced-colors: none) {#app {border-image-source:linear-gradient(90deg,#fa6591,#8851fa,#23a8f5,#71dc8b)}}
#app button {min-width:24px;min-height:24px}
body:not(.phone-player) #app .bar button, #app header button {min-width:32px;min-height:32px;font-size:max(13px,.83rem)}
@media (max-width:600px) {
  body:not(.phone-player) .bar {flex-wrap:wrap;justify-content:center;gap:4px}
  body:not(.phone-player) .bar > button {flex:1 1 auto;white-space:normal}
  body:not(.phone-player) .bar > .spacer {display:none}
}
</style>`;

function build(input, {titleInSlideBar = false, paneSample = false, publicSample = false} = {}) {
  const activity = globalThis.Studio3Activities[input.type];
  if (!activity) throw Error('Studio does not know how to build this activity.');
  const data = {...input, title: input.title || ''};
  const json = JSON.stringify(data).replace(/</g, '\\u003c').replace(/\u2028/g, '\\u2028').replace(/\u2029/g, '\\u2029');
  const needsQR = activity.qr || Boolean(data.joinUrl || data.caseUrls);
  const qr = needsQR ? `const makeQR=(${globalThis.studioQRFactory.toString()})();\n` : '';
  const code = `(()=>{'use strict';\n${qr}const S=(${studioRuntime.toString()})(${needsQR ? 'makeQR' : ''});\n(${activity.run.toString()})(S);\n})();`
    .replace(/<\/script/gi, '<\\/script');
  return '<!doctype html>\n<html lang="en-GB">\n<head>\n<meta charset="utf-8">\n' +
    '<meta http-equiv="Content-Security-Policy" content="default-src \'none\'; img-src data: https:; style-src \'unsafe-inline\'; script-src \'unsafe-inline\'">\n' +
    '<meta name="viewport" content="width=device-width,initial-scale=1">\n' +
    `<meta name="application-name" content="Q Slides">\n<meta name="designer" content="Patrick Phillips, Educational Technologist, Q Slides">\n<meta name="copyright" content="All rights reserved for the original Q Slides software.">\n<meta name="generator" content="Q Slides 3">\n<title>${escapeHTML(data.title || 'Activity')}</title>\n` +
    `<style>${themeCSS(data.settings, publicSample)}${BASE_CSS}${activity.css || ''}${titleInSlideBar ? 'header>h1{position:absolute;width:1px;height:1px;clip-path:inset(50%);overflow:hidden}' : ''}</style>${presenterStyle}${paneSample ? sampleStyles : ''}${publicSample ? tourStyles : ''}\n</head>\n<body class="a-${data.type} p-${['dots', 'stripes', 'glow'].includes(data.settings?.pattern) ? data.settings.pattern : 'none'}">\n` +
    `<script type="application/json" id="studio-data">${json}</script>\n<div id="app"></div>\n<script>${code}</script>\n</body>\n</html>\n`;
}

// Hosted QR activities share the same controls and reports as the downloaded phone copy.
function mountPhone(data) {
  const activity = globalThis.Studio3Activities[data.type];
  document.title = data.title || 'Q Slides activity';
  const style = document.createElement('style');
  style.textContent = themeCSS(data.settings) + BASE_CSS + activity.css + brandCSS;
  document.head.append(style);
  document.body.classList.add('a-' + data.type);
  document.getElementById('studio-data').textContent = JSON.stringify({...data, phone: true});
  activity.run(studioRuntime());
}

/* Read the activity data back out of a built file, so a slide can be edited again. */
function read(html) {
  const m = /<script type="application\/json" id="studio-data">([\s\S]*?)<\/script>/.exec(String(html));
  if (!m) return null;
  try {
    const data = JSON.parse(m[1]);
    return globalThis.Studio3Activities[data.type] ? data : null;
  } catch { return null; }
}

globalThis.Studio3Build = Object.freeze({build, read, presenterStyle, brandStops, mountPhone, themeCSS, palette, THEME_VARS});
})();
