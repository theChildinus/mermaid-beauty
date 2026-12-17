import { describe, expect, it } from 'vitest';
import { layoutMindmap, mindmapLevels } from '../src/mindmap-layout';

const box = (parent: number, width = 100, height = 40) => ({ parent, width, height });
const tree = [box(-1), box(0), box(1), box(1), box(0), box(4)];

describe('Mind map layout', () => {
  it('counts the root as level one and resets at sibling branches', () => {
    expect(mindmapLevels([-1, 0, 1, 2, 1, 0, 5])).toEqual([1, 2, 3, 4, 3, 2, 3]);
  });
  it('centers parents, aligns siblings and reserves room for the tallest subtree', () => {
    const { positions: p } = layoutMindmap(tree, 48);
    expect(p[1]!.x).toBe(p[4]!.x);
    expect(p[1]!.y).toBe((p[2]!.y + p[3]!.y) / 2);
    expect(p[5]!.y - p[3]!.y).toBeGreaterThan(40);
    expect(p[2]!.x - p[1]!.x).toBeGreaterThan(100);
  });

  it('removes whole folded subtrees from both the drawing and its bounds', () => {
    const expanded = layoutMindmap(tree, 48);
    const folded = layoutMindmap(tree, 48, Infinity, new Set([1]));
    expect(folded.positions[2]).toBeUndefined();
    expect(folded.positions[3]).toBeUndefined();
    expect(folded.positions[5]).toBeDefined();
    expect(folded.height).toBeLessThan(expanded.height);
    expect(layoutMindmap(tree, 48, Infinity, new Set([0]))).toMatchObject({ width: 100, height: 40 });
  });

  it('fits narrow panes by indenting children below their parents without scaling the text', () => {
    const { positions: p, width } = layoutMindmap(tree, 48, 195);
    expect(width).toBeLessThanOrEqual(195);
    for (let i = 1; i < tree.length; i++) {
      expect(p[i]!.x).toBeGreaterThan(p[tree[i]!.parent]!.x);
      expect(p[i]!.y - p[i - 1]!.y).toBeGreaterThan(40);
    }
  });
});
