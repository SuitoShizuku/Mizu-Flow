// ADD: Core TypeScript data models for Mizu-Flow projects, nodes, edges, and global themes

export type NodeKind = 'shape' | 'text' | 'image';

export type NodeShape =
  | 'rect'
  | 'rounded'
  | 'pill'
  | 'diamond'
  | 'circle'
  | 'parallelogram';

export type BorderStyleKind = 'solid' | 'dashed' | 'dotted';

export type PortSide = 'top' | 'right' | 'bottom' | 'left';

export type EdgeRouteType = 'orthogonal' | 'bezier' | 'straight';

export type ArrowCapType = 'none' | 'arrow' | 'dot';

export interface NodeStyle {
  backgroundColor: string;
  borderWidth: number;
  borderColor: string;
  borderStyle: BorderStyleKind;
  fontSize: number;
  fontFamily: string;
  textColor: string;
}

export interface FlowNode {
  id: string;
  kind: NodeKind;
  shape: NodeShape;
  x: number;
  y: number;
  width: number;
  height: number;
  text: string;
  imageData?: string;
  logoId?: string;
  style: NodeStyle;
  zIndex: number;
}

export interface EdgeStyle {
  strokeColor: string;
  strokeWidth: number;
  lineStyle: BorderStyleKind;
  routeType: EdgeRouteType;
  arrowStart: ArrowCapType;
  arrowEnd: ArrowCapType;
  labelBackgroundColor: string;
  labelBorderColor: string;
  labelBorderWidth: number;
  labelBorderStyle: BorderStyleKind;
  textColor: string;
  fontSize: number;
  fontFamily: string;
}

export interface FlowEdge {
  id: string;
  fromNodeId: string;
  fromPort: PortSide;
  toNodeId: string;
  toPort: PortSide;
  label: string;
  style: EdgeStyle;
}

export interface ElementThemeStyle extends NodeStyle {
  frameShape: NodeShape;
}

export interface ArrowThemeStyle extends EdgeStyle {}

export interface ProjectTheme {
  presetId: string;
  name: string;
  canvasBackground: string;
  gridColor: string;
  showGrid: boolean;
  textBlock: ElementThemeStyle;
  arrow: ArrowThemeStyle;
  image: ElementThemeStyle;
}

export interface ViewportState {
  x: number;
  y: number;
  zoom: number;
}

export interface FlowProject {
  id: string;
  version: 1;
  name: string;
  note: string;
  createdAt: string;
  updatedAt: string;
  theme: ProjectTheme;
  nodes: FlowNode[];
  edges: FlowEdge[];
  viewport: ViewportState;
}

export interface FontOption {
  id: string;
  label: string;
  value: string;
}
