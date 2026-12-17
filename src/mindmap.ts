import type { LayoutLoaderDefinition } from 'mermaid/dist/rendering-util/render.js';
import { seriesColors, tint } from './chart-theme';
import { normalizeColor, paletteColors, textOnFill } from './colors';
import { layoutMindmap, mindmapLevels } from './mindmap-layout';
import { isRecord, type Appearance } from './settings';

/** Use Mermaid's tree and label/shape renderers. Only unshaped topics become cards. */
export const mindmapLayout: LayoutLoaderDefinition = {
  name: 'beauty-mindmap',
  loader: async () => ({
    async render(data, svg, helpers) {
      const { nodes, edges, config } = data;
      if (data.type !== 'mindmap' || !nodes.length) throw new Error('Expected a Mermaid mind map.');
      const size = Number(config.fontSize) || 15;
      const indices = new Map(nodes.map((node, i) => [node.id, i]));
      const parents = new Map(edges.map(edge => [edge.end, indices.get(edge.start ?? '')]));
      const branches = new Set(parents.values());
      const map = svg.select<SVGGElement>('g').attr('class', 'mb-map')
        .attr('data-mm-padding', config.mindmap?.padding ?? 10);
      const links = map.append('g').attr('class', 'edgePaths');
      const topics = map.append('g').attr('class', 'nodes');
      let section = -1;
      const items = await Promise.all(nodes.map(async (node, index) => {
        const parent = index ? parents.get(node.id) : -1;
        if (node.isGroup || parent === undefined || parent >= index) throw new Error('Invalid Mermaid mind map hierarchy.');
        const first = parent === 0;
        if (first) section++;
        const branch = branches.has(index);
        const plain = node.type === 0 && node.look === 'classic';
        const leaf = plain && index > 0 && !first && !branch;
        const slot = section;
        const group = topics.append('g').attr('class', 'mb-topic').attr('data-mm-parent', parent)
          .attr('data-mm-section', slot).classed('mb-leaf', leaf);
        if (index) links.append('path').attr('class', 'edge').attr('fill', 'none').attr('stroke-linecap', 'round');
        if (plain) {
          node.shape = 'rect';
          node.wrappingWidth = node.width;
          node.width = 0;
          node.padding = leaf ? 3 : size * (first ? 0.96 : index ? 0.7 : 1.13);
          node.labelPaddingX = leaf ? 10 : size * (first ? 2.4 : 1.45);
        }
        const shape = await helpers.insertNode(group, node, { config, dir: 'LR' });
        const bounds = shape.node()!.getBBox();
        const width = Math.ceil(bounds.width), height = Math.ceil(bounds.height);
        shape.attr('transform', `translate(${-bounds.x - bounds.width / 2},${-bounds.y - bounds.height / 2})`);
        return { group, width, height, first, plain, branch, leaf, slot };
      }));
      const cardWidth = items.reduce((max, item) => item.first && item.plain ? Math.max(max, item.width) : max, size * 8.6);
      for (const item of items) {
        const { group, height, first, plain, branch, leaf, slot } = item;
        const width = first && plain ? cardWidth : item.width;
        group.attr('data-mm-width', width).attr('data-mm-height', height);
        if (first && plain) {
          group.select('rect.label-container').attr('width', width).attr('x', -width / 2);
          group.append('text').attr('class', 'mb-ordinal').attr('aria-hidden', 'true')
            .attr('x', -width / 2 + size * 1.2).attr('text-anchor', 'middle').attr('dy', '0.35em')
            .style('font-size', `${size * 0.8}px`).style('font-weight', '600').text(String(slot + 1).padStart(2, '0'));
        }
        if (leaf) group.append('circle').attr('class', 'mb-dot').attr('r', 2.6).attr('cx', -width / 2);
        if (branch) {
          const inside = first && plain;
          const toggle = group.append('g').attr('class', 'mb-toggle').attr('aria-hidden', 'true')
            .attr('transform', `translate(${width / 2 - (inside ? size * 1.15 : -4)},0)`)
            .attr('stroke-width', 1.6).attr('stroke-linecap', 'round');
          if (!inside) toggle.append('circle').attr('r', 9).attr('stroke-width', 1.2);
          toggle.append('line').attr('x1', -5).attr('x2', 5);
          toggle.append('line').attr('class', 'mb-plus').attr('y1', -5).attr('y2', 5);
        }
      }
    },
  }),
};

