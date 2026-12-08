'use strict';
window.QSlidesPilot = (() => {
  const key = 'q-slides.pilot.catalog';
  function isMac() {
    const platform = window.Office?.context?.platform;
    return platform === 'Mac' || (!platform && /Mac/.test(navigator.platform));
  }
  function saved() { return localStorage.getItem(key) || ''; }
  function validate(value) {
    const path = value.trim().replace(/\\$/, '');
    const parts = path.slice(2).split('\\');
    if (!path.startsWith('\\\\') || parts.length < 2 || !/^[\w.-]+$/.test(parts[0]) ||
        parts.some(part => !part || part === '.' || part === '..' || /[/:*?"<>|\x00-\x1f]/.test(part))) {
      throw Error('Open Menu → Help and setup. Under Pilot setup, save the shared folder address from PowerPoint’s Trusted Add-in Catalogs.');
    }
    return path;
  }
  function save(value) { localStorage.setItem(key, validate(value)); }
  function reference() {
    return isMac() ? {type: 'Registry', store: 'developer'} : {type: 'FileSystem', store: validate(saved())};
  }
  return Object.freeze({isMac, saved, save, reference});
})();
