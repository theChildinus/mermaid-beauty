import { describe, expect, it } from 'vitest';
import { DEFAULT_SETTINGS, DIAGRAM_TYPES, diagramType, hasRenderingChanges, loadSettings, parseCustomConfig, resolveAppearance, resolveTypeSettings, shouldEnhance } from '../src/settings';
import { themeConfig } from '../src/theme';

describe('rendering choices', () => {
  it('enhances every known and future type by default', () => {
    for (const type of Object.keys(DIAGRAM_TYPES) as (keyof typeof DIAGRAM_TYPES)[]) expect(shouldEnhance(DEFAULT_SETTINGS, type)).toBe(true);
    expect(diagramType('futureDiagram\nA')).toBe('other');
  });
  it('recognizes declarations behind frontmatter, directives, and comments', () => {
    expect(diagramType('\uFEFF---\nconfig:\n  theme: dark\n---\n%%{init: {}}%%\n%% note\nsequenceDiagram\nA->>B: hi')).toBe('sequence');
    expect(diagramType('graph LR; A-->B')).toBe('flowchart');
    expect(diagramType('stateDiagram-v2\n[*] --> Ready')).toBe('state');
    expect(diagramType('C4Container\nContainer(a,"A")')).toBe('c4');
  });
  it('keeps a native opt-out local to one type', () => {
    const settings = loadSettings({ types: { sequence: { mode: 'native' } } });
    expect(shouldEnhance(settings, 'sequence')).toBe(false);
    expect(shouldEnhance(settings, 'flowchart')).toBe(true);
    settings.enabled = false;
    expect(shouldEnhance(settings, 'flowchart')).toBe(false);
  });
  it('bounds persisted values and inherits missing per-type settings', () => {
    const settings = loadSettings({ defaults: { fontSize: 1000, radius: 8 }, types: { sequence: { fontSize: 18, palette: 'sky' } } });
    expect(settings.defaults.fontSize).toBe(15);
    expect(resolveAppearance(settings, 'sequence')).toMatchObject({ fontSize: 18, radius: 8, palette: 'sky' });
  });
  it('preserves natural sizing and supports independent smart and full fit choices', () => {
    const settings = loadSettings({ defaults: { fitWidth: false }, types: {
      flowchart: { fitWidth: true, smartFit: true }, class: { fitWidth: true, smartFit: false },
    } });
    expect(resolveAppearance(settings, 'sequence').fitWidth).toBe(false);
    expect(resolveAppearance(settings, 'flowchart')).toMatchObject({ fitWidth: true, smartFit: true });
    expect(resolveAppearance(loadSettings(JSON.parse(JSON.stringify(settings))), 'class')).toMatchObject({ fitWidth: true, smartFit: false });
    expect(loadSettings({ defaults: { fitWidth: true } }).defaults.smartFit).toBe(true);
  });
  it('keeps the mind map tree independent of graph layout preferences', () => {
    for (const type of ['sequence', 'gantt'] as const) expect(themeConfig(DEFAULT_SETTINGS.defaults, type, false).layout).toBeUndefined();
    expect(themeConfig({ ...DEFAULT_SETTINGS.defaults, layout: 'dagre' }, 'mindmap', false).layout).toBe('beauty-mindmap');
    expect(themeConfig(DEFAULT_SETTINGS.defaults, 'flowchart', false).layout).toBe('beauty-flowchart');
  });
  it('keeps saved overrides dormant while inheriting and restores them after reloading', () => {
    const settings = loadSettings({ defaults: { fontSize: 15, palette: 'mint' }, types: {
      flowchart: { mode: 'beauty', fontSize: 22, palette: 'sky', config: '{"flowchart":{"wrappingWidth":250}}' },
    } });
    const saved = { ...settings.types.flowchart };
    settings.types.flowchart!.mode = 'inherit';
    const reloaded = loadSettings(JSON.parse(JSON.stringify(settings)));
    expect(resolveAppearance(reloaded, 'flowchart')).toMatchObject({ fontSize: 15, palette: 'mint' });
    expect(resolveTypeSettings(reloaded, 'flowchart').config).toBeUndefined();
    expect(reloaded.types.flowchart).toEqual({ ...saved, mode: 'inherit' });
    reloaded.types.flowchart!.mode = 'beauty';
    expect(resolveAppearance(reloaded, 'flowchart')).toMatchObject({ fontSize: 22, palette: 'sky' });
    expect(resolveTypeSettings(reloaded, 'flowchart').config).toBe(saved.config);
  });
  it('redraws for effective rendering changes while ignoring language and dormant settings', () => {
    const before = loadSettings({ types: { flowchart: { mode: 'inherit', fontSize: 22, config: '{invalid' } } });
    expect(hasRenderingChanges(before, { ...before, language: 'zh' })).toBe(false);
    const dormant = loadSettings({ ...before, types: { flowchart: { ...before.types.flowchart, fontSize: 24 } } });
    expect(hasRenderingChanges(before, dormant)).toBe(false);
    const active = loadSettings({ ...dormant, types: { flowchart: { ...dormant.types.flowchart, mode: 'beauty' } } });
    expect(hasRenderingChanges(dormant, active)).toBe(true);
    expect(hasRenderingChanges(before, loadSettings({ ...before, defaults: { ...before.defaults, lineWidth: 3 } }))).toBe(true);
    expect(hasRenderingChanges(before, loadSettings({ ...before, types: { flowchart: { mode: 'native' } } }))).toBe(true);
    expect(hasRenderingChanges({ ...before, enabled: false }, { ...active, enabled: false })).toBe(false);
    expect(hasRenderingChanges(before, { ...before, enabled: false })).toBe(true);
  });
});

