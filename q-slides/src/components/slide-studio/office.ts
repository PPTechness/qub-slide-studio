// Only the Office.js APIs used by the pane, supplied by the PowerPoint host.
type OfficeHost = {
  Office?: {
    onReady(): Promise<{ host: string | null; platform?: string }>;
    context: { requirements: { isSetSupported(name: string, version: string): boolean } };
  };
  PowerPoint?: {
    run(
      callback: (context: {
        presentation: {
          getSelectedSlides(): {
            getCount(): { value: number };
            getItemAt(index: number): { exportAsBase64(): { value: string } };
          };
          insertSlidesFromBase64(
            file: string,
            options: { formatting: 'KeepSourceFormatting' }
          ): void;
        };
        sync(): Promise<void>;
      }) => Promise<void>
    ): Promise<void>;
  };
};

export async function getStudioHost() {
  const { Office } = window as Window & OfficeHost;
  const info = await Office?.onReady();
  return {
    canInsert:
      info?.host === 'PowerPoint' &&
      !!Office?.context?.requirements?.isSetSupported('PowerPointApi', '1.2'),
    platform: info?.platform,
  };
}

export async function insertFlashcard(file: Blob) {
  const { PowerPoint } = window as Window & OfficeHost;
  if (!PowerPoint) throw new Error('PowerPoint unavailable');
  const encoded = await new Promise<string>((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => resolve(String(reader.result).split(',')[1]);
    reader.onerror = () => reject(new Error('File conversion failed'));
    reader.readAsDataURL(file);
  });
  await PowerPoint.run(async (context) => {
    context.presentation.insertSlidesFromBase64(encoded, { formatting: 'KeepSourceFormatting' });
    await context.sync();
  });
}

// PowerPointApi 1.8 can export just the selected slide, including its add-in settings.
export async function selectedActivity() {
  const host = window as Window & OfficeHost;
  if (!host.Office?.context.requirements.isSetSupported('PowerPointApi', '1.8') || !host.PowerPoint)
    throw Error(
      'This PowerPoint version cannot read the selected slide. Load its saved XML template instead.'
    );
  let file = '';
  await host.PowerPoint.run(async (context) => {
    const selected = context.presentation.getSelectedSlides();
    const count = selected.getCount();
    await context.sync();
    if (count.value !== 1) throw Error('Select exactly one interactive slide.');
    const exported = selected.getItemAt(0).exportAsBase64();
    await context.sync();
    file = exported.value;
  });
  const { default: JSZip } = await import('jszip');
  const { readStudioActivity, viewerId, playerSetting } = await import('../../lib/studioPlayer');
  const zip = await JSZip.loadAsync(file, { base64: true });
  for (const entry of zip.file(/^ppt\/webextensions\/webextension\d+\.xml$/)) {
    const xml = new DOMParser().parseFromString(await entry.async('string'), 'application/xml');
    const referenceId = xml
      .getElementsByTagNameNS('*', 'reference')[0]
      ?.getAttribute('id')
      ?.toLowerCase();
    if (
      !referenceId ||
      referenceId !== viewerId
    )
      continue;
    const setting = Array.from(xml.getElementsByTagNameNS('*', 'property')).find(
      (node) => node.getAttribute('name') === playerSetting
    );
    if (setting) return readStudioActivity(JSON.parse(setting.getAttribute('value') ?? 'null'));
  }
  throw Error('The selected slide does not contain a Q Slides interactive activity.');
}
