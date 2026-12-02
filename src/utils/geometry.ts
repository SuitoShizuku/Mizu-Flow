// ADD: Geometry, SVG shape outlines, port anchors, and edge routing calculations

import {
  BorderStyleKind,
  EdgeRouteType,
  FlowEdge,
  FlowNode,
  PortSide,
} from '../types/project';

export interface Point {
  x: number;
  y: number;
}

export function getDashArray(
  style: BorderStyleKind,
  strokeWidth: number
): string | undefined {
  if (style === 'dashed') {
    const dash = Math.max(6, strokeWidth * 4);
    const gap = Math.max(4, strokeWidth * 2.5);
    return `${dash} ${gap}`;
  }
  if (style === 'dotted') {
    const dot = Math.max(1.5, strokeWidth);
    const gap = Math.max(4, strokeWidth * 2.5);
    return `${dot} ${gap}`;
  }
  return undefined;
}

// ADD: Computes anchor point on a node's edge for a given port side
export function getPortPoint(node: FlowNode, side: PortSide): Point {
  switch (side) {
    case 'top':
      return { x: node.x + node.width / 2, y: node.y };
    case 'right':
      return { x: node.x + node.width, y: node.y + node.height / 2 };
    case 'bottom':
      return { x: node.x + node.width / 2, y: node.y + node.height };
    case 'left':
      return { x: node.x, y: node.y + node.height / 2 };
  }
}

export function getPortNormal(side: PortSide): Point {
  switch (side) {
    case 'top':
      return { x: 0, y: -1 };
    case 'right':
      return { x: 1, y: 0 };
    case 'bottom':
      return { x: 0, y: 1 };
    case 'left':
      return { x: -1, y: 0 };
  }
}

export interface ComputedEdgePath {
  d: string;
  labelPoint: Point;
  startPoint: Point;
  endPoint: Point;
}

// ADD: Builds SVG path string and label center for straight, bezier, or orthogonal edges
export function computeEdgePath(
  start: Point,
  end: Point,
  fromSide: PortSide,
  toSide: PortSide,
  routeType: EdgeRouteType
): ComputedEdgePath {
  if (routeType === 'straight') {
    return {
      d: `M ${start.x} ${start.y} L ${end.x} ${end.y}`,
      labelPoint: { x: (start.x + end.x) / 2, y: (start.y + end.y) / 2 },
      startPoint: start,
      endPoint: end,
    };
  }

  if (routeType === 'bezier') {
    const n1 = getPortNormal(fromSide);
    const n2 = getPortNormal(toSide);
    const dist = Math.hypot(end.x - start.x, end.y - start.y);
    const offset = Math.max(40, Math.min(160, dist * 0.45));
    const c1 = { x: start.x + n1.x * offset, y: start.y + n1.y * offset };
    const c2 = { x: end.x + n2.x * offset, y: end.y + n2.y * offset };
    // ADD: Cubic bezier midpoint at t = 0.5
    const midX = 0.125 * start.x + 0.375 * c1.x + 0.375 * c2.x + 0.125 * end.x;
    const midY = 0.125 * start.y + 0.375 * c1.y + 0.375 * c2.y + 0.125 * end.y;
    return {
      d: `M ${start.x} ${start.y} C ${c1.x} ${c1.y}, ${c2.x} ${c2.y}, ${end.x} ${end.y}`,
      labelPoint: { x: midX, y: midY },
      startPoint: start,
      endPoint: end,
    };
  }

  // ADD: Orthogonal elbow routing with rounded corners
  const points = buildOrthogonalPoints(start, end, fromSide, toSide);
  const d = pointsToRoundedPath(points, 8);
  const labelPoint = getPolylineMidpoint(points);
  return {
    d,
    labelPoint,
    startPoint: start,
    endPoint: end,
  };
}

function buildOrthogonalPoints(
  start: Point,
  end: Point,
  fromSide: PortSide,
  toSide: PortSide
): Point[] {
  const stub = 24;
  const n1 = getPortNormal(fromSide);
  const n2 = getPortNormal(toSide);
  const p1 = { x: start.x + n1.x * stub, y: start.y + n1.y * stub };
  const p2 = { x: end.x + n2.x * stub, y: end.y + n2.y * stub };

  const fromHorizontal = fromSide === 'left' || fromSide === 'right';
  const toHorizontal = toSide === 'left' || toSide === 'right';

  const pts: Point[] = [start, p1];

  if (fromHorizontal && toHorizontal) {
    if (
      (fromSide === 'right' && end.x >= start.x + stub * 2) ||
      (fromSide === 'left' && end.x <= start.x - stub * 2)
    ) {
      const midX = (p1.x + p2.x) / 2;
      pts.push({ x: midX, y: p1.y }, { x: midX, y: p2.y });
    } else {
      const midY = (p1.y + p2.y) / 2;
      pts.push({ x: p1.x, y: midY }, { x: p2.x, y: midY });
    }
  } else if (!fromHorizontal && !toHorizontal) {
    if (
      (fromSide === 'bottom' && end.y >= start.y + stub * 2) ||
      (fromSide === 'top' && end.y <= start.y - stub * 2)
    ) {
      const midY = (p1.y + p2.y) / 2;
      pts.push({ x: p1.x, y: midY }, { x: p2.x, y: midY });
    } else {
      const midX = (p1.x + p2.x) / 2;
      pts.push({ x: midX, y: p1.y }, { x: midX, y: p2.y });
    }
  } else if (fromHorizontal && !toHorizontal) {
    pts.push({ x: p2.x, y: p1.y });
  } else {
    pts.push({ x: p1.x, y: p2.y });
  }

  pts.push(p2, end);
  return simplifyPoints(pts);
}

