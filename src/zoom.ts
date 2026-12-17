import { setIcon } from 'obsidian';
import type { UiText } from './i18n';
import { clearMindmapButtons } from './mindmap';
import { zoomHosts, type PeleHost, type ZoomHandle } from './pele-bridge';

export function iconButton(parent: HTMLElement, cls: string, icon: string, label: string, click: (event: MouseEvent) => void): void {
  const button = parent.createEl('button', { cls, attr: { type: 'button', 'aria-label': label, title: label } });
  setIcon(button, icon);
  // Keep Live Preview and third-party pan gestures out of the toolbar.
  button.addEventListener('pointerdown', event => event.stopPropagation());
  button.addEventListener('click', event => {
    event.preventDefault();
    event.stopPropagation();
    click(event);
  });
}

/** Older Obsidian versions have no Pele. Pan the same viewport in SVG units. */
function localZoom(svg: SVGSVGElement, maxScale: number): ZoomHandle {
  const { width, height } = svg.viewBox.baseVal;
  let factor = 1, x = 0, y = 0;
  let drag: { id: number; x: number; y: number } | undefined;
  const cancel = new AbortController();
  const options = { signal: cancel.signal };
  const fit = () => svg.getBoundingClientRect().width / width || 1;
  function draw(): void {
    const w = width / factor, h = height / factor;
    x = Math.max(0, Math.min(width - w, x));
    y = Math.max(0, Math.min(height - h, y));
    svg.setAttribute('viewBox', `${x} ${y} ${w} ${h}`);
  }
  svg.addEventListener('pointerdown', event => {
    if (event.button !== 0 || factor === 1) return;
    svg.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, x: event.clientX, y: event.clientY };
  }, options);
  svg.addEventListener('pointermove', event => {
    if (drag?.id !== event.pointerId) return;
    x -= (event.clientX - drag.x) / (fit() * factor);
    y -= (event.clientY - drag.y) / (fit() * factor);
    drag.x = event.clientX;
    drag.y = event.clientY;
    draw();
  }, options);
  svg.addEventListener('lostpointercapture', () => { drag = undefined; }, options);
  return {
    get scale() { return fit() * factor; },
    get fit() { return fit(); },
    zoomBy(step) {
      const previous = factor;
      factor = Math.max(1, Math.min(maxScale / fit(), factor * step));
      x += width * (1 / previous - 1 / factor) / 2;
      y += height * (1 / previous - 1 / factor) / 2;
      draw();
    },
    reset() { factor = 1; draw(); },
    destroy() { cancel.abort(); },
  };
}

/** Use a separate viewport. Pele resets the origin to zero, while Mermaid
 * diagrams often have negative viewBox origins and document-scoped marker IDs. */
export function bindZoom(svg: SVGSVGElement, actions: HTMLElement, t: (label: UiText) => string): (() => void) | undefined {
  const host = zoomHosts.get(svg);
  if (host?.options === false || svg.closest('.canvas-wrapper, .print')) return;
  const doc = svg.ownerDocument;
  let close: (() => void) | undefined;
  iconButton(actions, 'mermaid-beauty-enlarge', 'maximize-2', t('Open zoom preview'), () => {
    const { width, height } = svg.viewBox.baseVal;
    if (close || !(width > 0 && height > 0)) return;
    const dialog = actions.createEl('dialog', { cls: 'mermaid-beauty-zoom', attr: { 'aria-label': t('Open zoom preview') } });
    doc.body.append(dialog);
    const bar = dialog.createDiv({ cls: 'mermaid-beauty-zoom-bar' });
    bar.createSpan({ text: t('Scroll to zoom, drag to pan') });
    const stage = dialog.createDiv({ cls: 'mermaid-beauty-zoom-stage' });
    const frame = stage.createDiv({ cls: 'mermaid-beauty-zoom-frame' });
    frame.style.setProperty('--diagram-ratio', String(width / height));
    frame.style.maxWidth = `${width * 2}px`;
    const holder = frame.createDiv();
    frame.attachShadow({ mode: 'open' }).append(holder);
    // Only the stage clips zoomed content. A wide SVG can use the free space
    // above and below its fitted bounds, and a tall SVG can use the sides.
    const viewport = holder.createSvg('svg', { attr: {
      width: String(width), height: String(height), viewBox: `0 0 ${width} ${height}`,
      style: 'display:block;width:100%;height:auto;overflow:visible;touch-action:none;user-select:none',
    } });
    const copy = svg.cloneNode(true) as SVGSVGElement;
    copy.setAttribute('width', String(width));
    copy.setAttribute('height', String(height));
    for (const property of ['max-width', 'min-width', 'width', 'height']) copy.style.removeProperty(property);
    if (copy.dataset.mermaidBeautyType === 'mindmap') {
      clearMindmapButtons(copy);
      for (const control of copy.querySelectorAll('.mb-toggle')) control.remove();
    }
    viewport.append(copy);
    const engine = host?.engine ?? (doc.defaultView as (Window & { pele?: PeleHost }) | null)?.pele;
    const maxScale = (typeof host?.options === 'object' && host.options.maxScale) || 8;
    let zoom: ZoomHandle | undefined;
    const dispose = (): void => {
      if (!close) return;
      close = undefined;
      if (host) host.handle = undefined;
      zoom?.destroy();
      dialog.remove();
    };
    close = () => { dialog.close(); dispose(); };
    dialog.addEventListener('close', dispose);
    dialog.addEventListener('click', event => { if (event.target === stage) close?.(); });
    iconButton(bar, 'mb-zoom-out', 'minus', t('Zoom out'), () => zoom?.zoomBy(0.8));
    iconButton(bar, 'mb-zoom-in', 'plus', t('Zoom in'), () => zoom?.zoomBy(1.25));
    iconButton(bar, 'mb-zoom-reset', 'rotate-ccw', t('Reset zoom'), () => zoom?.reset());
    iconButton(bar, 'mb-zoom-close', 'x', t('Close preview'), () => close?.());
    try {
      dialog.showModal();
      zoom = engine?.enableZoom?.(holder, { always: true, controls: false, maxScale }) ?? localZoom(viewport, maxScale);
      if (host) host.handle = zoom;
      stage.addEventListener('wheel', event => {
        if (event.defaultPrevented || !event.deltaY) return;
        event.preventDefault();
        zoom?.zoomBy(2 ** Math.max(-0.5, Math.min(0.5, -event.deltaY / 300)));
      }, { passive: false });
      dialog.addEventListener('keydown', event => {
        if (event.defaultPrevented || event.ctrlKey || event.metaKey || event.altKey) return;
        if (event.key === '0') zoom?.reset();
        else if (event.key === '+' || event.key === '=') zoom?.zoomBy(1.25);
        else if (event.key === '-') zoom?.zoomBy(0.8);
        else return;
        event.preventDefault();
      });
    } catch (error) {
      dispose();
      throw error;
    }
  });
  return () => close?.();
}
