import { diagramImage, diagramPng } from '../../src/diagram-export';
import { DiagramExportControls } from '../../src/export-controls';
import type { DiagramFileExport } from '../../src/file-export';
import { bindMindmap } from '../../src/mindmap';
import type { BeautyRenderer } from '../../src/renderer';
import { loadSettings } from '../../src/settings';
import type { SvgClipboard } from '../../src/svg-clipboard';
import { fixtures } from './fixtures';
import { installCreateEl, menuActions } from './obsidian-export-stub';

type Check = (name: string, action: () => Promise<void>) => Promise<void>;
const example = fixtures.find(fixture => fixture.type === 'mindmap')!.source;

function assert(condition: unknown, message: string): asserts condition {
  if (!condition) throw new Error(message);
}

export async function checkMindmap(renderer: BeautyRenderer, output: Element, test: Check): Promise<void> {
  let id = 0;
  const render = async (host: HTMLElement, source: string, fitWidth = true) => {
    const settings = loadSettings(undefined);
    settings.defaults.fitWidth = fitWidth;
    const result = await renderer.render(`mindmap-${++id}`, source, settings, host);
    const root = new DOMParser().parseFromString(result.svg, 'image/svg+xml').documentElement;
    const svg = document.importNode(root, true) as unknown as SVGSVGElement;
    host.replaceChildren(svg);
    return svg;
  };
  for (const dark of [false, true]) {
    await test(`Mind map folding, keyboard, narrow layout and export / ${dark ? 'dark' : 'light'}`, async () => {
      document.body.classList.toggle('theme-dark', dark);
      const host = document.createElement('div');
      host.className = 'mermaid preview-readability';
      installCreateEl(host);
      output.append(host);
      const controls = new DiagramExportControls(host, 'Map.md', (text, values) => text.replace('{count}', values?.count ?? ''), {} as SvgClipboard, {} as DiagramFileExport);
      const settle = async (): Promise<void> => {
        // Observe width, apply the new layout, then deliver any resulting resize.
        for (let i = 0; i < 3; i++) await new Promise(resolve => window.requestAnimationFrame(resolve));
      };
      let resizeError = '';
      const onError = (event: ErrorEvent): void => {
        if (event.message.includes('ResizeObserver')) resizeError = event.message;
      };
      window.addEventListener('error', onError);
      try {
        const svg = await render(host, example);
        controls.onload();
        const button = (label: string) => svg.querySelector<SVGGElement>(`[role="button"][aria-label="${label}"]`)!;
        const click = (el: Element) => el.dispatchEvent(new MouseEvent('click', { bubbles: true, cancelable: true }));
        const key = (el: Element, value: string) => el.dispatchEvent(new KeyboardEvent('keydown', { key: value, bubbles: true, cancelable: true }));
        const edges = () => svg.querySelectorAll('.edge:not([data-mm-hidden])').length;
        const parent = button('老城街巷'), nested = button('沿河步道');
        assert(parent && nested && !button('周末市集'), 'Only parent topics should be interactive');
        assert(edges() === 17 && svg.querySelectorAll('.node').length === 18, 'Source structure lost');
        assert(svg.querySelectorAll('.mb-ordinal').length === 5, 'Branch numbering missing');
        host.querySelector<HTMLButtonElement>('.mermaid-beauty-levels')!.click();
        menuActions.get('Collapse all')!();
        assert(edges() === 0 && parent.getAttribute('aria-expanded') === 'false', 'Collapse all left an open branch');
        menuActions.get('Show 2 levels')!();
        assert(edges() === 5 && parent.getAttribute('aria-expanded') === 'false', 'Two levels must include the root and its direct children');
        menuActions.get('Show 3 levels')!();
        assert(edges() === 15 && nested.getAttribute('aria-expanded') === 'false', 'Three levels left a deeper branch visible');
        menuActions.get('Expand all')!();
        assert(edges() === 17 && nested.getAttribute('aria-expanded') === 'true', 'Expand all did not restore deeper branches');
        assert(new Set([...svg.querySelectorAll('.mb-dot')].map(el => getComputedStyle(el).fill)).size === 5, 'Branches lost their colors');
        const full = svg.viewBox.baseVal.height;
        key(nested, 'Enter');
        assert(nested.getAttribute('aria-expanded') === 'false' && edges() === 15, 'Enter did not collapse the nested branch');
        click(parent.querySelector('text')!);
        assert(edges() === 13 && nested.getBoundingClientRect().width === 0 && svg.viewBox.baseVal.height < full, 'Fold left empty space or visible children');
        assert(getComputedStyle(parent.querySelector('.mb-plus')!).display !== 'none', 'Closed branch missing plus sign');
        const image = diagramImage(svg);
        assert(!image.svg.includes('北岸入口') && !image.svg.includes('mb-toggle') && image.svg.includes('路线分享'), 'Export included hidden content or controls');
        assert((await diagramPng(image, document.createElement('canvas'))).size > 500, 'Folded PNG is empty');
        key(parent, ' ');
        assert(edges() === 15 && nested.getAttribute('aria-expanded') === 'false', 'Reopening a parent lost nested state');
        click(nested);
        assert(edges() === 17 && svg.viewBox.baseVal.height === full, 'Expanding did not restore the original layout');
        host.classList.replace('preview-readability', 'preview-narrow');
        await settle();
        assert(svg.viewBox.baseVal.width <= 320 && svg.viewBox.baseVal.height > full, 'Narrow view did not reflow');
        assert(Math.abs(parseFloat(svg.style.getPropertyValue('--mermaid-beauty-height')) - svg.viewBox.baseVal.height) < 0.01, 'Stale Zoom dimensions');
        click(button('城市漫游'));
        assert(edges() === 0 && svg.viewBox.baseVal.height < 150, 'Root collapse left descendants');
        host.classList.add('preview-touch');
        const rootBox = button('城市漫游').getBoundingClientRect();
        const exportBox = host.querySelector('.mermaid-beauty-export')!.getBoundingClientRect();
        assert(exportBox.width === 44 && (rootBox.left >= exportBox.right || rootBox.bottom <= exportBox.top), 'Touch export button covers the folded root');
        host.classList.replace('preview-narrow', 'preview-readability');
        await settle();
        assert(edges() === 0 && !resizeError, resizeError || 'Resize reopened the root');
        click(button('城市漫游'));
        assert(svg.viewBox.baseVal.height === full, 'Wider view did not restore the original layout');
        click(parent);
        controls.onunload();
        click(parent);
        assert(edges() === 17 && !parent.hasAttribute('tabindex'), 'Mind map stayed interactive after unload');
      } finally {
        window.removeEventListener('error', onError);
        controls.onunload();
        host.remove();
        document.body.classList.remove('theme-dark');
      }
    });
  }
  await test('Mind map respects natural size in a narrow pane', async () => {
    const host = document.createElement('div');
    host.className = 'mermaid preview-narrow';
    output.append(host);
    let unbind: (() => void) | undefined;
    try {
      const svg = await render(host, example, false);
      unbind = bindMindmap(svg, host)?.dispose;
      const width = svg.getBoundingClientRect().width;
      assert(width > host.clientWidth && width === svg.viewBox.baseVal.width, 'Natural width was scaled down');
      const root = svg.querySelector<SVGGElement>('[aria-label="城市漫游"]')!;
      root.dispatchEvent(new MouseEvent('click'));
      assert(svg.getBoundingClientRect().width < width, 'Natural width did not shrink on collapse');
      root.dispatchEvent(new MouseEvent('click'));
      assert(svg.getBoundingClientRect().width === width, 'Natural width did not recover on expand');
    } finally { unbind?.(); host.remove(); }
  });
  await test('Mind map preserves explicit shapes, colors, Markdown and layout selection', async () => {
    const host = document.createElement('div');
    output.append(host);
    try {
      const source = 'mindmap\n  root((Books))\n    fiction{{Fiction}}\n      Stories\n    Non-fiction\n      note["`**Travel** notes`"]\n      :::reading';
      const svg = await render(host, '---\nconfig:\n  themeVariables:\n    cScale1: "#eeddaa"\n---\n' + source);
      assert(svg.querySelector('.node > circle') && svg.querySelector('.node > polygon, .node > path'), 'Explicit shapes changed');
      const hexagon = svg.querySelector('.node.section-0 > .label-container')!;
      assert(getComputedStyle(hexagon).fill === 'rgb(238, 221, 170)', 'Source branch color lost');
      assert(svg.querySelector('tspan[font-weight="bold"]'), 'Markdown emphasis lost');
      const tagged = svg.querySelector<SVGElement>('.node.reading > .label-container');
      assert(tagged && !tagged.style.fill, 'Custom node class lost or overridden');
      const original = await render(host, '---\nconfig:\n  layout: dagre\n---\n' + source);
      assert(!original.querySelector('.mb-map') && original.querySelectorAll('.node').length === 5, 'Explicit Dagre choice was overridden');
    } finally { host.remove(); }
  });
}
