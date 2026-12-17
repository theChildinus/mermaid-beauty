import type { MermaidConfig } from 'mermaid';
import type { LayoutData } from 'mermaid/dist/rendering-util/types.js';
import { isRecord } from './settings';
import { flowchartGroups } from './flowchart-groups';

/** Read the parsed graph before layout can introduce dummy nodes or reroute edges. */
export function flowchartGroupsForLayout(data: LayoutData): Map<string, number> | undefined {
  const theme = data.config.flowchart?.theme ?? data.config.theme;
  if (theme !== 'redux-color' && theme !== 'redux-dark-color') return;
  return flowchartGroups(data.nodes, data.edges.map(edge => {
    if (typeof edge.start !== 'string' || typeof edge.end !== 'string') throw new Error('Mermaid returned a flowchart edge without endpoints.');
    return { start: edge.start, end: edge.end, pattern: edge.pattern, arrowTypeStart: edge.arrowTypeStart };
  }));
}

/** Pinned Mermaid IDs contain the render ID, source node ID, and a changing counter. */
export function flowchartSourceId(nodeId: string, diagramId: string): string {
  const localId = nodeId.startsWith(`${diagramId}-`) ? nodeId.slice(diagramId.length + 1) : nodeId;
  return /^flowchart-(.+)-\d+$/.exec(localId)?.[1] ?? localId;
}

const SEMANTIC_COLORS = {
  success: ['#dcf5e5', '#278451', '#153d2c', '#70d9a0'],
  danger: ['#ffe1e0', '#c44048', '#4b242b', '#ff9094'],
  warning: ['#fff0c7', '#a46a11', '#47361a', '#efc36a'],
  info: ['#ddeaff', '#3972c4', '#203855', '#8fbbff'],
} as const;

export function semanticColors(classes: Iterable<string>, dark: boolean): [string, string] | undefined {
  for (const name of classes) {
    if (!Object.hasOwn(SEMANTIC_COLORS, name)) continue;
    const colors = SEMANTIC_COLORS[name as keyof typeof SEMANTIC_COLORS];
    return dark ? [colors[2], colors[3]] : [colors[0], colors[1]];
  }
}

/** Apply semantic classes even when structural colors are disabled. */
export function styleFlowchartColors(svg: Element, config: MermaidConfig, groups: ReadonlyMap<string, number> | undefined): void {
  const variables: unknown = config.themeVariables;
  if (!isRecord(variables)) return;
  const fills: unknown[] = Array.isArray(variables.bkgColorArray) ? variables.bkgColorArray : [];
  const borders: unknown[] = Array.isArray(variables.borderColorArray) ? variables.borderColorArray : [];
  if (!fills.length || !borders.length) groups = undefined;
  const diagramId = svg.getAttribute('id') ?? '';
  for (const cluster of svg.querySelectorAll('.cluster[data-color-id]')) {
    const slot = groups?.get(flowchartSourceId(cluster.id, diagramId));
    if (slot !== undefined) cluster.setAttribute('data-color-id', `color-${slot % Math.min(fills.length, borders.length)}`);
  }
  svg.querySelectorAll('.node').forEach(node => {
    // Icons and images keep their own fills; only the native node background is colored.
    const container = node.querySelector<SVGElement>(':scope > .label-container');
    if (!container) return;
    const semantic = semanticColors(node.classList, variables.darkMode === true);
    const slot = groups?.get(flowchartSourceId(node.id, diagramId));
    if (slot === undefined && !semantic) return;
    const [fill, border] = semantic ?? [fills[slot! % fills.length], borders[slot! % borders.length]];
    const shapes = container.matches('rect,circle,ellipse,path,polygon') ? [container]
      : [...container.querySelectorAll<SVGElement>('rect,circle,ellipse,path,polygon')];
    for (const shape of shapes) {
      // Authored class/style declarations are compiled to inline CSS by Mermaid.
      // Preserve open shapes and existing stroke-only details inside compound nodes.
      if (!shape.style.fill && shape.getAttribute('fill') !== 'none' && typeof fill === 'string') {
        shape.style.fill = fill;
      }
      if (!shape.style.stroke && typeof border === 'string') {
        shape.style.stroke = border;
      }
    }
  });
}
