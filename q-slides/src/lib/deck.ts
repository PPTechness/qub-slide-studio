import { readStudioActivity, playerSetting, viewerId } from './studioPlayer';
import { readFlashcard, sampleFlashcard } from './slideStudio';
import JSZip from 'jszip';
import type { ActivitySlide } from './slideStudioActivities';
async function templateBytes() {
  const response = await fetch('flashcard.pptx');
  if (!response.ok) throw Error('Could not load the PowerPoint template.');
  return response.arrayBuffer();
}

const relationship = 'http://schemas.openxmlformats.org/officeDocument/2006/relationships/';
function linkShape(label: string, index: number) {
  return `<p:sp><p:nvSpPr><p:cNvPr id="${10 + index}" name="Choice ${
    index + 1
  }"><a:hlinkClick r:id="link${index}"${label}/></p:cNvPr><p:cNvSpPr/><p:nvPr/></p:nvSpPr>`;
}
function editableTable(rows: string[][]) {
  const rowHeight = Math.floor(3550000 / rows.length);
  const body = rows
    .map(
      (row, i) =>
        '<a:tr h="' +
        rowHeight +
        '">' +
        row
          .map(
            (cell) =>
              `<a:tc><a:txBody><a:bodyPr/><a:lstStyle/><a:p><a:r><a:rPr lang="en-GB" sz="${
                i ? 2000 : 2400
              }" b="${i ? 0 : 1}"><a:solidFill><a:srgbClr val="${
                i ? '192143' : 'FFFFFF'
              }"/></a:solidFill></a:rPr><a:t>${escapeXml(
                cell
              )}</a:t></a:r></a:p></a:txBody><a:tcPr marL="160000" marR="160000" anchor="ctr"><a:solidFill><a:srgbClr val="${
                i % 2 ? 'F0EFF8' : i ? 'FFFFFF' : '352F60'
              }"/></a:solidFill></a:tcPr></a:tc>`
          )
          .join('') +
        '</a:tr>'
    )
    .join('');
  return `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="25" name="Editable comparison table"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="730000" y="1750000"/><a:ext cx="10600000" cy="3550000"/></p:xfrm><a:graphic><a:graphicData uri="http://schemas.openxmlformats.org/drawingml/2006/table"><a:tbl><a:tblPr firstRow="1"/><a:tblGrid><a:gridCol w="5300000"/><a:gridCol w="5300000"/></a:tblGrid>${body}</a:tbl></a:graphicData></a:graphic></p:graphicFrame>`;
}
export async function makeActivityDeck(slides: ActivitySlide[]) {
  const zip = await JSZip.loadAsync(
    await templateBytes()
  );
  const read = (name: string) => zip.file(name)!.async('string');
  const [base, rels, pres, presRels, types] = await Promise.all(
    [
      'ppt/slides/slide1.xml',
      'ppt/slides/_rels/slide1.xml.rels',
      'ppt/presentation.xml',
      'ppt/_rels/presentation.xml.rels',
      '[Content_Types].xml',
    ].map(read)
  );
  const ids: string[] = [],
    relationships: string[] = [],
    overrides: string[] = [];
  zip.remove('ppt/slides/slide2.xml');
  zip.remove('ppt/slides/_rels/slide2.xml.rels');
  for (const [i, slide] of slides.entries()) {
    const n = i + 1,
      name = 'ppt/slides/slide' + n + '.xml';
    ids.push(`<p:sldId id="${256 + i}" r:id="slide${n}"/>`);
    relationships.push(
      `<Relationship Id="slide${n}" Type="${relationship}slide" Target="slides/slide${n}.xml"/>`
    );
    overrides.push(
      `<Override PartName="/${name}" ContentType="application/vnd.openxmlformats-officedocument.presentationml.slide+xml"/>`
    );
    let xml = base
      .replace('<a:t>PROMPT</a:t>', () => '<a:t>' + escapeXml(slide.label) + '</a:t>')
      .replace(sampleFlashcard.prompt, () => escapeXml(slide.text));
    const extraRels: string[] = [];
    const buttons = (slide.links ?? [])
      .map((link, index) => {
        const inside = typeof link.target === 'number';
        const dest =
          typeof link.target === 'number'
            ? 'slide' + (link.target + 1) + '.xml'
            : escapeXml(link.target);
        extraRels.push(
          `<Relationship Id="link${index}" Type="${relationship}${
            inside ? 'slide' : 'hyperlink'
          }" Target="${dest}"${inside ? '' : ' TargetMode="External"'}/>`
        );
        return (
          linkShape(inside ? ' action="ppaction://hlinksldjump"' : '', index) +
          `<p:spPr><a:xfrm><a:off x="${
            750000 + index * 5400000
          }" y="4940000"/><a:ext cx="5100000" cy="900000"/></a:xfrm><a:prstGeom prst="roundRect"><a:avLst/></a:prstGeom><a:solidFill><a:srgbClr val="292950"/></a:solidFill></p:spPr><p:txBody><a:bodyPr anchor="ctr"><a:normAutofit/></a:bodyPr><a:lstStyle/><a:p><a:pPr algn="ctr"/><a:r><a:rPr lang="en-GB" sz="2100"><a:solidFill><a:srgbClr val="FFFFFF"/></a:solidFill></a:rPr><a:t>${escapeXml(
            link.label
          )}</a:t></a:r></a:p></p:txBody></p:sp>`
        );
      })
      .join('');
    xml = xml.replace(
      '</p:spTree>',
      () => buttons + (slide.cells ? editableTable(slide.cells) : '') + '</p:spTree>'
    );
    if (slide.seconds)
      xml = xml.replace('</p:sld>', `<p:transition advTm="${slide.seconds * 1000}"/></p:sld>`);
    zip.file(name, xml);
    zip.file(
      `ppt/slides/_rels/slide${n}.xml.rels`,
      rels.replace('</Relationships>', () => extraRels.join('') + '</Relationships>')
    );
  }
  zip.file(
    'ppt/presentation.xml',
    pres.replace(
      /<p:sldIdLst>.*?<\/p:sldIdLst>/s,
      () => '<p:sldIdLst>' + ids.join('') + '</p:sldIdLst>'
    )
  );
  zip.file(
    'ppt/_rels/presentation.xml.rels',
    presRels
      .replace(/<Relationship [^>]*Type="[^"]*\/slide"[^>]*\/>/g, '')
      .replace('</Relationships>', () => relationships.join('') + '</Relationships>')
  );
  zip.file(
    '[Content_Types].xml',
    types
      .replace(/<Override PartName="\/ppt\/slides\/slide\d+\.xml"[^>]*\/>/g, '')
      .replace('</Types>', () => overrides.join('') + '</Types>')
  );
  return zip.generateAsync({ type: 'arraybuffer', compression: 'DEFLATE' });
}
const webExtension = 'http://schemas.microsoft.com/office/webextensions/webextension/2010/11';
const escapeXml = (s: string) =>
  s
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/\r/g, '&#13;')
    .replace(/\n/g, '&#10;')
    .replace(/\t/g, '&#9;');
