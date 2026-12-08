/* Websites: turn share links into embeddable ones and say what will happen on the slide. */
(() => {
'use strict';

const RULES = [
  [/^https:\/\/(?:www\.)?loom\.com\/share\/([\w-]+)/, m => `https://www.loom.com/embed/${m[1]}`, 'Loom video'],
  [/^https:\/\/drive\.google\.com\/file\/d\/([\w-]+)/, m => `https://drive.google.com/file/d/${m[1]}/preview`, 'Google Drive file'],
  [/^https:\/\/docs\.google\.com\/(document|spreadsheets)\/d\/(?!e\/)([\w-]+)/, m => `https://docs.google.com/${m[1]}/d/${m[2]}/preview`, 'Google file'],
  [/^https:\/\/docs\.google\.com\/presentation\/d\/(?!e\/)([\w-]+)/, m => `https://docs.google.com/presentation/d/${m[1]}/embed`, 'Google Slides'],
  [/^https:\/\/(?:www\.)?figma\.com\/(?:file|design|proto|board)\//, (m, url) => `https://www.figma.com/embed?embed_host=share&url=${encodeURIComponent(url)}`, 'Figma'],
  [/^https:\/\/miro\.com\/app\/board\/([^/?]+)/, m => `https://miro.com/app/live-embed/${m[1]}/`, 'Miro board'],
  [/^https:\/\/(?:www\.)?tinkercad\.com\/things\/([\w-]+)/, m => `https://www.tinkercad.com/embed/${m[1].split('-')[0]}`, 'Tinkercad model'],
  [/^https:\/\/sketchfab\.com\/(?:3d-models|models)\/(?:[\w-]*-)?([0-9a-f]{32})/, m => `https://sketchfab.com/models/${m[1]}/embed`, 'Sketchfab model'],
  [/^https:\/\/codepen\.io\/([\w-]+)\/(?:pen|full)\/(\w+)/, m => `https://codepen.io/${m[1]}/embed/${m[2]}?default-tab=result`, 'CodePen'],
  [/^https:\/\/strawpoll\.com\/(?!embed\/)(?:polls\/)?(\w+)$/, m => `https://strawpoll.com/embed/${m[1]}`, 'StrawPoll']
];

const SIGN_IN = /(^|\.)(sharepoint\.com|office\.com|cloud\.microsoft|forms\.office\.com|instructure\.com|panopto\.(com|eu)|teams\.microsoft\.com|outlook\.com|live\.com)$/i;

function resolve(entry) {
  const pasted = String(entry || '').trim();
  if (!pasted) return null;
  const guess = /^[\w-]+(\.[\w-]+)+(\/\S*)?$/.test(pasted) ? 'https://' + pasted : pasted;
  const original = SlideAddresses.addressFromEntry(guess);
  if (!original) return null;
  let url = original, name = '', hint = '', converted = false;
  const rule = RULES.find(([pattern]) => pattern.test(original));
  if (rule) { url = rule[1](rule[0].exec(original), original); name = rule[2]; converted = true; }
  const known = SlideAddresses.resource(url) || {};
  if (!converted && known.embed && known.embed !== original) converted = true;
  name = name || known.name || '';
  hint = known.hint || '';
  const host = new URL(original).hostname;
  return {original, url, name, hint, converted, host, player: Boolean(known.player) || Boolean(rule), signIn: SIGN_IN.test(host)};
}

// The editor and viewer use the same provider-specific frame configuration.
function frame(node, resolved) {
  const resource = SlideAddresses.resource(resolved.url);
  SlideAddresses.configureFrame(node, resource);
  node.src = resource.embed;
}

globalThis.Studio3Web = Object.freeze({resolve, frame});
})();