function readMap(svg: SVGSVGElement) {
  const group = svg.querySelector<SVGGElement>('g.mb-map[data-mm-padding]');
  if (!group) return;
  const topics = [...group.querySelectorAll<SVGGElement>(':scope > .nodes > .mb-topic')];
  const paths = [...group.querySelectorAll<SVGPathElement>(':scope > .edgePaths > .edge')];
  if (topics.length !== paths.length + 1) return;
  const boxes = topics.map(topic => ({
    parent: Number(topic.dataset.mmParent), width: Number(topic.dataset.mmWidth), height: Number(topic.dataset.mmHeight),
  }));
  const padding = Math.max(16, Number(group.dataset.mmPadding) || 0);
  const closed = new Set<number>();
  const arrange = (available: number): void => {
    const { width, height, positions } = layoutMindmap(boxes, Number(group.dataset.mmSpacing), available - 2 * padding, closed);
    for (const [index, topic] of topics.entries()) {
      const position = positions[index];
      const path = paths[index - 1];
      for (const element of path ? [topic, path] : [topic]) {
        element.style.display = position ? '' : 'none';
        element.toggleAttribute('data-mm-hidden', !position);
      }
      if (!position) continue;
      topic.setAttribute('transform', `translate(${position.x + boxes[index]!.width / 2},${position.y})`);
      if (path && position.path) path.setAttribute('d', position.path);
    }
    const w = width + 2 * padding, h = height + 2 * padding;
    svg.setAttribute('viewBox', `${-padding} ${-padding} ${w} ${h}`);
    svg.style.setProperty('--mermaid-beauty-width', `${w}px`);
    svg.style.setProperty('--mermaid-beauty-height', `${h}px`);
    svg.style.setProperty('--mermaid-beauty-natural-width', `${w}px`);
    if (svg.getAttribute('width') === '100%') svg.style.maxWidth = `${w}px`;
    else {
      svg.setAttribute('width', String(w));
      svg.setAttribute('height', String(h));
    }
  };
  return { group, topics, paths, boxes, arrange, closed };
}

export function styleMindmap(svg: SVGSVGElement, appearance: Appearance, dark: boolean, extra: Record<string, unknown>): void {
  const map = readMap(svg);
  if (!map) return;
  const palette = paletteColors(appearance, dark);
  const series = seriesColors(palette, dark);
  const custom = appearance.useCustomColors === false ? undefined : appearance.colors?.[dark ? 'dark' : 'light'];
  const variables = isRecord(extra.themeVariables) ? extra.themeVariables : {};
  map.group.dataset.mmSpacing = String(appearance.spacing);
  for (const [index, topic] of map.topics.entries()) {
    const slot = Number(topic.dataset.mmSection);
    // Mermaid reserves cScale0 for the root and cycles through the next 11 sections.
    const scale = slot % 11 + 1;
    const leaf = topic.classList.contains('mb-leaf');
    const sourceTone = normalizeColor(variables[`cScale${scale}`]);
    const tone = sourceTone ?? (slot < 0 ? palette.accent : series[slot % series.length]!);
    const node = topic.querySelector<SVGGElement>('.node')!;
    const hasClass = [...node.classList].some(name => !/^(node|mindmap-node|section-(root|-?\d+))$/.test(name));
    const authored = hasClass || `cScale${scale}` in variables || `cScaleLabel${scale}` in variables;
    const fill = custom?.surface ?? tint(tone, palette.background, dark ? 0.16 : 0.09);
    const ink = normalizeColor(variables.textColor) ?? normalizeColor(variables.primaryTextColor) ??
      textOnFill(leaf ? palette.background : fill, palette.text);
    const border = custom?.border ?? tint(tone, palette.background, 0.46);
    const shape = node.querySelector<SVGElement>(':scope > .label-container');
    if (index && shape && !authored) {
      shape.style.fill = leaf ? 'none' : fill;
      shape.style.stroke = leaf ? 'none' : border;
      for (const text of topic.querySelectorAll<SVGElement>('.label text')) text.style.fill = ink;
      for (const div of topic.querySelectorAll<HTMLElement>('foreignObject > div')) div.style.color = ink;
    }
    if (index) map.paths[index - 1]!.style.stroke = normalizeColor(variables.lineColor) ?? sourceTone ?? custom?.line ?? tone;
    const ordinal = topic.querySelector<SVGTextElement>('.mb-ordinal');
    if (ordinal) ordinal.style.fill = textOnFill(sourceTone ?? fill, tint(tone, ink, 0.5));
    const dot = topic.querySelector<SVGCircleElement>('.mb-dot');
    if (dot) dot.style.fill = tone;
    const toggle = topic.querySelector<SVGGElement>('.mb-toggle');
    if (toggle) {
      toggle.style.stroke = sourceTone && ordinal ? textOnFill(sourceTone, ink) : tone;
      toggle.style.fill = palette.background;
    }
  }
  map.arrange(Infinity);
}

