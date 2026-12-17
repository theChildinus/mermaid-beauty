import { describe, expect, it } from 'vitest';
import { contrastRatio, paletteColors } from '../src/colors';
import { DEFAULT_SETTINGS, loadSettings, MULTICOLOR_PALETTES, PALETTES } from '../src/settings';
import { themeConfig } from '../src/theme';

describe('specialized diagram roles', () => {
  for (const dark of [false, true]) {
    it(`keeps points, labels and time bands readable on every ${dark ? 'dark' : 'light'} palette`, () => {
      const presets = [
        ...Object.keys(MULTICOLOR_PALETTES).map(multiPalette => ({ colorStyle: 'multi', multiPalette })),
        ...Object.keys(PALETTES).map(palette => ({ colorStyle: 'single', palette })),
      ];
      for (const preset of presets) {
        const { defaults } = loadSettings({ defaults: preset });
        const quadrant = themeConfig(defaults, 'quadrant', dark).themeVariables;
        const timeline = themeConfig(defaults, 'timeline', dark).themeVariables;
        for (let i = 1; i <= 4; i++) {
          const fill = quadrant[`quadrant${i}Fill`];
          expect(contrastRatio(quadrant.quadrantPointFill, fill)).toBeGreaterThanOrEqual(3);
          expect(contrastRatio(quadrant[`quadrant${i}TextFill`], fill)).toBeGreaterThanOrEqual(4.5);
        }
        for (let i = 0; i < 12; i++) {
          expect(contrastRatio(timeline[`cScaleLabel${i}`], timeline[`cScale${i}`])).toBeGreaterThanOrEqual(4.5);
        }
      }
    });

    it('uses the same series for participants and charts, with canvas-colored pie separators', () => {
      const { defaults } = DEFAULT_SETTINGS;
      const pie = themeConfig(defaults, 'pie', dark).themeVariables;
      const journey = themeConfig(defaults, 'journey', dark);
      expect(journey.journey?.actorColours?.slice(0, 3)).toEqual([pie.pie1, pie.pie2, pie.pie3]);
      expect(pie.pieStrokeColor).toBe(pie.background);
      expect(pie.pieOuterStrokeColor).toBe(pie.background);
      expect(pie.pieStrokeWidth).toBe('2px');
      const gantt = themeConfig(defaults, 'gantt', dark).themeVariables;
      expect(new Set([gantt.taskBkgColor, gantt.doneTaskBkgColor, gantt.activeTaskBkgColor, gantt.critBkgColor]).size).toBe(4);
      expect(gantt.activeTaskBkgColor).toBe(paletteColors(defaults, dark).accent);
    });
  }

  it('lets explicitly configured diagram options and individual colors win', () => {
    const extra = {
      themeVariables: { quadrantPointFill: '#fedcba', pieOuterStrokeColor: '#cc0022', pieStrokeWidth: '4px',
        radar: { axisLabelFontSize: 19 }, fillType0: '#ff00ff', critBorderColor: '#123456' },
      sequence: { actorFontWeight: 400 }, gantt: { barHeight: 35 }, journey: { actorColours: ['#fefefe'] },
    };
    const { defaults } = DEFAULT_SETTINGS;
    for (const type of ['sequence', 'gantt', 'journey', 'quadrant', 'radar', 'pie'] as const) {
      expect(themeConfig(defaults, type, false, extra)).toMatchObject(extra);
    }
  });
});
