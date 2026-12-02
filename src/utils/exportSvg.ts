// ADD: Standalone SVG preview and export renderer for FlowProject

import { FlowNode, FlowProject } from '../types/project';
import {
  computeEdgePath,
  getDashArray,
  getEdgeEndpoints,
  getNodeShapeSvgPath,
} from './geometry';

export interface ProjectBounds {
  minX: number;
  minY: number;
  width: number;
  height: number;
}

export function getProjectBounds(nodes: FlowNode[], padding = 36): ProjectBounds {
  if (nodes.length === 0) {
    return { minX: 0, minY: 0, width: 480, height: 300 };
  }
  let minX = Infinity;
  let minY = Infinity;
  let maxX = -Infinity;
  let maxY = -Infinity;

  for (const n of nodes) {
    minX = Math.min(minX, n.x);
    minY = Math.min(minY, n.y);
    maxX = Math.max(maxX, n.x + n.width);
    maxY = Math.max(maxY, n.y + n.height);
  }

  return {
    minX: minX - padding,
    minY: minY - padding,
    width: Math.max(240, maxX - minX + padding * 2),
    height: Math.max(160, maxY - minY + padding * 2),
  };
}

function escapeXml(text: string): string {
  return text
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&apos;');
}

// ADD: Generates a clean standalone SVG string of the entire flowchart project
export function projectToSvgString(project: FlowProject): string {
  const bounds = getProjectBounds(project.nodes, 40);
  const nodeMap = new Map(project.nodes.map((n) => [n.id, n]));

  const markerDefs: string[] = [];
  const edgesMarkup: string[] = [];

  project.edges.forEach((edge) => {
    const endpoints = getEdgeEndpoints(edge, nodeMap);
    if (!endpoints) return;
    const computed = computeEdgePath(
      endpoints.start,
      endpoints.end,
      edge.fromPort,
      edge.toPort,
      edge.style.routeType
    );
    const dash = getDashArray(edge.style.lineStyle, edge.style.strokeWidth);
    const endMarkerId = `arrow-end-${edge.id}`;
    const startMarkerId = `arrow-start-${edge.id}`;

    if (edge.style.arrowEnd === 'arrow') {
      markerDefs.push(
        `<marker id="${endMarkerId}" viewBox="0 0 10 10" refX="8.5" refY="5" markerWidth="6" markerHeight="6" orient="auto-start-reverse"><path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="${escapeXml(edge.style.strokeColor)}"/></marker>`
      );
    } else if (edge.style.arrowEnd === 'dot') {
      markerDefs.push(
        `<marker id="${endMarkerId}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5"><circle cx="5" cy="5" r="3.5" fill="${escapeXml(edge.style.strokeColor)}"/></marker>`
      );
    }

    if (edge.style.arrowStart === 'arrow') {
      markerDefs.push(
        `<marker id="${startMarkerId}" viewBox="0 0 10 10" refX="1.5" refY="5" markerWidth="6" markerHeight="6" orient="auto"><path d="M 10 1.5 L 1 5 L 10 8.5 z" fill="${escapeXml(edge.style.strokeColor)}"/></marker>`
      );
    } else if (edge.style.arrowStart === 'dot') {
      markerDefs.push(
        `<marker id="${startMarkerId}" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5"><circle cx="5" cy="5" r="3.5" fill="${escapeXml(edge.style.strokeColor)}"/></marker>`
      );
    }

    edgesMarkup.push(
      `<path d="${computed.d}" fill="none" stroke="${escapeXml(edge.style.strokeColor)}" stroke-width="${edge.style.strokeWidth}" ${
        dash ? `stroke-dasharray="${dash}"` : ''
      } stroke-linecap="round" stroke-linejoin="round" ${
        edge.style.arrowEnd !== 'none' ? `marker-end="url(#${endMarkerId})"` : ''
      } ${
        edge.style.arrowStart !== 'none' ? `marker-start="url(#${startMarkerId})"` : ''
      }/>`
    );

    if (edge.label.trim()) {
      const labelW = Math.max(44, edge.label.length * edge.style.fontSize * 0.9 + 18);
      const labelH = edge.style.fontSize + 10;
      const lx = computed.labelPoint.x - labelW / 2;
      const ly = computed.labelPoint.y - labelH / 2;
      const labelDash = getDashArray(
        edge.style.labelBorderStyle,
        edge.style.labelBorderWidth
      );
      edgesMarkup.push(
        `<rect x="${lx}" y="${ly}" width="${labelW}" height="${labelH}" rx="4" fill="${escapeXml(edge.style.labelBackgroundColor)}" stroke="${escapeXml(edge.style.labelBorderColor)}" stroke-width="${edge.style.labelBorderWidth}" ${labelDash ? `stroke-dasharray="${labelDash}"` : ''}/>`
      );
      edgesMarkup.push(
        `<text x="${computed.labelPoint.x}" y="${computed.labelPoint.y + edge.style.fontSize * 0.35}" text-anchor="middle" fill="${escapeXml(edge.style.textColor)}" font-size="${edge.style.fontSize}" font-family="${escapeXml(edge.style.fontFamily)}">${escapeXml(edge.label)}</text>`
      );
    }
  });

  const sortedNodes = [...project.nodes].sort((a, b) => a.zIndex - b.zIndex);
  const nodesMarkup = sortedNodes.map((node) => {
    const geom = getNodeShapeSvgPath(
      node.shape,
      node.width,
      node.height,
      node.style.borderWidth
    );
    const dash = getDashArray(node.style.borderStyle, node.style.borderWidth);
    const fill =
      node.kind === 'text' && node.style.backgroundColor === 'transparent'
        ? 'none'
        : node.style.backgroundColor;
    const stroke =
      node.style.borderWidth <= 0 ? 'none' : node.style.borderColor;

    let shapeEl = '';
    if (geom.kind === 'rect') {
      shapeEl = `<rect x="${geom.inset}" y="${geom.inset}" width="${Math.max(4, node.width - geom.inset * 2)}" height="${Math.max(4, node.height - geom.inset * 2)}" rx="${geom.rx}" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}" stroke-width="${node.style.borderWidth}" ${dash ? `stroke-dasharray="${dash}"` : ''}/>`;
    } else if (geom.kind === 'ellipse') {
      shapeEl = `<ellipse cx="${node.width / 2}" cy="${node.height / 2}" rx="${Math.max(2, node.width / 2 - geom.inset)}" ry="${Math.max(2, node.height / 2 - geom.inset)}" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}" stroke-width="${node.style.borderWidth}" ${dash ? `stroke-dasharray="${dash}"` : ''}/>`;
    } else {
      shapeEl = `<polygon points="${geom.points}" fill="${escapeXml(fill)}" stroke="${escapeXml(stroke)}" stroke-width="${node.style.borderWidth}" ${dash ? `stroke-dasharray="${dash}"` : ''}/>`;
    }

    let inner = '';
    if (node.kind === 'image' && node.imageData) {
      const hasCaption = Boolean(node.text.trim());
      const imgSize = Math.min(
        node.width - 24,
        hasCaption ? node.height - 36 : node.height - 20
      );
      const imgX = (node.width - imgSize) / 2;
      const imgY = hasCaption ? 12 : (node.height - imgSize) / 2;
      inner += `<image href="${escapeXml(node.imageData)}" x="${imgX}" y="${imgY}" width="${Math.max(20, imgSize)}" height="${Math.max(20, imgSize)}" preserveAspectRatio="xMidYMid meet"/>`;
      if (hasCaption) {
        inner += `<text x="${node.width / 2}" y="${node.height - 12}" text-anchor="middle" fill="${escapeXml(node.style.textColor)}" font-size="${node.style.fontSize}" font-family="${escapeXml(node.style.fontFamily)}">${escapeXml(node.text)}</text>`;
      }
    } else if (node.text.trim()) {
      const lines = node.text.split('\n');
      const lineHeight = node.style.fontSize * 1.35;
      const startY =
        node.height / 2 - ((lines.length - 1) * lineHeight) / 2 + node.style.fontSize * 0.35;
      inner += lines
        .map(
          (line, idx) =>
            `<text x="${node.width / 2}" y="${startY + idx * lineHeight}" text-anchor="middle" fill="${escapeXml(node.style.textColor)}" font-size="${node.style.fontSize}" font-family="${escapeXml(node.style.fontFamily)}">${escapeXml(line)}</text>`
        )
        .join('');
    }

    return `<g transform="translate(${node.x}, ${node.y})">${shapeEl}${inner}</g>`;
  });

  return `<svg xmlns="http://www.w3.org/2000/svg" viewBox="${bounds.minX} ${bounds.minY} ${bounds.width} ${bounds.height}" width="${bounds.width}" height="${bounds.height}">
  <defs>${markerDefs.join('')}</defs>
  <rect x="${bounds.minX}" y="${bounds.minY}" width="${bounds.width}" height="${bounds.height}" fill="${escapeXml(project.theme.canvasBackground)}"/>
  ${edgesMarkup.join('\n  ')}
  ${nodesMarkup.join('\n  ')}
</svg>`;
}

export function downloadProjectSvg(project: FlowProject): void {
  const svg = projectToSvgString(project);
  const blob = new Blob([svg], { type: 'image/svg+xml;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `${project.name.trim() || 'mizu-flow'}.svg`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
}
