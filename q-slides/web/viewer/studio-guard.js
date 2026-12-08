/* Share a named timer across this presentation’s viewer instances on this device. */
function connectStudioClock(frame, html, documentUrl) {
  const match = /<script type="application\/json" id="studio-data">([\s\S]*?)<\/script>/.exec(html);
  if (!match) return;
  let timer;
  try { timer = JSON.parse(match[1]); } catch { return; }
  if (timer?.type !== 'timer' || !['down', 'up'].includes(timer.settings?.mode)) return;
  const name = String(timer.settings.clock || '').trim().slice(0, 40);
  if (!name) return;
  const length = (Number(timer.settings.minutes) || 0) * 60 + (Number(timer.settings.seconds) || 0);
  const key = 'slideStudio.clock.v1.' + JSON.stringify([documentUrl || '', name, timer.settings.mode, length]);
  const lifetime = 12 * 60 * 60 * 1000;

  function valid(state) {
    return state && state.length === length && typeof state.running === 'boolean' &&
      [state.total, state.banked, state.anchor].every(n => Number.isFinite(n) && n >= 0) &&
      (!state.running || state.anchor > 0);
  }
  function current() {
    try {
      const record = JSON.parse(localStorage.getItem(key));
      if (record && Date.now() - record.at < lifetime && valid(record.value)) return record.value;
    } catch { /* Storage may be unavailable. */ }
    return null;
  }
  function reply() {
    if (frame.isConnected && frame.hasAttribute('srcdoc')) {
      frame.contentWindow.postMessage({type: 'studio-clock', name, value: current()}, '*');
    }
  }
  window.addEventListener('message', event => {
    const msg = event.data;
    if (!frame.isConnected || !frame.hasAttribute('srcdoc') || event.origin !== 'null' ||
        event.source !== frame.contentWindow || msg?.name !== name) return;
    if (msg.type === 'studio-clock-get') reply();
    if (msg.type === 'studio-clock-set' && valid(msg.value)) {
      const {total, banked, running, anchor} = msg.value;
      try { localStorage.setItem(key, JSON.stringify({at: Date.now(), value: {length, total, banked, running, anchor}})); }
      catch { /* This timer still runs independently. */ }
    }
  });
  window.addEventListener('storage', event => { if (event.key === key) reply(); });
  window.addEventListener('focus', reply);
  document.addEventListener('visibilitychange', () => { if (!document.hidden) reply(); });
}
