/* Shared by the on-slide viewer and the authoring task pane. */
(() => {
'use strict';
function pageAddress(value) {
  if (typeof value !== 'string' || !/^https:\/\//i.test(value.trim())) return '';
  try {
    const url = new URL(value.trim());
    if (url.protocol !== 'https:' || url.username || url.password) return '';
    if (url.origin === location.origin &&
        url.pathname.replace(/\.html$/, '') === location.pathname.replace(/\.html$/, '')) return '';
    return url.href;
  } catch {
    return '';
  }
}

function addressFromEntry(value) {
  const text = value.trim();
  if (!text.startsWith('<')) return pageAddress(text);
  // Template contents stay inert. Extract only the URL and discard the fragment.
  const template = document.createElement('template');
  template.innerHTML = text;
  const frames = template.content.querySelectorAll('iframe');
  if (frames.length !== 1 || frames[0].hasAttribute('srcdoc')) return '';
  const src = frames[0].getAttribute('src')?.trim() || '';
  return pageAddress(src.startsWith('//') ? 'https:' + src : src);
}

// Keep the lecturer's original link for sharing and for the browser fallback.
// Only construct documented player URLs from recognised paths on exact origins.
const powerBI = 'https://app.powerbi.com';
const forms = new Set(['https://forms.office.com','https://forms.cloud.microsoft']);
const google = new Set(['https://google.com','https://www.google.com','https://google.co.uk','https://www.google.co.uk']);
const youtube = new Set(['https://youtube.com','https://www.youtube.com','https://m.youtube.com','https://youtu.be','https://www.youtube-nocookie.com']);
const spotifyType = '(track|album|playlist|episode|show|artist)';
const spotifyPath = new RegExp('^/(?:intl-[a-z]+/)?(?:embed/)?'+spotifyType+'/([A-Za-z0-9]{22})/?$');
function videoStart(value) {
  if (/^\d+$/.test(value)) return value;
  const time=/^(?:(\d+)h)?(?:(\d+)m)?(?:(\d+)s)?$/.exec(value||'');
  return time ? String(Number(time[1]||0)*3600+Number(time[2]||0)*60+Number(time[3]||0)) : '';
}
function resource(address) {
  const url = new URL(address);
  const {origin,pathname:path,searchParams:params,hash} = url;
  const page = {embed:address, name:'', hint:'', card:false, player:false};
  const card = (name,hint,action='Open in browser') => ({...page,name,hint,action,card:true});
  const player = (name,hint,embed=address) => ({...page,name,hint,embed,player:true});
  if (origin===powerBI) {
    if (path.toLowerCase()==='/reportembed' && params.has('reportId'))
      return {...player('Power BI report','Secure report embed. Studio fits the report across the slide. Presenters need report access.'),layout:'report'};
    if (/^\/view\/?$/i.test(path) && params.has('r'))
      return {...player('Power BI report','Public Power BI report. Studio fits it across the slide and keeps its filters live.'),layout:'report'};
    return card('Power BI','For a private report page or visual, use Insert → Power BI in PowerPoint. To try it in Studio, copy File → Embed report → Website or portal in Power BI. Keep the existing report permissions.','Open report in Power BI');
  }
  if (forms.has(origin)) {
    if (/^\/Pages\/ResponsePage\.aspx$/i.test(path)) {
      url.searchParams.set('embed','true');
      return player('Microsoft Forms','Responses use the settings of the original form. A university-only form may require sign-in.',url.href);
    }
    if (/^\/r\//i.test(path)) return {...page,name:'Microsoft Forms',hint:'For the on-slide form, choose Collect responses → Embed in Forms and paste the code here.'};
    return card('Microsoft Forms','Open the form and choose Collect responses → Embed. Paste that code to show the response form.');
  }
  if (url.hostname.endsWith('.sharepoint.com')) {
    if (/\/_layouts\/15\/(embed|Doc)\.aspx$/i.test(path) &&
        (/\/embed\.aspx$/i.test(path) || params.get('action')==='embedview'))
      return player('Microsoft 365 embed','This embed keeps the file’s existing sharing permissions. Test with the account that will present.');
    return card('Microsoft 365 file','For a Stream video, use Share → Embed code. For an Excel workbook, use the embed code if your organisation enables it. Shared files keep their existing permissions.','Open file in browser');
  }
  if (origin==='https://teams.microsoft.com' || origin==='https://teams.cloud.microsoft')
    return card('Microsoft Teams','Open the Teams link using your university account. To display an item on the slide, paste the form, video or report’s own embed code.','Open in Teams');
  if (/\.panopto\.(eu|com)$/.test(url.hostname)) {
    if (/^\/Panopto\/Pages\/(Viewer|Embed)\.aspx$/i.test(path) && params.get('id')) {
      url.pathname='/Panopto/Pages/Embed.aspx';
      return player('Panopto video','The slide uses the recording’s player. Restricted recordings still require Panopto access.',url.href);
    }
    if (path==='/' || /\/Pages\/(Home|Sessions\/List)\.aspx$/i.test(path))
      return card('Panopto library','Choose the recording in Panopto and paste its Share link or embed code to put the player on the slide.','Choose a video in Panopto');
  }
  if (url.hostname.endsWith('.instructure.com') && path==='/')
    return card('Canvas courses','Open Canvas to choose a course resource. Paste its link or its published embed code. Course access still applies.','Open Canvas in browser');
  if (url.hostname.endsWith('.vevox.com') && path==='/' && (!hash || /^#\/(?:meetings?|present|dashboard)(?:\/|$)/i.test(hash)))
    return card('Vevox presenter','Poll controls require your presenter sign-in. For controls inside PowerPoint, insert the polls using Vevox for PowerPoint. A Vevox display link shows the audience view.','Open presenter in Vevox');
  if (origin==='https://www.google.com' && /^\/maps\/embed(?:\/|$)/.test(path))
    return player('Google Maps','Use the map controls on the slide. Share → Embed a map gives you this address.');
  if (origin==='https://docs.google.com') {
    if (/^\/forms\/d\/(?:e\/)?[\w-]+\/viewform$/.test(path)) {
      url.searchParams.set('embedded','true');
      return player('Google Forms','The slide uses the response form with its existing access settings.',url.href);
    }
    if (/^\/(presentation|document|spreadsheets)\/d\/(?:e\/)?[\w-]+\/(embed|pub|pubhtml)$/.test(path))
      return player('Google Workspace embed','The slide uses the published or embedded version you supplied.');
  }
  if (origin==='https://padlet.com' && /^\/embed\/[\w-]+\/?$/.test(path))
    return player('Padlet board','The slide uses the board’s embed view. Posting follows the board owner’s permissions.');
  if (google.has(origin) && path==='/search')
    return card('Google search results','Use the original search link to open the results. To present one result, paste that page’s own address.','Open Google results');
  if (origin==='https://open.spotify.com') {
    const match=spotifyPath.exec(path);
    if (match) return player('Spotify player','Press Play on the slide. Spotify controls whether the full item or a preview is available.',
      path.startsWith('/embed/') ? address : origin+'/embed/'+match[1]+'/'+match[2]);
  }
  if (youtube.has(origin)) {
    const embedded=/^\/embed\/(?:[\w-]{11}|videoseries)\/?$/.test(path);
    if (embedded) return player('YouTube video','Playback depends on whether the creator allows embedding.');
    const id=origin==='https://youtu.be' ? path.slice(1) : path==='/watch' ? params.get('v') : null;
    if (/^[A-Za-z0-9_-]{11}$/.test(id||'')) {
      const target=new URL('https://www.youtube-nocookie.com/embed/'+id);
      const start=videoStart(params.get('t')||params.get('start')||hash.replace(/^#t=/,''));
      if (Number(start)>0) target.searchParams.set('start',start);
      for (const key of ['list','index','end']) if (params.has(key)) target.searchParams.set(key,params.get(key));
      return player('YouTube video','The slide uses the video player. The original video link stays available.',target.href);
    }
  }
  if (origin==='https://public.tableau.com' && /^\/views\/.+\/.+/.test(path)) {
    url.searchParams.set(':showVizHome','no');
    return player('Tableau dashboard','Use the filters on the slide. Data freshness follows the dashboard’s refresh schedule.',url.href);
  }
  if (origin==='https://datawrapper.dwcdn.net' && /^\/[A-Za-z0-9]{5,}\/(?:\d+\/?)?$/.test(path))
    return player('Datawrapper chart','Use the published chart on the slide. Its keyboard controls and data table depend on the chart.');
  if ((origin==='https://ourworldindata.org' && /^\/grapher\/[\w-]+\/?$/.test(path)) ||
      (origin==='https://archive.ourworldindata.org' && /^\/\d{8}-\d{6}\/grapher\/[\w-]+\.html$/.test(path)))
    return player('Our World in Data chart','Explore the chart or its data table. The slide keeps your selected dates, countries and chart view.');
  if (origin==='https://phet.colorado.edu' && /^\/sims\/html\/[\w-]+\/(?:latest|[\d.]+)\/[\w.-]+\.html$/.test(path))
    return player('PhET simulation','Use the simulation controls on the slide. Choose the simulation’s own keyboard help for alternative controls.');
  if (origin==='https://www.geogebra.org' && /^\/material\/iframe\/id\/[\w-]+(?:\/|$)/.test(path))
    return player('GeoGebra activity','Use the interactive worksheet on the slide. For another worksheet, paste the iframe from GeoGebra’s Share menu.');
  if (origin==='https://www.desmos.com' && /^\/calculator\/[a-z0-9]+\/?$/.test(path)) {
    if (!params.has('embed')) url.searchParams.append('embed','');
    return player('Desmos graph','The saved graph opens on the slide. Sign in to Desmos separately to save a new copy.',url.href);
  }
  if (origin==='https://vimeo.com' && /^\/\d+\/?$/.test(path) && !url.search && !hash)
    return player('Vimeo video','The slide uses the video player. For a restricted video, paste its original iframe code.','https://player.vimeo.com/video/'+path.split('/')[1]);
  if (origin==='https://player.vimeo.com' && /^\/video\/\d+\/?$/.test(path))
    return player('Vimeo video','Use the player on the slide. Viewing access and permitted embed domains are set by the video owner.');
  if (origin==='https://www.openstreetmap.org' && path==='/export/embed.html')
    return player('OpenStreetMap','Use the map controls on the slide. The bounds and layers from the map’s Share → HTML link are preserved.');
  return page;
}
function configureFrame(frame, resource) {
  // Never give inline HTML or a page on the add-in's own origin same-origin access.
  const externalPlayer = resource?.player && new URL(resource.embed).origin !== location.origin;
  const sandbox = externalPlayer ? 'allow-scripts allow-forms allow-same-origin' : 'allow-scripts allow-forms';
  if (frame.getAttribute('sandbox')!==sandbox) frame.setAttribute('sandbox',sandbox);
  const origin = externalPlayer && new URL(resource.embed).origin;
  frame.referrerPolicy = youtube.has(origin) || origin==='https://www.google.com' || origin==='https://player.vimeo.com' ? 'strict-origin-when-cross-origin' : 'no-referrer';
  if (origin==='https://open.spotify.com') frame.setAttribute('allow','encrypted-media');
  else frame.removeAttribute('allow');
}
// Previously cached panel versions use dashboard() for their service shortcuts.
function dashboard(address) {
  if (!address) return;
  const target=resource(address);
  return target.card ? target : undefined;
}
globalThis.SlideAddresses = Object.freeze({pageAddress,addressFromEntry,resource,configureFrame,dashboard});
})();
