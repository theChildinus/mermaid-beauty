import type { Mermaid, MermaidConfig, RenderResult } from 'mermaid';
import { styleChartSeries } from './chart-theme';
import { diagramType, isRecord, parseCustomConfig, resolveAppearance, resolveTypeSettings, type BeautySettings } from './settings';
import { mergeConfig, themeConfig } from './theme';
import { styleZenUml } from './zenuml-style';
import { styleConnectorWidth } from './line-width';
import { flowchartLayout } from './flowchart-layout';
import { mindmapLayout, styleMindmap } from './mindmap';
import { softenOrthogonalPath } from './rounded-path';
import { styleFilledLabels } from './filled-labels';
import { minimumScale, naturalSvgWidth } from './svg-size';

/** Each render owns the configuration until its SVG is complete. */
export class BeautyRenderer {
  private engine?: Promise<Mermaid>;
  private pending: Promise<unknown> = Promise.resolve();
  private inFlight = new Map<string, { container?: HTMLElement; task: Promise<RenderResult> }>();
  private disposed = false;

  constructor(private readonly createHost: () => HTMLDivElement, private readonly createStyle: () => SVGStyleElement) {}

  render(id: string, source: string, settings: BeautySettings, container?: HTMLElement, signal?: AbortSignal): Promise<RenderResult> {
    // Legacy render() callers own their result and its ID. Only share exact matches.
    // Pele merges edits per mount and has an independent cancellation lifetime.
    const doc = container?.ownerDocument ?? document;
    const type = diagramType(source);
    const appearance = resolveAppearance(settings, type);
    const options = resolveTypeSettings(settings, type).config ?? '';
    const key = signal ? undefined : JSON.stringify([id, source, appearance, options, container?.clientWidth, doc.body.classList.contains('theme-dark')]);
    const existing = key && this.inFlight.get(key);
    if (!this.disposed && existing && existing.container === container) return existing.task;
    const task = this.pending.then(async () => {
      signal?.throwIfAborted();
      if (this.disposed) throw new Error('Mermaid Beauty has been unloaded.');
      this.engine ??= import('mermaid').then(async module => {
        const { default: zenuml } = await import('@mermaid-js/mermaid-zenuml');
        await module.default.registerExternalDiagrams([zenuml]);
        module.default.registerLayoutLoaders([flowchartLayout, mindmapLayout]);
        return module.default;
      });
      const engine = await this.engine;
      signal?.throwIfAborted();
      if (this.disposed) throw new Error('Mermaid Beauty has been unloaded.');
      let extra = parseCustomConfig(options);
      const dark = doc.body.classList.contains('theme-dark');
      // Mermaid measures text in the main document, even for a pop-out window.
      // The host supplies its DOM factory; standalone previews use browser APIs.
      const host = this.createHost();
      host.className = 'mermaid-beauty-measure';
      host.style.width = `${Math.max(320, container?.clientWidth ?? 800)}px`;
      document.body.appendChild(host);
      try {
        await document.fonts.ready;
        signal?.throwIfAborted();
        if (this.disposed) throw new Error('Mermaid Beauty has been unloaded.');
        let config = themeConfig(appearance, type, dark, extra);
        let sourceConfig: MermaidConfig = {};
        engine.initialize(config);
        if (/^\s*(?:---|%%\{)/m.test(source)) {
          const parsedSource = await engine.parse(source);
          if (parsedSource) sourceConfig = parsedSource.config;
          if (parsedSource && parsedSource.config.themeVariables) {
            // Initialize again so Mermaid recalculates derived colors (such as mainBkg).
            // Only validated color options enter initialize; security settings stay fixed.
            const variables: unknown = parsedSource.config.themeVariables;
            const overrides = parseCustomConfig(JSON.stringify({ themeVariables: variables }));
            extra = mergeConfig(extra, overrides);
            config = themeConfig(appearance, type, dark, extra);
            engine.initialize(config);
          }
        }
        signal?.throwIfAborted();
        const result = await engine.render(id, source, host);
        signal?.throwIfAborted();
        if (this.disposed) throw new Error('Mermaid Beauty has been unloaded.');
        const parsed = new DOMParser().parseFromString(result.svg, 'image/svg+xml');
        const svg = parsed.documentElement;
        if (svg.localName !== 'svg' || parsed.querySelector('parsererror')) throw new Error('Mermaid returned invalid SVG.');
        if (type === 'zenuml') styleZenUml(svg, config, appearance);
        styleConnectorWidth(svg, type, appearance.lineWidth, this.createStyle);
        // Most Mermaid renderers leave the canvas transparent. Honor the selected
        // background as well as chart renderers that draw their own background.
        const variables: unknown = config.themeVariables;
        if (isRecord(variables) && typeof variables.background === 'string') {
          (svg as unknown as SVGSVGElement).style.backgroundColor = variables.background;
        }
        if (type === 'mindmap') styleMindmap(svg as unknown as SVGSVGElement, appearance, dark, extra);
        if (type === 'journey' || type === 'sankey') styleChartSeries(svg, type, config, sourceConfig);
        styleFilledLabels(svg, type, { ...config, pie: { ...config.pie, ...sourceConfig.pie } }, extra, host);
        if (type === 'flowchart') {
          for (const path of svg.querySelectorAll('path.flowchart-link[data-look="classic"]')) {
            path.setAttribute('d', softenOrthogonalPath(path.getAttribute('d') ?? '', appearance.fontSize * 0.8));
          }
          // Open chevrons keep the same meaning and attachment point as filled arrows.
          for (const marker of svg.querySelectorAll('marker[id*="-point"]')) {
            // Mermaid appends a normalized stroke color to linkStyle markers.
            const match = /-point(Start|End)(?:-margin)?(?:_\w+)?$/.exec(marker.id);
            const arrow = marker.querySelector('path');
            if (!arrow || !match) continue;
            const end = match[1] === 'End';
            const color = arrow.getAttribute('stroke');
            if (color) arrow.style.stroke = color;
            arrow.setAttribute('d', end ? 'M2 1L8 5L2 9' : 'M8 1L2 5L8 9');
            arrow.setAttribute('style', `${arrow.getAttribute('style') ?? ''};fill:none;stroke-width:1.3;stroke-linecap:round;stroke-linejoin:round;stroke-dasharray:none`);
          }
        }
        svg.classList.add('mermaid-beauty-diagram');
        svg.setAttribute('data-mermaid-beauty-type', type);
        svg.setAttribute('data-mermaid-beauty-fit', String(appearance.fitWidth));
        // Mermaid's info renderer has fixed dimensions but omits its viewBox.
        if (type === 'info' && !svg.hasAttribute('viewBox')) svg.setAttribute('viewBox', '0 0 400 100');
        // Zoom measures its detached clone from viewBox, then scales a
        // shrink-to-fit wrapper. All renderers need that same viewport in the
        // modal, including those with percentage or font-scaled dimensions.
        // Custom properties survive cloning without resizing the inline SVG.
        const bounds = svg.getAttribute('viewBox')?.trim().split(/[\s,]+/).map(Number);
        if (bounds?.length === 4 && bounds.every(Number.isFinite) && bounds[2]! > 0 && bounds[3]! > 0) {
          const style = (svg as unknown as SVGSVGElement).style;
          style.setProperty('--mermaid-beauty-width', `${bounds[2]}px`);
          style.setProperty('--mermaid-beauty-height', `${bounds[3]}px`);
          const scale = type === 'zenuml' ? appearance.fontSize / 16 : 1;
          const naturalWidth = naturalSvgWidth(style.maxWidth, bounds[2]! * scale);
          if (naturalWidth) style.setProperty('--mermaid-beauty-natural-width', naturalWidth);
          if (appearance.fitWidth && appearance.smartFit !== false) {
            style.setProperty('--mermaid-beauty-min-scale', String(minimumScale(appearance.fontSize)));
          }
        }
        if (!appearance.fitWidth) {
          (svg as unknown as SVGSVGElement).style.removeProperty('max-width');
          if (bounds?.length === 4 && bounds[2]! > 0 && bounds[3]! > 0) {
            const scale = type === 'zenuml' ? appearance.fontSize / 16 : 1;
            svg.setAttribute('width', String(bounds[2]! * scale));
            svg.setAttribute('height', String(bounds[3]! * scale));
          }
        }
        for (const rect of svg.querySelectorAll('.edgeLabel rect')) {
          if (rect.hasAttribute('data-beauty-measured')) continue;
          const width = Number(rect.getAttribute('width'));
          const height = Number(rect.getAttribute('height'));
          if (!(width > 0 && height > 0)) continue;
          const paddingX = appearance.colorStyle === 'multi' ? 4 : 8;
          const paddingY = appearance.colorStyle === 'multi' ? 2 : 4;
          rect.setAttribute('x', String(Number(rect.getAttribute('x')) - paddingX));
          rect.setAttribute('y', String(Number(rect.getAttribute('y')) - paddingY));
          rect.setAttribute('width', String(width + paddingX * 2));
          rect.setAttribute('height', String(height + paddingY * 2));
        }
        svg.setAttribute('role', 'img');
        if (!svg.getAttribute('aria-label') && !svg.getAttribute('aria-labelledby')) {
          svg.setAttribute('aria-label', `Mermaid ${type} diagram`);
        }
        return { ...result, svg: new XMLSerializer().serializeToString(svg) };
      } finally {
        host.remove();
      }
    });
    if (key) this.inFlight.set(key, { container, task });
    const release = (): void => {
      if (key && this.inFlight.get(key)?.task === task) this.inFlight.delete(key);
    };
    this.pending = task.then(release, release);
    return task;
  }

  dispose(): void { this.disposed = true; this.inFlight.clear(); }
}
