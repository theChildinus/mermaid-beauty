import type { RenderResult } from 'mermaid';
import { attachPele, type PeleHost } from '../../src/pele-bridge';
import { diagramImage } from '../../src/diagram-export';
import { DiagramExportControls } from '../../src/export-controls';
import type { DiagramFileExport } from '../../src/file-export';
import type { BeautyRenderer } from '../../src/renderer';
import { loadSettings } from '../../src/settings';
import type { SvgClipboard } from '../../src/svg-clipboard';
import { installCreateEl } from './obsidian-export-stub';

type BrowserTest = (name: string, action: () => Promise<void>) => Promise<void>;
const source = `flowchart LR
  A[Diagram] --> B{Format?}
  B --> C[SVG] --> D[Documentation]
  B --> E[PNG] --> F[Slides]`;

export async function checkPele(renderer: BeautyRenderer, output: Element, test: BrowserTest): Promise<void> {
  for (const dark of [false, true]) await test(`Pele mount, edit, export and unload / ${dark ? 'dark' : 'light'}`, async () => {
    const before = document.body.classList.contains('theme-dark');
    document.body.classList.toggle('theme-dark', dark);
    const container = document.createElement('div');
    container.className = 'mermaid';
    installCreateEl(container);
    output.append(container);
    const original: PeleHost = {
      mount(el, text) {
        el.textContent = 'Native';
        return { source: text, update() {}, refresh() {}, destroy() {} };
      },
    };
    const scope = { pele: original };
    const settings = loadSettings(undefined);
    let pending: Promise<RenderResult> | undefined;
    let fallback = false;
    let rendered = 0;
    const detach = attachPele(scope, () => settings, (id, text, el) => {
      pending = renderer.render(id, text, settings, el);
      return pending;
    }, () => { fallback = true; }, el => {
      const controls = new DiagramExportControls(el, 'Example.md', label => label, {} as SvgClipboard, {} as DiagramFileExport);
      controls.onload();
      return () => controls.onunload();
    });
    try {
      const handle = scope.pele.mount(container, source, {
        sanitize: () => document.createDocumentFragment(), onRender: () => { rendered++; },
      });
      await pending;
      const svg = container.querySelector<SVGSVGElement>(':scope > svg.mermaid-beauty-diagram');
      if (!svg || !handle.result || !handle.result.width || rendered !== 1) throw new Error('Pele mount missed the enhanced SVG.');
      const fills = new Set(Array.from(svg.querySelectorAll('.node .label-container'), node => getComputedStyle(node).fill));
      if (fills.size !== 3 || !fills.has(dark ? 'rgb(36, 59, 87)' : 'rgb(214, 231, 250)')) throw new Error('Pele lost branch colors.');
      if (!diagramImage(svg).svg.includes('Documentation')) throw new Error('Mounted diagram could not be exported.');
      handle.update('flowchart LR; A-->B');
      handle.update('flowchart LR; A[Latest]-->B');
      await pending;
      if (svg.isConnected || !container.textContent?.includes('Latest') || fallback) throw new Error('Pele edit rendered stale content.');
      if (container.querySelectorAll('.mermaid-beauty-export').length !== 1) throw new Error('Pele edit lost or duplicated export controls.');
      detach();
      if (scope.pele !== original || container.textContent !== 'Native' || container.classList.contains('mermaid-beauty-container')) {
        throw new Error('Pele unload did not restore native rendering.');
      }
    } finally {
      detach();
      container.remove();
      document.body.classList.toggle('theme-dark', before);
    }
  });
}
