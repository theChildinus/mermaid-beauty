import type { Appearance, DiagramType } from './settings';

/** Mermaid scopes themeCSS to the SVG and measures labels with these rules in place. */
export function diagramStyle(type: DiagramType, appearance: Appearance): string {
  const radius = (limit: number): string => {
    const size = Math.min(appearance.radius, limit);
    return `rx: ${size}px; ry: ${size}px;`;
  };
  const title = 'font-weight: 600;';
  const numbers = 'font-variant-numeric: tabular-nums;';
  const rounded = 'stroke-linejoin: round; stroke-linecap: round;';
  // Keep semantic symbols, data marks and user-defined strokes intact.
  switch (type) {
    case 'sequence': return `
      .actor-line { stroke-dasharray: 4 5; stroke-opacity: 0.68; }
      rect.note { ${radius(8)} }
      rect[class^="activation"] { ${radius(3)} }
      .loopLine { stroke-width: 1.25px; }
      .sequenceNumber { ${numbers} }`;
    case 'class':
    case 'er':
    case 'requirement': return `
      .node .divider path { stroke-opacity: 0.65; }
      .node .members-group text, .node .methods-group text, .node .annotation-group text,
      .node .label[class*="attribute-"] text, .node .label[class*="attribute-"] tspan[font-weight="normal"],
      .node .members-group tspan[font-weight="normal"], .node .methods-group tspan[font-weight="normal"],
      .node .annotation-group tspan[font-weight="normal"] { font-weight: 400; }
      .relation, .relationshipLine { ${rounded} }` +
      (type === 'requirement' ? '.node .label text, .node .label tspan[font-weight="normal"] { font-weight: inherit; }' : '');
    case 'state': return `.statediagram-state rect.basic { ${radius(12)} }`;
    case 'c4': return `
      .c4-shape .c4-name text { ${title} }
      .c4-shape .c4-type text, .c4-shape .c4-descr text { font-weight: 400; }`;
    case 'architecture': return `
      .architecture-groups .node-bkg { ${radius(12)} }
      .architecture-groups tspan[font-weight="normal"] { ${title} }
      .architecture-edges path.edge { ${rounded} }`;
    case 'block': return `.node rect.basic { ${radius(8)} }`;
    case 'agentflow':
    case 'swimlane':
    case 'usecase': return `
      .cluster-label text, .cluster-label tspan[font-weight="normal"] { ${title} }
      .cluster .boundary-body, .flow-cluster > rect { ${radius(12)} }
      path.relationship { ${rounded} }`;
    case 'gantt': return `
      .grid .tick line { stroke-dasharray: 3 4; stroke-opacity: 0.58; }
      .grid .tick text { ${numbers} }
      .titleText, .sectionTitle { ${title} }
      rect.task:not(.milestone):not(.vert) { ${radius(5)} }
      text.taskText { font-weight: 500; }`;
    case 'timeline': return `
      .taskWrapper .timeline-node text { ${title} ${numbers} }
      .lineWrapper line { stroke-width: 1.25px; }`;
    case 'journey': return `
      rect.journey-section, rect.task { ${radius(8)} }
      .journey-section .label, text.journey-section { ${title} }
      .task-line { stroke-opacity: 0.75; }`;
    case 'git': return `
      .branchLabelBkg { ${radius(6)} }
      .branchLabel text { ${title} }
      .commit-label { ${numbers} }
      .commit-arrows .arrow { ${rounded} }`;
    case 'kanban': return `
      .sections .cluster > rect { ${radius(12)} }
      .sections .cluster-label tspan[font-weight="normal"] { ${title} }`;
    case 'eventmodeling': return `
      .em-box > rect { ${radius(8)} }
      .em-swimlane > rect { ${radius(10)} }
      .em-swimlane text { ${title} }
      .em-relation { ${rounded} }`;
    case 'pie': return `
      .pieTitleText, .slice { ${title} }
      .slice { ${numbers} }
      .legend rect { ${radius(4)} }`;
    case 'quadrant': return `
      .title text, .quadrant text { ${title} }
      .data-point text { font-weight: 500; }`;
    case 'xy': return `
      .chart-title text { ${title} }
      .label text { ${numbers} }
      .plot:has([class^="line-plot-"]) [class^="bar-plot-"] rect { fill-opacity: 0.24; stroke-width: 1px; }
      .plot [class^="line-plot-"] path { ${rounded} }`;
    case 'radar': return `
      .radarTitle, .radarAxisLabel { ${title} }
      path[class^="radarCurve-"] { ${rounded} }
      rect[class^="radarLegendBox-"] { ${radius(3)} }`;
    case 'sankey': return `.node-labels text { font-weight: 500; ${numbers} }`;
    case 'treemap': return `
      .treemapTitle, .treemapSectionLabel { ${title} }
      .treemapSectionValue, .treemapValue { ${numbers} }
      .treemapLabel { font-weight: 500; }`;
    case 'venn': return `.venn-intersection text.label { ${title} }`;
    case 'packet': return `.packetLabel, .packetTitle { ${title} } .packetByte { ${numbers} }`;
    case 'railroad': return `.railroad-rule-name { ${title} } .railroad-line { ${rounded} }`;
    case 'treeview': return `.treeView-node-dir { ${title} } .treeView-node-line { ${rounded} }`;
    case 'cynefin': return `.cynefinTitle, .cynefinDomainLabel { ${title} } .cynefinItem { ${radius(6)} }`;
    case 'ishikawa': return `.ishikawa .ishikawa-label.cause { ${title} } .ishikawa .ishikawa-label-box { ${radius(6)} }`;
    default: return '';
  }
}
