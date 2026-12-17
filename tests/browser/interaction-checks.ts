import type { BeautyRenderer } from '../../src/renderer';
import { loadSettings, type Appearance } from '../../src/settings';
import { DiagramExportControls } from '../../src/export-controls';
import type { SvgClipboard } from '../../src/svg-clipboard';
import type { DiagramFileExport } from '../../src/file-export';
import { diagramImage } from '../../src/diagram-export';
import { installCreateEl } from './obsidian-export-stub';
import { zoomHosts, type PeleHost } from '../../src/pele-bridge';
import { fixtures } from './fixtures';

type Check = (name: string, action: () => Promise<void>) => Promise<void>;
const statusFlow = fixtures.find(fixture => fixture.name === 'Semantic colors')!.source;
const wide = 'flowchart LR\nA[Discover] --> B[Design] --> C[Build] --> D[Review] --> E[Release]';

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

export async function checkInteractions(renderer: BeautyRenderer, output: Element, test: Check): Promise<void> {
  const host = document.createElement('div');
  host.className = 'mermaid mermaid-beauty-container preview-narrow';
  installCreateEl(host);
  output.append(host);
  let serial = 0;
  const render = async (source: string, options: Partial<Appearance> = {}) => {
    const settings = loadSettings(undefined);
    Object.assign(settings.defaults, options);
    const result = await renderer.render(`interact-${++serial}`, source, settings, host);
    const node = new DOMParser().parseFromString(result.svg, 'image/svg+xml').documentElement;
    const svg = document.importNode(node, true) as unknown as SVGSVGElement;
    host.replaceChildren(svg);
    return svg;
  };
  const before = document.body.classList.contains('theme-dark');
  try {
    for (const dark of [false, true]) for (const colorStyle of ['single', 'multi'] as const) {
      await test(`Semantic colors and arrowheads / ${colorStyle} / dark=${dark}`, async () => {
        document.body.classList.toggle('theme-dark', dark);
        const svg = await render(statusFlow, { colorStyle });
        const fill = (name: string) => getComputedStyle(svg.querySelector('.node.' + name + ' .label-container')!).fill;
        assert(fill('success') === (dark ? 'rgb(21, 61, 44)' : 'rgb(220, 245, 229)'), 'Unexpected success fill: ' + fill('success'));
        assert(new Set(['success', 'danger', 'warning', 'info'].map(fill)).size === 4, 'Different statuses share a color');
        const arrows = [...svg.querySelectorAll<SVGPathElement>('marker[id*="-pointEnd_"] path, marker[id*="-pointStart_"] path')];
        assert(arrows.length >= 4, 'Colored start or end markers missing');
        for (const arrow of arrows) {
          const style = getComputedStyle(arrow);
          assert(style.fill === 'none' && !arrow.getAttribute('d')?.toLowerCase().includes('z'), 'Colored marker is still closed');
          assert(style.stroke === arrow.style.stroke && style.stroke !== '', 'Marker lost its custom stroke');
        }
        assert(diagramImage(svg).svg.includes('rgb(128, 96, 194)'), 'SVG export lost the two-way link color');
        const custom = await render('flowchart TD\n A[Done]:::success --> B[Stop]:::danger\n classDef success fill:#ffcc88,stroke:#443311\n style B fill:#12abef,stroke:#660033', { colorStyle, layout: 'dagre' });
        const authored = [...custom.querySelectorAll('.node .label-container')].map(el => getComputedStyle(el).fill);
        assert(authored.includes('rgb(255, 204, 136)') && authored.includes('rgb(18, 171, 239)'), 'Explicit classDef or style lost');
      });
    }
    await test('Smart width respects text scale, full fit and natural size', async () => {
      const smart = await render(wide);
      const size = smart.getBoundingClientRect().width;
      assert(smart.viewBox.baseVal.width > 500 && size > host.clientWidth, 'Expected scrolling on a wide chart');
      assert(Math.abs(size / smart.viewBox.baseVal.width * 15 - 11) < 0.1, 'Smart width missed its type size floor');
      host.classList.replace('preview-narrow', 'preview-readability');
      assert(smart.getBoundingClientRect().width >= size, 'Widening the pane made the diagram smaller');
      host.classList.replace('preview-readability', 'preview-narrow');
      const fitted = await render(wide, { smartFit: false });
      assert(Math.abs(fitted.getBoundingClientRect().width - host.clientWidth) < 1, 'Full fit still scrolls');
      const natural = await render(wide, { fitWidth: false });
      assert(natural.getBoundingClientRect().width > size, 'Actual size was shrunk');
    });
    await test('Matching renderer tasks share one promise without reusing IDs or stale results', async () => {
      const settings = loadSettings(undefined);
      const first = renderer.render('same-id', wide, settings, host);
      const same = renderer.render('same-id', wide, settings, host);
      const other = renderer.render('other-id', wide, settings, host);
      assert(first === same && other !== first, 'Wrong request identity');
      const controller = new AbortController();
      const stale = renderer.render('old-id', 'invalid', settings, host, controller.signal);
      controller.abort();
      const all = await Promise.allSettled([first, same, other, stale]);
      assert(all[3]?.status === 'rejected' && all[3].reason instanceof DOMException && all[3].reason.name === 'AbortError', 'Obsolete input reached Mermaid');
      assert((await other).svg.includes('id="other-id"'), 'Renderer ID reused');
      const again = renderer.render('same-id', wide, settings, host);
      assert(again !== first, 'Settled markup was cached');
      await again;
    });
    for (const native of [true, false]) await test('Zoom preview preserves the original, resets and closes / native=' + String(native), async () => {
      const svg = await render(statusFlow);
      const controls = new DiagramExportControls(host, 'Example.md', label => label, {} as SvgClipboard, {} as DiagramFileExport);
      const api = (window as Window & { pele?: PeleHost }).pele;
      let destroyed = 0;
      const mock: PeleHost = {
        mount() { throw new Error('Unexpected remount'); },
        enableZoom(container, options) {
          assert(!options.controls && options.always, 'Unexpected second native toolbar');
          const viewport = container.firstElementChild as SVGSVGElement;
          const { width, height } = viewport.viewBox.baseVal;
          let scale = 1;
          return {
            fit: 1, get scale() { return scale; },
            zoomBy(step) { scale *= step; viewport.setAttribute('viewBox', `0 0 ${width / scale} ${height / scale}`); },
            reset() { this.zoomBy(1 / scale); },
            destroy() { destroyed++; },
          };
        },
      };
      zoomHosts.set(svg, { engine: native ? api ?? mock : { mount: mock.mount.bind(mock) }, options: 'auto' });
      try {
        controls.onload();
        const original = svg.outerHTML;
        const button = host.querySelector<HTMLButtonElement>('.mermaid-beauty-enlarge')!;
        button.click();
        const dialog = document.querySelector<HTMLDialogElement>('dialog.mermaid-beauty-zoom')!;
        const stage = dialog.querySelector<HTMLElement>('.mermaid-beauty-zoom-stage')!;
        const outer = dialog.querySelector('.mermaid-beauty-zoom-frame')!.shadowRoot!.querySelector('svg')!;
        const copy = outer.querySelector('svg')!;
        assert(dialog.open && outer.getBoundingClientRect().width > 0 && copy.getAttribute('viewBox') === svg.getAttribute('viewBox'), 'Missing viewport or changed origin');
        assert(getComputedStyle(outer).overflow === 'visible' && getComputedStyle(stage).overflow === 'hidden', 'Zoom clipped to the fitted diagram instead of the stage');
        assert(getComputedStyle(copy.querySelector('.success .label-container')!).fill === getComputedStyle(svg.querySelector('.success .label-container')!).fill, 'Preview color changed');
        const w = outer.viewBox.baseVal.width;
        dialog.querySelector<HTMLButtonElement>('.mb-zoom-in')!.click();
        assert(outer.viewBox.baseVal.width < w && svg.outerHTML === original, 'Zoom modified the inline SVG or did nothing');
        dialog.querySelector<HTMLButtonElement>('.mb-zoom-reset')!.click();
        assert(Math.abs(outer.viewBox.baseVal.width - w) < 0.01, 'Reset did not restore fit');
        stage.dispatchEvent(new WheelEvent('wheel', { deltaY: -100, cancelable: true }));
        assert(outer.viewBox.baseVal.width < w && diagramImage(svg).width === svg.viewBox.baseVal.width, 'Wheel or export dimensions incorrect');
        dialog.querySelector<HTMLButtonElement>('.mb-zoom-close')!.click();
        assert(!dialog.isConnected && svg.outerHTML === original, 'Closing the preview changed the note');
        if (native && !api) assert(destroyed === 1, 'Pele zoom not released');
        button.click();
        controls.onunload();
        assert(!document.querySelector('.mermaid-beauty-zoom') && !zoomHosts.get(svg)?.handle, 'Unload left a live preview');
      } finally { controls.onunload(); }
    });
  } finally { host.remove(); document.body.classList.toggle('theme-dark', before); }
}
