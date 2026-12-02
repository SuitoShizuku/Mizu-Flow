// EDIT: Interactive SVG + HTML flowchart canvas with wheel zoom, drag pan, double-click text placement, and right-click context menus

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Circle,
  Copy,
  CopyPlus,
  Diamond,
  Download,
  ImagePlus,
  Pencil,
  RectangleHorizontal,
  Square,
  Trash2,
  Type,
} from 'lucide-react';
import {
  FlowEdge,
  FlowNode,
  FlowProject,
  NodeKind,
  NodeShape,
  PortSide,
  ViewportState,
} from '../types/project';
import {
  computeEdgePath,
  getDashArray,
  getEdgeEndpoints,
  getNearestPort,
  getNodeShapeSvgPath,
  getPortPoint,
  Point,
} from '../utils/geometry';
import { SERVICE_LOGOS, ServiceLogoItem } from '../data/serviceLogos';

export type CanvasToolMode =
  | 'select'
  | 'pan'
  | 'connect'
  | { kind: 'shape' | 'text'; shape: NodeShape };

interface FlowCanvasProps {
  project: FlowProject;
  toolMode: CanvasToolMode;
  snapToGrid: boolean;
  selectedNodeIds: string[];
  selectedEdgeId: string | null;
  onSelectNodes: (ids: string[]) => void;
  onSelectEdge: (id: string | null) => void;
  onUpdateNodes: (
    updater: (nodes: FlowNode[]) => FlowNode[],
    recordHistory?: boolean
  ) => void;
  onCreateEdge: (
    fromNodeId: string,
    fromPort: PortSide,
    toNodeId: string,
    toPort: PortSide
  ) => void;
  onUpdateEdge: (
    edgeId: string,
    updater: (edge: FlowEdge) => FlowEdge,
    recordHistory?: boolean
  ) => void;
  onViewportChange: (viewport: ViewportState) => void;
  onDropLogo: (logo: ServiceLogoItem, x: number, y: number) => void;
  onDropFiles: (files: FileList, x: number, y: number) => void;
  onPlaceShapeAt: (
    kind: NodeKind,
    shape: NodeShape,
    x: number,
    y: number
  ) => string;
  onFinishPlaceTool: () => void;
  onCopyNodes: (nodeIds: string[]) => void;
  onDuplicateNodes: (nodeIds: string[]) => void;
  onDeleteSelection: (overrideNodeIds?: string[], overrideEdgeId?: string | null) => void;
  onExportSelectionPng: (nodeIds: string[]) => void;
  onOpenLogoPanel: () => void;
}

type ResizeHandle = 'nw' | 'n' | 'ne' | 'e' | 'se' | 's' | 'sw' | 'w';

interface DragMoveState {
  type: 'move';
  startClient: Point;
  initialPositions: Map<string, Point>;
  moved: boolean;
}

interface ResizeState {
  type: 'resize';
  nodeId: string;
  handle: ResizeHandle;
  startClient: Point;
  initialRect: { x: number; y: number; width: number; height: number };
  resized: boolean;
}

interface PanState {
  type: 'pan';
  startClient: Point;
  initialViewport: ViewportState;
  moved: boolean;
  clearOnClick: boolean;
}

interface MarqueeState {
  type: 'marquee';
  startWorld: Point;
  currentWorld: Point;
}

interface ConnectState {
  type: 'connect';
  fromNodeId: string;
  fromPort: PortSide;
  currentWorld: Point;
  hoverTarget?: { nodeId: string; port: PortSide };
}

interface ReattachEdgeState {
  type: 'reattach';
  edgeId: string;
  end: 'from' | 'to';
  currentWorld: Point;
  hoverTarget?: { nodeId: string; port: PortSide };
}

type InteractionState =
  | DragMoveState
  | ResizeState
  | PanState
  | MarqueeState
  | ConnectState
  | ReattachEdgeState
  | null;

type ContextMenuState =
  | {
      kind: 'canvas';
      clientX: number;
      clientY: number;
      worldX: number;
      worldY: number;
    }
  | {
      kind: 'node';
      clientX: number;
      clientY: number;
      targetNodeIds: string[];
    }
  | {
      kind: 'edge';
      clientX: number;
      clientY: number;
      edgeId: string;
    }
  | null;

const GRID_STEP = 16;

function snapValue(val: number, enabled: boolean): number {
  return enabled ? Math.round(val / GRID_STEP) * GRID_STEP : Math.round(val);
}

const NodeShapeSvg: React.FC<{ node: FlowNode }> = React.memo(({ node }) => {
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
  const stroke = node.style.borderWidth <= 0 ? 'none' : node.style.borderColor;

  return (
    <svg
      width={node.width}
      height={node.height}
      className="pointer-events-none absolute inset-0 block"
      overflow="visible"
    >
      {geom.kind === 'rect' && (
        <rect
          x={geom.inset}
          y={geom.inset}
          width={Math.max(4, node.width - geom.inset * 2)}
          height={Math.max(4, node.height - geom.inset * 2)}
          rx={geom.rx}
          fill={fill}
          stroke={stroke}
          strokeWidth={node.style.borderWidth}
          strokeDasharray={dash}
        />
      )}
      {geom.kind === 'ellipse' && (
        <ellipse
          cx={node.width / 2}
          cy={node.height / 2}
          rx={Math.max(2, node.width / 2 - geom.inset)}
          ry={Math.max(2, node.height / 2 - geom.inset)}
          fill={fill}
          stroke={stroke}
          strokeWidth={node.style.borderWidth}
          strokeDasharray={dash}
        />
      )}
      {geom.kind === 'polygon' && (
        <polygon
          points={geom.points}
          fill={fill}
          stroke={stroke}
          strokeWidth={node.style.borderWidth}
          strokeDasharray={dash}
          strokeLinejoin="round"
        />
      )}
    </svg>
  );
});

