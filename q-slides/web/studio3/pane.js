/* The Q Slides 3 side panel. */
(() => {
'use strict';
const Schema = Studio3Schema, Builder = Studio3Build, Deck = Studio3Package, Web = Studio3Web;
const params = new URLSearchParams(location.search);
const standalone = Boolean(globalThis.STUDIO_STANDALONE);
const previewOnly = params.has('preview') || standalone;
const VIEWER = {id: 'cd30d7c1-b08c-4999-a312-db52362f7741', version: '1.0.0.0', name: 'Q Slides Player'};
const publicStudio = new URL('studio3/', document.baseURI);
const audienceSite = publicStudio;
const materialExamples = {
  layouts: {name:'Editable activity layouts', studioPage:'tools.html?sample=layouts', description:'Move through a set of slides with editable PowerPoint text.'},
  brand: {name:'Branded slide', image:'brand-layouts/ribbon.jpg', description:'A branded PowerPoint layout with editable text.'},
  template: {name:'Activity templates', studioPage:'tools.html?sample=template', description:'Sort the cards into two groups, then check your choices.'},
  web: {name:'Website or video', website:'https://www.openstreetmap.org/export/embed.html?bbox=-0.013%2C51.472%2C0.011%2C51.486&layer=mapnik', websiteLink:'https://www.openstreetmap.org/#map=15/51.479/-0.001', description:'Explore Greenwich Park on OpenStreetMap. Drag the map or use the zoom buttons.'},
  file: {name:'HTML or XML file', path:'colour-lab.html', description:'This activity runs from a single HTML file. Choose a colour, then adjust its red, green and blue sliders.'}
};
const SUPPORT = 'help.html';
const LIMIT = 1000000;
async function openModelExample(key) {
  if (key === 'mouse') return go({name:'web', address:'https://qasim-hussain-code.github.io/MouseBio_3D/', title:'MouseBio 3D'});
  if (key !== 'theatre') return;

  const current = view;
  try {
    const response = await fetch('theatre.html');
    if (!response.ok) throw Error();
    const html = await response.text();
    if (current === view) go({name:'file', html, fileTitle:'Theatre blocking studio', guard:false});
  } catch { say('Could not load the theatre simulator. Reopen Activity templates and try again.', 'bad'); }
}

const root = document.getElementById('studio');
let inPowerPoint = false;
let hostPlatform = '';

let view = {name: 'home'};
const insertLabel = () => previewOnly || !inPowerPoint ? 'Download PowerPoint slide' : 'Add to my slides';

/* ---------- small helpers ---------- */
function h(tag, props, ...kids) {
  const node = document.createElement(tag);
  for (const [k, v] of Object.entries(props || {})) {
    if (v === undefined || v === null || v === false) continue;
    if (k === 'class') node.className = v;
    else if (k === 'text') node.textContent = v;
    else if (k === 'html') node.innerHTML = v; // fixed artwork only, never user text
    else if (k.startsWith('on')) node.addEventListener(k.slice(2), v);
    else if (k === 'value') node.value = v;
    else if (k === 'checked') node.checked = Boolean(v);
    else node.setAttribute(k, v === true ? '' : v);
  }
  for (const kid of kids.flat(Infinity)) if (kid !== null && kid !== undefined && kid !== false) node.append(kid.nodeType ? kid : String(kid));
  return node;
}
const button = (label, onclick, props = {}) => h('button', {type: 'button', onclick, ...props}, label);
const field = (label, control, note) => h('label', {class: 'field'}, h('span', {text: label}), control, note ? h('small', {text: note}) : null);
const bytesOf = text => new TextEncoder().encode(text).length;
const slug = text => String(text || 'activity').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 50) || 'activity';
const store = {
  get(key) { try { return JSON.parse(sessionStorage.getItem('qSlides:' + key)); } catch { return null; } },
  set(key, value) { try { sessionStorage.setItem('qSlides:' + key, JSON.stringify(value)); return true; } catch { return false; } },
  drop(key) { try { sessionStorage.removeItem('qSlides:' + key); } catch { /* Storage may be off. */ } }
};

const statusLine = h('p', {class: 'status', role: 'status'});
function say(text, kind = '') {
  statusLine.textContent = text;
  statusLine.dataset.kind = kind;
}

async function copyText(text, what) {
  try { await navigator.clipboard.writeText(text); say(`${what} copied.`, 'good'); }
  catch {
    const box = h('textarea', {class: 'copybox', readonly: true, rows: 6});
    box.value = text;
    dialog(`Copy the ${what.toLowerCase()}`, h('p', {text: 'Select all, then press Command+C on Mac or Ctrl+C on Windows.'}), box);
    box.focus(); box.select();
  }
}

function download(content, name, type) {
  const url = URL.createObjectURL(new Blob([content], {type}));
  const link = h('a', {href: url, download: name});
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 30000);
}

function dialog(title, ...kids) {
  const back = document.activeElement;
  const box = h('dialog', {class: 'dialog', 'aria-label': title},
    h('div', {class: 'dialog-head'}, h('h2', {text: title}), button('×', () => box.close(), {class:'dialog-close', 'aria-label':'Close', title:'Close'})), ...kids);
  const close = () => box.close();
  box.addEventListener('close', () => { box.remove(); if (back?.isConnected) back.focus(); }, {once: true});
  document.body.append(box);
  box.showModal();
  box.querySelector('button').focus();
  return {close, box};
}

