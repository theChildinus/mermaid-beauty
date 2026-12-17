import type { MermaidConfig } from 'mermaid';
import { normalizeColor, textOnFill, type Colors } from './colors';
import type { DiagramType } from './settings';

export function tint(color: string, background: string, weight: number): string {
  return '#' + [1, 3, 5].map(i => Math.round(parseInt(color.slice(i, i + 2), 16) * weight +
    parseInt(background.slice(i, i + 2), 16) * (1 - weight)).toString(16).padStart(2, '0')).join('');
}

export function seriesColors(c: Colors, dark: boolean): string[] {
  if (c.series) return [c.accent, ...c.series.slice(1)];
  return dark
    ? [c.accent, '#e8b86d', '#a9a1ee', '#75c9d2', '#e99eb6', '#b9cf78', '#a3badf', '#dfab91', '#8ec7aa', '#c5a5d2', '#c7c185', '#9bbec4']
    : [c.accent, '#916020', '#7656a6', '#237986', '#a34e73', '#647c28', '#496caa', '#a45b36', '#38765c', '#87578f', '#7c712d', '#476f78'];
}

/** Explicit series colors prevent Mermaid's base theme from darkening them to black. */
export function chartTheme(c: Colors, dark: boolean, type: DiagramType, authored: Record<string, unknown> = {}): Record<string, unknown> {
  const series = seriesColors(c, dark);
  const variables: Record<string, unknown> = {
    archEdgeColor: c.line, archEdgeArrowColor: c.line, archGroupBorderColor: c.border,
    gridColor: c.border,
    packet: { labelColor: c.text, titleColor: c.text, blockFillColor: c.surface, blockStrokeColor: c.border,
      startByteColor: c.text, endByteColor: c.text },
    treeView: { labelColor: c.text, lineColor: c.line, iconColor: c.text, descriptionColor: c.text,
      highlightBg: c.surface, highlightStroke: c.border },
    radar: { axisColor: c.line, graticuleColor: tint(c.line, c.background, 0.32), graticuleOpacity: 0, curveOpacity: 0.12 },
    wardley: { backgroundColor: c.background, axisColor: c.line, axisTextColor: c.text, gridColor: c.border,
      componentFill: c.surface, componentStroke: c.border, componentLabelColor: c.text, linkStroke: c.line,
      evolutionStroke: c.accent, annotationStroke: c.border, annotationTextColor: c.text, annotationFill: c.label },
    cynefin: { complexBg: c.surface, complicatedBg: c.label, chaoticBg: tint(series[4]!, c.background, 0.12),
      clearBg: tint(series[1]!, c.background, 0.12), confusionBg: c.label,
      textColor: c.text, labelColor: c.text, boundaryColor: c.line, arrowColor: c.line, cliffColor: dark ? '#e99b8e' : '#a43e2c' },
    emUiFill: c.surface, emUiStroke: c.border,
    emProcessorFill: tint(series[2]!, c.background, 0.16), emProcessorStroke: series[2],
    emReadModelFill: tint(series[5]!, c.background, 0.16), emReadModelStroke: series[5],
    emCommandFill: tint(series[3]!, c.background, 0.16), emCommandStroke: series[3],
    emEventFill: tint(series[1]!, c.background, 0.16), emEventStroke: series[1],
    emSwimlaneBackgroundOdd: c.label, emSwimlaneBackgroundStroke: c.border,
    treemap: { sectionStrokeColor: c.border, leafStrokeColor: c.border },
    ...(type === 'mindmap' ? { gitBranchLabel0: textOnFill(c.accent, c.text) } : {}),
  };
  if (type === 'quadrant') {
    // The base theme derives an invalid HSL lightness for points on some hex palettes.
    variables.quadrantPointFill = c.accent;
    variables.quadrantPointTextFill = variables.quadrantTitleFill = c.text;
    variables.quadrantXAxisTextFill = variables.quadrantYAxisTextFill = c.text;
    variables.quadrantExternalBorderStrokeFill = c.border;
    variables.quadrantInternalBorderStrokeFill = c.line;
    for (let i = 1; i <= 4; i++) {
      variables[`quadrant${i}Fill`] = tint(series[i - 1]!, c.background, dark ? 0.13 : 0.08);
      variables[`quadrant${i}TextFill`] = c.text;
    }
  }
  series.forEach((color, index) => {
    const scale = type === 'treemap' || type === 'timeline' ? tint(color, c.background, 0.18) : color;
    variables[`cScale${index}`] = scale;
    variables[`cScaleInv${index}`] = type === 'timeline' ? color : c.border;
    variables[`cScalePeer${index}`] = c.border;
    // Treemap renders translucent fills; labels sit over the canvas/section tint.
    variables[`cScaleLabel${index}`] = type === 'treemap' ? c.text : textOnFill(normalizeColor(authored[`cScale${index}`]) ?? scale, c.text);
    variables[`pie${index + 1}`] = color;
    if (index < 8) variables[`git${index}`] = color;
    if (index < 8) variables[`venn${index + 1}`] = color;
    if (type === 'journey' && index < 8) variables[`fillType${index}`] = tint(color, c.background, dark ? 0.18 : 0.12);
  });
  return variables;
}

/** These renderers cache actor colors or use a fixed ordinal scale outside the theme. */
export function styleChartSeries(svg: Element, type: 'journey' | 'sankey', config: MermaidConfig, source: MermaidConfig): void {
  const variables = config.themeVariables as Record<string, unknown>;
  if (type === 'journey') {
    const actors = source.journey?.actorColours ?? config.journey?.actorColours;
    if (!Array.isArray(actors) || !actors.length) return;
    for (const dot of svg.querySelectorAll('circle[class^="actor-"]')) {
      const index = Number(dot.getAttribute('class')?.slice(6));
      const color: unknown = actors[index % actors.length];
      // A themeVariables.actorN rule can still override the presentation attribute.
      if (typeof color === 'string' && CSS.supports('color', color)) dot.setAttribute('fill', color);
    }
    return;
  }
  // Separate Mermaid instances restart the gradient counter. Keep paint references
  // local when Beauty and a native diagram share the same document.
  for (const gradient of svg.querySelectorAll('.links .link > linearGradient[id]')) {
    const path = gradient.parentElement?.querySelector('path');
    if (!svg.id || path?.getAttribute('stroke') !== `url(#${gradient.id})`) continue;
    gradient.id = `${svg.id}-${gradient.id}`;
    path.setAttribute('stroke', `url(#${gradient.id})`);
  }
  // Authored node mappings can reuse a default color, so leave the whole scale alone.
  if (source.sankey?.nodeColors || config.sankey?.nodeColors) return;
  const colors = new Map<string, string>();
  for (const rect of svg.querySelectorAll('.nodes .node rect')) {
    const original = rect.getAttribute('fill');
    if (!original) continue;
    const fill: unknown = colors.get(original) ?? variables[`cScale${colors.size}`];
    if (typeof fill !== 'string' || !CSS.supports('color', fill)) continue;
    colors.set(original, fill);
    rect.setAttribute('fill', fill);
  }
  const mode = source.sankey?.linkColor ?? config.sankey?.linkColor ?? 'gradient';
  if (mode !== 'gradient' && mode !== 'source' && mode !== 'target') return;
  const gradient = mode === 'gradient';
  const attr = gradient ? 'stop-color' : 'stroke';
  for (const part of svg.querySelectorAll(gradient ? '.links stop' : '.links .link path')) {
    const fill = colors.get(part.getAttribute(attr) ?? '');
    if (fill) part.setAttribute(attr, fill);
  }
}
