import { describe, expect, it, vi } from 'vitest';
import { attachPele, type PeleHost } from '../src/pele-bridge';
import type { RenderFunction } from '../src/bridge';
import { loadSettings } from '../src/settings';

const source = 'flowchart LR; A-->B';
const options = { sanitize: vi.fn(), onRender: vi.fn() };

function setup() {
  const container = {
    matches: (selector: string) => selector === '.mermaid',
    ownerDocument: { body: { classList: { contains: () => false } } },
    classList: { remove: vi.fn() },
  } as unknown as HTMLElement;
  const native = { source, update: vi.fn(), refresh: vi.fn(), destroy: vi.fn() };
  const mount = vi.fn(() => native);
  const original: PeleHost = Object.freeze({ get mount() { return mount; } });
  const scope = { pele: original };
  const settings = loadSettings({ types: { sequence: { mode: 'native' } } });
  const render = vi.fn<RenderFunction>();
  const fallback = vi.fn();
  const detach = attachPele(scope, () => settings, render, fallback, () => undefined);
  return { container, native, mount, original, scope, render, fallback, detach };
}

describe('Obsidian 1.15 Pele bridge', () => {
  it('leaves older hosts and independent Pele clients untouched', () => {
    const legacy = {};
    attachPele(legacy, () => loadSettings({}), vi.fn(), vi.fn(), vi.fn())();
    expect(legacy).not.toHaveProperty('pele');
    const { container, native, scope, render, detach, original } = setup();
    expect(scope.pele.mount(container, source)).toBe(native);
    expect(render).not.toHaveBeenCalled();
    detach();
    expect(scope.pele).toBe(original);
  });

  it('switches renderers on edit and ignores a late failure after a native opt-out', async () => {
    const { scope, container, native, render, mount, fallback, detach } = setup();
    let fail!: (error: Error) => void;
    render.mockImplementationOnce(() => new Promise((_, reject) => { fail = reject; }));
    const handle = scope.pele.mount(container, 'sequenceDiagram', options);
    expect(mount).toHaveBeenCalledWith(container, 'sequenceDiagram', options);
    handle.refresh();
    expect(native.refresh).toHaveBeenCalledOnce();
    handle.update(source);
    expect(native.destroy).toHaveBeenCalledOnce();
    expect(render).toHaveBeenCalledWith(expect.any(String), source, container);
    handle.update('sequenceDiagram');
    fail(new Error('stale'));
    await Promise.resolve();
    expect(handle.source).toBe('sequenceDiagram');
    expect(fallback).not.toHaveBeenCalled();
    expect(mount).toHaveBeenCalledTimes(2);
    detach();
  });

  it('falls back to the original mount with the current source and host options', async () => {
    const { scope, container, native, render, mount, fallback, detach } = setup();
    const error = new Error('invalid diagram');
    render.mockRejectedValueOnce(error);
    const handle = scope.pele.mount(container, source, options);
    await vi.waitFor(() => expect(fallback).toHaveBeenCalledWith(error));
    expect(mount).toHaveBeenCalledWith(container, source, options);
    handle.update('sequenceDiagram');
    expect(native.update).toHaveBeenCalledWith('sequenceDiagram', options);
    handle.destroy();
    detach();
    expect(native.destroy).toHaveBeenCalledOnce();
    expect(native.refresh).not.toHaveBeenCalled();
  });

  it('invalidates in-flight draws on remount and unload while keeping later wrappers', async () => {
    const { scope, container, render, mount, fallback, detach, native } = setup();
    render.mockResolvedValue({ svg: '<svg/>', diagramType: 'flowchart' });
    const old = scope.pele.mount(container, source, options);
    const current = scope.pele.mount(container, 'graph TD; B-->A', options);
    old.update('sequenceDiagram');
    const later = vi.fn(scope.pele.mount);
    scope.pele.mount = later;
    detach();
    await Promise.resolve();
    expect(scope.pele.mount).toBe(later);
    expect(fallback).not.toHaveBeenCalled();
    expect(mount).toHaveBeenCalledExactlyOnceWith(container, current.source, options);
    current.update(source);
    expect(native.update).toHaveBeenCalledWith(source, options);
    expect(scope.pele.mount(container, source, options)).toBe(native);
    expect(render).toHaveBeenCalledTimes(2);
  });
});