export function clearMindmapButtons(svg: SVGSVGElement): void {
  svg.setAttribute('role', 'img');
  for (const topic of svg.querySelectorAll('.mb-topic[aria-expanded]')) {
    for (const attr of ['role', 'tabindex', 'aria-expanded', 'aria-label']) topic.removeAttribute(attr);
  }
}

/** Attach only to a live note. Copies, print renderings and Zoom clones remain static. */
export function bindMindmap(svg: SVGSVGElement, host: HTMLElement) {
  const map = readMap(svg);
  if (!map || map.topics.length < 2) return;
  const { topics, closed, arrange } = map;
  const levels = mindmapLevels(map.boxes.map(box => box.parent));
  const fit = svg.getAttribute('width') === '100%';
  const abort = new AbortController();
  const options = { signal: abort.signal };
  const draw = (): void => arrange(fit && host.clientWidth ? host.clientWidth : Infinity);
  svg.setAttribute('role', 'group');
  for (const [index, topic] of topics.entries()) {
    if (!topic.querySelector('.mb-toggle')) continue;
    topic.setAttribute('role', 'button');
    topic.setAttribute('tabindex', '0');
    topic.setAttribute('aria-expanded', 'true');
    topic.setAttribute('aria-label', topic.querySelector('.label')?.textContent?.trim() ?? '');
    const toggle = (event: Event): void => {
      event.preventDefault();
      event.stopPropagation();
      if (!closed.delete(index)) closed.add(index);
      topic.setAttribute('aria-expanded', String(!closed.has(index)));
      draw();
    };
    for (const name of ['pointerdown', 'mousedown', 'dblclick']) {
      topic.addEventListener(name, event => event.stopPropagation(), options);
    }
    topic.addEventListener('click', toggle, options);
    topic.addEventListener('keydown', event => {
      if (!event.repeat && (event.key === 'Enter' || event.key === ' ')) toggle(event);
    }, options);
  }
  const view = host.ownerDocument.defaultView;
  let lastWidth = host.clientWidth;
  let frame: number | undefined;
  const observer = fit && view ? new view.ResizeObserver(() => {
    // Reflow also changes the host's height. Don't mutate it during delivery.
    if (frame !== undefined || lastWidth === host.clientWidth) return;
    frame = view.requestAnimationFrame(() => {
      frame = undefined;
      lastWidth = host.clientWidth;
      draw();
    });
  }) : undefined;
  observer?.observe(host);
  draw();
  const showLevels = (count: number): void => {
    closed.clear();
    for (const [index, topic] of topics.entries()) {
      if (!topic.hasAttribute('aria-expanded')) continue;
      if (levels[index]! >= count) closed.add(index);
      topic.setAttribute('aria-expanded', String(!closed.has(index)));
    }
    draw();
  };
  const dispose = (): void => {
    abort.abort();
    observer?.disconnect();
    if (frame !== undefined) view?.cancelAnimationFrame(frame);
    closed.clear();
    arrange(Infinity);
    clearMindmapButtons(svg);
  };
  return { depth: Math.max(...levels), showLevels, dispose };
}
