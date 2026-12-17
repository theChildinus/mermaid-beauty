import type { RenderFunction } from './bridge';
import { diagramType, shouldEnhance, type BeautySettings } from './settings';

interface PeleResult {
  svg: string;
  mermaidType: string;
  width: number;
  height: number;
}

interface MountOptions {
  sanitize?: (svg: string) => DocumentFragment;
  onRender?: (result: PeleResult) => void;
  zoom?: boolean | 'auto' | { maxScale?: number; controls?: boolean };
}

export interface ZoomHandle {
  readonly scale: number;
  readonly fit: number;
  zoomBy(factor: number): void;
  reset(): void;
  destroy(): void;
}

export interface MountedDiagram {
  readonly source: string;
  readonly result?: PeleResult;
  readonly error?: unknown;
  readonly zoom?: unknown;
  update(source: string, options?: MountOptions): void;
  refresh(): void;
  destroy(): void;
}

export interface PeleHost {
  mount(container: HTMLElement, source: string, options?: MountOptions): MountedDiagram;
  enableZoom?(container: HTMLElement, options: { always: boolean; controls: boolean; maxScale?: number }): ZoomHandle;
}

// Reading view can add its controls after Pele's mount callback has returned.
export const zoomHosts = new WeakMap<SVGSVGElement, {
  engine: PeleHost; options: MountOptions['zoom']; handle?: ZoomHandle;
}>();

let serial = 0;

/** Obsidian 1.15 mounts Markdown directly through Pele and reuses the handle on edits. */
export function attachPele(
  scope: { pele?: PeleHost },
  readSettings: () => BeautySettings,
  render: RenderFunction,
  onFallback: (error: unknown) => void,
  addControls: (container: HTMLElement) => (() => void) | undefined,
): () => void {
  if (typeof scope.pele?.mount !== 'function') return () => {};
  const pele = scope.pele;
  const mountNative = pele.mount.bind(pele);
  const mounts = new WeakMap<HTMLElement, MountedDiagram>();
  // Obsidian can drop entire sections without calling destroy().
  const handles = new Set<WeakRef<MountedDiagram>>();
  const collected = new FinalizationRegistry<WeakRef<MountedDiagram>>(ref => handles.delete(ref));
  let active = true;

  const mount: PeleHost['mount'] = (container, source, options) => {
    mounts.get(container)?.destroy();
    // Leave independent Pele consumers alone. Obsidian supplies its own sanitizer.
    if (!active || !options?.sanitize || !container.matches('.mermaid')) {
      return mountNative(container, source, options);
    }
    let native: MountedDiagram | undefined;
    let result: PeleResult | undefined;
    let removeControls: (() => void) | undefined;
    let current: SVGSVGElement | undefined;
    let queued = false;
    let running: AbortController | undefined;
    let destroyed = false;
    let settings = readSettings();
    let dark = container.ownerDocument.body.classList.contains('theme-dark');
    let width = container.clientWidth;

    function clearBeauty(): void {
      removeControls?.();
      removeControls = undefined;
      if (current) zoomHosts.delete(current);
      current = undefined;
      result = undefined;
      container.classList.remove('mermaid-beauty-container');
    }

    function useNative(): void {
      clearBeauty();
      if (native) native.update(source, options);
      else native = mountNative(container, source, options);
    }

    async function draw(signal: AbortSignal): Promise<void> {
      try {
        const rendered = await render(`mermaid-beauty-${++serial}`, source, container, signal);
        if (signal.aborted) return;
        // BeautyRenderer returns Mermaid's strict, DOMPurify-sanitized SVG. Pele's
        // HTML sanitizer would strip the diagram's scoped styles and foreignObjects.
        const root = new DOMParser().parseFromString(rendered.svg, 'image/svg+xml').documentElement;
        if (root.localName !== 'svg' || root.namespaceURI !== 'http://www.w3.org/2000/svg') {
          throw new Error('Invalid Mermaid diagram.');
        }
        const svg = container.ownerDocument.importNode(root, true) as unknown as SVGSVGElement;
        const { width, height } = svg.viewBox.baseVal;
        clearBeauty();
        current = svg;
        zoomHosts.set(svg, { engine: pele, options: options?.zoom });
        container.replaceChildren(svg);
        container.classList.add('mermaid-beauty-container');
        rendered.bindFunctions?.(container);
        removeControls = addControls(container);
        result = { svg: rendered.svg, mermaidType: rendered.diagramType, width, height };
        options?.onRender?.(result);
      } catch (error) {
        if (signal.aborted) return;
        onFallback(error);
        useNative();
      } finally {
        running = undefined;
        if (queued) scheduleDraw();
      }
    }

    function scheduleDraw(): void {
      // One in progress and one pending per mount. Read the latest source on start.
      queued = true;
      queueMicrotask(() => {
        if (!queued || running) return;
        queued = false;
        if (!active || destroyed || native) return;
        running = new AbortController();
        void draw(running.signal);
      });
    }

    function update(text: string, next = options): void {
      if (destroyed) return;
      const nextSettings = readSettings();
      const nextDark = container.ownerDocument.body.classList.contains('theme-dark');
      const same = source === text && settings === nextSettings && dark === nextDark &&
        width === container.clientWidth && options?.zoom === next?.zoom;
      source = text;
      options = next;
      settings = nextSettings;
      dark = nextDark;
      width = container.clientWidth;
      const enhance = active && shouldEnhance(settings, diagramType(source));
      if (enhance && same && (running || queued)) return;
      running?.abort();
      if (!enhance) { queued = false; useNative(); return; }
      native?.destroy();
      native = undefined;
      if (running) queued = true;
      else if (!queued) scheduleDraw();
    }

    const handle: MountedDiagram = {
      get source() { return source; },
      get result() { return native?.result ?? result; },
      get error() { return native?.error; },
      get zoom() { return native?.zoom ?? (current && zoomHosts.get(current)?.handle); },
      update,
      refresh() {
        if (destroyed) return;
        if (!active && !native) { update(source); return; }
        if (active && (settings !== readSettings() || dark !== container.ownerDocument.body.classList.contains('theme-dark'))) {
          update(source);
        } else native?.refresh();
      },
      destroy() {
        if (destroyed) return;
        destroyed = true;
        running?.abort();
        native?.destroy();
        clearBeauty();
        mounts.delete(container);
        handles.delete(ref);
        collected.unregister(ref);
      },
    };
    const ref = new WeakRef(handle);
    handles.add(ref);
    collected.register(handle, ref, ref);
    mounts.set(container, handle);
    update(source);
    return handle;
  };

  // The bundled Pele module exposes mount through a non-configurable getter.
  const wrapped = { ...pele, mount };
  scope.pele = wrapped;
  return () => {
    if (!active) return;
    active = false;
    if (scope.pele === wrapped && wrapped.mount === mount) scope.pele = pele;
    for (const ref of handles) ref.deref()?.refresh();
    handles.clear();
  };
}