export const FlowCanvas: React.FC<FlowCanvasProps> = ({
  project,
  toolMode,
  snapToGrid,
  selectedNodeIds,
  selectedEdgeId,
  onSelectNodes,
  onSelectEdge,
  onUpdateNodes,
  onCreateEdge,
  onUpdateEdge,
  onViewportChange,
  onDropLogo,
  onDropFiles,
  onPlaceShapeAt,
  onFinishPlaceTool,
  onCopyNodes,
  onDuplicateNodes,
  onDeleteSelection,
  onExportSelectionPng,
  onOpenLogoPanel,
}) => {
  const containerRef = useRef<HTMLDivElement>(null);
  const [interaction, setInteraction] = useState<InteractionState>(null);
  const [hoveredNodeId, setHoveredNodeId] = useState<string | null>(null);
  const [editingNodeId, setEditingNodeId] = useState<string | null>(null);
  const [editingEdgeId, setEditingEdgeId] = useState<string | null>(null);
  const [spacePressed, setSpacePressed] = useState(false);
  const [guides, setGuides] = useState<{ x?: number; y?: number }>({});
  const [contextMenu, setContextMenu] = useState<ContextMenuState>(null);

  const viewport = project.viewport;
  const viewportRef = useRef(viewport);
  viewportRef.current = viewport;

  const nodeMap = useMemo(
    () => new Map(project.nodes.map((n) => [n.id, n])),
    [project.nodes]
  );

  const clientToWorld = useCallback(
    (clientX: number, clientY: number): Point => {
      const rect = containerRef.current?.getBoundingClientRect();
      const vp = viewportRef.current;
      if (!rect) return { x: clientX, y: clientY };
      return {
        x: (clientX - rect.left - vp.x) / vp.zoom,
        y: (clientY - rect.top - vp.y) / vp.zoom,
      };
    },
    []
  );

  // EDIT: Non-passive wheel listener so mouse wheel scroll always zooms cleanly toward the pointer
  useEffect(() => {
    const el = containerRef.current;
    if (!el) return;

    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const vp = viewportRef.current;
      const pointerX = e.clientX - rect.left;
      const pointerY = e.clientY - rect.top;
      const factor = e.deltaY < 0 ? 1.1 : 0.9;
      const nextZoom = Math.min(
        2.5,
        Math.max(0.25, Number((vp.zoom * factor).toFixed(2)))
      );
      const scale = nextZoom / vp.zoom;
      onViewportChange({
        zoom: nextZoom,
        x: pointerX - (pointerX - vp.x) * scale,
        y: pointerY - (pointerY - vp.y) * scale,
      });
    };

    el.addEventListener('wheel', onWheel, { passive: false });
    return () => el.removeEventListener('wheel', onWheel);
  }, [onViewportChange]);

  // ADD: Space key pan shortcut and Escape key to dismiss context menu
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setContextMenu(null);
      }
      if (
        e.code === 'Space' &&
        !editingNodeId &&
        !editingEdgeId &&
        document.activeElement?.tagName !== 'INPUT' &&
        document.activeElement?.tagName !== 'TEXTAREA'
      ) {
        e.preventDefault();
        setSpacePressed(true);
      }
    };
    const onKeyUp = (e: KeyboardEvent) => {
      if (e.code === 'Space') {
        setSpacePressed(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('keyup', onKeyUp);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('keyup', onKeyUp);
    };
  }, [editingNodeId, editingEdgeId]);

  const findTargetAtPoint = useCallback(
    (worldPt: Point, excludeNodeId?: string) => {
      for (let i = project.nodes.length - 1; i >= 0; i--) {
        const n = project.nodes[i];
        if (n.id === excludeNodeId) continue;
        const margin = 18;
        if (
          worldPt.x >= n.x - margin &&
          worldPt.x <= n.x + n.width + margin &&
          worldPt.y >= n.y - margin &&
          worldPt.y <= n.y + n.height + margin
        ) {
          return {
            nodeId: n.id,
            port: getNearestPort(n, worldPt),
          };
        }
      }
      return undefined;
    },
    [project.nodes]
  );

  // ADD: Global pointer move/up handlers while dragging, resizing, connecting, or panning
  useEffect(() => {
    if (!interaction) return;

    const handlePointerMove = (e: PointerEvent) => {
      if (interaction.type === 'pan') {
        const dx = e.clientX - interaction.startClient.x;
        const dy = e.clientY - interaction.startClient.y;
        if (Math.hypot(dx, dy) > 3) {
          interaction.moved = true;
        }
        onViewportChange({
          ...interaction.initialViewport,
          x: interaction.initialViewport.x + dx,
          y: interaction.initialViewport.y + dy,
        });
        return;
      }

      if (interaction.type === 'move') {
        const dx = (e.clientX - interaction.startClient.x) / viewport.zoom;
        const dy = (e.clientY - interaction.startClient.y) / viewport.zoom;
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
          interaction.moved = true;
        }

        let guideX: number | undefined;
        let guideY: number | undefined;
        let adjDx = dx;
        let adjDy = dy;

        if (interaction.initialPositions.size === 1) {
          const [movingId, initPos] = Array.from(interaction.initialPositions.entries())[0];
          const movingNode = nodeMap.get(movingId);
          if (movingNode) {
            const rawX = initPos.x + dx;
            const rawY = initPos.y + dy;
            const cx = rawX + movingNode.width / 2;
            const cy = rawY + movingNode.height / 2;
            const threshold = 6;

            for (const other of project.nodes) {
              if (other.id === movingId) continue;
              const ocx = other.x + other.width / 2;
              const ocy = other.y + other.height / 2;

              if (Math.abs(cx - ocx) < threshold) {
                adjDx = ocx - movingNode.width / 2 - initPos.x;
                guideX = ocx;
              } else if (Math.abs(rawX - other.x) < threshold) {
                adjDx = other.x - initPos.x;
                guideX = other.x;
              }

              if (Math.abs(cy - ocy) < threshold) {
                adjDy = ocy - movingNode.height / 2 - initPos.y;
                guideY = ocy;
              } else if (Math.abs(rawY - other.y) < threshold) {
                adjDy = other.y - initPos.y;
                guideY = other.y;
              }
            }
          }
        }
        setGuides({ x: guideX, y: guideY });

        onUpdateNodes(
          (nodes) =>
            nodes.map((n) => {
              const init = interaction.initialPositions.get(n.id);
              if (!init) return n;
              return {
                ...n,
                x:
                  guideX !== undefined && interaction.initialPositions.size === 1
                    ? Math.round(init.x + adjDx)
                    : snapValue(init.x + adjDx, snapToGrid),
                y:
                  guideY !== undefined && interaction.initialPositions.size === 1
                    ? Math.round(init.y + adjDy)
                    : snapValue(init.y + adjDy, snapToGrid),
              };
            }),
          false
        );
        return;
      }

      if (interaction.type === 'resize') {
        const dx = (e.clientX - interaction.startClient.x) / viewport.zoom;
        const dy = (e.clientY - interaction.startClient.y) / viewport.zoom;
        if (Math.abs(dx) > 1 || Math.abs(dy) > 1) {
          interaction.resized = true;
        }
        const { x, y, width, height } = interaction.initialRect;
        const minW = 56;
        const minH = 40;
        let nx = x;
        let ny = y;
        let nw = width;
        let nh = height;

        if (interaction.handle.includes('e')) {
          nw = Math.max(minW, snapValue(width + dx, snapToGrid));
        }
        if (interaction.handle.includes('s')) {
          nh = Math.max(minH, snapValue(height + dy, snapToGrid));
        }
        if (interaction.handle.includes('w')) {
          const right = x + width;
          nx = Math.min(right - minW, snapValue(x + dx, snapToGrid));
          nw = right - nx;
        }
        if (interaction.handle.includes('n')) {
          const bottom = y + height;
          ny = Math.min(bottom - minH, snapValue(y + dy, snapToGrid));
          nh = bottom - ny;
        }

        onUpdateNodes(
          (nodes) =>
            nodes.map((n) =>
              n.id === interaction.nodeId
                ? { ...n, x: nx, y: ny, width: nw, height: nh }
                : n
            ),
          false
        );
        return;
      }

      if (interaction.type === 'marquee') {
        const worldPt = clientToWorld(e.clientX, e.clientY);
        setInteraction((prev) =>
          prev && prev.type === 'marquee' ? { ...prev, currentWorld: worldPt } : prev
        );
        return;
      }

      if (interaction.type === 'connect') {
        const worldPt = clientToWorld(e.clientX, e.clientY);
        const target = findTargetAtPoint(worldPt, interaction.fromNodeId);
        setInteraction((prev) =>
          prev && prev.type === 'connect'
            ? { ...prev, currentWorld: worldPt, hoverTarget: target }
            : prev
        );
        return;
      }

      if (interaction.type === 'reattach') {
        const worldPt = clientToWorld(e.clientX, e.clientY);
        const target = findTargetAtPoint(worldPt);
        setInteraction((prev) =>
          prev && prev.type === 'reattach'
            ? { ...prev, currentWorld: worldPt, hoverTarget: target }
            : prev
        );
      }
    };

    const handlePointerUp = () => {
      setGuides({});

      if (interaction.type === 'pan' && !interaction.moved && interaction.clearOnClick) {
        onSelectNodes([]);
        onSelectEdge(null);
      } else if (interaction.type === 'move' && interaction.moved) {
        onUpdateNodes((nodes) => nodes, true);
      } else if (interaction.type === 'resize' && interaction.resized) {
        onUpdateNodes((nodes) => nodes, true);
      } else if (interaction.type === 'marquee') {
        const x1 = Math.min(interaction.startWorld.x, interaction.currentWorld.x);
        const y1 = Math.min(interaction.startWorld.y, interaction.currentWorld.y);
        const x2 = Math.max(interaction.startWorld.x, interaction.currentWorld.x);
        const y2 = Math.max(interaction.startWorld.y, interaction.currentWorld.y);

        if (x2 - x1 > 6 || y2 - y1 > 6) {
          const hitIds = project.nodes
            .filter(
              (n) =>
                n.x + n.width >= x1 &&
                n.x <= x2 &&
                n.y + n.height >= y1 &&
                n.y <= y2
            )
            .map((n) => n.id);
          onSelectNodes(hitIds);
          onSelectEdge(null);
        }
      } else if (interaction.type === 'connect' && interaction.hoverTarget) {
        onCreateEdge(
          interaction.fromNodeId,
          interaction.fromPort,
          interaction.hoverTarget.nodeId,
          interaction.hoverTarget.port
        );
      } else if (interaction.type === 'reattach' && interaction.hoverTarget) {
        const target = interaction.hoverTarget;
        onUpdateEdge(
          interaction.edgeId,
          (edge) => {
            if (interaction.end === 'from') {
              if (target.nodeId === edge.toNodeId) return edge;
              return { ...edge, fromNodeId: target.nodeId, fromPort: target.port };
            }
            if (target.nodeId === edge.fromNodeId) return edge;
            return { ...edge, toNodeId: target.nodeId, toPort: target.port };
          },
          true
        );
      }

      setInteraction(null);
    };

    window.addEventListener('pointermove', handlePointerMove);
    window.addEventListener('pointerup', handlePointerUp);
    return () => {
      window.removeEventListener('pointermove', handlePointerMove);
      window.removeEventListener('pointerup', handlePointerUp);
    };
  }, [
    interaction,
    viewport.zoom,
    snapToGrid,
    nodeMap,
    project.nodes,
    clientToWorld,
    findTargetAtPoint,
    onViewportChange,
    onUpdateNodes,
    onSelectNodes,
    onSelectEdge,
    onCreateEdge,
    onUpdateEdge,
  ]);

  const handleCanvasPointerDown = (e: React.PointerEvent<HTMLDivElement>) => {
    setContextMenu(null);
    setEditingNodeId(null);
    setEditingEdgeId(null);

    if (e.button === 1 || toolMode === 'pan' || spacePressed) {
      e.preventDefault();
      setInteraction({
        type: 'pan',
        startClient: { x: e.clientX, y: e.clientY },
        initialViewport: { ...viewport },
        moved: false,
        clearOnClick: true,
      });
      return;
    }

    if (e.button !== 0) return;

    // EDIT: If a shape/text placement tool is active from toolbar or number keys, place at click position
    if (typeof toolMode === 'object') {
      const worldPt = clientToWorld(e.clientX, e.clientY);
      const w = toolMode.kind === 'text' ? 168 : toolMode.shape === 'circle' ? 104 : 160;
      const h = toolMode.kind === 'text' ? 56 : toolMode.shape === 'circle' ? 104 : 84;
      const newId = onPlaceShapeAt(
        toolMode.kind,
        toolMode.shape,
        snapValue(worldPt.x - w / 2, snapToGrid),
        snapValue(worldPt.y - h / 2, snapToGrid)
      );
      if (toolMode.kind === 'text') {
        setEditingNodeId(newId);
      }
      if (!e.shiftKey) {
        onFinishPlaceTool();
      }
      return;
    }

    // EDIT: Shift + left-drag on empty canvas performs marquee multi-selection; plain drag pans canvas, single click deselects
    if (e.shiftKey) {
      const worldPt = clientToWorld(e.clientX, e.clientY);
      setInteraction({
        type: 'marquee',
        startWorld: worldPt,
        currentWorld: worldPt,
      });
      return;
    }

    setInteraction({
      type: 'pan',
      startClient: { x: e.clientX, y: e.clientY },
      initialViewport: { ...viewport },
      moved: false,
      clearOnClick: true,
    });
  };

  // EDIT: Double-click on empty canvas places a text block and opens inline editing immediately
  const handleCanvasDoubleClick = (e: React.MouseEvent<HTMLDivElement>) => {
    if (toolMode === 'pan' || spacePressed) return;
    const worldPt = clientToWorld(e.clientX, e.clientY);
    const w = 168;
    const h = 56;
    const newId = onPlaceShapeAt(
      'text',
      'rect',
      snapValue(worldPt.x - w / 2, snapToGrid),
      snapValue(worldPt.y - h / 2, snapToGrid)
    );
    setEditingNodeId(newId);
  };

  // EDIT: Right-click on empty canvas opens object insertion dropdown menu
  const handleCanvasContextMenu = (e: React.MouseEvent<HTMLDivElement>) => {
    e.preventDefault();
    setEditingNodeId(null);
    setEditingEdgeId(null);
    const worldPt = clientToWorld(e.clientX, e.clientY);
    setContextMenu({
      kind: 'canvas',
      clientX: e.clientX,
      clientY: e.clientY,
      worldX: worldPt.x,
      worldY: worldPt.y,
    });
  };

  const handleNodePointerDown = (e: React.PointerEvent, node: FlowNode) => {
    e.stopPropagation();
    setContextMenu(null);
    if (editingNodeId === node.id) return;
    setEditingNodeId(null);
    setEditingEdgeId(null);

    if (e.button === 1 || toolMode === 'pan' || spacePressed) {
      setInteraction({
        type: 'pan',
        startClient: { x: e.clientX, y: e.clientY },
        initialViewport: { ...viewport },
        moved: false,
        clearOnClick: false,
      });
      return;
    }

    if (e.button !== 0) return;

    if (toolMode === 'connect') {
      const worldPt = clientToWorld(e.clientX, e.clientY);
      const port = getNearestPort(node, worldPt);
      onSelectNodes([node.id]);
      onSelectEdge(null);
      setInteraction({
        type: 'connect',
        fromNodeId: node.id,
        fromPort: port,
        currentWorld: worldPt,
      });
      return;
    }

    let nextSelection: string[];
    if (e.shiftKey) {
      nextSelection = selectedNodeIds.includes(node.id)
        ? selectedNodeIds.filter((id) => id !== node.id)
        : [...selectedNodeIds, node.id];
    } else if (selectedNodeIds.includes(node.id)) {
      nextSelection = selectedNodeIds;
    } else {
      nextSelection = [node.id];
    }

    onSelectEdge(null);
    onSelectNodes(nextSelection);

    const initialPositions = new Map<string, Point>();
    for (const id of nextSelection) {
      const target = nodeMap.get(id);
      if (target) {
        initialPositions.set(id, { x: target.x, y: target.y });
      }
    }

    setInteraction({
      type: 'move',
      startClient: { x: e.clientX, y: e.clientY },
      initialPositions,
      moved: false,
    });
  };

  // EDIT: Right-click on node opens copy/duplicate/delete/PNG-export dropdown menu
  const handleNodeContextMenu = (e: React.MouseEvent, node: FlowNode) => {
    e.preventDefault();
    e.stopPropagation();
    setEditingNodeId(null);
    setEditingEdgeId(null);

    const targetIds = selectedNodeIds.includes(node.id)
      ? selectedNodeIds
      : [node.id];

    if (!selectedNodeIds.includes(node.id)) {
      onSelectEdge(null);
      onSelectNodes(targetIds);
    }

    setContextMenu({
      kind: 'node',
      clientX: e.clientX,
      clientY: e.clientY,
      targetNodeIds: targetIds,
    });
  };

  const handlePortPointerDown = (
    e: React.PointerEvent,
    nodeId: string,
    port: PortSide
  ) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    setContextMenu(null);
    setEditingNodeId(null);
    setEditingEdgeId(null);
    const node = nodeMap.get(nodeId);
    if (!node) return;
    const pt = getPortPoint(node, port);
    setInteraction({
      type: 'connect',
      fromNodeId: nodeId,
      fromPort: port,
      currentWorld: pt,
    });
  };

  const handleResizePointerDown = (
    e: React.PointerEvent,
    node: FlowNode,
    handle: ResizeHandle
  ) => {
    e.stopPropagation();
    if (e.button !== 0) return;
    setContextMenu(null);
    setInteraction({
      type: 'resize',
      nodeId: node.id,
      handle,
      startClient: { x: e.clientX, y: e.clientY },
      initialRect: {
        x: node.x,
        y: node.y,
        width: node.width,
        height: node.height,
      },
      resized: false,
    });
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    const worldPt = clientToWorld(e.clientX, e.clientY);

    const logoJson = e.dataTransfer.getData('application/x-mizu-logo');
    if (logoJson) {
      try {
        const logo = JSON.parse(logoJson) as ServiceLogoItem;
        onDropLogo(
          logo,
          snapValue(worldPt.x - 72, snapToGrid),
          snapValue(worldPt.y - 56, snapToGrid)
        );
        return;
      } catch {
        // ADD: Ignore malformed drag payload
      }
    }

    const shapeJson = e.dataTransfer.getData('application/x-mizu-shape');
    if (shapeJson) {
      try {
        const parsed = JSON.parse(shapeJson) as {
          kind: NodeKind;
          shape: NodeShape;
        };
        onPlaceShapeAt(
          parsed.kind,
          parsed.shape,
          snapValue(worldPt.x - 80, snapToGrid),
          snapValue(worldPt.y - 44, snapToGrid)
        );
        return;
      } catch {
        // ADD: Ignore malformed drag payload
      }
    }

    if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
      onDropFiles(e.dataTransfer.files, worldPt.x, worldPt.y);
    }
  };

  const sortedNodes = useMemo(
    () => [...project.nodes].sort((a, b) => a.zIndex - b.zIndex),
    [project.nodes]
  );

  const selectedSingleNode =
    selectedNodeIds.length === 1 ? nodeMap.get(selectedNodeIds[0]) ?? null : null;

  const selectedEdge =
    selectedEdgeId ? project.edges.find((ed) => ed.id === selectedEdgeId) ?? null : null;

  const selectedEdgeEndpoints = selectedEdge
    ? getEdgeEndpoints(selectedEdge, nodeMap)
    : null;

  const gridSize = GRID_STEP * viewport.zoom;
  const gridOffsetX = ((viewport.x % gridSize) + gridSize) % gridSize;
  const gridOffsetY = ((viewport.y % gridSize) + gridSize) % gridSize;

  const isPlacing = typeof toolMode === 'object';
  const cursorClass =
    interaction?.type === 'pan' || spacePressed || toolMode === 'pan'
      ? 'cursor-grab active:cursor-grabbing'
      : toolMode === 'connect' || isPlacing
      ? 'cursor-crosshair'
      : 'cursor-default';

  const quickMenuLogos = useMemo(
    () =>
      SERVICE_LOGOS.filter((l) =>
        ['discord', 'cloudflare', 'gmail'].includes(l.id)
      ),
    []
  );

  const clampMenuPos = (cx: number, cy: number, width = 224, height = 320) => {
    const maxX = Math.max(12, window.innerWidth - width - 12);
    const maxY = Math.max(12, window.innerHeight - height - 12);
    return {
      left: Math.min(cx, maxX),
      top: Math.min(cy, maxY),
    };
  };

  return (
    <div
      ref={containerRef}
      onPointerDown={handleCanvasPointerDown}
      onDoubleClick={handleCanvasDoubleClick}
      onContextMenu={handleCanvasContextMenu}
      onDragOver={(e) => e.preventDefault()}
      onDrop={handleDrop}
      className={`relative h-full w-full overflow-hidden select-none ${cursorClass}`}
      style={{
        backgroundColor: project.theme.canvasBackground,
        backgroundImage: project.theme.showGrid
          ? `radial-gradient(circle, ${project.theme.gridColor} 1px, transparent 1px)`
          : undefined,
        backgroundSize: project.theme.showGrid
          ? `${gridSize}px ${gridSize}px`
          : undefined,
        backgroundPosition: project.theme.showGrid
          ? `${gridOffsetX}px ${gridOffsetY}px`
          : undefined,
      }}
    >
      {/* ADD: Transformed world coordinate layer */}
      <div
        className="absolute top-0 left-0 origin-top-left"
        style={{
          transform: `translate(${viewport.x}px, ${viewport.y}px) scale(${viewport.zoom})`,
        }}
      >
        {/* ADD: Alignment guide lines */}
        <svg
          className="pointer-events-none absolute top-0 left-0 overflow-visible"
          width={1}
          height={1}
        >
          {guides.x !== undefined && (
            <line
              x1={guides.x}
              y1={-4000}
              x2={guides.x}
              y2={4000}
              stroke="#0369a1"
              strokeWidth={1 / viewport.zoom}
              strokeDasharray="4 4"
            />
          )}
          {guides.y !== undefined && (
            <line
              x1={-4000}
              y1={guides.y}
              x2={4000}
              y2={guides.y}
              stroke="#0369a1"
              strokeWidth={1 / viewport.zoom}
              strokeDasharray="4 4"
            />
          )}
        </svg>

        {/* ADD: Nodes layer */}
        {sortedNodes.map((node) => {
          const isSelected = selectedNodeIds.includes(node.id);
          const isHovered = hoveredNodeId === node.id;
          const isTarget =
            (interaction?.type === 'connect' || interaction?.type === 'reattach') &&
            interaction.hoverTarget?.nodeId === node.id;
          const showPorts =
            !editingNodeId &&
            (isHovered ||
              isSelected ||
              toolMode === 'connect' ||
              interaction?.type === 'connect' ||
              interaction?.type === 'reattach');

          const nodeCursor =
            editingNodeId === node.id
              ? 'cursor-text'
              : toolMode === 'connect'
              ? 'cursor-crosshair'
              : interaction?.type === 'move' && isSelected
              ? 'cursor-grabbing'
              : 'cursor-grab';

          return (
            <div
              key={node.id}
              onPointerDown={(e) => handleNodePointerDown(e, node)}
              onContextMenu={(e) => handleNodeContextMenu(e, node)}
              onPointerEnter={() => setHoveredNodeId(node.id)}
              onPointerLeave={() =>
                setHoveredNodeId((prev) => (prev === node.id ? null : prev))
              }
              onDoubleClick={(e) => {
                e.stopPropagation();
                setContextMenu(null);
                setEditingNodeId(node.id);
                onSelectNodes([node.id]);
              }}
              style={{
                left: node.x,
                top: node.y,
                width: node.width,
                height: node.height,
                zIndex: node.zIndex,
              }}
              className={`group absolute ${nodeCursor}`}
            >
              <NodeShapeSvg node={node} />

              {/* ADD: Node content (image + caption OR text block) */}
              {node.kind === 'image' ? (
                <div className="relative z-10 flex h-full w-full flex-col items-center justify-center p-2.5">
                  {node.imageData ? (
                    <img
                      src={node.imageData}
                      alt={node.text || '画像'}
                      className="pointer-events-none min-h-0 w-full flex-1 object-contain"
                      draggable={false}
                    />
                  ) : (
                    <div className="flex flex-1 items-center justify-center text-[11px] text-[var(--text-muted)]">
                      画像なし
                    </div>
                  )}
                  {editingNodeId === node.id ? (
                    <input
                      autoFocus
                      value={node.text}
                      onPointerDown={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        onUpdateNodes(
                          (nodes) =>
                            nodes.map((n) =>
                              n.id === node.id ? { ...n, text: e.target.value } : n
                            ),
                          false
                        )
                      }
                      onBlur={() => {
                        setEditingNodeId(null);
                        onUpdateNodes((nodes) => nodes, true);
                      }}
                      onKeyDown={(e) => {
                        if (e.key === 'Enter' || e.key === 'Escape') {
                          setEditingNodeId(null);
                          onUpdateNodes((nodes) => nodes, true);
                        }
                      }}
                      className="mt-1 w-full cursor-text rounded bg-white/90 px-1 py-0.5 text-center outline-none ring-1 ring-[#0369a1]"
                      style={{
                        fontSize: node.style.fontSize,
                        fontFamily: node.style.fontFamily,
                        color: node.style.textColor,
                      }}
                      placeholder="ラベル"
                    />
                  ) : (
                    node.text && (
                      <div
                        className="mt-1 w-full truncate text-center leading-tight"
                        style={{
                          fontSize: node.style.fontSize,
                          fontFamily: node.style.fontFamily,
                          color: node.style.textColor,
                        }}
                      >
                        {node.text}
                      </div>
                    )
                  )}
                </div>
              ) : (
                <div className="relative z-10 flex h-full w-full items-center justify-center p-3">
                  {editingNodeId === node.id ? (
                    <textarea
                      autoFocus
                      value={node.text}
                      onPointerDown={(e) => e.stopPropagation()}
                      onChange={(e) =>
                        onUpdateNodes(
                          (nodes) =>
                            nodes.map((n) =>
                              n.id === node.id ? { ...n, text: e.target.value } : n
                            ),
                          false
                        )
                      }
                      onBlur={() => {
                        setEditingNodeId(null);
                        onUpdateNodes((nodes) => nodes, true);
                      }}
                      onKeyDown={(e) => {
                        if ((e.ctrlKey || e.metaKey) && e.key === 'Enter') {
                          setEditingNodeId(null);
                          onUpdateNodes((nodes) => nodes, true);
                        } else if (e.key === 'Escape') {
                          setEditingNodeId(null);
                        }
                      }}
                      className="h-full w-full cursor-text resize-none bg-transparent text-center leading-snug outline-none"
                      style={{
                        fontSize: node.style.fontSize,
                        fontFamily: node.style.fontFamily,
                        color: node.style.textColor,
                      }}
                    />
                  ) : (
                    <div
                      className="w-full whitespace-pre-wrap break-words text-center leading-snug"
                      style={{
                        fontSize: node.style.fontSize,
                        fontFamily: node.style.fontFamily,
                        color: node.style.textColor,
                      }}
                    >
                      {node.text || (
                        <span className="opacity-40">ダブルクリックで編集</span>
                      )}
                    </div>
                  )}
                </div>
              )}

              {/* ADD: Selection outline */}
              {(isSelected || isTarget) && (
                <div
                  className="pointer-events-none absolute -inset-[3px] rounded-[4px]"
                  style={{
                    border: isTarget
                      ? '1.5px dashed #0284c7'
                      : '1.5px solid #0369a1',
                  }}
                />
              )}

              {/* ADD: 4-side connection ports */}
              {showPorts &&
                (['top', 'right', 'bottom', 'left'] as PortSide[]).map((side) => {
                  const posStyle: React.CSSProperties =
                    side === 'top'
                      ? { left: '50%', top: -5, transform: 'translateX(-50%)' }
                      : side === 'right'
                      ? { right: -5, top: '50%', transform: 'translateY(-50%)' }
                      : side === 'bottom'
                      ? { left: '50%', bottom: -5, transform: 'translateX(-50%)' }
                      : { left: -5, top: '50%', transform: 'translateY(-50%)' };

                  const isSnapPort =
                    isTarget && interaction?.hoverTarget?.port === side;

                  return (
                    <button
                      key={side}
                      type="button"
                      title="ドラッグして矢印を接続"
                      onPointerDown={(e) => handlePortPointerDown(e, node.id, side)}
                      style={posStyle}
                      className={`absolute z-30 h-2.5 w-2.5 cursor-crosshair rounded-full border transition-transform ${
                        isSnapPort
                          ? 'scale-125 border-white bg-[#0284c7]'
                          : 'border-[#0369a1] bg-white hover:scale-125 hover:bg-[#0369a1]'
                      }`}
                    />
                  );
                })}
            </div>
          );
        })}

        {/* ADD: Edges SVG overlay */}
        <svg
          className="pointer-events-none absolute top-0 left-0 overflow-visible"
          style={{ zIndex: 100 }}
          width={1}
          height={1}
        >
          <defs>
            {project.edges.map((edge) => (
              <React.Fragment key={`defs-${edge.id}`}>
                {edge.style.arrowEnd === 'arrow' && (
                  <marker
                    id={`canvas-arrow-end-${edge.id}`}
                    viewBox="0 0 10 10"
                    refX="8.5"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto-start-reverse"
                  >
                    <path
                      d="M 0 1.5 L 9 5 L 0 8.5 z"
                      fill={
                        selectedEdgeId === edge.id
                          ? '#0369a1'
                          : edge.style.strokeColor
                      }
                    />
                  </marker>
                )}
                {edge.style.arrowEnd === 'dot' && (
                  <marker
                    id={`canvas-arrow-end-${edge.id}`}
                    viewBox="0 0 10 10"
                    refX="5"
                    refY="5"
                    markerWidth="5"
                    markerHeight="5"
                  >
                    <circle
                      cx="5"
                      cy="5"
                      r="3.5"
                      fill={
                        selectedEdgeId === edge.id
                          ? '#0369a1'
                          : edge.style.strokeColor
                      }
                    />
                  </marker>
                )}
                {edge.style.arrowStart === 'arrow' && (
                  <marker
                    id={`canvas-arrow-start-${edge.id}`}
                    viewBox="0 0 10 10"
                    refX="1.5"
                    refY="5"
                    markerWidth="6"
                    markerHeight="6"
                    orient="auto"
                  >
                    <path
                      d="M 10 1.5 L 1 5 L 10 8.5 z"
                      fill={
                        selectedEdgeId === edge.id
                          ? '#0369a1'
                          : edge.style.strokeColor
                      }
                    />
                  </marker>
                )}
                {edge.style.arrowStart === 'dot' && (
                  <marker
                    id={`canvas-arrow-start-${edge.id}`}
                    viewBox="0 0 10 10"
                    refX="5"
                    refY="5"
                    markerWidth="5"
                    markerHeight="5"
                  >
                    <circle
                      cx="5"
                      cy="5"
                      r="3.5"
                      fill={
                        selectedEdgeId === edge.id
                          ? '#0369a1'
                          : edge.style.strokeColor
                      }
                    />
                  </marker>
                )}
              </React.Fragment>
            ))}
            <marker
              id="preview-arrow"
              viewBox="0 0 10 10"
              refX="8.5"
              refY="5"
              markerWidth="6"
              markerHeight="6"
              orient="auto"
            >
              <path d="M 0 1.5 L 9 5 L 0 8.5 z" fill="#0369a1" />
            </marker>
          </defs>

          {project.edges.map((edge) => {
            const endpoints = getEdgeEndpoints(edge, nodeMap);
            if (!endpoints) return null;
            const computed = computeEdgePath(
              endpoints.start,
              endpoints.end,
              edge.fromPort,
              edge.toPort,
              edge.style.routeType
            );
            const isSelected = selectedEdgeId === edge.id;
            const dash = getDashArray(edge.style.lineStyle, edge.style.strokeWidth);

            return (
              <g key={edge.id}>
                <path
                  d={computed.d}
                  fill="none"
                  stroke="transparent"
                  strokeWidth={14}
                  className="pointer-events-auto cursor-pointer"
                  onPointerDown={(e) => {
                    e.stopPropagation();
                    setContextMenu(null);
                    onSelectNodes([]);
                    onSelectEdge(edge.id);
                    setEditingNodeId(null);
                  }}
                  onDoubleClick={(e) => {
                    e.stopPropagation();
                    setContextMenu(null);
                    onSelectNodes([]);
                    onSelectEdge(edge.id);
                    setEditingEdgeId(edge.id);
                  }}
                  onContextMenu={(e) => {
                    e.preventDefault();
                    e.stopPropagation();
                    onSelectNodes([]);
                    onSelectEdge(edge.id);
                    setContextMenu({
                      kind: 'edge',
                      clientX: e.clientX,
                      clientY: e.clientY,
                      edgeId: edge.id,
                    });
                  }}
                />
                <path
                  d={computed.d}
                  fill="none"
                  stroke={isSelected ? '#0369a1' : edge.style.strokeColor}
                  strokeWidth={
                    isSelected
                      ? edge.style.strokeWidth + 0.75
                      : edge.style.strokeWidth
                  }
                  strokeDasharray={dash}
                  strokeLinecap="round"
                  strokeLinejoin="round"
                  markerEnd={
                    edge.style.arrowEnd !== 'none'
                      ? `url(#canvas-arrow-end-${edge.id})`
                      : undefined
                  }
                  markerStart={
                    edge.style.arrowStart !== 'none'
                      ? `url(#canvas-arrow-start-${edge.id})`
                      : undefined
                  }
                />
              </g>
            );
          })}

          {interaction?.type === 'connect' &&
            (() => {
              const fromNode = nodeMap.get(interaction.fromNodeId);
              if (!fromNode) return null;
              const start = getPortPoint(fromNode, interaction.fromPort);
              let end = interaction.currentWorld;
              let toSide: PortSide = 'left';
              if (interaction.hoverTarget) {
                const targetNode = nodeMap.get(interaction.hoverTarget.nodeId);
                if (targetNode) {
                  end = getPortPoint(targetNode, interaction.hoverTarget.port);
                  toSide = interaction.hoverTarget.port;
                }
              }
              const preview = computeEdgePath(
                start,
                end,
                interaction.fromPort,
                toSide,
                project.theme.arrow.routeType
              );
              return (
                <path
                  d={preview.d}
                  fill="none"
                  stroke="#0369a1"
                  strokeWidth={2}
                  strokeDasharray="6 4"
                  markerEnd="url(#preview-arrow)"
                />
              );
            })()}

          {interaction?.type === 'reattach' &&
            (() => {
              const edge = project.edges.find((ed) => ed.id === interaction.edgeId);
              if (!edge) return null;
              const fromNode = nodeMap.get(edge.fromNodeId);
              const toNode = nodeMap.get(edge.toNodeId);
              if (!fromNode || !toNode) return null;
              const start =
                interaction.end === 'from'
                  ? interaction.currentWorld
                  : getPortPoint(fromNode, edge.fromPort);
              const end =
                interaction.end === 'to'
                  ? interaction.currentWorld
                  : getPortPoint(toNode, edge.toPort);
              return (
                <line
                  x1={start.x}
                  y1={start.y}
                  x2={end.x}
                  y2={end.y}
                  stroke="#0369a1"
                  strokeWidth={2}
                  strokeDasharray="5 4"
                />
              );
            })()}
        </svg>

        {/* ADD: Edge labels and endpoint reattach handles */}
        {project.edges.map((edge) => {
          const endpoints = getEdgeEndpoints(edge, nodeMap);
          if (!endpoints) return null;
          const computed = computeEdgePath(
            endpoints.start,
            endpoints.end,
            edge.fromPort,
            edge.toPort,
            edge.style.routeType
          );
          const isEditing = editingEdgeId === edge.id;
          const hasLabel = Boolean(edge.label.trim());

          if (!hasLabel && !isEditing) return null;

          return (
            <div
              key={`label-${edge.id}`}
              style={{
                left: computed.labelPoint.x,
                top: computed.labelPoint.y,
                transform: 'translate(-50%, -50%)',
                zIndex: 110,
              }}
              onPointerDown={(e) => {
                e.stopPropagation();
                setContextMenu(null);
                onSelectNodes([]);
                onSelectEdge(edge.id);
              }}
              onDoubleClick={(e) => {
                e.stopPropagation();
                setContextMenu(null);
                setEditingEdgeId(edge.id);
              }}
              onContextMenu={(e) => {
                e.preventDefault();
                e.stopPropagation();
                onSelectNodes([]);
                onSelectEdge(edge.id);
                setContextMenu({
                  kind: 'edge',
                  clientX: e.clientX,
                  clientY: e.clientY,
                  edgeId: edge.id,
                });
              }}
              className="absolute"
            >
              {isEditing ? (
                <input
                  autoFocus
                  value={edge.label}
                  onPointerDown={(e) => e.stopPropagation()}
                  onChange={(e) =>
                    onUpdateEdge(
                      edge.id,
                      (prev) => ({ ...prev, label: e.target.value }),
                      false
                    )
                  }
                  onBlur={() => {
                    setEditingEdgeId(null);
                    onUpdateEdge(edge.id, (prev) => prev, true);
                  }}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === 'Escape') {
                      setEditingEdgeId(null);
                      onUpdateEdge(edge.id, (prev) => prev, true);
                    }
                  }}
                  placeholder="ラベル"
                  className="min-w-[72px] cursor-text rounded px-2 py-0.5 text-center outline-none ring-1 ring-[#0369a1]"
                  style={{
                    backgroundColor: edge.style.labelBackgroundColor,
                    color: edge.style.textColor,
                    fontSize: edge.style.fontSize,
                    fontFamily: edge.style.fontFamily,
                  }}
                />
              ) : (
                <div
                  className="cursor-pointer whitespace-nowrap rounded px-2 py-0.5"
                  style={{
                    backgroundColor: edge.style.labelBackgroundColor,
                    borderColor:
                      selectedEdgeId === edge.id
                        ? '#0369a1'
                        : edge.style.labelBorderColor,
                    borderWidth: edge.style.labelBorderWidth,
                    borderStyle: edge.style.labelBorderStyle,
                    color: edge.style.textColor,
                    fontSize: edge.style.fontSize,
                    fontFamily: edge.style.fontFamily,
                  }}
                >
                  {edge.label}
                </div>
              )}
            </div>
          );
        })}

        {/* ADD: Reattach endpoint handles for the selected edge */}
        {selectedEdge && selectedEdgeEndpoints && (
          <>
            <button
              type="button"
              title="始点をドラッグして付け替え"
              onPointerDown={(e) => {
                e.stopPropagation();
                setInteraction({
                  type: 'reattach',
                  edgeId: selectedEdge.id,
                  end: 'from',
                  currentWorld: selectedEdgeEndpoints.start,
                });
              }}
              style={{
                left: selectedEdgeEndpoints.start.x - 5,
                top: selectedEdgeEndpoints.start.y - 5,
                zIndex: 120,
              }}
              className="absolute h-2.5 w-2.5 cursor-move rounded-full border border-[#0369a1] bg-white"
            />
            <button
              type="button"
              title="終点をドラッグして付け替え"
              onPointerDown={(e) => {
                e.stopPropagation();
                setInteraction({
                  type: 'reattach',
                  edgeId: selectedEdge.id,
                  end: 'to',
                  currentWorld: selectedEdgeEndpoints.end,
                });
              }}
              style={{
                left: selectedEdgeEndpoints.end.x - 5,
                top: selectedEdgeEndpoints.end.y - 5,
                zIndex: 120,
              }}
              className="absolute h-2.5 w-2.5 cursor-move rounded-full border border-[#0369a1] bg-[#0369a1]"
            />
          </>
        )}

        {/* ADD: 8-point resize handles for single selected node */}
        {selectedSingleNode && !editingNodeId && (
          <>
            {(
              [
                { h: 'nw', x: selectedSingleNode.x, y: selectedSingleNode.y, cursor: 'nwse-resize' },
                { h: 'n', x: selectedSingleNode.x + selectedSingleNode.width / 2, y: selectedSingleNode.y, cursor: 'ns-resize' },
                { h: 'ne', x: selectedSingleNode.x + selectedSingleNode.width, y: selectedSingleNode.y, cursor: 'nesw-resize' },
                { h: 'e', x: selectedSingleNode.x + selectedSingleNode.width, y: selectedSingleNode.y + selectedSingleNode.height / 2, cursor: 'ew-resize' },
                { h: 'se', x: selectedSingleNode.x + selectedSingleNode.width, y: selectedSingleNode.y + selectedSingleNode.height, cursor: 'nwse-resize' },
                { h: 's', x: selectedSingleNode.x + selectedSingleNode.width / 2, y: selectedSingleNode.y + selectedSingleNode.height, cursor: 'ns-resize' },
                { h: 'sw', x: selectedSingleNode.x, y: selectedSingleNode.y + selectedSingleNode.height, cursor: 'nesw-resize' },
                { h: 'w', x: selectedSingleNode.x, y: selectedSingleNode.y + selectedSingleNode.height / 2, cursor: 'ew-resize' },
              ] as { h: ResizeHandle; x: number; y: number; cursor: string }[]
            ).map((item) => (
              <div
                key={item.h}
                onPointerDown={(e) =>
                  handleResizePointerDown(e, selectedSingleNode, item.h)
                }
                style={{
                  left: item.x - 4,
                  top: item.y - 4,
                  cursor: item.cursor,
                  zIndex: 130,
                }}
                className="absolute h-2 w-2 rounded-[2px] border border-[#0369a1] bg-white"
              />
            ))}
          </>
        )}

        {/* ADD: Marquee selection box (Shift + Drag) */}
        {interaction?.type === 'marquee' && (
          <div
            className="pointer-events-none absolute border border-[#0369a1] bg-[#0369a1]/10"
            style={{
              left: Math.min(interaction.startWorld.x, interaction.currentWorld.x),
              top: Math.min(interaction.startWorld.y, interaction.currentWorld.y),
              width: Math.abs(interaction.currentWorld.x - interaction.startWorld.x),
              height: Math.abs(interaction.currentWorld.y - interaction.startWorld.y),
              zIndex: 200,
            }}
          />
        )}
      </div>

      {/* EDIT: Right-click dropdown context menus */}
      {contextMenu && (
        <div
          onPointerDown={(e) => e.stopPropagation()}
          onDoubleClick={(e) => e.stopPropagation()}
          onContextMenu={(e) => e.preventDefault()}
          style={{
            position: 'fixed',
            ...clampMenuPos(
              contextMenu.clientX,
              contextMenu.clientY,
              224,
              contextMenu.kind === 'canvas' ? 356 : 188
            ),
            zIndex: 1000,
          }}
          className="w-[224px] rounded-[10px] border border-[var(--border-hairline)] bg-[var(--bg-card)] p-1.5 shadow-[var(--shadow-float)] animate-enter"
        >
          {contextMenu.kind === 'canvas' && (
            <div className="flex flex-col gap-0.5">
              <div className="px-2 py-1 text-[11px] font-medium text-[var(--text-muted)]">
                ここにオブジェクトを配置
              </div>
              {(
                [
                  {
                    label: 'テキストブロック',
                    kind: 'text' as const,
                    shape: 'rect' as const,
                    icon: <Type size={15} strokeWidth={1.5} />,
                  },
                  {
                    label: '四角形',
                    kind: 'shape' as const,
                    shape: 'rect' as const,
                    icon: <Square size={15} strokeWidth={1.5} />,
                  },
                  {
                    label: '角丸四角形',
                    kind: 'shape' as const,
                    shape: 'rounded' as const,
                    icon: <RectangleHorizontal size={15} strokeWidth={1.5} />,
                  },
                  {
                    label: 'ひし形 (条件分岐)',
                    kind: 'shape' as const,
                    shape: 'diamond' as const,
                    icon: <Diamond size={15} strokeWidth={1.5} />,
                  },
                  {
                    label: '円',
                    kind: 'shape' as const,
                    shape: 'circle' as const,
                    icon: <Circle size={15} strokeWidth={1.5} />,
                  },
                  {
                    label: 'ピル (開始・終了)',
                    kind: 'shape' as const,
                    shape: 'pill' as const,
                    icon: <RectangleHorizontal size={15} strokeWidth={1.5} />,
                  },
                ] as const
              ).map((item) => (
                <button
                  key={`${item.kind}-${item.shape}`}
                  type="button"
                  onClick={() => {
                    const w = item.kind === 'text' ? 168 : item.shape === 'circle' ? 104 : 160;
                    const h = item.kind === 'text' ? 56 : item.shape === 'circle' ? 104 : 84;
                    const newId = onPlaceShapeAt(
                      item.kind,
                      item.shape,
                      snapValue(contextMenu.worldX - w / 2, snapToGrid),
                      snapValue(contextMenu.worldY - h / 2, snapToGrid)
                    );
                    setContextMenu(null);
                    if (item.kind === 'text') {
                      setEditingNodeId(newId);
                    }
                  }}
                  className="flex h-8 w-full items-center gap-2.5 rounded-[6px] px-2 text-left text-[12px] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)]"
                >
                  <span className="text-[var(--text-secondary)]">{item.icon}</span>
                  <span>{item.label}</span>
                </button>
              ))}

              <div className="my-1 h-px bg-[var(--border-hairline)]" />

              <div className="px-2 py-1 text-[11px] font-medium text-[var(--text-muted)]">
                サービスロゴを配置
              </div>
              <div className="grid grid-cols-3 gap-1 px-1 pb-1">
                {quickMenuLogos.map((logo) => (
                  <button
                    key={logo.id}
                    type="button"
                    onClick={() => {
                      onDropLogo(
                        logo,
                        snapValue(contextMenu.worldX - 72, snapToGrid),
                        snapValue(contextMenu.worldY - 56, snapToGrid)
                      );
                      setContextMenu(null);
                    }}
                    className="flex flex-col items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] py-1.5 text-[10px] text-[var(--text-secondary)] transition-colors hover:border-[var(--accent)] hover:text-[var(--text-primary)]"
                  >
                    <svg viewBox="0 0 24 24" className="h-4 w-4">
                      <g dangerouslySetInnerHTML={{ __html: logo.svgBody }} />
                    </svg>
                    <span className="max-w-full truncate px-1">{logo.name}</span>
                  </button>
                ))}
              </div>
              <button
                type="button"
                onClick={() => {
                  onOpenLogoPanel();
                  setContextMenu(null);
                }}
                className="flex h-8 w-full items-center gap-2.5 rounded-[6px] px-2 text-left text-[12px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
              >
                <ImagePlus size={15} strokeWidth={1.5} />
                <span>ロゴ・画像一覧を開く</span>
              </button>
            </div>
          )}

          {contextMenu.kind === 'node' && (
            <div className="flex flex-col gap-0.5">
              <div className="px-2 py-1 text-[11px] font-medium text-[var(--text-muted)]">
                {contextMenu.targetNodeIds.length > 1
                  ? `${contextMenu.targetNodeIds.length}個のブロック`
                  : 'ブロック操作'}
              </div>
              <button
                type="button"
                onClick={() => {
                  onCopyNodes(contextMenu.targetNodeIds);
                  setContextMenu(null);
                }}
                className="flex h-8 w-full items-center justify-between rounded-[6px] px-2 text-[12px] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)]"
              >
                <span className="flex items-center gap-2">
                  <Copy size={14} strokeWidth={1.5} className="text-[var(--text-secondary)]" />
                  <span>コピー</span>
                </span>
                <span className="font-mono-meta text-[10px] text-[var(--text-muted)]">
                  Ctrl+C
                </span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onDuplicateNodes(contextMenu.targetNodeIds);
                  setContextMenu(null);
                }}
                className="flex h-8 w-full items-center justify-between rounded-[6px] px-2 text-[12px] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)]"
              >
                <span className="flex items-center gap-2">
                  <CopyPlus size={14} strokeWidth={1.5} className="text-[var(--text-secondary)]" />
                  <span>複製</span>
                </span>
                <span className="font-mono-meta text-[10px] text-[var(--text-muted)]">
                  Ctrl+D
                </span>
              </button>

              {contextMenu.targetNodeIds.length >= 2 && (
                <>
                  <div className="my-1 h-px bg-[var(--border-hairline)]" />
                  <button
                    type="button"
                    onClick={() => {
                      onExportSelectionPng(contextMenu.targetNodeIds);
                      setContextMenu(null);
                    }}
                    className="flex h-8 w-full items-center gap-2 rounded-[6px] px-2 text-left text-[12px] font-medium text-[var(--accent)] transition-colors hover:bg-[var(--accent-soft)]"
                  >
                    <Download size={14} strokeWidth={1.5} />
                    <span>選択範囲をPNG書き出し</span>
                  </button>
                </>
              )}

              <div className="my-1 h-px bg-[var(--border-hairline)]" />
              <button
                type="button"
                onClick={() => {
                  onDeleteSelection(contextMenu.targetNodeIds, null);
                  setContextMenu(null);
                }}
                className="flex h-8 w-full items-center justify-between rounded-[6px] px-2 text-[12px] text-[var(--negative)] transition-colors hover:bg-red-50"
              >
                <span className="flex items-center gap-2">
                  <Trash2 size={14} strokeWidth={1.5} />
                  <span>削除</span>
                </span>
                <span className="font-mono-meta text-[10px] opacity-70">Del</span>
              </button>
            </div>
          )}

          {contextMenu.kind === 'edge' && (
            <div className="flex flex-col gap-0.5">
              <button
                type="button"
                onClick={() => {
                  setEditingEdgeId(contextMenu.edgeId);
                  setContextMenu(null);
                }}
                className="flex h-8 w-full items-center gap-2 rounded-[6px] px-2 text-left text-[12px] text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)]"
              >
                <Pencil size={14} strokeWidth={1.5} className="text-[var(--text-secondary)]" />
                <span>ラベルを編集</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  onDeleteSelection([], contextMenu.edgeId);
                  setContextMenu(null);
                }}
                className="flex h-8 w-full items-center gap-2 rounded-[6px] px-2 text-left text-[12px] text-[var(--negative)] transition-colors hover:bg-red-50"
              >
                <Trash2 size={14} strokeWidth={1.5} />
                <span>矢印を削除</span>
              </button>
            </div>
          )}
        </div>
      )}
    </div>
  );
};
