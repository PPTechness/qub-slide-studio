/* Finishes a one-slide .pptx made by StudioPackage.build, before it is inserted:
   stay-on-slide setting, Back / Next / End show buttons, a preview picture and
   saved progress. Needs fflate. */
(() => {
'use strict';

const NS = {
  p: 'http://schemas.openxmlformats.org/presentationml/2006/main',
  a: 'http://schemas.openxmlformats.org/drawingml/2006/main',
  r: 'http://schemas.openxmlformats.org/officeDocument/2006/relationships',
  rel: 'http://schemas.openxmlformats.org/package/2006/relationships',
  we: 'http://schemas.microsoft.com/office/webextensions/webextension/2010/11'
};
const SLIDE = 'ppt/slides/slide1.xml';
// The title-only layout in the bundled activity-template.pptx.
const TITLE_LAYOUT = '../slideLayouts/slideLayout6.xml';
const RELS = 'ppt/slides/_rels/slide1.xml.rels';
const EXTENSION = 'ppt/webextensions/webextension1.xml';
const POSTER = 'ppt/media/image1.png';
const LINK = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/hyperlink';

const escapeXML = value => String(value ?? '').replace(/[\x00-\x08\x0B\x0C\x0E-\x1F]/g, '')
  .replace(/[&<>"']/g, c => ({'&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&apos;'}[c]));

function parse(bytes) {
  return new DOMParser().parseFromString(fflate.strFromU8(bytes), 'application/xml');
}
const write = doc => {
  const text = new XMLSerializer().serializeToString(doc);
  return fflate.strToU8(text.startsWith('<?xml') ? text : '<?xml version="1.0" encoding="UTF-8" standalone="yes"?>' + text);
};

function slideSize(files) {
  const m = /<p:sldSz[^>]*\bcx="(\d+)"[^>]*\bcy="(\d+)"/.exec(fflate.strFromU8(files['ppt/presentation.xml']));
  return m ? {cx: Number(m[1]), cy: Number(m[2])} : {cx: 12192000, cy: 6858000};
}

/* The slide size of a presentation, in EMU. */
function deckSize(deckBytes) {
  const files = fflate.unzipSync(deckBytes, {filter: file => file.name === 'ppt/presentation.xml'});
  return files['ppt/presentation.xml'] ? slideSize(files) : null;
}

/* Make the one-slide package the same size as the presentation it is going into,
   so PowerPoint does not have to stretch the activity when it inserts it. */
function resize(files, size) {
  if (!(size?.cx > 0 && size?.cy > 0)) return;
  const xml = fflate.strFromU8(files['ppt/presentation.xml']);
  const tag = `<p:sldSz cx="${Math.round(size.cx)}" cy="${Math.round(size.cy)}"/>`;
  files['ppt/presentation.xml'] = fflate.strToU8(/<p:sldSz[^>]*\/>/.test(xml) ? xml.replace(/<p:sldSz[^>]*\/>/, tag) : xml.replace('<p:notesSz', tag + '<p:notesSz'));
}

/* Height of the bar under an activity. Narrow slides get a shallower bar so the words fit. */
const barFor = ({cx, cy}) => Math.round(Math.min(cy * 0.052, cx * 0.04));
function frameSize(size, full) {
  const slide = size?.cx > 0 ? size : {cx: 12192000, cy: 6858000};
  return {cx: slide.cx, cy: slide.cy - (full ? 0 : barFor(slide))};
}

function textShape({id, name, x, y, cx, cy, text, size, align = 'ctr', fill, link, action, titlePlaceholder = false, decorative = false, bold = true, colour = 'FFFFFF'}) {
  [x, y, cx, cy] = [x, y, cx, cy].map(Math.round);
  const click = link ? `<a:hlinkClick r:id="${link}"/>` : action ? `<a:hlinkClick r:id="" action="${action}"/>` : '';
  const decoration = decorative ? '<a:extLst><a:ext uri="{C183D7F6-B498-43B3-948B-1728B52AA6E4}"><adec:decorative xmlns:adec="http://schemas.microsoft.com/office/drawing/2017/decorative" val="1"/></a:ext></a:extLst>' : '';
  return `<p:sp xmlns:p="${NS.p}" xmlns:a="${NS.a}" xmlns:r="${NS.r}"><p:nvSpPr><p:cNvPr id="${id}" name="${escapeXML(name)}">${click}${decoration}</p:cNvPr><p:cNvSpPr/><p:nvPr>${titlePlaceholder ? '<p:ph type="title"/>' : ''}</p:nvPr></p:nvSpPr>` +
    `<p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom>` +
    (fill ? `<a:solidFill><a:srgbClr val="${fill}"/></a:solidFill>` : '<a:noFill/>') + `<a:ln><a:noFill/></a:ln></p:spPr>` +
    `<p:txBody><a:bodyPr wrap="square" lIns="91440" tIns="0" rIns="91440" bIns="0" anchor="ctr"><a:normAutofit/></a:bodyPr><a:lstStyle/><a:p><a:pPr algn="${align}"/>` +
    `<a:r><a:rPr lang="en-GB" sz="${size}" b="${bold ? 1 : 0}"><a:solidFill><a:srgbClr val="${colour}"/></a:solidFill><a:latin typeface="Aptos"/></a:rPr>` +
    `<a:t>${escapeXML(text)}</a:t></a:r></a:p></p:txBody></p:sp>`;
}

/* The bar under the activity. Native PowerPoint actions, so they work whatever has the keyboard. */
function addBar(files, doc, options) {
  const tree = doc.getElementsByTagNameNS(NS.p, 'spTree')[0];
  const {cx: width, cy: height} = slideSize(files);
  const frame = Array.from(doc.getElementsByTagNameNS(NS.p, 'xfrm'))[0];
  const off = frame?.getElementsByTagNameNS(NS.a, 'off')[0];
  const ext = frame?.getElementsByTagNameNS(NS.a, 'ext')[0];
  const barHeight = options.full ? 0 : barFor({cx: width, cy: height});
  const top = height - barHeight;

  /* Keep the activity clear of the bar, in both the live frame and its picture fallback. */
  if (off && ext) {
    const frames = [...doc.getElementsByTagNameNS(NS.p, 'xfrm'), ...doc.getElementsByTagNameNS(NS.a, 'xfrm')]
      .filter(node => node.parentNode.localName === 'graphicFrame' || node.parentNode.parentNode?.localName === 'pic');
    for (const node of frames) {
      node.getElementsByTagNameNS(NS.a, 'off')[0].setAttribute('x', 0);
      node.getElementsByTagNameNS(NS.a, 'off')[0].setAttribute('y', 0);
      node.getElementsByTagNameNS(NS.a, 'ext')[0].setAttribute('cx', width);
      node.getElementsByTagNameNS(NS.a, 'ext')[0].setAttribute('cy', top);
    }
  }

  /* Replace any footer shapes the package already had, keeping its link. */
  let linkId = '';
  for (const shape of Array.from(tree.getElementsByTagNameNS(NS.p, 'sp'))) {
    const click = shape.getElementsByTagNameNS(NS.a, 'hlinkClick')[0];
    const id = click?.getAttributeNS(NS.r, 'id');
    if (id) linkId = id;
    shape.remove();
  }

  const rels = parse(files[RELS]);
  const relationships = Array.from(rels.getElementsByTagNameNS(NS.rel, 'Relationship'));
  if (options.link) {
    let rel = relationships.find(r => r.getAttribute('Id') === linkId) || relationships.find(r => r.getAttribute('Type') === LINK);
    if (!rel) {
      rel = rels.createElementNS(NS.rel, 'Relationship');
      rel.setAttribute('Id', 'rIdStudioLink');
      rel.setAttribute('Type', LINK);
      rels.documentElement.append(rel);
    }
    rel.setAttribute('Target', options.link);
    rel.setAttribute('TargetMode', 'External');
    linkId = rel.getAttribute('Id');
  } else {
    for (const rel of relationships) if (rel.getAttribute('Type') === LINK) rel.remove();
    linkId = '';
  }
  const layout = relationships.find(rel => rel.getAttribute('Type')?.endsWith('/slideLayout'));
  layout.setAttribute('Target', TITLE_LAYOUT);
  files[RELS] = write(rels);

  const size = Math.max(900, Math.round(barHeight / 12700 * 40));
  const unit = Math.round(width / 100);
  // An off-slide title remains available to PowerPoint's outline and assistive technology.
  const shapes = [];
  if (options.full || options.link) shapes.push(
    textShape({id: 25, name: 'Activity title', titlePlaceholder: true, x: 0, y: -height, cx: width, cy: Math.round(height / 8),
      text: options.title, size: 1800, colour: '1B2140'})
  );
  if (!options.full) shapes.push(
    // Keep the bar backing clear of the visible title, which is first in reading order.
    textShape({id: 20, name: 'Slide bar left', decorative: true, x: 0, y: top, cx: unit * 15, cy: barHeight, text: ' ', size, fill: '1B2140'}),
    textShape({id: 26, name: 'Slide bar right', decorative: true, x: unit * 66, y: top, cx: width - unit * 66, cy: barHeight, text: ' ', size, fill: '1B2140'}),
    textShape({id: 21, name: 'End show', x: 0, y: top, cx: unit * 14, cy: barHeight, text: 'End show', size, fill: '363D66', action: 'ppaction://hlinkshowjump?jump=endshow'}),
    textShape({id: 22, name: options.link ? 'Open activity in browser' : 'Activity title', titlePlaceholder: !options.link, x: unit * 15, y: top, cx: unit * 51, cy: barHeight,
      text: options.link ? `${options.title}  (open in browser)` : options.title, size: Math.round(size * 0.85), fill: '1B2140', link: linkId, bold: false}),
    textShape({id: 23, name: 'Previous slide', x: unit * 67, y: top, cx: unit * 17, cy: barHeight, text: '‹ Previous slide', size, fill: '363D66', action: 'ppaction://hlinkshowjump?jump=previousslide'}),
    textShape({id: 24, name: 'Next slide', x: unit * 85, y: top, cx: width - unit * 85, cy: barHeight, text: 'Next slide ›', size, fill: '4A3FE0', action: 'ppaction://hlinkshowjump?jump=nextslide'})
  );
  for (const xml of shapes) {
    const node = new DOMParser().parseFromString(xml, 'application/xml').documentElement;
    const shape = doc.importNode(node, true);
    if (shape.getElementsByTagNameNS(NS.p, 'ph').length) {
      const groupProperties = tree.getElementsByTagNameNS(NS.p, 'grpSpPr')[0];
      tree.insertBefore(shape, groupProperties.nextSibling);
    } else tree.append(shape);
  }
}

/* advClick="0": a click or a stray gesture on the slide no longer moves on. */
function holdSlide(doc) {
  const root = doc.documentElement;
  for (const node of Array.from(root.childNodes)) if (node.localName === 'transition') node.remove();
  const transition = doc.createElementNS(NS.p, 'p:transition');
  transition.setAttribute('advClick', '0');
  const after = Array.from(root.childNodes).find(n => n.localName === 'clrMapOvr') || Array.from(root.childNodes).find(n => n.localName === 'cSld');
  root.insertBefore(transition, after.nextSibling);
}

function setProperty(files, name, value) {
  const doc = parse(files[EXTENSION]);
  const list = doc.getElementsByTagNameNS(NS.we, 'properties')[0];
  for (const node of Array.from(list.getElementsByTagNameNS(NS.we, 'property'))) if (node.getAttribute('name') === name) node.remove();
  if (value !== undefined) {
    const node = doc.createElementNS(NS.we, 'we:property');
    node.setAttribute('name', name);
    node.setAttribute('value', JSON.stringify(value));
    list.append(node);
  }
  files[EXTENSION] = write(doc);
}

/**
 * options: {title, link, hold, full, poster (Uint8Array PNG), progress, compact, view, size {cx, cy}}
 */
function enhance(bytes, options = {}) {
  const files = fflate.unzipSync(bytes);
  resize(files, options.size);
  const hasActivity = Boolean(files[EXTENSION]);
  const doc = parse(files[SLIDE]);
  if (hasActivity) addBar(files, doc, {title: options.title || 'Activity', link: options.full ? '' : options.link || '', full: options.full});
  if (options.hold !== false) holdSlide(doc);
  const name = doc.getElementsByTagNameNS(NS.p, 'cSld')[0];
  if (options.title) name?.setAttribute('name', options.title.slice(0, 90));
  files[SLIDE] = write(doc);
  if (hasActivity) {
    if (options.poster && files[POSTER]) files[POSTER] = options.poster;
    if (options.progress) setProperty(files, 'qSlides.activityKind.v1', 'qblit');
    if (options.compact !== undefined) setProperty(files, 'qSlides.compact.v1', options.compact);
    if (options.view) setProperty(files, 'studio3.view.v1', options.view);
  }
  return fflate.zipSync(files, {level: 6});
}

/* Find the activity on one slide of a whole presentation, so it can be edited again.
   slideNumber starts at 1. Returns {html, url, slideNumber} or null. */
function readSlide(deckBytes, slideNumber) {
  return slideReader(activityParts(deckBytes)).read(slideNumber);
}

function activityParts(deckBytes) {
  return fflate.unzipSync(deckBytes, {
    filter: entry => entry.name.startsWith('ppt/') && /\.(xml|rels)$/i.test(entry.name) &&
      !/^ppt\/(slideMasters|slideLayouts|notesMasters|notesSlides|theme|charts|diagrams)\//.test(entry.name)
  });
}

function slideReader(files) {
  const text = path => files[path] ? fflate.strFromU8(files[path]) : '';
  const targets = path => {
    const doc = new DOMParser().parseFromString(text(path) || '<Relationships/>', 'application/xml');
    return Array.from(doc.getElementsByTagName('Relationship')).map(r => ({id: r.getAttribute('Id'), type: r.getAttribute('Type'), target: r.getAttribute('Target')}));
  };
  const resolve = (from, target) => {
    if (target.startsWith('/')) return target.slice(1);
    const parts = from.split('/').slice(0, -1);
    for (const piece of target.split('/')) { if (piece === '..') parts.pop(); else if (piece !== '.') parts.push(piece); }
    return parts.join('/');
  };
  const ids = [...text('ppt/presentation.xml').matchAll(/<p:sldId\b[^>]*\br:id="([^"]+)"/g)].map(m => m[1]);
  const relationships = new Map(targets('ppt/_rels/presentation.xml.rels').map(r => [r.id, r.target]));
  return {count: ids.length, read: slideNumber => readActivity(ids[slideNumber - 1], slideNumber)};
  function readActivity(id, slideNumber) {
    const target = relationships.get(id);
    if (!target) return null;
    const slide = resolve('ppt/presentation.xml', target);
    const slideRels = targets(slide.replace('slides/', 'slides/_rels/') + '.rels');
    const extension = slideRels.find(r => /webextension$/.test(r.type));
    if (!extension) return null;
    const doc = new DOMParser().parseFromString(text(resolve(slide, extension.target)), 'application/xml');
    const found = {html: '', url: '', saved: null, slideNumber, held: /<p:transition\b[^>]*advClick="(0|false)"/.test(text(slide))};
    const ref = doc.getElementsByTagNameNS(NS.we, 'reference')[0];
    found.viewerId = ref?.getAttribute('id');
    found.viewerVersion = ref?.getAttribute('version');
    for (const node of Array.from(doc.getElementsByTagNameNS(NS.we, 'property'))) {
      let value;
      try { value = JSON.parse(node.getAttribute('value')); } catch { continue; }
      const key = node.getAttribute('name');
      if (key === 'qSlides.html.v1' && typeof value === 'string') {
        found.html = new TextDecoder().decode(Uint8Array.from(atob(value), c => c.charCodeAt(0)));
      } else if (key === 'slideWebViewer.url.v1') found.url = value;
      else if (key === 'qSlides.activityProgress.v1') found.saved = value;
      else if (key === 'studio3.view.v1') found.view = value;
    }
    return found;
  }
}

function pictureShape({id, name, descr, x, y, cx, cy, embed, link}) {
  [x, y, cx, cy] = [x, y, cx, cy].map(Math.round);
  return `<p:pic xmlns:p="${NS.p}" xmlns:a="${NS.a}" xmlns:r="${NS.r}"><p:nvPicPr><p:cNvPr id="${id}" name="${escapeXML(name)}" descr="${escapeXML(descr)}">` +
    `${link ? `<a:hlinkClick r:id="${link}"/>` : ''}</p:cNvPr><p:cNvPicPr><a:picLocks noChangeAspect="1"/></p:cNvPicPr><p:nvPr/></p:nvPicPr>` +
    `<p:blipFill><a:blip r:embed="${embed}"/><a:stretch><a:fillRect/></a:stretch></p:blipFill>` +
    `<p:spPr><a:xfrm><a:off x="${x}" y="${y}"/><a:ext cx="${cx}" cy="${cy}"/></a:xfrm><a:prstGeom prst="rect"><a:avLst/></a:prstGeom></p:spPr></p:pic>`;
}

/* Replace a link slide's contents with native shapes and pictures: a website card or a list of links.
   links: [{url}], images: [{name, bytes, type}], draw(helpers) returns shape XML strings. */
function nativeSlide(bytes, {title, links = [], images = [], draw, size}) {
  const files = fflate.unzipSync(bytes);
  resize(files, size);
  const doc = parse(files[SLIDE]);
  const tree = doc.getElementsByTagNameNS(NS.p, 'spTree')[0];
  for (const node of Array.from(tree.childNodes)) {
    if (!['nvGrpSpPr', 'grpSpPr'].includes(node.localName)) tree.removeChild(node);
  }
  // A native slide background keeps its colour without adding an object to the reading order.
  const background = new DOMParser().parseFromString(
    `<p:bg xmlns:p="${NS.p}" xmlns:a="${NS.a}"><p:bgPr><a:solidFill><a:srgbClr val="F6F6FC"/></a:solidFill><a:effectLst/></p:bgPr></p:bg>`, 'application/xml'
  ).documentElement;
  tree.parentNode.insertBefore(doc.importNode(background, true), tree);
  const rels = parse(files[RELS]);
  for (const rel of Array.from(rels.getElementsByTagNameNS(NS.rel, 'Relationship'))) {
    if (/slideLayout$/.test(rel.getAttribute('Type'))) rel.setAttribute('Target', TITLE_LAYOUT);
    else rel.remove();
  }
  const relate = (id, type, target, external) => {
    const rel = rels.createElementNS(NS.rel, 'Relationship');
    rel.setAttribute('Id', id);
    rel.setAttribute('Type', type);
    rel.setAttribute('Target', target);
    if (external) rel.setAttribute('TargetMode', 'External');
    rels.documentElement.append(rel);
    return id;
  };
  const linkIds = links.map((link, i) => relate(`rIdLink${i + 1}`, LINK, link, true));
  const stamp = Math.random().toString(36).slice(2, 8);
  const imageIds = images.map((image, i) => {
    const path = `ppt/media/studio-${stamp}-${i + 1}.${image.type}`;
    files[path] = image.bytes;
    return relate(`rIdPic${i + 1}`, 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/image', '../media/' + path.split('/').pop());
  });
  let types = fflate.strFromU8(files['[Content_Types].xml']);
  for (const [ext, mime] of [['png', 'image/png'], ['jpeg', 'image/jpeg']]) {
    if (!new RegExp(`Extension="${ext}"`, 'i').test(types)) types = types.replace('</Types>', `<Default Extension="${ext}" ContentType="${mime}"/></Types>`);
  }
  files['[Content_Types].xml'] = fflate.strToU8(types);

  let id = 2;
  const shapes = draw({
    ...slideSize(files),
    text: spec => textShape({id: id++, titlePlaceholder: spec.name === 'Title', ...spec}),
    picture: spec => pictureShape({id: id++, ...spec}),
    link: i => linkIds[i],
    image: i => imageIds[i]
  });
  for (const xml of shapes) {
    const node = new DOMParser().parseFromString(xml, 'application/xml').documentElement;
    tree.append(doc.importNode(node, true));
  }
  if (title) doc.getElementsByTagNameNS(NS.p, 'cSld')[0]?.setAttribute('name', title.slice(0, 90));
  files[SLIDE] = write(doc);
  files[RELS] = write(rels);
  return fflate.zipSync(files, {level: 6});
}

/* One pass over a whole presentation, for the deck check. */
function scan(deckBytes) {
  const files = activityParts(deckBytes);
  const text = path => files[path] ? fflate.strFromU8(files[path]) : '';
  const {count, read} = slideReader(files);
  const rows = [];
  for (let n = 1; n <= count; n++) {
    const found = read(n);
    if (found) rows.push(found);
  }
  return {count, rows, kiosk: /<p:kiosk\b/.test(text('ppt/presProps.xml')), size: deckBytes.length};
}

/* Background, text and accent colour of the presentation's own theme, for "Match my slides". */
function themeColours(deckBytes) {
  const files = fflate.unzipSync(deckBytes, {filter: entry =>
    /^ppt\/theme\/theme\d+\.xml$/.test(entry.name) ||
    entry.name === 'ppt/slideMasters/slideMaster1.xml' ||
    entry.name === 'ppt/slideMasters/_rels/slideMaster1.xml.rels'
  });
  const text = path => files[path] ? fflate.strFromU8(files[path]) : '';
  const names = Object.keys(files);
  const master = text(names.find(n => /^ppt\/slideMasters\/slideMaster1\.xml$/.test(n)) || '');
  const rel = /Target="(?:\.\.\/)?theme\/(theme\d+\.xml)"/.exec(text('ppt/slideMasters/_rels/slideMaster1.xml.rels'));
  const scheme = /<a:clrScheme\b[\s\S]*?<\/a:clrScheme>/.exec(text(`ppt/theme/${rel ? rel[1] : 'theme1.xml'}`))?.[0];
  if (!scheme) return null;
  const colour = name => {
    const block = new RegExp(`<a:${name}>([\\s\\S]*?)</a:${name}>`).exec(scheme)?.[1] || '';
    const m = /srgbClr val="([0-9a-fA-F]{6})"/.exec(block) || /lastClr="([0-9a-fA-F]{6})"/.exec(block);
    return m ? '#' + m[1].toLowerCase() : null;
  };
  const map = /<p:clrMap\b[^>]*>/.exec(master)?.[0] || '';
  const mapped = (key, fallback) => new RegExp(`\\b${key}="(\\w+)"`).exec(map)?.[1] || fallback;
  const solid = /<p:bg>\s*<p:bgPr>\s*<a:solidFill>\s*<a:(srgbClr|schemeClr) val="(\w+)"/.exec(master);
  let bg = colour(mapped('bg1', 'lt1'));
  if (solid) {
    if (solid[1] === 'srgbClr') bg = '#' + solid[2].toLowerCase();
    else bg = colour({bg1: mapped('bg1', 'lt1'), bg2: mapped('bg2', 'lt2'), tx1: mapped('tx1', 'dk1'), tx2: mapped('tx2', 'dk2')}[solid[2]] || solid[2]) || bg;
  }
  const ink = colour(mapped('tx1', 'dk1'));
  const accent = colour('accent1');
  return bg && ink && accent ? {bg, ink, accent} : null;
}

globalThis.Studio3Package = Object.freeze({enhance, readSlide, scan, nativeSlide, themeColours, deckSize, frameSize});
})();
