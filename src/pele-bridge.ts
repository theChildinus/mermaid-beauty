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
}

let serial = 0;

/** Obsidian 1.15 mounts Markdown directly through Pele and reuses the handle on edits. */
export function attachPele(
  scope: { pele?: PeleHost },
  readSettings: () => BeautySettings,
  render: RenderFunction,
  onFallback: (error: unknown) => void,
  addControls: (container: HTMLElement) => (() => void) | undefined,
): () => void {
  const pele = scope.pele;
  if (typeof pele?.mount !== 'function') return () => {};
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
    let revision = 0;
    let destroyed = false;
    let settings = readSettings();
    let dark = container.ownerDocument.body.classList.contains('theme-dark');

    function clearBeauty(): void {
      removeControls?.();
      removeControls = undefined;
      result = undefined;
      container.classList.remove('mermaid-beauty-container');
    }

    function useNative(): void {
      clearBeauty();
      if (native) native.update(source, options);
      else native = mountNative(container, source, options);
    }

    async function draw(ticket: number): Promise<void> {
      try {
        const rendered = await render(`mermaid-beauty-${++serial}`, source, container);
        if (ticket !== revision) return;
        // BeautyRenderer returns Mermaid's strict, DOMPurify-sanitized SVG. Pele's
        // HTML sanitizer would strip the diagram's scoped styles and foreignObjects.
        const root = new DOMParser().parseFromString(rendered.svg, 'image/svg+xml').documentElement;
        if (root.localName !== 'svg' || root.namespaceURI !== 'http://www.w3.org/2000/svg') {
          throw new Error('Invalid Mermaid diagram.');
        }
        const svg = container.ownerDocument.importNode(root, true) as unknown as SVGSVGElement;
        const { width, height } = svg.viewBox.baseVal;
        clearBeauty();
        container.replaceChildren(svg);
        container.classList.add('mermaid-beauty-container');
        rendered.bindFunctions?.(container);
        removeControls = addControls(container);
        result = { svg: rendered.svg, mermaidType: rendered.diagramType, width, height };
        options?.onRender?.(result);
      } catch (error) {
        if (ticket !== revision) return;
        onFallback(error);
        useNative();
      }
    }

    function update(text: string, next = options): void {
      if (destroyed) return;
      source = text;
      options = next;
      revision++;
      if (!active) { useNative(); return; }
      settings = readSettings();
      dark = container.ownerDocument.body.classList.contains('theme-dark');
      if (!shouldEnhance(settings, diagramType(source))) { useNative(); return; }
      native?.destroy();
      native = undefined;
      void draw(revision);
    }

    const handle: MountedDiagram = {
      get source() { return source; },
      get result() { return native?.result ?? result; },
      get error() { return native?.error; },
      get zoom() { return native?.zoom; },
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
        revision++;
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