function simplifyPoints(pts: Point[]): Point[] {
  const result: Point[] = [];
  for (const pt of pts) {
    const prev = result[result.length - 1];
    if (!prev || Math.abs(prev.x - pt.x) > 0.5 || Math.abs(prev.y - pt.y) > 0.5) {
      result.push(pt);
    }
  }
  return result;
}

function pointsToRoundedPath(pts: Point[], radius: number): string {
  if (pts.length === 0) return '';
  if (pts.length === 1) return `M ${pts[0].x} ${pts[0].y}`;
  if (pts.length === 2) {
    return `M ${pts[0].x} ${pts[0].y} L ${pts[1].x} ${pts[1].y}`;
  }

  let d = `M ${pts[0].x} ${pts[0].y}`;
  for (let i = 1; i < pts.length - 1; i++) {
    const prev = pts[i - 1];
    const curr = pts[i];
    const next = pts[i + 1];

    const v1 = { x: curr.x - prev.x, y: curr.y - prev.y };
    const v2 = { x: next.x - curr.x, y: next.y - curr.y };
    const len1 = Math.hypot(v1.x, v1.y);
    const len2 = Math.hypot(v2.x, v2.y);

    if (len1 < 1 || len2 < 1) {
      d += ` L ${curr.x} ${curr.y}`;
      continue;
    }

    const r = Math.min(radius, len1 / 2, len2 / 2);
    const inPt = {
      x: curr.x - (v1.x / len1) * r,
      y: curr.y - (v1.y / len1) * r,
    };
    const outPt = {
      x: curr.x + (v2.x / len2) * r,
      y: curr.y + (v2.y / len2) * r,
    };
    d += ` L ${inPt.x} ${inPt.y} Q ${curr.x} ${curr.y} ${outPt.x} ${outPt.y}`;
  }
  const last = pts[pts.length - 1];
  d += ` L ${last.x} ${last.y}`;
  return d;
}

function getPolylineMidpoint(pts: Point[]): Point {
  if (pts.length === 0) return { x: 0, y: 0 };
  if (pts.length === 1) return pts[0];

  let total = 0;
  const lengths: number[] = [];
  for (let i = 0; i < pts.length - 1; i++) {
    const len = Math.hypot(pts[i + 1].x - pts[i].x, pts[i + 1].y - pts[i].y);
    lengths.push(len);
    total += len;
  }

  let target = total / 2;
  for (let i = 0; i < lengths.length; i++) {
    if (target <= lengths[i] || i === lengths.length - 1) {
      const ratio = lengths[i] === 0 ? 0 : target / lengths[i];
      return {
        x: pts[i].x + (pts[i + 1].x - pts[i].x) * ratio,
        y: pts[i].y + (pts[i + 1].y - pts[i].y) * ratio,
      };
    }
    target -= lengths[i];
  }
  return pts[0];
}

export function getEdgeEndpoints(
  edge: FlowEdge,
  nodeMap: Map<string, FlowNode>
): { start: Point; end: Point } | null {
  const fromNode = nodeMap.get(edge.fromNodeId);
  const toNode = nodeMap.get(edge.toNodeId);
  if (!fromNode || !toNode) return null;
  return {
    start: getPortPoint(fromNode, edge.fromPort),
    end: getPortPoint(toNode, edge.toPort),
  };
}

// ADD: Picks the closest port on a node to a target canvas coordinate
export function getNearestPort(node: FlowNode, pt: Point): PortSide {
  const sides: PortSide[] = ['top', 'right', 'bottom', 'left'];
  let best: PortSide = 'top';
  let bestDist = Infinity;
  for (const side of sides) {
    const p = getPortPoint(node, side);
    const d = Math.hypot(p.x - pt.x, p.y - pt.y);
    if (d < bestDist) {
      bestDist = d;
      best = side;
    }
  }
  return best;
}

// ADD: Computes SVG shape path/props inside a width x height box accounting for stroke inset
export function getNodeShapeSvgPath(
  shape: FlowNode['shape'],
  width: number,
  height: number,
  strokeWidth: number
): { kind: 'rect'; rx: number; inset: number } | { kind: 'ellipse'; inset: number } | { kind: 'polygon'; points: string } {
  const inset = Math.max(1, strokeWidth / 2 + 0.5);
  const w = Math.max(4, width - inset * 2);
  const h = Math.max(4, height - inset * 2);

  if (shape === 'rect') {
    return { kind: 'rect', rx: 2, inset };
  }
  if (shape === 'rounded') {
    return { kind: 'rect', rx: Math.min(12, w / 4, h / 4), inset };
  }
  if (shape === 'pill') {
    return { kind: 'rect', rx: Math.min(w, h) / 2, inset };
  }
  if (shape === 'circle') {
    return { kind: 'ellipse', inset };
  }
  if (shape === 'diamond') {
    const cx = width / 2;
    const cy = height / 2;
    const pts = `${cx},${inset} ${width - inset},${cy} ${cx},${height - inset} ${inset},${cy}`;
    return { kind: 'polygon', points: pts };
  }
  // ADD: Parallelogram (I/O) shape
  const skew = Math.min(20, w * 0.18);
  const pts = `${inset + skew},${inset} ${width - inset},${inset} ${width - inset - skew},${height - inset} ${inset},${height - inset}`;
  return { kind: 'polygon', points: pts };
}