describe('custom rendering options', () => {
  it('accepts appearance and diagram options', () => {
    const extra = parseCustomConfig('{"themeVariables":{"primaryColor":"#abcdef"},"sequence":{"actorMargin":90}}');
    const result = themeConfig(DEFAULT_SETTINGS.defaults, 'sequence', false, extra);
    expect(result.themeVariables.primaryColor).toBe('#abcdef');
    expect(result.sequence?.actorMargin).toBe(90);
    expect(result.sequence?.messageMargin).toBe(32);
    expect(result.securityLevel).toBe('strict');
  });
  it.each(['[]', '{"securityLevel":"loose"}', '{"themeVariables":{"__proto__":{}}}', '{"themeVariables":{"fontFamily":"url(https://example.com/font)"}}'])('rejects unsafe or invalid options: %s', value => {
    expect(() => parseCustomConfig(value)).toThrow();
  });
});

describe('custom palettes', () => {
  it('loads old presets without changing their colors', () => {
    const settings = loadSettings({ defaults: { palette: 'sky' } });
    expect(themeConfig(settings.defaults, 'flowchart', false).themeVariables.primaryColor).toBe('#e1effc');
    expect(themeConfig(settings.defaults, 'flowchart', true).themeVariables.primaryColor).toBe('#233b53');
  });
  it('persists valid light and dark colors and rejects unsafe values', () => {
    const settings = loadSettings({ defaults: { colors: {
      light: { surface: ' #ABC ', text: '#123456', line: 'red;stroke:url(x)', border: null, unknown: '#ffffff' },
      dark: { surface: '#aabbcc', accent: 'url(https://example.com)' },
    } } });
    expect(settings.defaults.colors).toEqual({ light: { surface: '#aabbcc', text: '#123456' }, dark: { surface: '#aabbcc' } });
    expect(loadSettings(JSON.parse(JSON.stringify(settings)))).toEqual(settings);
  });
  it('inherits colors per mode and per role without leaking type overrides', () => {
    const settings = loadSettings({ defaults: { colors: { light: { surface: '#abcdef', text: '#112233' }, dark: { line: '#ddeeff' } } },
      types: { sequence: { mode: 'beauty', colors: { light: { surface: '#fedcba' } } } } });
    const sequence = resolveAppearance(settings, 'sequence');
    expect(themeConfig(sequence, 'sequence', false).themeVariables).toMatchObject({ actorBkg: '#fedcba', actorTextColor: '#112233' });
    expect(themeConfig(sequence, 'sequence', true).themeVariables.actorLineColor).toBe('#ddeeff');
    expect(themeConfig(resolveAppearance(settings, 'flowchart'), 'flowchart', false).themeVariables.primaryColor).toBe('#abcdef');
    settings.defaults.colors!.light!.text = '#445566';
    expect(themeConfig(resolveAppearance(settings, 'sequence'), 'sequence', false).themeVariables.actorTextColor).toBe('#445566');
  });
  it('uses a selected per-type preset instead of global custom colors', () => {
    const settings = loadSettings({ defaults: { colors: { light: { surface: '#abcdef' } } }, types: { sequence: { palette: 'rose' } } });
    expect(themeConfig(resolveAppearance(settings, 'sequence'), 'sequence', false).themeVariables.actorBkg).toBe('#f8e5ed');
  });
  it('switches to a preset and restores saved custom colors after a reload', () => {
    const settings = loadSettings({ defaults: { palette: 'sky', useCustomColors: false,
      colors: { light: { surface: '#abcdef' }, dark: { surface: '#123456' } } } });
    const reloaded = loadSettings(JSON.parse(JSON.stringify(settings)));
    expect(themeConfig(reloaded.defaults, 'flowchart', false).themeVariables.primaryColor).toBe('#e1effc');
    expect(themeConfig(reloaded.defaults, 'flowchart', true).themeVariables.primaryColor).toBe('#233b53');
    reloaded.defaults.useCustomColors = true;
    expect(themeConfig(reloaded.defaults, 'flowchart', false).themeVariables.primaryColor).toBe('#abcdef');
    expect(themeConfig(reloaded.defaults, 'flowchart', true).themeVariables.primaryColor).toBe('#123456');
  });
  it('keeps inactive global custom colors out of inherited and per-type palettes', () => {
    const settings = loadSettings({ defaults: { palette: 'sky', useCustomColors: false,
      colors: { light: { surface: '#abcdef', text: '#112233' } } },
    types: { sequence: { colors: { light: { surface: '#fedcba' } } } } });
    expect(themeConfig(resolveAppearance(settings, 'flowchart'), 'flowchart', false).themeVariables.primaryColor).toBe('#e1effc');
    expect(themeConfig(resolveAppearance(settings, 'sequence'), 'sequence', false).themeVariables)
      .toMatchObject({ actorBkg: '#fedcba', actorTextColor: '#225c95' });
    settings.defaults.useCustomColors = true;
    expect(themeConfig(resolveAppearance(settings, 'sequence'), 'sequence', false).themeVariables.actorTextColor).toBe('#112233');
  });
  it('keeps per-type preset selection and saved custom colors separate from global colors', () => {
    const settings = loadSettings({ defaults: { colors: { light: { surface: '#abcdef' } } },
      types: { sequence: { palette: 'rose', useCustomColors: false, colors: { light: { surface: '#fedcba' } } } } });
    expect(themeConfig(resolveAppearance(settings, 'sequence'), 'sequence', false).themeVariables.actorBkg).toBe('#f8e5ed');
    settings.types.sequence!.useCustomColors = true;
    expect(themeConfig(resolveAppearance(settings, 'sequence'), 'sequence', false).themeVariables.actorBkg).toBe('#fedcba');
    expect(themeConfig(resolveAppearance(settings, 'flowchart'), 'flowchart', false).themeVariables.primaryColor).toBe('#abcdef');
  });
  it('ignores invalid saved custom-color switches without disabling legacy colors', () => {
    const settings = loadSettings({ defaults: { useCustomColors: 'false', colors: { light: { surface: '#abcdef' } } } });
    expect(settings.defaults.useCustomColors).toBeUndefined();
    expect(themeConfig(settings.defaults, 'flowchart', false).themeVariables.primaryColor).toBe('#abcdef');
  });
  it('lets advanced Mermaid options override palette colors', () => {
    const settings = loadSettings({ defaults: { colors: { light: { surface: '#abcdef' } } } });
    expect(themeConfig(settings.defaults, 'sequence', false, { themeVariables: { actorBkg: '#fedcba' } }).themeVariables.actorBkg).toBe('#fedcba');
  });
});
