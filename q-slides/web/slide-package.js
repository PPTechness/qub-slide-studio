/* Build one slide from the toolkit's PowerPoint-authored content-add-in slide. */
(() => {
  'use strict';
  const ns = 'http://schemas.microsoft.com/office/webextensions/webextension/2010/11';
  const extPath = 'ppt/webextensions/webextension1.xml';
  const slidePath = 'ppt/slides/slide1.xml';
  const relPath = 'ppt/slides/_rels/slide1.xml.rels';
  const enc = new TextEncoder();
  const dec = new TextDecoder();
  let template;
  function base64(bytes) {
    let text = '';
    for (let i=0; i<bytes.length; i+=16384) text += String.fromCharCode(...bytes.subarray(i,i+16384));
    return btoa(text);
  }
  function parse(text) {
    const xml = new DOMParser().parseFromString(text,'application/xml');
    if (xml.getElementsByTagName('parsererror').length) throw Error('The XML could not be read.');
    return xml;
  }
  function nodes(xml, name) { return Array.from(xml.getElementsByTagNameNS('*',name)); }
  function snapshot(title) {
    const canvas = document.createElement('canvas');
    canvas.width=960; canvas.height=540;
    const g=canvas.getContext('2d');
    g.fillStyle='#ffffff';g.fillRect(0,0,960,540);
    g.fillStyle='#5044c7';g.fillRect(0,0,14,540);
    g.fillStyle='#1c3048';g.font='600 26px sans-serif';g.fillText('Q Slides',48,72);
    g.font='600 42px sans-serif';g.fillText(title,48,245,850);
    g.font='24px sans-serif';g.fillText('Start Slide Show with Q Slides Player available.',48,304,850);
    return Uint8Array.from(atob(canvas.toDataURL('image/png').split(',')[1]),c=>c.charCodeAt(0));
  }
  function addEndShowAction(slide, footer) {
    // Use a native slide action so presenting does not depend on the webpage.
    const button=footer.cloneNode(true);
    const width=Number(nodes(footer,'ext')[0].getAttribute('cx'));
    const buttonWidth=Math.round(width*0.15);
    nodes(footer,'off')[0].setAttribute('x',String(buttonWidth));
    nodes(footer,'ext')[0].setAttribute('cx',String(width-buttonWidth));
    nodes(button,'ext')[0].setAttribute('cx',String(buttonWidth));
    const identity=nodes(button,'cNvPr')[0];
    identity.setAttribute('id','6');
    identity.setAttribute('name','End slide show');
    const action=nodes(button,'hlinkClick')[0];
    action.setAttributeNS('http://schemas.openxmlformats.org/officeDocument/2006/relationships','r:id','');
    action.setAttribute('action','ppaction://hlinkshowjump?jump=endshow');
    action.setAttribute('tooltip','End slide show');
    nodes(button,'pPr')[0].setAttribute('algn','ctr');
    nodes(button,'t')[0].textContent='End show';
    footer.after(button);
  }
  // Build ordinary, editable PowerPoint shapes for a resource that opens in the browser.
  // Reuse the presentation's theme and layout, and remove the content add-in relationship.
  function buildBrowserLink(files, slide, rel, activity) {
    const resource = SlideAddresses.resource(activity.url);
    const url = new URL(activity.url);
    const templateShape = nodes(slide, 'sp')[0];
    const tree = templateShape.parentNode;
    const slideWidth = Number(nodes(templateShape, 'ext')[0].getAttribute('cx'));
    const slideHeight = Number(nodes(templateShape, 'off')[0].getAttribute('y')) +
      Number(nodes(templateShape, 'ext')[0].getAttribute('cy'));
    nodes(slide, 'AlternateContent')[0].remove();
    templateShape.remove();
    const shapes = [
      {name:'Title', text:activity.title, y:0.18, height:0.30, font:8700, colour:'162143'},
      {name:'Website', text:url.hostname, y:0.49, height:0.09, font:3700, colour:'4D5C70'},
      {name:'Resource link', text:resource.action || 'Open in browser', y:0.65, height:0.13, font:4400, colour:'FFFFFF', link:true}
    ];
    shapes.forEach((spec, i) => {
      const shape = templateShape.cloneNode(true);
      const identity = nodes(shape, 'cNvPr')[0];
      identity.setAttribute('id', String(i + 2));
      identity.setAttribute('name', spec.name);
      const hyperlink = nodes(shape, 'hlinkClick')[0];
      const style = nodes(shape, 'rPr')[0];
      if (spec.link) {
        hyperlink.setAttribute('tooltip', 'Open ' + url.hostname + ' in your browser');
        // Link the whole shape. A separate text hyperlink lets PowerPoint's theme override its contrast.
      } else {
        hyperlink.remove();
        style.removeAttribute('u');
      }
      if (i === 0) {
        const placeholder = slide.createElementNS(shape.namespaceURI, 'p:ph');
        placeholder.setAttribute('type', 'title');
        nodes(shape, 'nvPr')[0].append(placeholder);
      }
      const offset = nodes(shape, 'off')[0], extent = nodes(shape, 'ext')[0];
      offset.setAttribute('x', String(Math.round(slideWidth * 0.075)));
      offset.setAttribute('y', String(Math.round(slideHeight * spec.y)));
      extent.setAttribute('cx', String(Math.round(slideWidth * (spec.link ? 0.66 : 0.85))));
      extent.setAttribute('cy', String(Math.round(slideHeight * spec.height)));
      const body = nodes(shape, 'bodyPr')[0];
      body.setAttribute('wrap', 'square');
      body.setAttribute('lIns', spec.link ? '360000' : '0');
      body.append(slide.createElementNS(style.namespaceURI, 'a:normAutofit'));
      nodes(shape, 'pPr')[0].setAttribute('algn','l');
      nodes(nodes(shape, 'spPr')[0], 'srgbClr')[0].setAttribute('val', spec.link ? '45408B' : 'FFFFFF');
      nodes(style, 'srgbClr')[0].setAttribute('val', spec.colour);
      style.setAttribute('sz', String(spec.font));
      nodes(shape, 't')[0].textContent = spec.text;
      tree.append(shape);
    });
    for (const entry of nodes(rel, 'Relationship')) {
      const type = entry.getAttribute('Type');
      if (type.endsWith('/hyperlink')) entry.setAttribute('Target', activity.url);
      if (type.endsWith('/webextension') || type.endsWith('/image')) entry.remove();
    }
    delete files[extPath];
    delete files['ppt/webextensions/_rels/webextension1.xml.rels'];
    delete files['ppt/media/image1.png'];
    const types = parse(dec.decode(files['[Content_Types].xml']));
    nodes(types, 'Override').find(e => e.getAttribute('PartName') === '/' + extPath).remove();
    for (const [path, xml] of [[slidePath,slide],[relPath,rel],['[Content_Types].xml',types]]) {
      files[path] = enc.encode(new XMLSerializer().serializeToString(xml));
    }
    return fflate.zipSync(files,{level:4});
  }

  async function build(activity, catalog, viewer) {
    if (!template) {
      const response = await fetch('activity-template.pptx');
      if (!response.ok) throw Error('Could not load the slide template. Check your connection and try again.');
      template = new Uint8Array(await response.arrayBuffer());
    }
    const files = fflate.unzipSync(template);
    const slide = parse(dec.decode(files[slidePath]));
    const rel = parse(dec.decode(files[relPath]));
    nodes(slide,'cSld')[0].setAttribute('name',activity.title);
    nodes(slide,'creationId')[0].setAttribute('val',String(crypto.getRandomValues(new Uint32Array(1))[0]));
    if (activity.browserLink && activity.url) return buildBrowserLink(files,slide,rel,activity);
    const ext = parse(dec.decode(files[extPath]));
    ext.documentElement.setAttribute('id','{'+crypto.randomUUID().toUpperCase()+'}');
    const reference=nodes(ext,'reference')[0];
    for (const [key,value] of Object.entries({id:viewer.id,version:viewer.version,store:catalog.store,storeType:catalog.type})) reference.setAttribute(key,value);
    const property=ext.createElementNS(ns,'we:property');
    property.setAttribute('name',activity.html?'qSlides.html.v1':'slideWebViewer.url.v1');
    property.setAttribute('value',JSON.stringify(activity.html?base64(enc.encode(activity.html)):activity.url));
    const properties=nodes(ext,'properties')[0];
    properties.append(property);
    if(activity.html && ['qblit','bingo'].includes(activity.kind)){
      const kind=property.cloneNode(false);
      kind.setAttribute('name','qSlides.activityKind.v1');
      kind.setAttribute('value',JSON.stringify(activity.kind));
      properties.append(kind);
    }
    if (['0.6','0.75','1'].includes(activity.zoom)) {
      const zoom=ext.createElementNS(ns,'we:property');
      zoom.setAttribute('name','qSlides.zoom.v1');
      zoom.setAttribute('value',JSON.stringify(activity.zoom));
      properties.append(zoom);
    }
    if (activity.url && SlideAddresses.resource(activity.url).layout==='report' &&
        ['width','detail','original'].includes(activity.reportView)) {
      const reportView=ext.createElementNS(ns,'we:property');
      reportView.setAttribute('name','qSlides.reportView.v1');
      reportView.setAttribute('value',JSON.stringify(activity.reportView));
      properties.append(reportView);
    }
    if (activity.compact) {
      const compact=ext.createElementNS(ns,'we:property');
      compact.setAttribute('name','qSlides.compact.v1');
      compact.setAttribute('value','true');
      properties.append(compact);
    }
    for (const element of nodes(slide,'cNvPr').filter(el=>el.getAttribute('id')==='4')) {
      element.setAttribute('name',activity.title);
      element.setAttribute('descr','Interactive activity: '+activity.title);
    }
    const text = activity.title + (activity.url?' · Open in browser':'');
    nodes(slide,'t')[0].textContent=text;
    const link=nodes(rel,'Relationship').find(item=>item.getAttribute('Type').endsWith('/hyperlink'));
    const footer=nodes(slide,'sp').find(shape=>nodes(shape,'cNvPr')[0]?.getAttribute('id')==='5');
    nodes(nodes(footer,'spPr')[0],'srgbClr')[0].setAttribute('val','FFFFFF');
    nodes(nodes(footer,'rPr')[0],'srgbClr')[0].setAttribute('val','253351');
    addEndShowAction(slide,footer);
    if (activity.url) link.setAttribute('Target',activity.url);
    else {
      link.remove();
      nodes(footer,'hlinkClick').forEach(item=>item.remove());
      nodes(footer,'rPr').forEach(item=>item.removeAttribute('u'));
    }
    const serializer=new XMLSerializer();
    for (const [name,xml] of [[extPath,ext],[slidePath,slide],[relPath,rel]]) files[name]=enc.encode(serializer.serializeToString(xml));
    files['ppt/media/image1.png']=snapshot(activity.title);
    return fflate.zipSync(files,{level:4});
  }
  globalThis.StudioPackage=Object.freeze({build,base64,parse,nodes});
})();