export async function makePlayerDeck(input: unknown) {
  const activity = readStudioActivity(input);
  const ref = {id: viewerId, ...window.QSlidesPilot.reference()};
  const zip = await JSZip.loadAsync(
    await makeActivityDeck([{ label: 'Q Slides', text: activity.title }])
  );
  const modify = async (name: string, end: string, addition: string) =>
    zip.file(
      name,
      (await zip.file(name)!.async('string')).replace(end, () => addition + end)
    );
  await modify(
    'ppt/slides/slide1.xml',
    '</p:spTree>',
    `<p:graphicFrame><p:nvGraphicFramePr><p:cNvPr id="20" name="Q Slides activity" descr="${escapeXml(
      activity.title
    )}"/><p:cNvGraphicFramePr/><p:nvPr/></p:nvGraphicFramePr><p:xfrm><a:off x="0" y="0"/><a:ext cx="12191695" cy="6858000"/></p:xfrm><a:graphic><a:graphicData uri="${webExtension}"><we:webextensionref xmlns:we="${webExtension}" r:id="studioPlayer"/></a:graphicData></a:graphic></p:graphicFrame>`
  );
  await modify(
    'ppt/slides/_rels/slide1.xml.rels',
    '</Relationships>',
    '<Relationship Id="studioPlayer" Type="http://schemas.microsoft.com/office/2011/relationships/webextension" Target="../webextensions/webextension1.xml"/>'
  );
  zip.file(
    'ppt/webextensions/webextension1.xml',
    `<we:webextension xmlns:we="${webExtension}" id="{${crypto.randomUUID()}}"><we:reference id="${
      ref.id
    }" version="1.0.0.0" store="${escapeXml(ref.store)}" storeType="${
      ref.type
    }"/><we:alternateReferences/><we:properties><we:property name="${playerSetting}" value="${escapeXml(
      JSON.stringify(activity)
    )}"/></we:properties><we:bindings/><we:snapshot/></we:webextension>`
  );
  await modify(
    '[Content_Types].xml',
    '</Types>',
    '<Override PartName="/ppt/webextensions/webextension1.xml" ContentType="application/vnd.ms-office.webextension+xml"/>'
  );
  return zip.generateAsync({type:'blob',mimeType:'application/vnd.openxmlformats-officedocument.presentationml.presentation',compression:'DEFLATE'});
}
export async function makeFlashcard(input: unknown) {
  const card = readFlashcard(input);
  if (!card) throw Error('Check the flashcard question and answer.');
  const template = await templateBytes();
  const zip = await JSZip.loadAsync(template);
  for (const [index, side] of (['prompt', 'answer'] as const).entries()) {
    const file = 'ppt/slides/slide' + (index + 1) + '.xml';
    const xml = await zip.file(file)!.async('string');
    const original = '<a:t>' + sampleFlashcard[side] + '</a:t>';
    if (!xml.includes(original)) throw new Error('Q Slides template text is missing.');
    const escaped = card[side].replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
    zip.file(
      file,
      xml.replace(original, () => '<a:t>' + escaped + '</a:t>')
    );
  }
  return zip.generateAsync({type:'blob',compression:'DEFLATE',mimeType:'application/vnd.openxmlformats-officedocument.presentationml.presentation'});
}
