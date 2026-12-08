/* The teaching material travels in the URL fragment. Answers stay in this browser. */
(() => {
  'use strict';
  const app = document.getElementById('app');
  try {
    const params = new URLSearchParams(location.search);
    const type = params.get('activity');
    if (!['flashcards', 'quiz', 'board', 'sort', 'detective', 'flipbook', 'hotspots'].includes(type)) throw Error();
    let activity;
    if (!location.hash && params.get('example') === '1' && ['flipbook', 'hotspots'].includes(type)) {
      const sample = JSON.parse(JSON.stringify(Studio3Schema.TYPES[type].example));
      const diagram = new URL('study-schedules.svg', location.href);
      // The example uses one diagram for both the on-slide and student activities.
      if (type === 'hotspots') sample.settings.picture = diagram.href;
      else sample.items[0].image = diagram.href;
      activity = {...sample, type, settings: {...Studio3Schema.defaults(type).settings, ...sample.settings}};
    } else {
      activity = readActivity(type);
    }
    app.replaceChildren();
    Studio3Build.mountPhone(activity);
  } catch {
    app.textContent = 'This activity link could not be read. Scan the code on the slide again, or ask your lecturer for a fresh link.';
  } finally {
    app.removeAttribute('aria-busy');
  }

  function readActivity(type) {
    const encoded = location.hash.slice(1);
    if (!/^[A-Za-z0-9_-]{1,1800}$/.test(encoded)) throw Error();
    const compressed = Uint8Array.from(atob(encoded.replace(/-/g, '+').replace(/_/g, '/')), c => c.charCodeAt(0));
    const raw = fflate.unzlibSync(compressed, {out: new Uint8Array(48001)});
    if (raw.length > 48000) throw Error();
    const [title, settings, items] = JSON.parse(fflate.strFromU8(raw));
    if (typeof title !== 'string' || !settings || typeof settings !== 'object' || Array.isArray(settings) || !Array.isArray(items)) throw Error();
    return Studio3Schema.validate(type, {title, settings, items});
  }
})();
