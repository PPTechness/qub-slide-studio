'use strict';
(async function startViewer() {
if (!globalThis.SlideAddresses) await import('./addresses.js?v=5');

const element = id => document.getElementById(id);
const frame = element('page');
const editor = element('editor');
const browserCard = element('browser-card');
const input = element('address');
const save = element('save');
const change = element('change');
const cancel = element('cancel');
const openPage = element('open-page');
const status = element('status');
const error = element('error');
const form = editor.querySelector('form');
const settingKey = 'slideWebViewer.url.v1';
const launch = new URLSearchParams(location.search);
const preview = launch.get('preview') === '1';
// The installed manifest supplies these origins. Office enforces its own AppDomains.
// A pasted page address never adds a trusted site.
const directOrigins = new Set();
let desktopDirect = false;
let presenting = false;
let settings;
let savedUrl = '';
let editable = false;
let editing = false;
let saving = false;
let tryFrame = false;

const {pageAddress, addressFromEntry} = globalThis.SlideAddresses;
let localHtml = '';
const boardKey = 'qSlides.stickyBoard.v1';
let boardHost = element('sticky-board');
const boardPath = '/vibe-coding/slides/sticky-notes';
let boardView;
let pendingBoard;
let writingBoard = false;
let refreshingBoard = false;
let confirmedBoard;

function isStickyBoard(address) {
  if (!address) return false;
  const url = new URL(address);
  const trusted = url.origin === location.origin;
  return trusted && url.pathname.replace(/\.html$/, '').replace(/\/$/, '') === boardPath;
}

function writeBoard() {
  if (!pendingBoard || writingBoard || refreshingBoard) return;
  if (!settings) {
    boardView.message('Preview only. Use Board copy to keep these notes.');
    return;
  }
  const next = pendingBoard;
  writingBoard = true;
  boardView.message('Saving to this slide…');
  function finish(success) {
    writingBoard = false;
    if (success) {
      confirmedBoard = next;
      if (pendingBoard === next) pendingBoard = undefined;
      if (pendingBoard) writeBoard();
      else boardView.message('Notes updated on this slide. Save your PowerPoint file to keep them.');
    } else {
      try {
        if (confirmedBoard == null) settings.remove(boardKey);
        else settings.set(boardKey, confirmedBoard);
      } catch { /* Keep the visible draft available for copying. */ }
      boardView.message('PowerPoint could not save this board. Use Board copy before leaving the slide, then restore it in an editable presentation.', true);
    }
  }
  try {
    settings.set(boardKey, next);
    settings.saveAsync(result => finish(result.status === Office.AsyncResultStatus.Succeeded));
  } catch { finish(false); }
}

function showBoard() {
  if (!boardView) {
    confirmedBoard = settings?.get(boardKey);
    boardView = StickyBoard.mount(boardHost, confirmedBoard, state => {
      pendingBoard = state;
      writeBoard();
    });
    if (confirmedBoard != null && !StickyBoard.valid(confirmedBoard))
      boardView.message('The board stored on this slide could not be read. Use Board copy to restore a previous copy.');
    else if (preview) boardView.message('Preview only. Use Board copy to keep these notes.');
  }
}

// Some Office hosts use separate editing and presenting runtimes. Re-read the
// instance's settings when returning to the slide, without discarding a local draft.
function refreshBoard() {
  if (!boardView || !isStickyBoard(savedUrl) || !settings?.refreshAsync || saving || refreshingBoard || writingBoard) return;
  if (pendingBoard) { writeBoard(); return; }
  refreshingBoard = true;
  try {
    settings.refreshAsync(result => {
      refreshingBoard = false;
      if (result.status === Office.AsyncResultStatus.Succeeded) {
        const stored = settings.get(boardKey);
        if (StickyBoard.valid(stored) && JSON.stringify(stored) !== JSON.stringify(confirmedBoard) && !pendingBoard) {
          confirmedBoard = stored;
          boardView.load(stored);
        }
      }
      writeBoard();
    });
  } catch { refreshingBoard = false; writeBoard(); }
}


// Only the specific landing pages checked on 26 Nov 2026. A site may offer
// separate embed URLs. Keep all other paths eligible and allow a manual retry.
const browserFirstPages = new Map([
  ['https://www.bbc.co.uk/sport', 'BBC Sport'],
  ['https://www.bbc.co.uk/news', 'BBC News'],
  ['https://google.com', 'Google'],
  ['https://www.google.com', 'Google']
]);

function browserPageName(address) {
  if (!address) return '';
  const url = new URL(address);
  const resource=SlideAddresses.resource(address);
  if (resource.card) return resource.name;
  return browserFirstPages.get(url.origin + url.pathname.replace(/\/$/, '')) || '';
}

function offersDirect(address) {
  return Boolean(desktopDirect && address && directOrigins.has(new URL(address).origin));
}

function updateHint() {
  const hint = element('route-hint');
  if (!hint) return;
  const url = addressFromEntry(input.value);
  let message = '';
  if (offersDirect(url)) {
    message = 'In desktop Slide Show, choose Open on slide to open this site directly.';
  } else if (browserPageName(url)) {
    message = 'This homepage may not load in the embedded view. Open in browser is available on your slide.';
  } else if (url) {
    message = 'This page will use the embedded view. If the site blocks embedding, choose Open in browser.';
  }
  if (url && SlideAddresses.resource(url).hint) message=SlideAddresses.resource(url).hint+' '+message;
  if (url && input.value.trimStart().startsWith('<')) message = 'Embed address found on ' + new URL(url).host + '. ' + message;
  if (hint.textContent !== message) hint.textContent = message;
  const request = element('request');
  if (request) {
    const visible = desktopDirect && launch.get('personal') !== '1' && url && !offersDirect(url);
    request.hidden = !visible;
    if (!visible) request.open = false;
    element('request-site').value = visible ? new URL(url).origin : '';
    const formUrl = pageAddress(launch.get('requestForm'));
    const formLink = element('request-form');
    formLink.hidden = !formUrl;
    if (formUrl) formLink.href = formUrl;
  }
}

function directLink(id, visible) {
  const link = element(id);
  if (!link) return;
  link.hidden = !visible;
  if (visible) link.href = savedUrl;
  else link.removeAttribute('href');
}

const viewport = element('viewport');
const stage = element('frame-stage');
const reportView = element('report-view');
const scale = element('scale');
const toggleControls = element('toggle-controls');
let compact = false;
function updateToolbar() {
  const available = !viewport.hidden && (presenting || preview);
  const collapsed = available && compact;
  toggleControls.hidden = !available;
  toggleControls.textContent = collapsed ? 'Show controls' : 'Hide controls';
  toggleControls.setAttribute('aria-expanded', String(!collapsed));
  element('page-controls').hidden = collapsed;
  document.body.classList.toggle('compact',collapsed);
}
toggleControls.addEventListener('click', () => {compact = !compact; updateToolbar();});
// Some webviews enlarge an iframe's document viewport as well as its pixels.
// A small empty frame checks the engine's layout without contacting the embedded site.
function supportsFrameZoom() {
  if (!window.CSS || !CSS.supports('zoom', '1.5')) return false;
  const probe = document.createElement('iframe');
  probe.setAttribute('aria-hidden', 'true');
  probe.tabIndex = -1;
  probe.style.cssText = 'position:fixed;visibility:hidden;pointer-events:none;border:0;width:100px;height:32px;zoom:1.5';
  document.body.append(probe);
  try {
    probe.getBoundingClientRect();
    return Math.abs(probe.contentDocument.documentElement.clientWidth - 100) < 1;
  } catch {
    return false;
  } finally {
    probe.remove();
  }
}
const layoutZoom = supportsFrameZoom();

function sizeActivity() {
  const isReport = Boolean(!viewport.hidden && savedUrl && SlideAddresses.resource(savedUrl).layout==='report');
  const enlarged = isReport && reportView.value!=='original';
  element('report-control').hidden = !isReport;
  const phone = Boolean(savedUrl && !isReport && !localHtml && settings?.get('studio3.view.v1')?.phone === true);
  viewport.classList.toggle('phone-view', phone);
  element('scale-control').hidden = viewport.hidden || isReport || phone || !(presenting || preview);
  viewport.classList.toggle('report',enlarged);
  if (viewport.hidden || !viewport.clientWidth || !viewport.clientHeight) return;

  // Give the embedded browser the target paint scale, including on Retina displays.
  // Explicit logical dimensions keep the teaching page and its hit targets in place.
  let zoom = !isReport && !phone && (presenting || preview) ? Number(scale.value) : 1;
  let width = zoom === 1 ? '100%' : viewport.clientWidth / zoom + 'px';
  let height = zoom === 1 ? '100%' : viewport.clientHeight / zoom + 'px';
  if (enlarged) {
    const logicalWidth = 1120;
    const magnification = reportView.value === 'detail' ? 1.35 : 1;
    zoom = viewport.clientWidth * magnification / logicalWidth;
    const logicalHeight = Math.max(800, Math.ceil(viewport.clientHeight / zoom));
    width = logicalWidth + 'px';
    height = logicalHeight + 'px';
    stage.style.width = Math.floor(logicalWidth * zoom) + 'px';
    stage.style.height = Math.ceil(logicalHeight * zoom) + 'px';
  } else {
    stage.style.removeProperty('width');
    stage.style.removeProperty('height');
  }
  // Keep a natural-size frame on whole CSS pixels when the toolbar wraps to a fractional height.
  const origin = stage.getBoundingClientRect();
  viewport.style.setProperty('--frame-left', zoom === 1 ? (Math.ceil(origin.left) - origin.left) + 'px' : '0px');
  viewport.style.setProperty('--frame-top', zoom === 1 ? (Math.ceil(origin.top) - origin.top) + 'px' : '0px');
  viewport.style.setProperty('--frame-width', width);
  viewport.style.setProperty('--frame-height', height);
  viewport.style.setProperty('--frame-zoom', layoutZoom ? zoom : 1);
  viewport.style.setProperty('--frame-transform', !layoutZoom && zoom !== 1 ? 'scale(' + zoom + ')' : 'none');
}
reportView.addEventListener('change',()=>{
  viewport.scrollTo(0,0);
  sizeActivity();
});
if (typeof ResizeObserver==='function') new ResizeObserver(sizeActivity).observe(viewport);
else window.addEventListener('resize',sizeActivity);
scale.addEventListener('change', sizeActivity);

const progress = connectActivityProgress(frame,()=>settings,(message, saved)=>{
  status.textContent = saved && (presenting || document.body.classList.contains('compact')) ? '' : message;
});
function progressKind(address) {
  if (!address) return '';
  const url=new URL(address);
  if(![location.origin].includes(url.origin)) return '';
  return /^\/vibe-coding\/slides\/(bingo|qblit|lesson|hotspots|flipbook)(?:\.html)?$/.exec(url.pathname)?.[1] || '';
}
const resetButton=element('reset-activity'), resetPrompt=element('reset-question');
resetButton.onclick=()=>{resetPrompt.hidden=false;element('keep-progress').focus();};
element('keep-progress').onclick=()=>{resetPrompt.hidden=true;resetButton.focus();};
element('confirm-reset').onclick=()=>{
  resetPrompt.hidden=true;
  if(isStickyBoard(savedUrl))boardView.reset();else progress.reset();
  resetButton.focus();
};
function render() {
  viewport.hidden = !localHtml && (!savedUrl || (editable && editing) ||
    (browserCard && !tryFrame && Boolean(browserPageName(savedUrl))));
  sizeActivity();
  updateToolbar();
  const packagedKind=localHtml && settings?.get('qSlides.activityKind.v1');
  const kind=['bingo','qblit'].includes(packagedKind)?packagedKind:progressKind(savedUrl);
  const token=progress.setup(kind ? savedUrl || 'packaged/'+kind : '',kind);
  resetButton.hidden=(!kind && !isStickyBoard(savedUrl)) || editing;
  if(resetButton.hidden)resetPrompt.hidden=true;
  if (localHtml) {
    editor.hidden = true;
    change.hidden = true;
    openPage.hidden = true;
    if (!frame.isConnected) stage.append(frame);
    SlideAddresses.configureFrame(frame, null);
    if (!frame.hasAttribute('srcdoc')) {
      let html = localHtml;
      // Previously inserted Q Slides activities carry their original styles.
      if (html.includes('<meta name="generator" content="Q Slides 3">') &&
          !html.includes('align-content:safe center') && /<body class="a-(flashcards|quiz)\b/.test(html)) {
        html = html.replace('</head>', `<style>
:is(.a-flashcards,.a-quiz) .stage>.done{
  min-height:0;overflow:auto;display:flex;flex-flow:row wrap;
  align-content:safe center;align-items:center;justify-content:center;
  gap:.45rem .55rem;padding:.3rem;text-align:center
}
:is(.a-flashcards,.a-quiz) .done>strong{flex:0 0 100%;font-size:min(2.8rem,12vh)}
:is(.a-flashcards,.a-quiz) .done>p{flex:0 0 100%;margin:0 0 .25rem}
:is(.a-flashcards,.a-quiz) .done>button{max-width:100%;white-space:normal;font-size:.92rem}
</style></head>`);
      }
      if (html.includes('<meta name="generator" content="Q Slides 3">') && !html.includes('id="studio-presenter-layout" data-brand="qslides" data-layout-version="2"')) {
        html = html.replace(/<style id="studio-presenter-layout"(?: data-brand="qslides")?>[\s\S]*?<\/style>/, '').replace('</head>', () => Studio3Build.presenterStyle + '</head>');
      }
      frame.srcdoc = kind ? html.replace(/<html\b/i, '<html data-qslides-resume="'+token+'"') : html;
    }
    frame.hidden = false;
    return;
  }
  const sticky = isStickyBoard(savedUrl);
  const showForm = editable && (editing || !savedUrl);
  if (boardHost) boardHost.hidden = !sticky || showForm;
  editor.hidden = !showForm;
  const pageName = browserPageName(savedUrl);
  const showBrowserCard = browserCard && !showForm && !tryFrame && Boolean(pageName);
  const direct = !kind && !sticky && offersDirect(savedUrl);
  const canLaunch = direct && presenting && !showForm && !saving;
  directLink('direct-card', canLaunch && showBrowserCard);
  directLink('direct-nav', canLaunch && !showBrowserCard);
  if (showForm) updateHint();
  if (browserCard) browserCard.hidden = !showBrowserCard;
  if (showBrowserCard) {
    element('browser-card-title').textContent = pageName;
    const link = element('browser-card-link');
    link.href = savedUrl;
    const resource=SlideAddresses.resource(savedUrl);
    const service=resource.card ? resource : null;
    link.hidden = canLaunch && !service;
    link.textContent = service ? service.action : 'Open ' + pageName;
    const destination = element('destination');
    if (destination) destination.textContent = new URL(savedUrl).host;
    const instructions = element('card-instructions');
    if (instructions) {
      if (service) {
        instructions.textContent=service.hint;
      } else if (canLaunch) instructions.textContent = 'Open this page in the PowerPoint add-in area. The website will replace the viewer controls for this visit.';
      else if (direct) instructions.textContent = 'Start Slide Show and choose Open on slide to launch this page directly in desktop PowerPoint.';
      else instructions.textContent = 'This homepage restricts embedding. Open the page in your browser, then return to your slide.';
    }
    element('try-frame').hidden = !service?.allowFrameTrial && (direct || Boolean(service));
  }
  const frameHelp = element('frame-help');
  if (frameHelp) frameHelp.hidden = sticky || !savedUrl || showForm || showBrowserCard;
  if (showForm || !savedUrl || showBrowserCard || sticky) {
    frame.remove();
    if (sticky && !showForm) showBoard();
  } else {
    const resource=SlideAddresses.resource(savedUrl);
    SlideAddresses.configureFrame(frame,resource);
    const target=new URL(resource.embed);
    if(kind)target.searchParams.set('qslidesResume',token);
    if(frame.getAttribute('src')!==target.href)frame.src=target.href;
    frame.hidden = false;
    if (!frame.isConnected) stage.append(frame);
  }
  change.hidden = !editable || showForm;
  cancel.hidden = !savedUrl;
  cancel.disabled = saving;
  input.disabled = saving;
  save.disabled = saving;
  openPage.hidden = !savedUrl || sticky;
  if (savedUrl) openPage.href = savedUrl;
}

function editAddress() {
  editing = true;
  error.textContent = '';
  input.value = savedUrl;
  render();
  input.focus();
  input.select();
}

element('try-frame')?.addEventListener('click', () => {
  tryFrame = true;
  render();
  status.textContent = 'Trying the page in the slide. If it stays blank, choose Open in browser.';
  openPage.focus();
});

change.addEventListener('click', editAddress);
element('request-site')?.addEventListener('focus', event => event.target.select());
element('samples')?.addEventListener('click', event => {
  const choice = event.target.closest('button[data-url]');
  if (!choice || saving) return;
  input.value = choice.dataset.url;
  error.textContent = '';
  updateHint();
  element('samples').open = false;
  input.focus();
});
cancel.addEventListener('click', () => {
  editing = false;
  error.textContent = '';
  render();
  change.focus();
});
input.addEventListener('input', () => {
  error.textContent = '';
  updateHint();
});

input.addEventListener('keydown', event => {
  if (event.key === 'Enter' && !event.shiftKey && !event.isComposing) {
    event.preventDefault();
    save.click();
  }
});

form.addEventListener('submit', event => {
  event.preventDefault();
  if (!editable || saving) return;
  const url = addressFromEntry(input.value);
  if (!url) {
    error.textContent = input.value.trimStart().startsWith('<')
      ? 'Paste embed code with one iframe and a full HTTPS source address, or open the item and copy its HTTPS link.'
      : 'Enter the HTTPS address of the page to display. Use a link without an embedded username or password.';
    input.focus();
    return;
  }

  if (isStickyBoard(savedUrl) && !isStickyBoard(url) && (writingBoard || refreshingBoard || pendingBoard && !preview)) {
    error.textContent = 'Finish saving your board before changing this slide’s address.';
    return;
  }
  const leavingBoard = isStickyBoard(savedUrl) && !isStickyBoard(url);
  function complete() {
    if (leavingBoard) {
      boardHost.replaceWith(boardHost.cloneNode(false));
      boardHost = element('sticky-board');
      boardView = undefined; confirmedBoard = undefined; pendingBoard = undefined;
    }
    tryFrame = false;
    savedUrl = url;
    editing = false;
    saving = false;
    error.textContent = '';
    status.textContent = preview ? 'Browser preview · changes last for this visit.' :
      (editable ? 'URL saved. Save your presentation to keep it.' : '');
    render();
    if (editable) change.focus();
  }

  if (preview) { complete(); return; }

  // Settings.set changes memory immediately. Restore the previous value if Office rejects the save.
  let previous;
  function failed() {
    saving = false;
    status.textContent = '';
    error.textContent = 'PowerPoint could not save this URL. Check that the presentation is editable and try again.';
    render();
    if (editable) input.focus();
  }
  try {
    previous = settings.get(settingKey);
    settings.set(settingKey, url);
    if (leavingBoard) settings.remove(boardKey);
  } catch {
    failed();
    return;
  }
  function rollBack() {
    try {
      if (previous == null) settings.remove(settingKey);
      else settings.set(settingKey, previous);
      if (leavingBoard && confirmedBoard != null) settings.set(boardKey, confirmedBoard);
    } catch {
      failed();
      error.textContent = 'Reopen the presentation before trying again. PowerPoint could not restore the previous setting.';
      editable = false;
      render();
      showHelp(error.textContent);
      return;
    }
    failed();
  }
  saving = true;
  error.textContent = '';
  status.textContent = 'Saving the URL to this slide…';
  render();
  try {
    settings.saveAsync(result => {
      if (result.status === Office.AsyncResultStatus.Succeeded) complete();
      else rollBack();
    });
  } catch { rollBack(); }
});

function showHelp(message) {
  status.textContent = message;
  element('help').hidden = false;
}

function connect(host, platform) {
  if (host !== Office.HostType.PowerPoint) {
    showHelp('Insert Q Slides Player in a PowerPoint slide to save a URL with the presentation.');
    return;
  }
  const doc = Office.context.document;
  const desktop = Office.PlatformType && (platform === Office.PlatformType.PC || platform === Office.PlatformType.Mac);
  desktopDirect = Boolean(platform && desktop && launch.get('direct') === '1');
  settings = doc.settings;
  compact = settings.get('qSlides.compact.v1') === true;
  const startingReportView=settings.get('qSlides.reportView.v1');
  if (['width','detail','original'].includes(startingReportView)) reportView.value=startingReportView;
  const startingZoom=settings.get('qSlides.zoom.v1');
  if (['0.6','0.75','1'].includes(startingZoom)) scale.value=startingZoom;
  savedUrl = pageAddress(settings.get(settingKey));
  const encoded = settings.get('qSlides.html.v1');
  if (!savedUrl && typeof encoded === 'string' && encoded.length <= 1400000) {
    try {
      const bytes = Uint8Array.from(atob(encoded), char => char.charCodeAt(0));
      localHtml = new TextDecoder('utf-8', {fatal:true}).decode(bytes);
    } catch { showHelp('The HTML file on this slide could not be read. Insert it again from Q Slides.'); return; }
  }
  if (localHtml && settings.get('qSlides.activityKind.v1') === 'qblit') {
    let documentUrl = '';
    try { documentUrl = (doc.url || '').split(/[?#]/, 1)[0]; } catch { /* Some hosts omit the document address. */ }
    connectStudioClock(frame, localHtml, documentUrl);
  }
  const refresh = Number(settings.get('studio3.view.v1')?.refresh);
  if (savedUrl && [30, 60, 300, 900].includes(refresh)) {
    setInterval(() => {
      if (presenting && !document.hidden && frame.isConnected && !frame.hidden &&
          !frame.hasAttribute('srcdoc') && document.activeElement !== frame) {
        const address = frame.getAttribute('src');
        if (address) frame.src = address;
      }
    }, refresh * 1000);
  }
  input.value = savedUrl;
  function viewChanged(view) {
    const returning = presenting && view === 'edit';
    element('help').hidden = true;
    presenting = view === 'read';
    editable = false; // Authors use the Q Slides editor.
    if (!editable) editing = false;
    error.textContent = '';
    status.textContent = !editable && !savedUrl && !localHtml ? 'Open the presentation in editing view to choose a webpage for this slide.' : '';
    render();
    if (returning) refreshBoard();
  }
  document.addEventListener('visibilitychange', () => { if (!document.hidden) refreshBoard(); });
  let gotEvent = false;
  doc.addHandlerAsync(Office.EventType.ActiveViewChanged, event => {
    gotEvent = true;
    viewChanged(event.activeView);
  });
  doc.getActiveViewAsync(result => {
    if (gotEvent) return;
    if (result.status === Office.AsyncResultStatus.Succeeded) viewChanged(result.value);
    else {
      render();
      showHelp('PowerPoint could not report its editing view. Reopen the presentation to change this URL.');
    }
  });
}

if (preview) {
  editable = true;
  status.textContent = 'Browser preview · changes last for this visit.';
  save.textContent = 'Preview webpage';
  render();
} else {
  const unavailable = () => showHelp('PowerPoint could not start the viewer. Check your connection and reopen the presentation.');
  const timer = setTimeout(unavailable, 15000);
  if (window.Office) {
    Office.onReady().then(info => {
      clearTimeout(timer);
      connect(info.host, info.platform);
    }).catch(() => { clearTimeout(timer); unavailable(); });
  } else {
    clearTimeout(timer);
    unavailable();
  }
}
})().catch(() => {
  document.getElementById('status').textContent = 'The viewer could not start. Reopen the presentation and check your connection.';
});
