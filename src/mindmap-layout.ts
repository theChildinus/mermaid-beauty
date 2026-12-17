export interface MindmapBox { parent: number; width: number; height: number; }
interface Position { x: number; y: number; path?: string; }

/** Level one is the root. All descendants stay closed when a cut branch reopens. */
export function mindmapLevels(parents: number[]): number[] {
  const levels: number[] = [];
  for (const parent of parents) levels.push(parent < 0 ? 1 : levels[parent]! + 1);
  return levels;
}

/** Mermaid emits parents before children. Keep the same columns when a branch closes. */
export function layoutMindmap(boxes: MindmapBox[], spacing: number, available = Infinity, closed = new Set<number>()):
  { positions: (Position | undefined)[]; width: number; height: number } {
  const columns: number[] = [];
  const rows = boxes.map(() => ({ depth: 0, children: [] as number[], height: 0, top: 0, visible: true }));
  for (const [i, box] of boxes.entries()) {
    const row = rows[i]!;
    if (i) {
      const parent = rows[box.parent]!;
      row.depth = parent.depth + 1;
      row.visible = parent.visible && !closed.has(box.parent);
      if (row.visible) parent.children.push(i);
    }
    columns[row.depth] = Math.max(columns[row.depth] ?? 0, box.width);
  }
  // Move the root above the branches first, then indent deeper levels as needed.
  const indent = Math.min(30, Math.max(20, spacing * 0.55));
  const gap = (depth: number): number => Math.max(28, spacing * (depth ? 0.85 : 1.3));
  let span = columns.reduce((sum, width, depth) => sum + width + (depth ? gap(depth - 1) : 0), 0);
  let stacked = 0;
  while (span > available && stacked < columns.length - 1) {
    span -= columns[stacked]! + gap(stacked) - indent;
    stacked++;
  }
  const left = [0];
  for (let i = 0; i < columns.length - 1; i++) left.push(left[i]! + (i < stacked ? indent : columns[i]! + gap(i)));
  for (let i = rows.length - 1; i >= 0; i--) {
    const row = rows[i]!;
    const spacingY = Math.max(5, spacing * (row.depth ? 0.14 : 0.38));
    const childrenHeight = row.children.reduce((sum, child) => sum + rows[child]!.height, 0) +
      Math.max(0, row.children.length - 1) * spacingY;
    const own = boxes[i]!.height;
    const down = row.depth < stacked && row.children.length > 0;
    row.height = down ? own + 10 + childrenHeight : Math.max(own, childrenHeight);
    let top = down ? own + 10 : (row.height - childrenHeight) / 2;
    for (const child of row.children) {
      rows[child]!.top = top;
      top += rows[child]!.height + spacingY;
    }
  }
  const positions: (Position | undefined)[] = [];
  let width = 0;
  for (const [i, box] of boxes.entries()) {
    const row = rows[i]!;
    if (!row.visible) continue;
    const x = left[row.depth]!;
    if (i) row.top += rows[box.parent]!.top;
    const y = row.top + (row.depth < stacked && row.children.length ? box.height : row.height) / 2;
    const position: Position = { x, y };
    positions[i] = position;
    width = Math.max(width, x + box.width);
    if (!i) continue;
    const parent = positions[box.parent]!, from = boxes[box.parent]!;
    if (row.depth <= stacked) {
      const startX = parent.x + Math.min(indent * 0.45, from.width / 2);
      const r = Math.min(10, x - startX);
      position.path = `M${startX},${parent.y} V${y - r} Q${startX},${y} ${startX + r},${y} H${x}`;
    } else {
      const startX = parent.x + from.width, mid = (startX + x) / 2;
      position.path = `M${startX},${parent.y} C${mid},${parent.y} ${mid},${y} ${x},${y}`;
    }
  }
  return { positions, width, height: rows[0]?.height ?? 0 };
}