/* ---------- pictures ---------- */
function loadImage(source) {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.onload = () => resolve(img);
    img.onerror = () => reject(Error('That picture could not be read. Use a PNG or JPEG.'));
    img.src = source;
  });
}
async function shrink(source, max = 1600, quality = 0.84) {
  const img = await loadImage(source);
  const width = img.naturalWidth || 1200, height = img.naturalHeight || 800;
  const scale = Math.min(1, max / Math.max(width, height));
  const canvas = h('canvas');
  canvas.width = Math.round(width * scale);
  canvas.height = Math.round(height * scale);
  const draw = canvas.getContext('2d');
  draw.fillStyle = '#fff';
  draw.fillRect(0, 0, canvas.width, canvas.height);
  draw.drawImage(img, 0, 0, canvas.width, canvas.height);
  return canvas.toDataURL('image/jpeg', quality);
}
async function fileImage(file) {
  if (!file || !/^image\//.test(file.type)) throw Error('Choose a picture file.');
  const url = URL.createObjectURL(file);
  try { return await shrink(url); } finally { URL.revokeObjectURL(url); }
}
function imageInput(label, value, onChange) {
  const wrap = h('div', {class: 'image-field', tabindex: '0', 'aria-label': `${label}. You can also paste a screenshot here.`});
  const take = async file => {
    try { say('Preparing the picture…'); const data = await fileImage(file); say(''); onChange(data); }
    catch (error) { say(error.message, 'bad'); }
  };
  const input = h('input', {type: 'file', accept: 'image/*', hidden: true, onchange: e => e.target.files[0] && take(e.target.files[0])});
  wrap.append(h('span', {class: 'image-label', text: label}),
    value ? h('img', {src: value, alt: ''}) : h('span', {class: 'hint', text: 'Choose a file, or click here and paste a screenshot.'}),
    h('div', {class: 'row'}, button(value ? 'Change picture' : 'Choose picture', () => input.click()), value ? button('Remove', () => onChange(''), {class: 'link'}) : null), input);
  if (['detective', 'hotspots', 'flipbook'].includes(view.type)) {
    const link = h('input', {type: 'text', placeholder: 'https://…', value: /^https:/i.test(value || '') ? value : '', 'aria-label': 'Picture URL'});
    wrap.append(h('details', {}, h('summary', {text: 'Use an online picture'}), link, button('Use picture link', () => {
      const url = link.value.trim();
      if (!/^https:/i.test(url) || !Schema.safeImage(url)) return say('Enter a direct HTTPS link to a picture.', 'bad');
      onChange(url);
    })));
  }
  wrap.addEventListener('paste', event => {
    const file = Array.from(event.clipboardData?.files || []).find(f => /^image\//.test(f.type));
    if (file) { event.preventDefault(); take(file); }
  });
  wrap.addEventListener('dragover', event => event.preventDefault());
  wrap.addEventListener('drop', event => { event.preventDefault(); if (event.dataTransfer.files[0]) take(event.dataTransfer.files[0]); });
  return wrap;
}

/* ---------- PowerPoint ---------- */
function viewer() { return VIEWER; }
function catalogRef() { return {id: VIEWER.id, ...QSlidesPilot.reference()}; }
const officeCall = start => new Promise((resolve, reject) => start(result => {
  if (result.status === Office.AsyncResultStatus.Succeeded) resolve(result.value);
  else reject(Error(result.error?.message || 'PowerPoint could not do that.'));
}));
async function selection() {
  try {
    const value = await officeCall(done => Office.context.document.getSelectedDataAsync(Office.CoercionType.SlideRange, done));
    return value.slides?.[0] || null;
  } catch { return null; }
}
async function deckBytes() {
  const file = await officeCall(done => Office.context.document.getFileAsync(Office.FileType.Compressed, {sliceSize: 4194304}, done));
  try {
    const parts = [];
    for (let i = 0; i < file.sliceCount; i++) {
      const slice = await officeCall(done => file.getSliceAsync(i, done));
      parts.push(new Uint8Array(slice.data));
    }
    const all = new Uint8Array(parts.reduce((total, p) => total + p.length, 0));
    parts.reduce((at, p) => { all.set(p, at); return at + p.length; }, 0);
    return all;
  } finally { file.closeAsync(); }
}
async function put(bytes, name, replace) {

  if (previewOnly || !inPowerPoint) {
    download(bytes, slug(name) + '.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
    return 'Downloaded a one-slide presentation. In PowerPoint, use New Slide, then Reuse Slides, to bring it in.';
  }
  try {
    return await insertPreparedSlide(bytes, replace);
  } catch (error) {
    dialog('Keep a PowerPoint copy',
      h('p', {text:error.message || 'PowerPoint could not confirm the insertion. Check the current deck before retrying.'}),
      button('Download PowerPoint copy', async () => {
        try {

          download(bytes, slug(name) + '.pptx', 'application/vnd.openxmlformats-officedocument.presentationml.presentation');
        } catch { say('The PowerPoint copy could not be downloaded.', 'bad'); }
      }));
    throw error;
  }
}
async function insertPreparedSlide(bytes, replace) {
  if (Office.context.requirements && !Office.context.requirements.isSetSupported('PowerPointApi', '1.2')) {
    throw Error('This version of PowerPoint cannot add slides from an add-in. Update PowerPoint, then try again.');
  }
  const current = await selection();
  if (replace && String(current?.id).split('#')[0] !== String(replace.slideId).split('#')[0]) {
    throw Error('Select the original activity slide again before updating it.');
  }
  const target = replace?.slideId || current?.id;
  /* Without a target PowerPoint would put the slide at the very start, so ask instead. */
  if (target === undefined || target === null) throw Error('Select a slide thumbnail, then choose Insert again.');
  await PowerPoint.run(async context => {
    const options = {formatting: 'KeepSourceFormatting', targetSlideId: String(target).split('#')[0] + '#'};
    context.presentation.insertSlidesFromBase64(StudioPackage.base64(bytes), options);
    await context.sync();
  });
  if (replace?.slideId) {
    try {
      await PowerPoint.run(async context => {
        const slides = context.presentation.slides;
        const targetId = String(replace.slideId).split('#')[0];
        // The new slide is inserted after the original. Verify its neighbour before removing it.
        let original = slides.getItemAt(current.index - 1);
        original.load('id');
        await context.sync();
        if (original.id.split('#')[0] !== targetId) {
          slides.load('items/id');
          await context.sync();
          original = slides.items.find(slide => slide.id.split('#')[0] === targetId);
        }
        if (original) original.delete();
        await context.sync();
      });
    } catch { throw Error('The revised slide was inserted. Check whether the previous slide is still present before making another copy.'); }
    return 'Slide updated.';
  }
  return 'Slide added after the one you had selected.';
}

/* The size of this presentation's slides, so new slides match it exactly. */
let knownSize = null;
async function deckSize() {
  if (!inPowerPoint || previewOnly) return null;
  try {
    if (Office.context.requirements?.isSetSupported('PowerPointApi', '1.10')) {
      await PowerPoint.run(async context => {
        const page = context.presentation.pageSetup;
        page.load('slideWidth,slideHeight');
        await context.sync();
        knownSize = {cx: Math.round(page.slideWidth * 12700), cy: Math.round(page.slideHeight * 12700)};
      });
    } else if (!knownSize) {
      const selected = await selectedSlidePackage();
      knownSize = Deck.deckSize(selected?.bytes ?? await deckBytes());
    }
  } catch { /* If PowerPoint will not say, the standard widescreen size is kept. */ }
  return knownSize;
}

/* A picture of the slide for handouts, PDF export and computers without the add-in. */
function poster({title, kind, detail, link, look, shape}) {
  const canvas = h('canvas');
  const frame = shape || Deck.frameSize(null, false);
  const tall = Math.round(Math.min(3000, Math.max(400, 1280 * frame.cy / frame.cx)));
  canvas.width = 1280; canvas.height = tall;
  const mid = tall / 2;
  const big = tall > 1280 ? 1.7 : 1;
  const c = canvas.getContext('2d');
  const [bg, , ink, muted] = Builder.palette(look || {});
  c.fillStyle = bg.startsWith('#') ? bg : '#f1efff';
  c.fillRect(0, 0, 1280, tall);
  const ribbon = c.createLinearGradient(0, 0, canvas.width, 0);
  Builder.brandStops.forEach((colour, i, stops) => ribbon.addColorStop(i / (stops.length - 1), colour));
  c.fillStyle = ribbon;
  c.fillRect(0, 0, canvas.width, 6);
  const font = (size, weight = 700) => `${weight} ${size}px "Avenir Next","Segoe UI",system-ui,sans-serif`;
  const room = link && tall <= 1280 ? 720 : 1120;
  const wrap = (text, size, y, colour, weight, maxLines) => {
    c.font = font(size, weight); c.fillStyle = colour;
    let line = '', lines = 0;
    for (const word of String(text).split(/\s+/)) {
      const next = line ? `${line} ${word}` : word;
      if (c.measureText(next).width > room && line) {
        c.fillText(line, 80, y); y += size * 1.2; line = word;
        if (++lines >= maxLines - 1) break;
      } else line = next;
    }
    c.fillText(line, 80, y, room);
    return y + size * 1.2;
  };
  let y = wrap(title, 68 * big, mid - 100, ink, 700, 3);
  y = wrap(detail ? `${kind}. ${detail}` : kind, 32 * big, y + 10, muted, 500, 2);
  wrap('Start the slide show to use this activity.', 28 * big, tall - 60 * big, muted, 500, 2);
  if (link && link.length <= 600) {
    try {
      const grid = StudioQR(link), cell = Math.floor(340 / (grid.length + 6)), box = cell * (grid.length + 6);
      const x0 = big > 1 ? (1280 - box) / 2 : 1280 - box - 70, y0 = big > 1 ? y + 40 : mid - 160;
      c.fillStyle = '#fff'; c.fillRect(x0, y0, box, box);
      c.fillStyle = '#000';
      grid.forEach((row, r) => row.forEach((dark, col) => { if (dark) c.fillRect(x0 + (col + 3) * cell, y0 + (r + 3) * cell, cell, cell); }));
    } catch { /* A very long link simply has no code. */ }
  }
  return dataBytes(canvas.toDataURL('image/png'));
}
const dataBytes = url => Uint8Array.from(atob(url.split(',')[1]), c => c.charCodeAt(0));

/* ---------- thumbnails: each tool drawn as the slide it makes ---------- */
function thumb(icon, hue) {
  const r = (x, y, w, ht, fill, rx = 3, extra = '') => `<rect x="${x}" y="${y}" width="${w}" height="${ht}" rx="${rx}" fill="${fill}" ${extra}/>`;
  const dot = (x, y, radius, fill) => `<circle cx="${x}" cy="${y}" r="${radius}" fill="${fill}"/>`;
  const soft = 'var(--mini-soft)', ink = 'var(--mini-ink)';
  const art = {
    cards: r(49, 24, 82, 52, '#79c6c1', 6) + r(35, 14, 82, 52, '#166b71', 6) + r(48, 32, 50, 6, '#fff') + r(56, 44, 34, 4, '#ffffffaa'),
    quiz: r(18, 14, 100, 8, ink) + r(18, 32, 60, 17, hue, 4) + r(84, 32, 60, 17, soft, 4) + r(18, 55, 60, 17, soft, 4) + r(84, 55, 60, 17, soft, 4) + '<path d="m42 40 5 5 11-10" fill="none" stroke="white" stroke-width="3" stroke-linecap="round" stroke-linejoin="round"/>',
    grid: [0, 1, 2].map(i => [0, 1, 2].map(j => r(44 + j * 25, 11 + i * 24, 22, 21, (i === j) ? hue : soft, 4)).join('')).join(''),
    note: r(20, 18, 36, 34, '#ffe680') + r(62, 24, 36, 34, '#b9ecd0') + r(104, 15, 36, 34, '#d9d0ff') + r(34, 56, 36, 22, '#ffcfd9') + r(20, 8, 70, 5, hue),
    book: r(18, 14, 62, 62, soft, 4) + r(80, 14, 62, 62, soft, 4) + r(26, 22, 46, 28, hue, 3) + [0, 1, 2, 3].map(i => r(90, 24 + i * 10, 42 - i * 4, 4, ink, 2)).join('') + r(79, 14, 2, 62, 'var(--panel)', 0),
    pin: `<ellipse cx="80" cy="45" rx="55" ry="32" fill="${soft}"/>` + dot(60, 38, 9, hue) + dot(99, 52, 9, hue) + dot(92, 28, 9, hue) + dot(60, 38, 3, '#fff') + dot(99, 52, 3, '#fff') + dot(92, 28, 3, '#fff'),
    lens: [0, 1, 2, 3, 4].map(i => r(20, 16 + i * 12, i === 4 ? 40 : 66, 5, soft, 2)).join('') + `<circle cx="112" cy="40" r="20" fill="none" stroke="${hue}" stroke-width="7"/><path d="M126 55l14 15" stroke="${hue}" stroke-width="8" stroke-linecap="round"/>`,
    clock: `<circle cx="80" cy="45" r="31" fill="none" stroke="${soft}" stroke-width="7"/><path d="M80 14a31 31 0 1 1-29 42" fill="none" stroke="${hue}" stroke-width="7" stroke-linecap="round"/><path d="M80 29v17l12 8" fill="none" stroke="${ink}" stroke-width="5" stroke-linecap="round"/>`,
    flow: r(18, 38, 34, 14, hue, 4) + r(55, 38, 52, 14, soft, 4) + r(110, 38, 32, 14, soft, 4) + r(18, 22, 44, 6, ink) + r(18, 62, 70, 4, soft, 2),
    people: [40, 80, 120].map((x, i) => dot(x, 34, 11, i === 1 ? hue : soft) + r(x - 17, 49, 34, 24, i === 1 ? hue : soft, 12)).join(''),
    qr: r(50, 13, 62, 64, '#fff', 4) + [[56, 19], [90, 19], [56, 55]].map(([x, y]) => r(x, y, 16, 16, hue, 2) + r(x + 4, y + 4, 8, 8, '#fff', 1) + r(x + 6, y + 6, 4, 4, hue, 0)).join('') + [[78, 22], [78, 40], [60, 42], [92, 44], [100, 58], [80, 60], [92, 68], [68, 42]].map(([x, y]) => r(x, y, 6, 6, hue, 0)).join(''),
    web: r(18, 14, 124, 62, soft, 5) + r(18, 14, 124, 12, hue, 5) + dot(26, 20, 2, '#fff') + dot(33, 20, 2, '#fff') + r(28, 36, 56, 6, ink) + r(28, 48, 44, 4, ink, 2) + r(94, 34, 38, 30, 'var(--panel)', 3),
    sort: r(18, 12, 124, 18, 'none', 4, `stroke="${soft}" stroke-width="2" stroke-dasharray="4 3"`) + r(24, 16, 30, 10, hue, 3) + r(60, 16, 30, 10, hue, 3) +
      r(18, 36, 60, 42, soft, 4) + r(82, 36, 60, 42, soft, 4) + r(18, 36, 60, 6, hue, 2) + r(82, 36, 60, 6, hue, 2) + r(26, 48, 44, 10, 'var(--panel)', 3) + r(90, 48, 44, 10, 'var(--panel)', 3) + r(26, 63, 44, 10, 'var(--panel)', 3),
    bars: [[24, 40], [58, 62], [92, 24], [126, 48]].map(([x, ht], i) => r(x - 6, 74 - ht, 22, ht, i === 1 ? hue : soft, 3)).join('') + r(14, 75, 132, 4, ink, 2),
    trophy: [[20, 34, 44], [62, 18, 60], [104, 46, 32]].map(([x, y, ht], i) => r(x, y, 36, ht, i === 1 ? hue : soft, 4) + dot(x + 18, y + 13, 7, i === 1 ? '#fff' : ink)).join(''),
    file: r(52, 11, 56, 68, soft, 5) + `<path d="M72 34l-11 11 11 11M88 34l11 11-11 11" fill="none" stroke="${hue}" stroke-width="5" stroke-linecap="round" stroke-linejoin="round"/>`,
    brand: r(18, 14, 124, 62, hue, 5) + r(30, 30, 66, 9, '#fff') + r(30, 45, 44, 5, '#ffffffaa') + `<path d="M18 64c30-14 62 8 124-14v21a5 5 0 0 1-5 5H23a5 5 0 0 1-5-5z" fill="#ffffff33"/>`,
    model: `<path d="M80 12l36 18v32L80 80 44 62V30z" fill="${soft}"/><path d="M80 12l36 18-36 18-36-18z" fill="${hue}"/><path d="M80 48v32L44 62V30z" fill="${hue}" opacity=".55"/>`
  };
  return `<svg viewBox="0 0 160 90" aria-hidden="true">${art[icon] || art.web}</svg>`;
}
const tile = (feature, name, blurb, icon, hue, onclick, extra = '') => h('button', {type: 'button', class: 'tile', 'data-feature': feature, onclick, 'data-find': `${name} ${blurb} ${extra}`.toLowerCase()},
  h('span', {class: 'mini', html: thumb(icon, hue)}), h('span', {class: 'tile-name', text: name}), h('span', {class: 'tile-blurb', text: blurb}));

/* ---------- shell ---------- */
function openMenuPage(name) {
  const origin = ['check', 'help', 'accessibility'].includes(view.name) ? view.returnTo : view;
  go({name, returnTo: origin?.name === 'home' ? null : origin});
}
function shell(content, footer, picker) {
  const supportPage = ['check', 'help', 'accessibility'].includes(view.name);
  const tools = button('All tools', () => go({name: 'home'}), {'aria-current': view.name === 'home' ? 'page' : undefined});
  const support = h('details', {class: 'support-nav'},
    h('summary', {class: supportPage ? 'current' : undefined}, 'Menu'),
    h('div', {class: 'support-links'},
      picker ? field('Jump to a tool', picker) : null,
      button('Check presentation', () => openMenuPage('check'), {'aria-current': view.name === 'check' ? 'page' : undefined}),
      button('Accessibility', () => openMenuPage('accessibility'), {'aria-current': view.name === 'accessibility' ? 'page' : undefined}),
      button('Help and setup', () => openMenuPage('help'), {'aria-current': view.name === 'help' ? 'page' : undefined}),
      ));
  support.addEventListener('keydown', event => {
    if (event.key === 'Escape' && support.open) {
      event.preventDefault();
      support.open = false;
      support.querySelector('summary').focus();
    }
  });
  // Mac WebKit can blur the summary without focusing the clicked button.
  // Dismiss only when the next interaction actually lands outside the disclosure.
  const dismissOutside = event => { if (!support.contains(event.target)) support.open = false; };
  root.onfocusin = dismissOutside;
  root.onpointerdown = dismissOutside;
  root.replaceChildren(
    h('header', {class: 'top'}, view.name === 'home' ? h('a', {href:'index.html'}, h('img',{src:'icon-32.png',alt:'',width:24,height:24}), 'Q Slides') : null,
      h('nav', {'aria-label': 'Q Slides'}, view.name !== 'home' ? tools : null, standalone ? null : support)),
    h('div', {class: 'body'}, view.returnTo
      ? button('Return to my activity',
        () => go(view.returnTo), {class: 'back-to-editor'}) : null, content),
    h('div', {class: 'foot'}, statusLine, footer || null));
}
function go(next) {

  if (view.name === 'tool' && !view.editing && draftTimers.has(view.type)) {
    clearTimeout(draftTimers.get(view.type));
    draftTimers.delete(view.type);
    store.set(draftKey(view.type), view.data);
  }
  view = next;
  say('');
  render();
  const body = root.querySelector('.body');
  body.scrollTop = 0;
  const target = body.querySelector('h1, h2');
  if (target) { if (target.matches('h1, h2')) target.tabIndex = -1; target.focus({preventScroll:true}); }
}
function render() {
  const keep = root.querySelector('.body')?.scrollTop || 0;
  ({home, tool, web, file, brand, check, help, accessibility})[view.name]();
  root.querySelector('.body').scrollTop = keep;
}
const crumb = title => {
  const feature = view.type || view.name;
  return h('div', {class:'crumb'}, h('h2', {text:title}),
    standalone ? null : button('View sample', () => playExample(feature, title), {class:'link'}));
};
const section = (title, ...kids) => h('section', {class: 'block'}, h('h3', {text: title}), ...kids);

/* ---------- home ---------- */
// These display preferences belong to the current browser on this device.
const preferenceKey = 'qSlides.gallery';
let audience = 'education';
try {
  const saved = JSON.parse(localStorage.getItem(preferenceKey));
  if (['education', 'business', 'general'].includes(saved?.audience)) audience = saved.audience;
} catch { /* The gallery also works without browser storage. */ }
function saveGalleryPreferences() {
  try { localStorage.setItem(preferenceKey, JSON.stringify({audience})); }
  catch { /* Keep the current preferences for this visit. */ }
}
const businessBlurbs = {
  flashcards: 'Rehearse a client question or a product detail.',
  quiz: 'Check a decision against a workplace scenario.',
  bingo: 'Spot industry terms during a briefing.',
  board: 'Collect proposals for a team retrospective.',
  flipbook: 'Walk through a process one step at a time.',
  hotspots: 'Explore the parts of a product or workflow.',
  detective: 'Compare a claim with the evidence in a report.',
  timer: 'Time a discussion or a breakout session.',
  flow: 'Keep a workshop agenda on schedule.',
  sort: 'Group risks, priorities or customer requests.',
  hands: 'Poll the room before making a decision.',
  score: 'Track team scores in a training session.',
  picker: 'Choose the next speaker or form project groups.',
  qr: 'Share a resource with everyone in the meeting.'
};
const {audienceExamples, choices, sample} = Studio3Examples;
const recallCard = sample('Pause and recall', {start:'term'}, [
  {term:'What is one idea you remember from this presentation?', definition:'Explain it in your own words, then compare with someone nearby.'}
]);
const decisionQuiz = sample('Check a decision', {}, [
  {question:'Which next step makes an action easier to follow up?', options:'Discuss it later\n*Agree an owner and a deadline\nLeave it open', explanation:'An owner and a deadline give everyone a clear point for follow-up.'}
]);
async function playExample(feature, name) {
  const material = materialExamples[feature];
  const status = h('p', {role:'status', text:'Loading example…'});
  const {box} = dialog(name + ' example', material?.description ? h('p', {text:material.description}) : null, status);
  try {
    let content;
    if (material?.image) content = h('img', {class:'sample-layout', src:material.image, alt:material.description});
    else {
      const frame = h('iframe', {title:name + ' preview', class:'quick-preview'});
      if (material?.website) {
        frame.setAttribute('sandbox', 'allow-scripts allow-same-origin');
        frame.referrerPolicy = 'no-referrer';
        frame.src = material.website;
      } else if (material?.studioPage) {
        // These fixed first-party examples run as independent pages.
        frame.src = material.studioPage;
      } else {
        frame.setAttribute('sandbox', 'allow-scripts');
        if (material?.path) {
          const response = await fetch(material.path);
          if (!response.ok) throw Error();
          frame.srcdoc = await response.text();
        } else {
          const source = toolTemplates(feature)[0];
          const data = await loadTemplateData(feature, source, false);
          frame.srcdoc = Builder.build(Schema.validate(feature, data), {paneSample:true});
        }
      }
      content = frame;
    }
    if (box.isConnected) {
      status.replaceWith(content);
      if (material?.website) content.after(h('a', {href:material.websiteLink, target:'_blank', rel:'noopener noreferrer', text:'Open Greenwich Park on OpenStreetMap'}));
    }
  } catch { status.textContent = 'The example could not load. Close it and try again.'; }
}
function galleryIntro(picker) {
  const business = audience === 'business';
  const select = h('select', {'aria-label':'Audience', onchange: e => {
    audience = e.target.value;
    saveGalleryPreferences();
    render();
    root.querySelector('[aria-label="Audience"]').focus();
  }}, h('option', {value:'general', selected:audience === 'general'}, 'Events & groups'), h('option', {value:'education', selected:audience === 'education'}, 'Education'), h('option', {value:'business', selected:business}, 'Business'));

  return h('section', {class:'gallery-intro'},
    h('div', {class:'gallery-title'}, h('h1', {text:'All tools'})),
    h('div', {class:'gallery-actions'}, field('Audience', select),
      inPowerPoint ? button('Edit activity', editSelected, {class:'edit-current', title:'Edit the activity on the selected slide', 'aria-label':'Edit activity on selected slide'}) : null),
    standalone ? field('Choose a tool', picker) : null);
}
function home() {
  const tools = [];
  const picker = h('select', {'aria-label': standalone ? 'Choose a tool' : 'Jump to a tool', onchange: event => { const choice = tools[Number(event.target.value)]; event.target.selectedIndex = 0;
    const menu = picker.closest('details');
    if (menu) menu.open = false;
    choice?.focus({preventScroll:true}); choice?.click(); }},
    h('option', {value: '', disabled: true, selected: true}, 'Choose a tool…'));
  const list = h('div', {class: 'gallery'});
  const group = (title, tiles) => {
    const options = h('optgroup', {label: title});
    for (const tile of tiles) {
      const option = h('option', {value: String(tools.length), hidden: tile.hidden}, tile.querySelector('.tile-name').textContent);
      if (tile.hidden) new MutationObserver((_, observer) => { option.hidden = tile.hidden; observer.disconnect(); }).observe(tile, {attributes: true, attributeFilter: ['hidden']});
      options.append(option);
      tools.push(tile);
    }
    picker.append(options);
    return h('section', {class: 'group'}, h('h2', {text: title}), h('div', {class: 'tiles'}, tiles));
  };
  for (const [id, title] of Schema.GROUPS) {
    list.append(group(title, Object.entries(Schema.TYPES).filter(([, d]) => d.group === id)
      .map(([type, d]) => tile(type, d.name, audience === 'business' ? businessBlurbs[type] : d.blurb, d.icon, d.hue, () => openTool(type), title))));
  }
  if (!standalone) {
    list.append(group('PowerPoint slides', [
      tile('flashcards', 'Editable flashcard', 'A question and answer on two editable slides', 'cards', '#6755c7', () => location.assign('tools.html?view=flashcards')),
      tile('layouts', 'Editable activity layouts', 'Build activities with editable slide text', 'brand', '#436bb6', () => location.assign('tools.html?view=layouts')),
      tile('template', 'Activity templates', 'Import XML or export an interactive slide', 'file', '#326c83', () => location.assign('tools.html?view=template'))
    ]));
    const own = [
      tile('web', 'Website or video', 'A page, video, form or board', 'web', '#2f6fde', () => go({name: 'web'}), 'youtube padlet forms link embed iframe'),
      tile('file', 'HTML or XML file', 'Bring something already made', 'file', '#5b6275', () => go({name: 'file'}), 'html xml code add-in upload')
    ];
    const branded = tile('brand', 'Branded slide', 'Choose an editable presentation layout', 'brand', '#b3163a', () => go({name: 'brand'}), 'qslides template');
    branded.hidden = true;
    fetch('brand-layouts/classic.pptx', {method: 'HEAD'}).then(r => { branded.hidden = !r.ok; }).catch(() => {});
    own.push(branded);
    list.append(group('Your own material', own));

  }
  shell([
    galleryIntro(picker),
    standalone ? h('div', {class:'intro'}, h('p', {text:'Choose a tool and download your activity as an HTML file.'}),
      h('p', {class:'notice', text:'To add the file in PowerPoint, open HTML or XML file in Q Slides.'})) : null,
    list
  ], null, standalone ? null : picker);
}

/* ---------- activity editor ---------- */
const draftKey = type => `studio3.draft.${type}`;
const prefKey = type => `studio3.prefs.${type}`;
function remember(type, settings) {
  const {picture, alt, url, joinUrl, clock, prompt, phonePicture, phoneCopyUrl, ...keep} = settings; // choices, not content
  store.set(prefKey(type), keep);
}
const hostedPhonePages = publicStudio.protocol === 'https:' && !['localhost', '127.0.0.1', '[::1]'].includes(publicStudio.hostname);
function newActivity(type) {
  const data = Schema.defaults(type);
  if ('phones' in data.settings) data.settings.phones = hostedPhonePages;
  return data;
}
function openTool(type, data, editing) {
  const saved = !data && store.get(draftKey(type));
  const base = data || saved ? Schema.defaults(type) : newActivity(type);
  if (!data) Object.assign(base.settings, store.get(prefKey(type)) || {}); // how you set it last time
  const source = data || saved || base;
  go({name: 'tool', type, editing: editing || null, hold: true, tab: 'content', open: new Set(),
    hasDraft: Boolean(saved || editing),
    data: {title: source.title || '', settings: {...base.settings, ...(source.settings || {})}, items: (source.items || []).map(i => ({...i}))}});
  if (saved && (saved.items?.length || saved.title)) say('Picked up where you left off. Use “Start empty” to clear it.');
}
const draftTimers = new Map();
function saveDraft() {
  view.hasDraft = true;
  const {type, data, editing} = view;
  if (editing) return;
  clearTimeout(draftTimers.get(type));
  draftTimers.set(type, setTimeout(() => { store.set(draftKey(type), data); draftTimers.delete(type); }, 400));
}
function changed(redraw) { saveDraft(); if (redraw) render(); }

function mergeLoaded(result, replace) {
  const {type, data} = view;
  if (type === 'board') {
    const names = [];
    const add = name => {
      name = String(name || '').trim();
      if (name && !names.some(n => n.toLowerCase() === name.toLowerCase())) names.push(name);
    };
    if (!replace || result.settings?.columns == null) String(data.settings.columns || '').split(',').forEach(add);
    String(result.settings?.columns || '').split(',').forEach(add);
    for (const note of result.items || []) add(note.column);
    if (names.length > 6) throw Error('A board can have up to six columns. Combine headings or replace the list.');
    result.settings = {...result.settings, columns: names.join(', ')};
  }
  if (type === 'flipbook' || type === 'hotspots') {
    if (result.items?.length && !result.settings?.phoneCopyUrl) delete data.settings.phoneCopyUrl;
    if (result.settings?.picture && !result.settings?.phonePicture) delete data.settings.phonePicture;
  }
  if (result.title) data.title = result.title;
  if (result.settings) Object.assign(data.settings, result.settings);
  const items = result.items || [];
  data.items = replace ? items : data.items.concat(items);
  view.open = new Set();
  if (view.tab === 'file') view.tab = 'content';
  else view.pasted = '';
  changed(true);
  const noun = Schema.TYPES[type].noun || 'item';
  say(items.length ? `Added ${items.length} ${noun}${items.length === 1 ? '' : 's'}. Check them below.` : 'Settings loaded.', 'good');
}

function editorTabs(def) {
  const modes = [['content', 'Content'], ...(!def.noItems ? [['file', 'Load a file']] : []), ['settings', 'Settings']];
  function activate(id) {
    if (view.tab === id) return;
    view.tab = id;
    render();
    root.querySelector('.body').scrollTop = 0;
    document.getElementById('content-tab-' + id).focus({preventScroll:true});
  }
  return h('div', {class:'segmented editor-tabs', role:'tablist', 'aria-label':'Activity editor'}, modes.map(([id, label], index) =>
    button(label, () => activate(id), {role:'tab', id:'content-tab-' + id, tabindex:view.tab === id ? 0 : -1,
      'aria-selected':String(view.tab === id), 'aria-controls':'content-panel', onkeydown:event => {
        const next = {Home:0, End:modes.length - 1, ArrowLeft:(index + modes.length - 1) % modes.length, ArrowRight:(index + 1) % modes.length}[event.key];
        if (next !== undefined) { event.preventDefault(); activate(modes[next][0]); }
      }})));
}

function promptSection(type, def) {
  const textInput = (key, placeholder) => h('input', {type:'text', placeholder, value:view[key] || '',
    oninput:e => { view[key] = e.target.value; }});
  const topic = textInput('aiTopic', type === 'hotspots' ? 'e.g. Features of a map' : 'e.g. Reading a map');
  const min = type === 'hands' ? 2 : 1, max = type === 'hands' ? 5 : 50;
  const count = h('input', {type:'number', min, max, required:true,
    value:view.aiCount ?? (type === 'hands' || type === 'flow' || type === 'detective' ? 4 : type === 'bingo' ? 12 : 8),
    oninput:e => { view.aiCount = e.target.value; }});
  const details = optionGroup('Tailor the prompt', [
    field('Audience or level', textInput('aiLevel', 'e.g. New team members')),
    field('What to focus on', textInput('aiFocus', 'e.g. Compare two examples')),
    field(type === 'hands' ? 'Number of answer choices' : 'How many', count),
    type === 'board' ? h('label', {class:'check'}, h('input', {type:'checkbox', checked:view.aiColumns,
      onchange:e => { view.aiColumns = e.target.checked; }}), 'Group notes into topic columns') : null
  ]);
  return section('1. Create a prompt',
    h('p', {class:'hint', text:'A topic is enough. Copy the prompt into your AI tool and add any notes there. Already have content? Go straight to step 2.'}),
    field('Topic', topic), details,
    button('Copy prompt', () => {
      if (!count.validity.valid) details.open = true;
      if (count.reportValidity()) copyText(activityBrief(view) + '\n\n' + def.ai(Number(count.value), view.aiColumns), 'Prompt');
    }, {class:'step-action'}));
}

function pasteSection(type, def) {
  const box = h('textarea', {rows:3, 'aria-label':'Paste your content', placeholder:def.ai ? 'Paste the AI response or your own content' : 'Paste your list',
    value:view.pasted || '', oninput:e => { view.pasted = e.target.value; }});
  function use(replace) {
    try {
      const result = Schema.parseText(type, box.value);
      if (result.type && result.type !== type) throw Error('That is a ' + Schema.TYPES[result.type].name.toLowerCase() + ' file. Open that tool first.');
      if (!result.items.length && !Object.keys(result.settings || {}).length) throw Error('Paste your content in the box first.');
      mergeLoaded(result, replace);
      root.querySelector('[aria-label="Paste your content"]').focus({preventScroll:true});
    } catch (error) { say(error.message, 'bad'); box.focus(); }
  }
  return section(def.ai ? '2. Add your content' : 'Add your content', box,
    optionGroup('Paste formats', [h('p', {class:'hint', text:def.paste})]),
    h('div', {class:'row'}, button('Add to the list', () => use(false), {class:'primary'}),
      view.data.items.length ? button('Replace the list', () => use(true)) : null));
}

function fileSection(type, def) {
  const input = h('input', {type:'file', accept:'.xml,.csv,.txt,.tsv,.json', 'aria-label':'Load an XML, CSV, text or JSON file', onchange:async event => {
    const editor = view, chosen = event.target.files[0];
    if (!chosen) return;
    try {
      if (chosen.size > 16000000) throw Error('This import exceeds 16 MB. Split the activity into smaller files.');
      const text = await chosen.text();
      if (view !== editor || !input.isConnected || input.files[0] !== chosen) return;
      const result = Schema.parseText(type, text, {csv:/\.csv$/i.test(chosen.name)});
      if (result.type && result.type !== type) throw Error('Open ' + Schema.TYPES[result.type].name + ' to load this file.');
      if (!result.items.length && !Object.keys(result.settings || {}).length) throw Error('The file contains no items or settings.');
      mergeLoaded(result, true);
      root.querySelector('[data-activity-title]').focus();
    } catch (error) {
      if (input.isConnected) { say(error.message, 'bad'); input.value = ''; }
    }
  }});
  return section('Import a file', h('p', {class:'hint', text:'Choose XML, CSV, TSV, text or JSON. Loading a file replaces the current list.'}), input,
    optionGroup('XML tools', [
      button('Copy XML prompt', () => copyText(activityBrief(view) + '\n\nReturn one valid XML activity based on this template. Keep its field names and version. Omit unsupported claims and invented links.\n\n' + template(type), 'XML prompt')),
      button('Get a blank XML template', () => offerFile(template(type), type + '-template.xml', 'Template')),
      button('Save my content as XML', () => offerFile(Schema.toXML(type, view.data), slug(view.data.title || def.name) + '.xml', 'XML'))]));
}

function offerFile(text, name, what) {
  const box = h('textarea', {class: 'copybox', readonly: true, rows: 10, value: text, 'aria-label': what});
  dialog(`${what}: ${name}`, h('p', {class: 'hint', text: 'Download it, or copy the text into a file with this name. Some versions of PowerPoint block downloads.'}), box,
    h('div', {class: 'row'}, button('Download', () => download(text, name, 'application/xml'), {class: 'primary'}), button('Copy', () => copyText(text, what))));
}

function activityBrief(editor) {
  const context = audience === 'business' ? 'a workplace audience' : audience === 'education' ? 'learners' : 'a general audience';
  return [
    'If I provide notes, slides or an extract, base the activity on that material. Keep its terminology and avoid adding unsupported details.',
    'If I give just a topic, create a complete draft now using widely taught concepts and typical examples. Match the level and audience in my brief. Do not ask me to supply notes or claim the draft follows a specific course.',
    'Audience: ' + context + '. Topic: ' + (editor.aiTopic?.trim() || '[enter a topic]'),
    editor.aiLevel?.trim() && 'Audience or level: ' + editor.aiLevel.trim(),
    editor.aiFocus?.trim() && 'Focus: ' + editor.aiFocus.trim()
  ].filter(Boolean).join('\n');
}

function template(type) {
  const def = Schema.TYPES[type], base = newActivity(type);
  const blank = n => Object.fromEntries(def.fields.filter(f => f.type !== 'hidden' && f.type !== 'image').map(f => [f.k,
    (type === 'board' && f.k === 'column') || f.k === 'phoneImage' ? '' : f.k === 'minutes' ? '5' : f.k === 'options' ? '*Correct answer\nWrong answer\nAnother wrong answer' : `${f.label.split(' (')[0].split(',')[0]} ${n}`]));
  const count = Math.max(2, def.min);
  if (type === 'hands') base.settings.question = 'Which option would you choose?';
  const xml = Schema.toXML(type, {title: `My ${def.name.toLowerCase()}`, settings: base.settings, items: def.noItems ? [] : Array.from({length: count}, (_, i) => blank(i + 1))}, {includeEmpty: true});
  const notes = {
    flipbook: 'Set layout to single or spread. Use the optional image and alt tags together. Set phones to true to share. For uploaded pictures, phoneImage can point to the same picture on HTTPS. Leave phoneCopyUrl empty unless you host a downloaded phone copy.',
    hotspots: 'Put the shared picture in the picture setting. x and y are percentages from the top left. Leave both empty to place the pin in Studio. Set phones to true to share. For an uploaded diagram, phonePicture can point to the same picture on HTTPS. Leave phoneCopyUrl empty unless you host a downloaded phone copy.',
    detective: 'Set phones to true to share. Use source text or direct HTTPS pictures. Long activities may give each case its own QR code and report.'
  };
  const guidance = [def.guide || def.paste, notes[type]].filter(Boolean).join(' ').replace(/-{2,}/g, 'three dashes');
  const pictureHelp = def.fields.some(f => f.type === 'image') || def.pinned
    ? ' Use a direct HTTPS picture URL, or leave the picture empty and choose a file in Studio.' : '';
  const comment = 'Fill in the text between the tags. Copy an <item> block to add more. Write & as &amp; and < as &lt;.';
  return xml.replace('?>', `?>\n<!-- ${comment}\n${guidance}${pictureHelp} -->`);
}

function toolTemplates(type) {
  const example = audienceExamples[audience]?.[type] || Schema.TYPES[type].example;
  const templates = example ? [example] : [];
  if (type === 'flashcards') templates.push(recallCard);
  if (type === 'quiz') templates.push(decisionQuiz);
  if (type === 'hands') templates.push(...VOTES.map(([label, question, options]) => sample(label, {question}, choices(options))));
  if (type === 'timer') templates.push(...TIMERS.map(([label, title, settings]) => ({...sample(title, settings), label})));
  return templates;
}

function templateData(type, source, phones) {
  const data = newActivity(type);
  if ('phones' in data.settings) data.settings.phones = phones;
  Object.assign(data.settings, source.settings);
  data.title = source.title;
  data.items = (source.items || []).map(item => ({...item}));
  return data;
}

async function loadTemplateData(type, source, phones) {
  const data = templateData(type, source, phones);
  if (source.diagram) {
    const artwork = source.artwork || 'study-schedules.svg';
    const picture = await shrink(new URL(artwork, publicStudio).href);
    const phonePicture = new URL(artwork, audienceSite).href;
    if (source.diagram === 'page') Object.assign(data.items[0], {image:picture, phoneImage:phonePicture});
    else Object.assign(data.settings, {picture, phonePicture});
  }
  return data;
}

function templatesSection() {
  const editor = view;
  const {type} = editor;
  const templates = toolTemplates(type);
  if (!templates.length) return null;
  const pickerLabel = type === 'hands' ? 'Poll choices' : 'Template';
  const picker = h('select', {'aria-label':pickerLabel}, templates.map(source => h('option', {}, source.label || source.title)));
  picker.selectedIndex = editor.templateIndex || 0;
  const selected = () => templates[picker.selectedIndex];
  const audienceLink = h('a', {target:'_blank', rel:'noopener noreferrer', text:'Try as audience', hidden:true});
  const hint = h('p', {class:'hint'});
  function refresh() {
    const data = templateData(type, selected(), editor.data.settings.phones);
    let url = '';
    if (data.settings.phones && ['flashcards', 'quiz'].includes(type)) {
      try { url = prepared({type, data}).joinUrl || ''; } catch { /* The editable template remains available. */ }
    }
    audienceLink.hidden = !url;
    if (url) audienceLink.href = url; else audienceLink.removeAttribute('href');
    hint.textContent = type === 'hands' ? 'Ask your question aloud. Count raised hands on the slide.'
      : url ? 'The QR opens a personal copy. Answers stay on each phone.' : '';
    hint.hidden = !hint.textContent;
  }
  picker.addEventListener('change', () => { editor.templateIndex = picker.selectedIndex; refresh(); });

  function apply(data) {
    if (view !== editor) return;
    editor.data = data;
    editor.pasted = '';
    editor.open = new Set();
    editor.expandedOptions?.delete('Templates');
    changed(true);
    const title = root.querySelector('[data-activity-title]');
    if (title) title.focus();
    say('Template loaded. You can edit it before adding it to your slides.', 'good');
  }
  async function useTemplate(event, insert) {
    const trigger = event.currentTarget;
    const source = selected();
    if (trigger.disabled) return;
    try {
      trigger.disabled = true;
      const data = await loadTemplateData(type, source, editor.data.settings.phones);
      if (view !== editor || !trigger.isConnected || selected() !== source) return;
      if ('phones' in data.settings) data.settings.phones = editor.data.settings.phones;
      if (insert) {
        await addActivity(false, trigger, {type, data, hold:editor.hold, full:editor.full});
      } else if (editor.hasDraft || editor.pasted || editor.data.items.length || editor.data.title) {
        trigger.disabled = false;
        trigger.focus({preventScroll:true});
        const confirm = dialog('Replace your draft?', h('p', {text:'This replaces the content and settings in the editor. A slide already in your presentation changes only when you update it.'}),
          button('Replace draft', () => { confirm.close(); apply(data); }));
      } else apply(data);
    } catch (error) { if (view === editor) say(error.message, 'bad'); }
    finally { trigger.disabled = false; }
  }
  const insert = button(templateInsertLabel(), e => useTemplate(e, true), {'data-template-insert':true});
  const details = optionGroup('Templates', [
    templates.length > 1 ? field(pickerLabel, picker) : h('strong', {text:templates[0].title}),
    hint, h('div', {class:'template-actions'}, button('Use in editor', e => useTemplate(e, false)), insert, audienceLink)
  ]);
  editor.refreshTemplateLink = () => { if (details.open) refresh(); };
  details.addEventListener('toggle', editor.refreshTemplateLink);
  return details;
}

function templateInsertLabel() {
  if (standalone) return 'Download HTML template';
  return inPowerPoint && !previewOnly ? 'Insert template' : 'Download template';
}

function itemList() {
  const {type, data, open} = view, def = Schema.TYPES[type];
  const noun = def.noun;
  const fields = def.fields.filter(f => f.type !== 'hidden');
  function redrawList(index, selector) {
    changed(true);
    const row = root.querySelectorAll('.items > .item')[index];
    const target = row?.querySelector(selector) || root.querySelector('[data-add-item]');
    target?.focus();
  }
  const rows = data.items.map((item, i) => {
    const heading = () => String(item[fields[0].k] || item[fields[1]?.k] || `${noun} ${i + 1}`).split('\n')[0];
    const summary = h('span', {class: 'item-title', text: heading()});
    const body = h('div', {class: 'item-body'}, fields.map(f => {
      if (f.k === 'phoneImage' && !item.image?.startsWith('data:')) return null;
      if (f.type === 'image') return imageInput(f.label, item[f.k], value => {
        item[f.k] = value;
        if (type === 'flipbook') delete item.phoneImage;
        changed(true);
      });
      const props = {value: item[f.k] || '', oninput: e => { item[f.k] = e.target.value; summary.textContent = heading(); saveDraft(); }};
      const control = f.type === 'textarea' ? h('textarea', {rows: f.rows || 2, ...props}) : h('input', {type: 'text', inputmode: f.type === 'minutes' ? 'decimal' : undefined, ...props});
      return field(f.label, control);
    }), h('div', {class: 'row'},
      button('Move up', () => {
        [data.items[i - 1], data.items[i]] = [item, data.items[i - 1]];
        redrawList(i - 1, 'summary');
      }, {class: 'link', disabled: i === 0}),
      button('Remove', () => {
        data.items.splice(i, 1);
        open.delete(item);
        redrawList(Math.min(i, data.items.length - 1), 'summary');
      }, {class: 'link danger'})));
    const details = h('details', {class: 'item', open: open.has(item)}, h('summary', {}, h('span', {class: 'number', text: i + 1}), summary), body);
    details.addEventListener('toggle', () => {
      if (!details.isConnected) return;
      if (details.open) open.add(item); else open.delete(item);
    });
    return details;
  });
  const add = () => {
    const item = {};
    data.items.push(item);
    open.add(item);
    redrawList(data.items.length - 1, 'input:not([hidden]), textarea');
  };
  function confirmReset() {
    const editing = view.editing;
    const message = editing
      ? 'Clear the title, content and settings in this editor? The slide changes when you choose Update slide.'
      : 'Clear the title, content and settings from this saved draft?';
    const prompt = dialog('Start with an empty activity?', h('p', {text:message}),
      h('div', {class:'row'}, button('Keep editing', () => prompt.close()),
        button('Clear editor', () => {
          if (!editing) {
            clearTimeout(draftTimers.get(type));
            draftTimers.delete(type);
            store.drop(draftKey(type));
          }
          prompt.close();
          openTool(type, newActivity(type), editing);
        }, {class:'danger'})));
  }
  const count = data.items.length;
  return section(count ? `${count} ${noun}${count === 1 ? '' : 's'}` : `No ${noun}s yet`,
    rows.length ? h('div', {class: 'items'}, rows) : h('p', {class: 'hint', text: def.min ? 'Paste, load a file, or add one by hand.' : 'Optional. You can leave this empty.'}),
    h('div', {class: 'row'}, button(`+ Add ${noun}`, add, {'data-add-item':true}),
    count || data.title ? button('Start empty', confirmReset, {class: 'link'}) : null,
    count ? button('Copy as a handout', () => handoutDialog(type, data), {class: 'link'}) : null));
}

/* The same content as plain text, for a handout or the course page. */
function handout(type, data, answers) {
  const def = Schema.TYPES[type], out = [data.title || def.name, ''];
  if (data.settings.question) out.push(data.settings.question, '');
  data.items.forEach((item, i) => {
    const n = i + 1, line = (...parts) => out.push(...parts.filter(Boolean));
    if (type === 'quiz') {
      line(`${n}. ${item.question || ''}`);
      String(item.options || '').split('\n').filter(Boolean).forEach((o, j) => line(`   ${String.fromCharCode(65 + j)}) ${o.replace(/^\*\s*/, '')}${answers && o.startsWith('*') ? '  (correct)' : ''}`));
      if (answers && item.explanation) line(`   Why: ${item.explanation}`);
    } else if (type === 'hands') line(`${String.fromCharCode(65 + i)}) ${String(item.option || '').replace(/^\*\s*/, '')}${answers && String(item.option).startsWith('*') ? '  (correct)' : ''}`);
    else if (type === 'flashcards') line(`${n}. ${item.term || ''}: ${answers ? item.definition || '' : '________________'}`);
    else if (type === 'bingo') line(`${n}. ${answers ? item.term + ': ' : '________  '}${item.clue || ''}`);
    else if (type === 'sort') line(`- ${item.card || ''}${item.group ? (answers ? `  (${item.group})` : '  ________') : ''}`);
    else if (type === 'flow') line(`${n}. ${item.name} (${item.minutes} min)${item.instruction ? ': ' + item.instruction : ''}`);
    else if (type === 'board') line(`- ${item.column ? item.column + ': ' : ''}${item.text || ''}`);
    else if (type === 'picker' || type === 'score') line(`- ${item.name || ''}`);
    else {
      line(`${n}. ${item.title || item.label || ''}`);
      line(item.text, item.evidence && `Source: ${item.evidence}`, item.scenario && `Situation: ${item.scenario}`, item.question && `Question: ${item.question}`, answers && item.answer && `Answer: ${item.answer}`);
      out.push('');
    }
  });
  if (type === 'sort' && !answers) {
    const groups = [...new Set(data.items.map(i => i.group).filter(Boolean))];
    out.push('', groups.length ? `Groups: ${groups.join(', ')}` : 'Number the cards in the correct order.');
    // An ordering task must not print the cards in the answer order.
    if (!groups.length) { const at = out.findIndex(l => l.startsWith('- ')); const cards = out.splice(at, data.items.length).sort(); out.splice(at, 0, ...cards); }
  }
  return out.join('\n').replace(/\n{3,}/g, '\n\n').trim() + '\n';
}
function handoutDialog(type, data) {
  const box = h('textarea', {class: 'copybox', readonly: true, rows: 12, 'aria-label': 'Handout text'});
  const answers = h('input', {type: 'checkbox', onchange: () => { box.value = handout(type, data, answers.checked); }});
  box.value = handout(type, data, false);
  dialog('Copy as a handout', h('label', {class: 'check'}, answers, h('span', {text: 'Include the answers'})), box,
    h('div', {class: 'row'}, button('Copy', () => copyText(box.value, 'Handout'), {class: 'primary'}),
      button('Download', () => download(box.value, `${slug(data.title || type)}-handout.txt`, 'text/plain'))));
}

function pinBoard() {
  const {data, open} = view;
  const upload = imageInput('Your picture or diagram', data.settings.picture, value => { data.settings.picture = value; delete data.settings.phonePicture; changed(true); });
  if (!data.settings.picture) return section('Your picture', h('p', {class: 'hint', text: 'Choose one image for this slide. Each pin marks a feature on it.'}), upload);
  const positionInGrid = (item, i) => {
    const columns = Math.ceil(Math.sqrt(data.items.length));
    const rows = Math.ceil(data.items.length / columns);
    item.x = String(100 * (i % columns + 0.5) / columns);
    item.y = String(100 * (Math.floor(i / columns) + 0.5) / rows);
  };
  data.items.forEach((item, i) => {
    if (item.x == null || item.x === '' || item.y == null || item.y === '') {
      positionInGrid(item, i);
    }
  });
  const board = h('div', {class: 'pins'}, h('img', {src: data.settings.picture, alt: data.settings.alt || 'Your picture', draggable: 'false'}));
  const place = (event, item, node) => {
    const box = board.getBoundingClientRect();
    item.x = (Math.min(100, Math.max(0, (event.clientX - box.left) / box.width * 100))).toFixed(1);
    item.y = (Math.min(100, Math.max(0, (event.clientY - box.top) / box.height * 100))).toFixed(1);
    node.style.left = item.x + '%'; node.style.top = item.y + '%';
  };
  data.items.forEach((item, i) => {
    const pin = h('button', {type: 'button', class: 'pin', title: item.label || `Pin ${i + 1}`, 'aria-label': `Pin ${i + 1}. Drag, or use the arrow keys.`}, i + 1);
    pin.style.left = item.x + '%'; pin.style.top = item.y + '%';
    pin.addEventListener('pointerdown', event => { event.preventDefault(); pin.setPointerCapture(event.pointerId); pin.dataset.drag = '1'; pin.focus({preventScroll:true}); });
    pin.addEventListener('pointermove', event => { if (pin.dataset.drag) place(event, item, pin); });
    pin.addEventListener('lostpointercapture', () => { delete pin.dataset.drag; saveDraft(); });
    pin.addEventListener('keydown', event => {
      const step = {ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1]}[event.key];
      if (!step) return;
      event.preventDefault();
      item.x = String(Math.min(100, Math.max(0, Number(item.x) + step[0])));
      item.y = String(Math.min(100, Math.max(0, Number(item.y) + step[1])));
      pin.style.left = item.x + '%'; pin.style.top = item.y + '%';
      saveDraft();
    });
    board.append(pin);
  });
  board.addEventListener('click', event => {
    if (event.target.closest('.pin')) return;
    const item = {label: `Point ${data.items.length + 1}`, question: '', answer: ''};
    data.items.push(item);
    const probe = h('span');
    place(event, item, probe);
    open.add(item);
    changed(true);
  });
  return section('Your picture', h('p', {class: 'hint', text: 'Click a feature to add a pin. Drag an existing number onto its feature, or focus it and use the arrow keys. Imported pins start in a grid.'}), board,
    data.items.length > 1 ? button('Arrange all pins in a grid', () => {
      data.items.forEach(positionInGrid);
      changed(true);
      say('Pins spaced out. Drag each number onto its feature.', 'good');
    }) : null, upload,
    field('Describe the picture for screen readers', h('input', {type: 'text', value: data.settings.alt || '', oninput: e => { data.settings.alt = e.target.value; saveDraft(); }})));
}

const TIMERS = [
  ['Break', 'Break', {minutes: 10, finish: 'back', face: 'ring', theme: 'forest'}],
  ['Exam', 'Exam', {minutes: 60, finish: 'finish', alerts: '30, 5, 1', theme: 'paper'}],
  ['Q and A', 'Questions', {minutes: 5, alerts: '1', theme: 'midnight'}],
  ['Focus 25', 'Focus time', {minutes: 25, face: 'disc', theme: 'lavender'}],
  ['Clock', '', {mode: 'clock', theme: 'midnight'}]
];
const VOTES = [
  ['Agree or disagree', 'Do you agree with the statement?', ['Agree', 'Disagree']],
  ['A to D', 'Which option do you choose?', ['A', 'B', 'C', 'D']],
  ['True or false', 'Is the statement true or false?', ['True', 'False']],
  ['How confident?', 'How confident do you feel?', ['Got it', 'Nearly there', 'Not yet']],
  ['Yes, no, unsure', 'Do you agree with the statement?', ['Yes', 'No', 'Not sure']]
];

function optionGroup(label, children) {
  if (!children.length) return null;
  const editor = view;
  editor.expandedOptions ??= new Set();
  const details = h('details', {class: 'editor-options', open: editor.expandedOptions.has(label)},
    h('summary', {text: label}), h('div', {class: 'option-fields'}, children));
  details.addEventListener('toggle', () => {
    if (!details.isConnected) return;
    if (details.open) editor.expandedOptions.add(label);
    else editor.expandedOptions.delete(label);
  });
  return details;
}

function settingsSection(settingsTab) {
  const {type, data} = view, def = Schema.TYPES[type];
  const essentials = [], playback = [], sharing = [], appearance = [];
  for (const s of def.settings) {
    let controls = playback;
    if (s.req || ['question', 'url', 'heading', 'mode'].includes(s.k) || (type === 'timer' && ['minutes', 'seconds'].includes(s.k))) controls = essentials;
    if (['phones', 'phoneCopyUrl', 'phonePicture'].includes(s.k)) controls = sharing;
    if (['theme', 'face', 'pattern'].includes(s.k)) controls = appearance;
    if (settingsTab === (controls === essentials)) continue;
    if (s.type === 'image' || s.k === 'alt') continue;
    if (s.k === 'phonePicture' && !data.settings.picture?.startsWith('data:')) continue;
    if (s.k === 'phoneCopyUrl') {
      controls.push(h('details', {class: 'field'}, h('summary', {text: 'Share a larger activity by QR'}),
        h('p', {class: 'hint', text: 'Large uploads can exceed the QR limit. Download your phone copy, host the HTML where participants can open it in a browser, then paste its HTTPS link here. Replace the hosted file after editing the activity.'}),
        button('Download phone copy', () => {
          try {
            const phone = Schema.validate(type, data);
            delete phone.settings.phoneCopyUrl;
            download(Builder.build({...phone, phone: true}), slug(phone.title || type) + '-phone.html', 'text/html');
          } catch (error) { say(error.message, 'bad'); }
        }),
        field(s.label, h('input', {type: 'url', placeholder: 'https://…', value: data.settings.phoneCopyUrl || '',
          oninput: e => { data.settings.phoneCopyUrl = e.target.value.trim(); saveDraft(); }}))));
      continue;
    }
    const value = data.settings[s.k];
    if (s.type === 'check') {
      controls.push(h('label', {class: 'check'}, h('input', {type: 'checkbox', checked: value, onchange: e => {
        data.settings[s.k] = e.target.checked;
        saveDraft();
        if (s.k === 'phones') view.refreshTemplateLink?.();
      }}),
        h('span', {text: s.label})));
      if (s.k === 'phones') controls.push(h('p', {class:'hint', text:'Scanning opens a personal copy. Responses stay on the participant’s device.'}));
      if (s.k === 'phones' && !hostedPhonePages) controls.push(h('p', {class:'hint', text:'Audience phones need a reachable HTTPS address. Sharing starts off in this local installation.'}));
      if (['flipbook','hotspots'].includes(type) && s.k === 'phones') controls.push(h('p', {class: 'hint', text: 'Participants can practise and keep answers on their own phone. A direct HTTPS picture link keeps the code small. For a larger upload, open the sharing options below.'}));
      if (type === 'detective' && s.k === 'phones') controls.push(h('p', {class: 'hint', text: 'Share source text or an online picture. Participants keep their answers on their phone. A long set shows a separate code and report for each case.'}));
    } else if (s.type === 'select') {
      const select = h('select', {onchange: e => { data.settings[s.k] = e.target.value; saveDraft(); }}, s.choices.map(([v, label]) => h('option', {value: v}, label)));
      select.value = value;
      controls.push(field(s.label, select));
    } else if (s.type === 'theme') {
      controls.push(colourControls(), h('fieldset', {class: 'swatches'}, h('legend', {text: s.label}), s.choices.map(([id, label]) => {
        const [bg, , , , , accent] = Builder.THEME_VARS[id];
        const swatch = button('', () => { data.settings.theme = id; changed(true); }, {class: 'swatch', title: label, 'aria-label': label, 'aria-pressed': String(value === id)});
        swatch.style.background = bg;
        const dot = h('i');
        dot.style.background = accent;
        swatch.append(dot);
        return swatch;
      })));
    } else {
      const props = {type: s.type === 'number' ? 'number' : 'text', value: value ?? '', placeholder: s.placeholder, min: s.min, max: s.max,
        oninput: e => { data.settings[s.k] = s.type === 'number' ? Number(e.target.value) : e.target.value; saveDraft(); }};
      controls.push(field(s.label, h('input', props)));
    }
  }
  if (settingsTab && type === 'timer') {
    playback.push(h('div', {class: 'row quick'}, [1, 2, 3, 5, 10, 15, 20, 30].map(m => button(`${m} min`, () => {
      data.settings.minutes = m; data.settings.seconds = 0; data.settings.mode = 'down'; changed(true);
    }, {'aria-pressed': String(data.settings.minutes === m && !data.settings.seconds && data.settings.mode === 'down')}))));
  }
  if (!settingsTab) return essentials.length ? section('Activity details', essentials) : null;
  if (!standalone) playback.push(...holdControl());
  return [playback.length ? section('Playback options', playback) : null,
    sharing.length ? section('Audience sharing', sharing) : null,
    appearance.length ? section('Appearance', appearance) : null];
}

const slideCheck = (key, def, label, note) => h('label', {class: 'check'},
  h('input', {type: 'checkbox', checked: view[key] ?? def, onchange: e => { view[key] = e.target.checked; }}),
  h('span', {}, label, h('small', {text: note})));
const holdControl = () => [
  slideCheck('hold', true, 'Stay on this slide when someone clicks or scrolls', 'Move on with the Next button, the keyboard or a presenter remote.'),
  slideCheck('full', false, 'Fill the whole slide', 'Hides the slide navigation bar. Use the keyboard or a remote.')
];

/* Your own colours, or the ones this presentation already uses. */
function colourControls() {
  const {data} = view;
  const custom = data.settings.theme === 'custom';
  const current = () => {
    const [bg, , ink, , , accent] = Builder.palette(data.settings);
    return [bg.startsWith('#') ? bg : '#f1efff', ink, accent];
  };
  const set = colours => { data.settings.theme = 'custom'; data.settings.colours = colours.join(' '); };
  const match = button('Match my slides', async () => {
    try {
      say('Reading your presentation’s colours…');
      match.disabled = true;
      match.textContent = 'Matching colours…';
      const selected = await selectedSlidePackage();
      const found = (selected && Deck.themeColours(selected.bytes)) || Deck.themeColours(await deckBytes());
      if (!match.isConnected) return;
      if (!found) throw Error('Studio could not read the colours. Choose your own instead.');
      set([found.bg, found.ink, found.accent]);
      changed(true);
      say('Using your presentation’s colours.', 'good');
    } catch (error) { if (match.isConnected) say(error.message, 'bad'); }
    finally {
      match.disabled = false;
      match.textContent = 'Match my slides';
    }
  }, {disabled: !inPowerPoint, 'data-match-slides':true});
  const pickers = custom ? h('div', {class: 'row colours'}, ['Background', 'Text', 'Highlight'].map((label, i) => {
    const input = h('input', {type: 'color', value: current()[i], 'aria-label': label,
      oninput: e => { const next = String(data.settings.colours).split(' '); next[i] = e.target.value; set(next); saveDraft(); }});
    return h('label', {}, input, label);
  })) : null;
  return h('div', {class: 'panel'}, h('div', {class: 'row'}, match,
    button('Choose my own colours', () => { set(current()); changed(true); }, {'aria-pressed': String(custom)})), pickers);
}

function prepared({type, data} = view) {
  const clean = Schema.validate(type, data);
  if (clean.settings.phones && !clean.settings.phoneCopyUrl && !hostedPhonePages) throw Error('Phone sharing needs a host participants can reach. Turn off phone sharing for this local test, or supply a hosted phone copy where available.');
  if (type === 'bingo' && clean.settings.phones) {
    const url = new URL('join.html', audienceSite);
    url.search = '';
    url.hash = 't=' + encodeURIComponent(clean.items.map(i => i.term.replace(/\|/g, '/')).join('|'));
    if (url.href.length > 900) throw Error('These terms are too long to fit in a phone code. Shorten them, use fewer, or turn the phone option off.');
    clean.joinUrl = url.href;
  }
  if (['flashcards', 'quiz', 'board', 'sort', 'detective', 'flipbook', 'hotspots'].includes(type) && clean.settings.phones) {
    const explore = type === 'flipbook' || type === 'hotspots';
    const httpsLink = raw => {
      let url;
      try { url = new URL(raw); } catch {}
      if (!url || url.protocol !== 'https:' || url.username || url.password) throw Error('Use a full HTTPS link that participants can open.');
      return url.href;
    };
    if (explore && clean.settings.phoneCopyUrl) {
      clean.joinUrl = httpsLink(clean.settings.phoneCopyUrl);
      if (clean.joinUrl.length > 1800) throw Error('The phone-copy link is too long to scan. Use a shorter HTTPS link.');
      return clean;
    }
    const settings = explore ? {} : clean.settings;
    let items = clean.items;
    if (type === 'hotspots') {
      settings.picture = clean.settings.phonePicture ? httpsLink(clean.settings.phonePicture) : clean.settings.picture;
      settings.alt = clean.settings.alt;
    }
    if (type === 'flipbook') items = items.map(({phoneImage, ...page}) =>
      ({...page, image: phoneImage ? httpsLink(phoneImage) : page.image}));
    if (type === 'detective' && clean.items.some(item => item.image?.startsWith('data:'))) throw Error('For phone sharing, replace the uploaded source picture with a direct HTTPS picture link or use a text extract.');
    const phoneLink = items => {
      const payload = fflate.strToU8(JSON.stringify([clean.title, settings, items]));
      if (payload.length > 48000) return null;
      const packed = fflate.zlibSync(payload);
      const fragment = btoa(String.fromCharCode(...packed)).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');
      const url = new URL('phone.html', audienceSite);
      url.searchParams.set('activity', type);
      url.hash = fragment;
      return url.href.length <= 1800 ? url.href : null;
    };
    const link = phoneLink(items);
    if (link) clean.joinUrl = link;
    else if (type === 'detective') {
      clean.caseUrls = clean.items.map((item, i) => {
        const url = phoneLink([item]);
        if (!url) throw Error(`Case ${i + 1} is too long to scan. Shorten its source or model answer, or turn off phone sharing.`);
        return url;
      });
    } else if (explore) throw Error('This activity is too large for one QR code. Use direct HTTPS picture links, or open “Share a larger activity by QR” to download and host your phone copy.');
    else throw Error('This activity is too long for a phone QR code. Split it into smaller sets or turn off phone sharing.');
  }
  return clean;
}

/* Keep the finished activity under the size a slide can carry, shrinking pictures if needed. */
async function sized(data, layout) {
  let html = Builder.build(data, layout);
  for (const [max, quality] of [[1400, 0.8], [1150, 0.74], [900, 0.68], [700, 0.6]]) {
    if (bytesOf(html) <= LIMIT) return html;
    const smaller = async value => value && value.startsWith('data:image/') ? shrink(value, max, quality) : value;
    if (data.settings.picture) data.settings.picture = await smaller(data.settings.picture);
    for (const item of data.items) if (item.image) item.image = await smaller(item.image);
    html = Builder.build(data, layout);
  }
  if (bytesOf(html) > LIMIT) throw Error('This is too large for one slide. Use fewer pictures, or split it across two slides.');
  return html;
}

// Keep the same iframe and activity state when the Office task pane changes size.
customElements.define('studio-preview-screen', class extends HTMLElement {
  connectedCallback() {
    this.observer = new ResizeObserver(() => this.fit());
    this.observer.observe(this);
  }
  disconnectedCallback() { this.observer.disconnect(); }
});

function previewScreen(frame, fit = (holder, child) => {
  child.style.transform = `scale(${holder.clientWidth / 960})`;
}) {
  const holder = h('studio-preview-screen', {class:'screen'}, frame);
  holder.fit = () => fit(holder, frame);
  return holder;
}

function readingSize(holder) {
  const size = button('Reading size', () => {
    const large = holder.classList.toggle('reading-preview');
    size.setAttribute('aria-pressed', String(large));
    if (!large) holder.fit();
  }, {'aria-pressed': 'false'});
  return size;
}

async function previewActivity() {
  try {
    const data = prepared();
    const html = await sized(data);
    const frame = h('iframe', {title: 'Preview', sandbox: 'allow-scripts allow-forms', srcdoc: html});
    const holder = previewScreen(frame);
    dialog('Preview', h('div', {class:'row'}, readingSize(holder), data.joinUrl ? h('a', {href:data.joinUrl, target:'_blank', rel:'noopener noreferrer', text:'Try as audience'}) : null), holder,
      h('div', {class: 'row'}, button('Download as an HTML file', () => download(html, `${slug(view.data.title || Schema.TYPES[view.type].name)}.html`, 'text/html'))));
    say('');
  } catch (error) { say(error.message, 'bad'); }
}

async function addActivity(replace, trigger, activity = view) {
  const label = trigger.textContent;
  try {
    trigger.disabled = true;
    trigger.textContent = 'Working…';
    const data = prepared(activity);
    const def = Schema.TYPES[activity.type];
    const title = data.title || def.name;
    const html = await sized(data, {titleInSlideBar: !standalone && !activity.full});
    if (standalone) {

      download(html, `${slug(title)}.html`, 'text/html');
      say('Downloaded. In Q Slides, choose “HTML or XML file”, pick this file, then “Add to my slides”.', 'good');
      return;
    }
    let bytes = await StudioPackage.build({html, title, zoom: '1', compact: true, reportView: 'width'}, catalogRef(), viewer());
    const n = data.items.length;
    const size = await deckSize();
    bytes = Deck.enhance(bytes, {title, size, hold: activity.hold !== false, full: activity.full, progress: true, compact: true,
      poster: poster({title, kind: def.name, detail: n && def.noun ? `${n} ${def.noun}${n === 1 ? '' : 's'}` : '', link: data.type === 'qr' ? data.settings.url : '', look: data.settings, shape: Deck.frameSize(size, activity.full)})});
    const message = await put(bytes, title, replace ? activity.editing : null);
    if (activity === view) remember(activity.type, data.settings);
    if (replace) activity.editing = null;
    say(message, 'good');
    if (replace) render();
  } catch (error) {
    say(error.message || 'The slide could not be added. Select a slide and try again.', 'bad');
  } finally {
    trigger.disabled = false;
    trigger.textContent = label;
  }
}

function tool() {
  const {type, data, editing} = view, def = Schema.TYPES[type];
  const primary = standalone ? 'Download activity' : editing ? 'Update slide' : insertLabel();
  const footer = h('div', {class: 'actions'},
    button('Preview', previewActivity),
    editing ? button('Add as new', e => addActivity(false, e.currentTarget)) : null,
    button(primary, e => addActivity(Boolean(editing), e.currentTarget), {class: 'primary'}));
  shell([
    crumb(def.name),
    editing ? h('p', {class: 'notice', text: 'You are editing a slide. “Update slide” replaces it, including anything else you added to that slide or typed into it during a show.'}) : null,
    editorTabs(def),
    h('div', {class:'editor-panel', role:'tabpanel', id:'content-panel', 'aria-labelledby':'content-tab-' + view.tab},
      view.tab === 'settings' ? settingsSection(true) : view.tab === 'file' ? fileSection(type, def) : [
        field('Title on the slide', h('input', {type:'text', 'data-activity-title':true, maxlength:90, value:data.title, placeholder:def.name,
          oninput:e => { data.title = e.target.value; saveDraft(); }})),
        settingsSection(false), def.pinned ? pinBoard() : null, def.ai ? promptSection(type, def) : null,
        def.noItems ? null : [pasteSection(type, def), itemList()], templatesSection()
      ])
  ], footer);
}

async function selectedSlidePackage() {
  if (!Office.context.requirements?.isSetSupported('PowerPointApi', '1.8')) return null;
  try {
    return await PowerPoint.run(async context => {
      const slide = context.presentation.getSelectedSlides().getItemAt(0);
      slide.load('id');
      const exported = slide.exportAsBase64();
      await context.sync();
      return {slideId: slide.id, bytes: fflate.strToU8(atob(exported.value), true)};
    });
  } catch {
    return null;
  }
}

async function selectedActivityForEditing() {
  const selected = await selectedSlidePackage();
  if (selected) return {slideId: selected.slideId, found: Deck.readSlide(selected.bytes, 1)};
  const slide = await selection();
  if (!slide) throw Error('Select a slide first.');
  return {slideId: slide.id, found: Deck.readSlide(await deckBytes(), slide.index)};
}

async function editSelected(event) {
  const trigger = event.currentTarget;
  const label = trigger.textContent;
  trigger.disabled = true;
  trigger.textContent = 'Opening activity…';
  try {
    say('Reading the selected slide…');
    const {slideId, found} = await selectedActivityForEditing();
    if (!trigger.isConnected) return;
    if (!found) throw Error('There is no activity on the selected slide.');
    const editing = {slideId};
    if (found.html) {
      const data = Builder.read(found.html);
      if (!data) throw Error('This slide holds an HTML page that Studio did not build, so it cannot be edited here.');
      const state = found.saved?.state;
      if (data.type === 'board' && Array.isArray(state?.notes)) {
        const names = String(data.settings.columns || '').split(',').map(s => s.trim()).filter(Boolean);
        data.items = state.notes.map(n => ({text: n.t, column: names[n.c] || ''}));
      }
      if (data.type === 'picker' && Array.isArray(state?.names)) data.items = state.names.map(name => ({name}));
      if (data.type === 'score' && Array.isArray(state?.teams)) data.items = state.teams.map(t => ({name: t.name}));
      openTool(data.type, data, editing);
    } else if (found.url) go({name: 'web', address: found.url, editing, view: found.view});
    else throw Error('There is no activity on the selected slide.');
  } catch (error) {
    if (trigger.isConnected) say(error.message, 'bad');
  } finally {
    trigger.disabled = false;
    trigger.textContent = label;
  }
}

/* ---------- websites ---------- */
function web() {
  view.address ??= '';
  view.mode ??= 'live';
  view.hold ??= true;
  view.zoom ??= '1';
  view.view ??= {phone: false, refresh: 0};
  const address = h('textarea', {rows: 2, value: view.address, placeholder: 'https://… or an <iframe> embed code', 'aria-label': 'Web address or embed code'});
  const result = h('div', {class: 'web-result'});
  const title = h('input', {type: 'text', maxlength: 90, value: view.title || '', placeholder: 'Filled in from the site', oninput: e => { view.title = e.target.value; }});
  const add = button(view.editing ? 'Update slide' : insertLabel(), e => addWeb(e.currentTarget), {class: 'primary'});
  let timer;

  function draw() {
    if (!result.isConnected) return;
    const found = view.address.trim() ? Web.resolve(view.address) : null;
    view.found = found;
    add.disabled = !found || standalone;
    if (!found) {
      result.replaceChildren(h('p', {class: 'hint', text: view.address.trim() ? 'Paste a full https address, or one iframe embed code.' : 'Works with ordinary pages, YouTube, Vimeo, Microsoft Forms, Padlet, Google files, Loom, Figma, Miro and more.'}));
      return;
    }
    title.placeholder = found.name || found.host;
    const verdict = h('p', {class: 'verdict', 'data-kind': found.player ? 'good' : ''}, found.converted ? `Using the embeddable version of this ${found.name || 'page'}.` :
      found.player ? `${found.name || 'This service'} is designed to be shown inside other pages.` : 'Check the preview below. If the page stays blank, choose “Make a website card”.');
    const frame = h('iframe', {title: 'Website preview', referrerpolicy: 'no-referrer'});
    const screen = previewScreen(frame, fitPreview);
    const choice = (id, label, note) => h('label', {class: 'choice'}, h('input', {type: 'radio', name: 'mode', value: id, checked: view.mode === id, onchange: () => { view.mode = id; render(); }}),
      h('span', {}, label, h('small', {text: note})));
    result.replaceChildren(...[
      verdict,
      view.mode === 'live' ? screen : null,
      found.signIn ? h('p', {class: 'notice', text: 'This site usually asks people to sign in. Sign-in pages often refuse to load inside a slide, so a website card may serve you better.'}) : null,
      h('fieldset', {class: 'choices'}, h('legend', {text: 'How should it appear?'}),
        choice('live', 'Show the live page on the slide', 'Best when the preview above shows the page.'),
        choice('card', 'Make a website card', 'Adds a browser link and an audience QR code. You can include a screenshot. The website’s usual access rules apply.')),
      view.mode === 'card' ? imageInput('Screenshot of the page (optional)', view.shot, value => { view.shot = value; render(); }) : null,
      found.player ? null : webTeam(),
      ...(view.mode === 'live' ? [optionGroup('Playback options', [pageOptions(found), ...holdControl()])] : [])
    ].filter(Boolean));
    if (view.mode === 'live') {
      Web.frame(frame, found);
    }
  }
  function fitPreview(screen, frame) {
    const scale = screen.clientWidth / 960, phone = view.view.phone;
    const zoom = phone ? 1 : Number(view.zoom);
    const width = phone ? 390 : 960 / zoom;
    frame.style.width = `${width}px`;
    frame.style.height = `${540 / zoom}px`;
    frame.style.left = phone ? `${(960 - 390) / 2 * scale}px` : '0';
    frame.style.transform = `scale(${scale * zoom})`;
  }
  /* Page size travels with the slide. Phone view and refreshing need the updated player. */
  function pageOptions(found) {
    const select = (choices, value, onchange) => {
      const node = h('select', {onchange: e => { onchange(e.target.value); const s = result.querySelector('.screen'); if (s) fitPreview(s, s.firstChild); }},
        choices.map(([v, label]) => h('option', {value: v}, label)));
      node.value = value;
      return node;
    };
    const extra = h('div', {class: 'panel'});
    if (!found.player) {
      extra.append(
        h('label', {class: 'check'}, h('input', {type: 'checkbox', checked: view.view.phone, onchange: e => { view.view.phone = e.target.checked; const s = result.querySelector('.screen'); if (s) fitPreview(s, s.firstChild); }}),
          h('span', {}, 'Show it as on a phone', h('small', {text: 'A narrow page in the middle of the slide.'}))),
        field('Reload the page by itself', select([['0', 'No'], ['30', 'Every 30 seconds'], ['60', 'Every minute'], ['300', 'Every 5 minutes'], ['900', 'Every 15 minutes']],
          String(view.view.refresh), v => { view.view.refresh = Number(v); }), 'For dashboards and live results that do not update on their own.'));
    }
    return h('div', {class: 'panel'}, field('Page size', select([['1', 'Normal'], ['0.75', 'Smaller, shows more'], ['0.6', 'Smallest, shows most']], view.zoom, v => { view.zoom = v; })), extra);
  }
  function webTeam() {
    return h('details', {class:'topic'}, h('summary', {text:'Why might a live page stay blank?'}),
      h('div', {class:'panel'},
        h('p', {text:'The website controls where it can be embedded. Try its official embed link, or choose “Make a website card” to open it in a browser.'}),
        button('Copy a note for the site owner', () => copyText(
          'Does this page have an approved embed link for PowerPoint? Page: ' + (view.found?.url || '') +
          '\nOur Q Slides host is ' + location.origin + '. Please check the page’s framing policy for the intended PowerPoint clients. If embedding is restricted, we can link to the page instead.', 'Note'))));
  }
  address.addEventListener('input', () => { view.address = address.value; view.shot = view.shot || ''; clearTimeout(timer); timer = setTimeout(draw, 500); });
  shell([crumb('Website or video'),
    view.editing ? h('p', {class: 'notice', text: '“Update slide” replaces the slide you selected.'}) : null,
    field('Address or embed code', address), field('Title on the slide', title), result,
    standalone ? h('p', {class: 'notice', text: 'Websites need the hosted Studio inside PowerPoint.'}) : null],
  h('div', {class: 'actions'}, add));
  draw();
}

async function addWeb(trigger) {
  const label = trigger.textContent;
  try {
    const found = Web.resolve(view.address);
    if (!found) throw Error('Paste a full https address first.');
    trigger.disabled = true;
    trigger.textContent = 'Working…';
    const title = (view.title || '').trim() || found.name || found.host;
    let bytes;
    if (view.mode === 'card') bytes = await websiteCard(title, found.original, view.shot);
    else {
      bytes = await StudioPackage.build({url: found.url, title, zoom: view.zoom, compact: true, reportView: 'width'}, catalogRef(), viewer());
      const size = await deckSize();
      bytes = Deck.enhance(bytes, {title, size, link: found.original, hold: view.hold !== false, full: view.full, compact: true,
        view: view.view.phone || view.view.refresh ? view.view : undefined,
        poster: poster({title, kind: found.host, detail: '', link: found.original, shape: Deck.frameSize(size, view.full)})});
    }
    say(await put(bytes, title, view.editing), 'good');
    view.editing = null;
  } catch (error) { say(error.message || 'The slide could not be added.', 'bad'); }
  finally { trigger.disabled = false; trigger.textContent = label; }
}

async function websiteCard(title, url, shot) {
  const base = await StudioPackage.build({url, title, browserLink: true}, null, viewer());
  const images = [];
  let picture = null;
  if (shot) {
    const img = await loadImage(shot);
    picture = {ratio: img.naturalWidth / img.naturalHeight};
    images.push({type: 'jpeg', bytes: dataBytes(shot)});
  }
  let code = false;
  if (url.length <= 600) {
    const grid = StudioQR(url), canvas = h('canvas'), cell = 8;
    canvas.width = canvas.height = (grid.length + 6) * cell;
    const c = canvas.getContext('2d');
    c.fillStyle = '#fff'; c.fillRect(0, 0, canvas.width, canvas.height);
    c.fillStyle = '#000';
    grid.forEach((row, y) => row.forEach((dark, x) => { if (dark) c.fillRect((x + 3) * cell, (y + 3) * cell, cell, cell); }));
    images.push({type: 'png', bytes: dataBytes(canvas.toDataURL('image/png'))});
    code = true;
  }
  const host = new URL(url).hostname;
  return Deck.nativeSlide(base, {title, size: await deckSize(), links: [url], images, draw: ({cx, cy, text, picture: pic, link, image}) => {
    const u = cx / 100, v = cy / 100;
    const tall = cy > cx;
    const k = Math.min(cx / (tall ? 8128000 : 12192000), cy / 6858000);
    const pt = points => Math.round(points * 100 * k);
    const box = (x, y, w, ht) => ({x: Math.round(x), y: Math.round(y), cx: Math.round(w), cy: Math.round(ht)});
    const shapes = [
      text({name: 'Title', ...box(u * 5, v * 6, u * 90, v * 13), text: title, size: pt(36), align: 'l', colour: '1B2140'}),
      text({name: 'Website address', ...box(u * 5, v * 19, u * 90, v * 7), text: title.toLowerCase() === host.toLowerCase() ? 'Opens in your web browser' : host, size: pt(18), align: 'l', colour: '5A6180', bold: false})
    ];
    /* Where the screenshot, the code and the button go: side by side on wide slides, stacked on tall ones. */
    const shotArea = tall ? box(u * 5, v * 28, u * 90, v * 32) : box(u * 5, v * 30, u * 60, v * 54);
    const codeSide = code ? Math.min(tall ? u * 46 : u * 26, tall ? v * (picture ? 22 : 34) : v * 44) : 0;
    if (picture) {
      const w = Math.min(shotArea.cx, shotArea.cy * picture.ratio), ht = w / picture.ratio;
      shapes.push(pic({name: 'Screenshot', descr: `Screenshot of ${title}. Click to open the website.`, ...box(shotArea.x, shotArea.y, w, ht), embed: image(0), link: link(0)}));
    }
    if (code) {
      const x = tall ? (cx - codeSide) / 2 : picture ? u * 68 + (u * 27 - codeSide) / 2 : u * 63;
      const y = tall ? v * (picture ? 63 : 34) : v * 31;
      shapes.push(pic({name: 'QR code', descr: `QR code for ${url}`, ...box(x, y, codeSide, codeSide), embed: image(picture ? 1 : 0), link: link(0)}));
      shapes.push(text({name: 'Scan hint', ...box(tall ? u * 5 : x - u * 3, y + codeSide + v, tall ? u * 90 : codeSide + u * 6, v * 6), text: 'Scan to open on your phone', size: pt(14), colour: '5A6180', bold: false}));
    }
    const button = tall ? box(u * 20, v * 90, u * 60, v * 7) : box(u * 5, picture ? v * 87 : v * 42, u * 28, v * 10);
    shapes.push(text({name: 'Open website', ...button, text: 'Open website', size: pt(20), fill: '4A3FE0', link: link(0)}));
    return shapes;
  }});
}

/* ---------- HTML and XML files ---------- */
const GUARD = `<script>(()=>{addEventListener('wheel',e=>{if(e.ctrlKey||e.defaultPrevented)return;e.preventDefault();const u=e.deltaMode===1?18:e.deltaMode===2?innerHeight:1;
for(let n=e.target;n&&n.nodeType===1&&n!==document.body&&n!==document.documentElement;n=n.parentElement){if(n.scrollHeight>n.clientHeight+1&&/(auto|scroll)/.test(getComputedStyle(n).overflowY)){n.scrollTop+=e.deltaY*u;return}}
scrollBy(e.deltaX*u,e.deltaY*u)},{passive:false});addEventListener('keydown',e=>{if(e.key==='Escape'&&!e.defaultPrevented){document.activeElement&&document.activeElement.blur();try{parent.focus()}catch(x){}}})})();<\/script>`;
const AI_PAGE = want => `Make one self-contained HTML file for a PowerPoint slide.
Use the topic to draft a typical activity for the intended audience. If notes are supplied, follow them.
What it should do: ${want || '[describe the activity, the level and your content]'}

Rules:
- Everything in one file: inline CSS and JavaScript, no external scripts, fonts, images or network requests.
- It fills a 16:9 frame at any size (use vw, vh or SVG viewBox) with no page scrolling. Text must be readable from the back of a room.
- Large buttons, keyboard accessible, good colour contrast.
- It runs in a sandboxed iframe: do not use localStorage, cookies, alert, confirm, prompt, pop-ups, downloads or form submission.
- Do not capture the Escape key, and call preventDefault on wheel events you use.
Give me only the HTML.`;

const guarded = html => { const at = html.toLowerCase().lastIndexOf('</body>'); return at < 0 ? html + GUARD : html.slice(0, at) + GUARD + html.slice(at); };

function manifestAddress(text) {
  if (/<!DOCTYPE|<!ENTITY/i.test(text)) throw Error('Choose a PowerPoint content add-in XML file.');
  const doc = new DOMParser().parseFromString(text, 'application/xml');
  const source = doc.getElementsByTagName('DefaultSettings')[0]?.getElementsByTagName('SourceLocation')[0]?.getAttribute('DefaultValue');
  if (!/ContentApp/.test(doc.documentElement.getAttribute('xsi:type') || '') || !/^https:\/\//i.test(source || '')) throw Error('Choose a content add-in XML with an https starting address.');
  return {url: source, name: doc.getElementsByTagName('DisplayName')[0]?.getAttribute('DefaultValue') || ''};
}

function route(text, name) {
  const trimmed = text.replace(/^﻿/, '').trim();
  if (!trimmed) throw Error('Choose a file or paste some code first.');
  const head = trimmed.slice(0, 600);
  if (/<studio-activity\b/.test(head)) {
    const data = Schema.fromXML(trimmed);
    openTool(data.type, data);
    say('Loaded from your XML file. Check it, then add it to your slides.', 'good');
    return true;
  }
  if (/<OfficeApp\b/.test(head)) {
    const manifest = manifestAddress(trimmed);
    go({name: 'web', address: manifest.url, title: manifest.name});
    return true;
  }
  if (/^<iframe\b/i.test(trimmed)) { go({name: 'web', address: trimmed}); return true; }
  const data = Builder.read(trimmed);
  if (data) { openTool(data.type, data); say('This file was made in Studio, so you can edit it here.', 'good'); return true; }
  if (!/<[a-z!]/i.test(trimmed)) throw Error('That does not look like HTML or XML.');
  view.html = trimmed;
  view.fileTitle ||= (/<title[^>]*>([^<]{1,90})<\/title>/i.exec(trimmed)?.[1] || name || 'HTML activity').trim();
  return false;
}

function file() {
  view.hold ??= true;
  view.guard ??= true;
  const editor = view;
  const input = h('input', {type: 'file', accept: '.html,.htm,.xml,.txt', 'aria-label': 'Choose an HTML or XML file', onchange: async event => {
    const chosen = event.target.files[0];
    if (!chosen) return;
    try {
      if (chosen.size > 4000000) throw Error('That file is too large. Put it online and use its address instead.');
      const text = await chosen.text();
      if (view !== editor) return;
      view.fileTitle = '';
      if (!route(text, chosen.name.replace(/\.\w+$/, ''))) { render(); say(`${chosen.name} is ready.`, 'good'); }
    } catch (error) { say(error.message, 'bad'); }
  }});
  const code = h('textarea', {rows: 5, value: view.code || '', oninput: e => { view.code = e.target.value; }, placeholder: '<!doctype html> …', 'aria-label': 'Or paste code'});
  const useCode = () => { try { view.fileTitle = ''; if (!route(code.value)) { view.code = ''; render(); say('Code is ready.', 'good'); } } catch (error) { say(error.message, 'bad'); } };
  const ready = view.html ? [
    field('Title on the slide', h('input', {type: 'text', maxlength: 90, value: view.fileTitle, oninput: e => { view.fileTitle = e.target.value; }})),
    h('label', {class: 'check'}, h('input', {type: 'checkbox', checked: view.guard, onchange: e => { view.guard = e.target.checked; }}),
      h('span', {}, 'Keep scrolling inside the page', h('small', {text: 'Adds a few lines so the wheel and Esc behave. Turn off if the page misbehaves.'}))),
    optionGroup('Playback options', holdControl()),
    button('Preview', () => {
      const frame = h('iframe', {title: 'Preview', sandbox: 'allow-scripts allow-forms', srcdoc: view.html});
      const holder = previewScreen(frame);
      dialog('Preview', h('div', {class:'row'}, readingSize(holder)), holder);
    })
  ] : [];
  const want = h('textarea', {rows: 2, value: view.want || '', placeholder: 'A map with landmarks people can select', 'aria-label': 'What the page should do', oninput: e => { view.want = e.target.value; }});
  const maker = h('details', {class: 'topic'}, h('summary', {text: 'Make a page with your AI tool'}),
    h('div', {class: 'panel'}, h('p', {text: 'Say what you want, copy the prompt, then paste the HTML you get back into the box above. Check it before you teach with it.'}), want,
      button('Copy prompt', () => copyText(AI_PAGE(view.want), 'Prompt'))));
  shell([crumb('HTML or XML file'),
    h('p', {class: 'hint', text: 'A Studio activity XML opens in its tool. A content add-in XML places its web page. An HTML file goes on the slide as it is.'}),
    field('File', input), field('Or paste code', code), button('Use this code', useCode), ready, maker],
  view.html && !standalone ? h('div', {class: 'actions'}, button(insertLabel(), e => addFile(e.currentTarget), {class: 'primary'})) : null);
}

async function addFile(trigger) {
  try {
    trigger.disabled = true;
    const title = (view.fileTitle || '').trim() || 'HTML activity';
    const html = view.guard ? guarded(view.html) : view.html;
    if (bytesOf(html) > LIMIT) throw Error('This file is over 1 MB. Put it online and use its address under “Website or video”.');
    let bytes = await StudioPackage.build({html, title, zoom: '1', compact: true, reportView: 'width'}, catalogRef(), viewer());
    const size = await deckSize();
    bytes = Deck.enhance(bytes, {title, size, hold: view.hold !== false, full: view.full, compact: true, poster: poster({title, kind: 'Interactive page', detail: '', link: '', shape: Deck.frameSize(size, view.full)})});
    say(await put(bytes, title), 'good');
  } catch (error) { say(error.message, 'bad'); }
  finally { trigger.disabled = false; }
}

const accessLayouts = [
  ['clear-takeaway', 'One clear takeaway', 'A 40 pt title placeholder followed by editable 28 pt body text.'],
  ['ordered-steps', 'Steps in reading order', 'A title followed by three left-aligned instructions in a single placeholder.'],
  ['explained-visual', 'A visual with a text alternative', 'A meeting diagram uses three labelled steps: prepare, discuss, then decide. The same sequence is in its alt text.']
];
const microsoftAccessibility = 'https://support.microsoft.com/en-us/accessibility/';
function accessibility() {
  const guide = microsoftAccessibility + 'powerpoint/make-your-powerpoint-presentations-accessible-to-people-with-disabilities';
  const checker = microsoftAccessibility + 'office-accessibility/improve-accessibility-with-the-accessibility-checker';
  const supportLink = (text, href) => h('a', {text, href, target:'_blank', rel:'noopener noreferrer'});
  shell([h('h1', {text:'Accessibility'}),
    h('p', {text:'In PowerPoint for Windows or Mac, open Review, then Check Accessibility. Select a finding to see the affected object and suggested repair.'}),
    section('Design for your audience',
      h('ul', {class:'access-tips'}, [
        'Give each slide a distinct title in its title placeholder. Check that a screen reader encounters the objects in the intended sequence.',
        'Use a clear sans serif font. Start at 18 pt or larger and check readability from the back of the room.',
        'Use strong contrast. Pair colour with a word, symbol or pattern that carries the same meaning.',
        'Describe the point of informative images in alt text. Mark purely decorative images as decorative.',
        'Name links for their destination. Keep data tables simple and identify their column headers.',
        'Caption speech and meaningful sounds in video. Describe essential visual action aloud.',
        'When sharing a PDF, export with accessibility tags and check the exported file.'
      ].map(text => h('li', {text})))),
    section('Try an editable layout', h('p', {text:'The example text explains each design choice. Replace it with your content, run the checker again and test the reading order.'}),
      button('Browse accessible layouts', () => go({name:'brand', layout:accessLayouts[0][0]}))),
    section('Microsoft guidance', supportLink('Accessible PowerPoint presentations', guide),
      supportLink('Use the Accessibility Checker', checker))
  ]);
}

function brand() {
  const groups = [
    ['Queen’s University Belfast', [["queens-qub-branded-slide", "Queen’s title slide"], ["queens-bloom", "Bloom"], ["queens-case", "Case"], ["queens-columns", "Columns"], ["queens-evidence", "Evidence"], ["queens-exit", "Exit"], ["queens-hybrid", "Hybrid"], ["queens-lanyon", "Lanyon Building"], ["queens-lecture-theatre", "Lecture theatre"], ["queens-lens", "Lens"], ["queens-library", "Library"], ["queens-mcclay", "McClay Library"], ["queens-outcomes", "Outcomes"], ["queens-prism", "Prism"], ["queens-process", "Process"], ["queens-quote", "Quote"], ["queens-ribbon", "Ribbon"], ["queens-study-space", "Study space"], ["queens-table", "Table"], ["queens-tide", "Tide"]]],
    ['Teaching spaces', [
      ['lecture-theatre', 'Lecture opening'], ['hybrid', 'Hybrid classroom'],
      ['study-space', 'Seminar in the study space'], ['research-brief', 'Research brief'],
      ['section-opening', 'Section opening'], ['library', 'Research spotlight']
    ]],
    ['Glass collection', [
      ['ribbon', 'Glass ribbon divider'], ['bloom', 'Rose glass opening question'],
      ['tide', 'Midnight glass chapter'], ['lens', 'Amber glass focus'], ['prism', 'Frosted glass takeaway']
    ]],
    ['Teaching and research', [
      ['columns', 'Two-column comparison'], ['table', 'Findings table'],
      ['case', 'Case discussion'], ['evidence', 'Evidence chart'], ['process', 'Three-stage process'],
      ['quote', 'Quotation and source'], ['outcomes', 'Learning outcomes'], ['exit', 'Exit questions']
    ]],
    ['Accessible layouts', accessLayouts],
    ['Essentials', [['classic', 'Classic title']]]
  ];
  const picker = h('select', {'aria-label': 'Slide layout'}, groups.map(([label, layouts]) =>
    h('optgroup', {label}, layouts.map(([value, text]) => h('option', {value, text})))
  ));
  if (view.layout) picker.value = view.layout;
  const preview = h('img', {style: 'width:100%;height:auto;border-radius:8px'});
  function showPreview() {
    preview.src = 'brand-layouts/' + picker.value + '.jpg';
    preview.alt = picker.selectedOptions[0].text + ' preview';
  }
  picker.onchange = showPreview;
  showPreview();
  shell([crumb('Branded slide'), field('Slide layout', picker), preview],
    h('div', {class:'actions'}, button(insertLabel(), async event => {
      const trigger = event.currentTarget;
      const id = picker.value;
      try {
        trigger.disabled = true;
        const response = await fetch('brand-layouts/' + id + '.pptx');
        if (!response.ok) throw Error('The layout could not be loaded. Try again.');
        say(await put(new Uint8Array(await response.arrayBuffer()), id), 'good');
      } catch (error) { say(error.message, 'bad'); }
      finally { trigger.disabled = false; }
    }, {class:'primary'})));
}

/* ---------- deck check ---------- */
function describe(row) {
  const notes = [];
  let name = 'Web page';
  if (row.html) {
    const data = Builder.read(row.html);
    name = data ? Schema.TYPES[data.type].name + (data.title ? `: ${data.title}` : '') : 'HTML activity';
    if (data?.joinUrl || data?.caseUrls?.length) {
      const links = [data.joinUrl, ...(Array.isArray(data.caseUrls) ? data.caseUrls : [])].filter(Boolean);
      const otherHost = links.some(link => {
        try { const url = new URL(link); return url.origin !== audienceSite.origin; } catch { return false; }
      });
      notes.push(['warn', otherHost ? 'The audience QR points to a different host. Check that participants can reach the intended activity.' :
        'This activity needs internet for audience sharing. Scan its QR on a phone using the venue network before presenting.']);
    }
    if (data?.type === 'picker' && (data.items.length || row.saved?.state?.names?.length)) notes.push(['warn', 'This slide stores names. Remove them before sharing the file widely.']);
    if (!data && /<(script|link|img)[^>]+(src|href)=["']https?:/i.test(row.html)) notes.push(['warn', 'Loads files from the internet. Test it on the presentation computer’s network.']);
  } else if (row.url) {
    const found = Web.resolve(row.url);
    name = found?.name || found?.host || row.url;
    if (found?.signIn) notes.push(['warn', 'May ask for a sign-in. Try it signed out, or use a website card.']);
    if (!found) notes.push(['bad', 'The address is not a secure https link.']);
  } else return null;
  if (row.viewerId?.toLowerCase() === VIEWER.id && row.viewerVersion && row.viewerVersion !== VIEWER.version) {
    notes.push(['warn', `This slide uses viewer ${row.viewerVersion}. This editor uses ${VIEWER.version}. If it shows an add-in error, recreate it with the current editor.`]);
  }
  if (!row.held) notes.push(['warn', 'A click or scroll can move to the next slide. Under Transitions, untick On Mouse Click.']);
  return {name, notes, url: row.url};
}
const ROOM = [
  ['One activity starts on this computer', 'Run the show from an activity slide. If you see only a picture, the player add-in is not installed here.'],
  ['The internet works', 'Open the slide on the presentation computer so PowerPoint can load the viewer. Websites, linked pictures and audience QR activities also need a connection.'],
  ['Sound reaches the room', 'Turn a timer’s sound off and on to hear the test chime. In Teams or Zoom, include computer sound.'],
  ['The clicker still works', 'Click inside an activity, then click the bar under it and press Next on your remote.'],
  ['Notifications are off', 'Turn on Focus or Do not disturb before you share your screen.'],
  ['Captions, if they help', 'On the Slide Show tab, switch on Always Use Subtitles.'],
  ['No private names in a file you will share', 'Check the name picker and sticky notes before you send the presentation.']
];
function check() {
  const out = h('div', {class: 'report'});
  const run = button('Check this presentation', async () => {
    try {
      run.disabled = true;
      say('Reading your presentation…');
      const report = Deck.scan(await deckBytes());
      const rows = report.rows.map(r => ({...describe(r), n: r.slideNumber})).filter(r => r.name);
      const links = rows.filter(r => r.url);
      out.replaceChildren(...[
        h('p', {class: 'summary', text: `${report.count} slide${report.count === 1 ? '' : 's'}, ${rows.length} with activities, ${(report.size / 1048576).toFixed(1)} MB.`}),
        report.kiosk ? h('p', {class: 'notice', text: 'This show is set to “Browsed at a kiosk”, so the keyboard and presenter remote will not move the slides.'}) : null,
        rows.length ? h('ul', {}, rows.map(r => h('li', {}, h('strong', {text: `Slide ${r.n}. ${r.name}`}),
          r.notes.length ? r.notes.map(([kind, text]) => h('p', {class: 'verdict', 'data-kind': kind, text})) : h('p', {class: 'verdict', 'data-kind': 'good', text: 'No issues found in the saved slide.'}))))
          : h('p', {class: 'hint', text: 'No activities in this presentation yet.'}),
        links.length ? button('Add a slide listing every web link', () => addLinks(links)) : null
      ].filter(Boolean));
      say('Check finished.', 'good');
    } catch (error) { say(error.message, 'bad'); }
    finally { run.disabled = false; }
  }, {class: 'primary', disabled: !inPowerPoint});
  const networkResult = h('p', {role:'status', class:'hint'});
  const networkCheck = button('Test audience connection', async () => {
    networkCheck.disabled = true;
    networkResult.textContent = 'Checking the Q Slides audience player…';
    const image = new Image();
    image.referrerPolicy = 'no-referrer';
    const reachable = await new Promise(resolve => {
      const timeout = setTimeout(() => resolve(false), 5000);
      image.onload = () => { clearTimeout(timeout); resolve(true); };
      image.onerror = () => { clearTimeout(timeout); resolve(false); };
      const asset = new URL('session-route.svg', audienceSite);
      asset.searchParams.set('check', String(Date.now()));
      image.src = asset.href;
    });
    image.onload = image.onerror = null;
    networkResult.textContent = reachable ? 'This computer reached the audience site. Scan a QR code on the audience Wi-Fi to check that network too.' :
      'This computer could not reach the audience site. Check your connection or present the activity on screen.';
    networkCheck.disabled = false;
  });
  shell([h('h2', {text: 'Before you present'}), h('p', {class: 'hint', text: 'Finds the things that usually go wrong in front of a room.'}),
    run, inPowerPoint ? null : h('p', {class: 'notice', text: 'Open Studio inside PowerPoint to check a presentation.'}), out,
    section('Audience connection', networkCheck, networkResult),
    section('In the room', ROOM.map(([title, how]) => h('label', {class: 'check'}, h('input', {type: 'checkbox'}), h('span', {}, title, h('small', {text: how})))))]);
}
async function addLinks(links) {
  try {
    const list = [...new Map(links.map(l => [l.url, l])).values()].slice(0, 10);
    const base = await StudioPackage.build({url: list[0].url, title: 'Links from today', browserLink: true}, null, viewer());
    const bytes = Deck.nativeSlide(base, {title: 'Links from today', size: await deckSize(), links: list.map(l => l.url), draw: ({cx, cy, text, link}) => {
      const u = cx / 100, v = cy / 100;
      const k = Math.max(0.7, Math.min(cx / 12192000, cy / 6858000));
      const pt = points => Math.round(points * 100 * k);
      return [text({name: 'Title', x: u * 6, y: v * 6, cx: u * 88, cy: v * 13, text: 'Links from today', size: pt(36), align: 'l', colour: '1B2140'}),
        ...list.map((l, i) => text({name: `Link ${i + 1}`, x: u * 6, y: v * (23 + i * 7.2), cx: u * 88, cy: v * 6.4, text: `${l.name}: ${l.url}`.slice(0, cy > cx ? 60 : 110), size: pt(14), align: 'l', colour: '3B30C4', bold: false, link: link(i)}))];
    }});
    say(await put(bytes, 'links'), 'good');
  } catch (error) { say(error.message, 'bad'); }
}

/* ---------- help ---------- */
const HELP = [
  ['I cannot get out of the slide show', 'Click End show in the bar under the activity: it is a PowerPoint button, so it always works. Esc also works once PowerPoint has the keyboard: press Esc, then press it again. After you have clicked inside an activity, PowerPoint on some computers does not receive keys until you click outside the activity.'],
  ['Scrolling jumps to the next slide', 'Slides added by this Studio are set not to advance on click or scroll. For older slides, select the slide, open Transitions and untick On Mouse Click. On some Windows computers the wheel does not reach activities during a show, so drag the scrollbar or use the ▲ ▼ buttons.'],
  ['My presenter remote or arrow keys stopped working', 'The activity has the keyboard because you clicked in it. Click the bar under the activity or a blank part of the slide, or use the Back and Next buttons.'],
  ['A website shows a blank page', 'Many sites refuse to be shown inside other pages, and no add-in can override that. Use “Make a website card”, or paste the site’s own Share, then Embed code. Sign-in pages almost never load inside a slide.'],
  ['The activity does not start in the slide show', 'Save, close and reopen the presentation. Check the add-in is installed for the account PowerPoint is signed in to. A computer without the add-in shows the preview picture instead.'],
  ['How do I resize an activity?', 'Zoom the slide out a little, then drag the thin outer border of the activity, not its contents. Activities scale to any size.'],
  ['No sound from a timer', 'Browsers only allow sound after someone has clicked. Click Start yourself rather than relying on auto-start. In Teams or Zoom, turn on “include computer sound” when you share.'],
  ['Will my colleagues see it?', 'They need the Q Slides Player add-in installed too. Check Home > Add-ins for the player, or ask your Microsoft 365 administrator to deploy it.'],
  ['PowerPoint for the web and iPad', 'Activities run in PowerPoint on Windows, Mac and the web. On iPad, test before you rely on them. In PowerPoint for the web, open the show from the beginning of the slide you want to test.'],
  ['What is saved, and where?', 'Studio saves the activity in the presentation and keeps authoring drafts on this computer. Built-in audience QR activities let participants work on their own devices. External forms and websites handle responses under their own settings. Names in a name picker travel with the presentation.'],
  ['Making a file of content for others', 'In any tool, open Load a file, then Save my content as XML. A colleague loads that file in the same tool. You can also hand out a blank template.'],
  ['It says I do not have permission to use this add-in', 'Check PowerPoint is signed in to the account you installed it with. On a work or university computer your organisation may block add-ins, so ask IT to allow or deploy it. Occasionally it is a fault at Microsoft: try again later.'],
  ['Installing for the first time', 'Follow the Q Slides laptop pilot guide for your platform, then quit and reopen PowerPoint.'],
  ['Live results or a dashboard stop updating in the show', 'Move the pointer over the activity: some computers pause content they think nobody is looking at. For a page that never updates itself, edit the slide and set Reload the page by itself.'],
  ['Make it fit the room, or match my design', 'In an activity’s Settings tab, use Appearance to match your slides and Playback options to fill the whole slide. For websites, a smaller page size shows more of the page.'],
  ['Will a new version of Studio change my old slides?', 'An existing slide keeps its activity content, viewer version and catalogue. Open Menu, then Check presentation to find old viewer references. In a copy of the deck, recreate an affected slide with the current editor and test it after reopening.'],
  ['How do I run a practice activity?', 'For Flashcards, give people time to answer before turning the card. In Quiz, choose an answer to see feedback, or use Reveal if you set it to manual. In Vocabulary bingo, read from Caller and use Player card to mark terms. In Card sort, drag a card or select it and then choose its group. You can also use Tab and Enter.'],
  ['How do I use Discuss?', 'Add ideas to Sticky notes and vote on them. In Show of hands, count raised hands with the +1 buttons. QR join card opens the link you supply on each phone.'],
  ['How do I use Explore?', 'Turn a Flipbook page or select a numbered hotspot. Give people time to answer before revealing the explanation. In Source detective, compare the evidence with your reasoning before showing the model answer.'],
  ['How do I run a session?', 'Use Timer for one timed task and Session flow for several stages. Scoreboard tracks team points and lets you undo the last change. Name picker can pick speakers or form groups. Use table names if you would rather keep personal names out of the saved deck.'],
  ['Which audience should I choose?', 'Choose Events & groups, Education or Business in All tools. This changes the examples and prompt guidance. You can use any tool with any group. Your existing slides keep their content.']
];
function help() {
  const empty = h('p', {class: 'notice', role: 'status', hidden: true, text: 'No matching help topics. Try “install”, “sound” or “slide show”.'});
  const search = h('input', {type: 'search', placeholder: 'Search help', 'aria-label': 'Search help'});
  const topics = HELP.map(([q, a]) => h('details', {class: 'topic'}, h('summary', {text: q}), h('p', {text: a})));
  search.addEventListener('input', () => {
    const q = search.value.trim().toLowerCase();
    topics.forEach((t, i) => { t.hidden = Boolean(q) && !HELP[i].join(' ').toLowerCase().includes(q); });
    empty.hidden = topics.some(t => !t.hidden);
  });
  shell([h('h2', {text: 'Help and setup'}),
    button('Accessibility', () => openMenuPage('accessibility')), search, empty, h('div', {}, topics),
    h('details', {class: 'topic'}, h('summary', {text: 'About Q Slides'}),
      h('p', {}, 'Designed by Patrick Phillips, Educational Technologist. ', h('a', {href: `${SUPPORT}`, text: 'Q Slides help'})),
      h('p', {class: 'hint', text: 'All rights reserved for the original Q Slides software.'})),
    h('section', {}, h('h3', {text: 'Pilot setup'}), QSlidesPilot.isMac()
      ? h('p', {text: 'Mac uses the two XML files in your PowerPoint wef folder.'})
      : (() => {
        const address = h('input', {type: 'text', value: QSlidesPilot.saved(), spellcheck: 'false'});
        const status = h('p', {role: 'status'});
        return [field('Shared folder address', address, 'Paste the same address you entered in Trusted Add-in Catalogs, without brackets or quotation marks.'),
          button('Save folder address', () => {
            try { QSlidesPilot.save(address.value); status.textContent = 'Folder address saved.'; }
            catch (error) { status.textContent = error.message; }
          }), status];
      })())]);
}

/* ---------- start ---------- */
window.addEventListener('pageshow', event => { if (event.persisted) location.reload(); });

render();
if (params.has('example')) void openModelExample(params.get('example'));
if (globalThis.Office?.onReady) {
  Office.onReady(info => {

    inPowerPoint = Boolean(info?.host && info.host === Office.HostType.PowerPoint);
    hostPlatform = info?.platform || '';
    if (view.name === 'home' || view.name === 'check') render();
    else if (view.name === 'tool') {
      const insertTemplate = root.querySelector('[data-template-insert]');
      if (insertTemplate) insertTemplate.textContent = templateInsertLabel();
      if (!view.editing && !standalone) root.querySelector('.foot .primary').textContent = insertLabel();
      const match = root.querySelector('[data-match-slides]');
      if (match) match.disabled = !inPowerPoint;
    }
  });
}
globalThis.Studio3Pane = Object.freeze({addLinks, websiteCard, poster, template, openTool, go});
})();
