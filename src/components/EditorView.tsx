// ADD: Full flowchart workspace editor with toolbar, canvas, collapsible logos/notes, and theme inspector

import React, { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowUpRight,
  Circle,
  Diamond,
  Download,
  FileCode2,
  Grid,
  Hand,
  ImagePlus,
  Maximize2,
  Minus,
  MousePointer2,
  Palette,
  Plus,
  RectangleHorizontal,
  Redo2,
  Square,
  Type,
  Undo2,
  Upload,
} from 'lucide-react';
import {
  FlowEdge,
  FlowNode,
  FlowProject,
  NodeKind,
  NodeShape,
  NodeStyle,
  ProjectTheme,
  ViewportState,
} from '../types/project';
import { BatchApplyOptions, applyThemeToProjectElements } from '../data/themes';
import { ServiceLogoItem, serviceLogoToDataUrl } from '../data/serviceLogos';
import { createId } from '../utils/id';
// EDIT: Import selection PNG export helper
import {
  downloadProjectSvg,
  downloadSelectionAsPng,
  getProjectBounds,
} from '../utils/exportSvg';
import {
  exportProjectJson,
  parseImportedProjectsJson,
  readImageFileAsDataUrl,
} from '../utils/storage';
import { CanvasToolMode, FlowCanvas } from './FlowCanvas';
import { LogoQuickPanel } from './LogoQuickPanel';
import { ProjectNotePanel } from './ProjectNotePanel';
import { InspectorTab, RightInspector } from './RightInspector';

interface EditorViewProps {
  project: FlowProject;
  onChangeProject: (project: FlowProject) => void;
  onImportAsNewProject: (projects: FlowProject[]) => void;
  onBackHome: () => void;
}

const MAX_HISTORY = 40;

export const EditorView: React.FC<EditorViewProps> = ({
  project,
  onChangeProject,
  onImportAsNewProject,
  onBackHome,
}) => {
  const [toolMode, setToolMode] = useState<CanvasToolMode>('select');
  const [snapToGrid, setSnapToGrid] = useState(true);
  const [selectedNodeIds, setSelectedNodeIds] = useState<string[]>([]);
  const [selectedEdgeId, setSelectedEdgeId] = useState<string | null>(null);
  const [isLogoPanelOpen, setIsLogoPanelOpen] = useState(true);
  const [isNoteOpen, setIsNoteOpen] = useState(false);
  const [isInspectorOpen, setIsInspectorOpen] = useState(true);
  const [inspectorTab, setInspectorTab] = useState<InspectorTab>('theme');
  const [historyPast, setHistoryPast] = useState<FlowProject[]>([]);
  const [historyFuture, setHistoryFuture] = useState<FlowProject[]>([]);
  const [clipboardNodes, setClipboardNodes] = useState<FlowNode[]>([]);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const jsonInputRef = useRef<HTMLInputElement>(null);
  const projectRef = useRef(project);
  projectRef.current = project;

  const showStatus = useCallback((msg: string) => {
    setStatusMessage(msg);
    window.setTimeout(() => {
      setStatusMessage((prev) => (prev === msg ? null : prev));
    }, 2600);
  }, []);

  const commitProject = useCallback(
    (next: FlowProject, recordHistory = true) => {
      if (recordHistory) {
        setHistoryPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), projectRef.current]);
        setHistoryFuture([]);
      }
      onChangeProject({
        ...next,
        updatedAt: new Date().toISOString(),
      });
    },
    [onChangeProject]
  );

  const handleUndo = useCallback(() => {
    setHistoryPast((prev) => {
      if (prev.length === 0) return prev;
      const previous = prev[prev.length - 1];
      setHistoryFuture((fut) => [projectRef.current, ...fut.slice(0, MAX_HISTORY - 1)]);
      onChangeProject(previous);
      setSelectedNodeIds([]);
      setSelectedEdgeId(null);
      return prev.slice(0, -1);
    });
  }, [onChangeProject]);

  const handleRedo = useCallback(() => {
    setHistoryFuture((fut) => {
      if (fut.length === 0) return fut;
      const next = fut[0];
      setHistoryPast((prev) => [...prev.slice(-(MAX_HISTORY - 1)), projectRef.current]);
      onChangeProject(next);
      setSelectedNodeIds([]);
      setSelectedEdgeId(null);
      return fut.slice(1);
    });
  }, [onChangeProject]);

  const getViewportCenter = useCallback(() => {
    const vp = projectRef.current.viewport;
    const approxW = Math.max(400, window.innerWidth - 360);
    const approxH = Math.max(320, window.innerHeight - 100);
    return {
      x: Math.round((approxW / 2 - vp.x) / vp.zoom),
      y: Math.round((approxH / 2 - vp.y) / vp.zoom),
    };
  }, []);

  // EDIT: Returns created node ID so double-click text placement can immediately start editing
  const addShapeNode = useCallback(
    (
      kind: NodeKind,
      shape: NodeShape,
      x?: number,
      y?: number,
      customText?: string
    ): string => {
      const curr = projectRef.current;
      const center = getViewportCenter();
      const width = kind === 'text' ? 168 : shape === 'circle' ? 104 : 160;
      const height = kind === 'text' ? 56 : shape === 'circle' ? 104 : 84;
      const maxZ = curr.nodes.reduce((m, n) => Math.max(m, n.zIndex), 0);

      const baseStyle = curr.theme.textBlock;
      const node: FlowNode = {
        id: createId('node'),
        kind,
        shape,
        x: x ?? center.x - width / 2,
        y: y ?? center.y - height / 2,
        width,
        height,
        text:
          customText ??
          (kind === 'text'
            ? ''
            : shape === 'diamond'
            ? '条件分岐'
            : '処理ステップ'),
        style: {
          backgroundColor:
            kind === 'text' ? 'transparent' : baseStyle.backgroundColor,
          borderWidth: kind === 'text' ? 0 : baseStyle.borderWidth,
          borderColor: baseStyle.borderColor,
          borderStyle: baseStyle.borderStyle,
          fontSize: baseStyle.fontSize,
          fontFamily: baseStyle.fontFamily,
          textColor: baseStyle.textColor,
        },
        zIndex: maxZ + 1,
      };

      commitProject({
        ...curr,
        nodes: [...curr.nodes, node],
      });
      setSelectedNodeIds([node.id]);
      setSelectedEdgeId(null);
      setInspectorTab('element');
      return node.id;
    },
    [commitProject, getViewportCenter]
  );

  const insertServiceLogo = useCallback(
    (logo: ServiceLogoItem, x?: number, y?: number) => {
      const curr = projectRef.current;
      const center = getViewportCenter();
      const width = 144;
      const height = 112;
      const maxZ = curr.nodes.reduce((m, n) => Math.max(m, n.zIndex), 0);
      const imgStyle = curr.theme.image;

      const node: FlowNode = {
        id: createId('node'),
        kind: 'image',
        shape: imgStyle.frameShape,
        x: x ?? center.x - width / 2,
        y: y ?? center.y - height / 2,
        width,
        height,
        text: logo.name,
        logoId: logo.id,
        imageData: serviceLogoToDataUrl(logo),
        style: {
          backgroundColor: imgStyle.backgroundColor,
          borderWidth: imgStyle.borderWidth,
          borderColor: imgStyle.borderColor,
          borderStyle: imgStyle.borderStyle,
          fontSize: imgStyle.fontSize,
          fontFamily: imgStyle.fontFamily,
          textColor: imgStyle.textColor,
        },
        zIndex: maxZ + 1,
      };

      commitProject({
        ...curr,
        nodes: [...curr.nodes, node],
      });
      setSelectedNodeIds([node.id]);
      setSelectedEdgeId(null);
      setInspectorTab('element');
    },
    [commitProject, getViewportCenter]
  );

  const importImageFiles = useCallback(
    async (files: FileList | File[], dropX?: number, dropY?: number) => {
      const fileArray = Array.from(files);
      const created: FlowNode[] = [];
      const curr = projectRef.current;
      const center = getViewportCenter();
      let maxZ = curr.nodes.reduce((m, n) => Math.max(m, n.zIndex), 0);

      for (let i = 0; i < fileArray.length; i++) {
        try {
          const parsed = await readImageFileAsDataUrl(fileArray[i]);
          maxZ += 1;
          created.push({
            id: createId('node'),
            kind: 'image',
            shape: curr.theme.image.frameShape,
            x: (dropX ?? center.x - parsed.width / 2) + i * 24,
            y: (dropY ?? center.y - parsed.height / 2) + i * 24,
            width: parsed.width,
            height: parsed.height,
            text: parsed.label,
            imageData: parsed.dataUrl,
            style: {
              backgroundColor: curr.theme.image.backgroundColor,
              borderWidth: curr.theme.image.borderWidth,
              borderColor: curr.theme.image.borderColor,
              borderStyle: curr.theme.image.borderStyle,
              fontSize: curr.theme.image.fontSize,
              fontFamily: curr.theme.image.fontFamily,
              textColor: curr.theme.image.textColor,
            },
            zIndex: maxZ,
          });
        } catch (err) {
          showStatus(
            err instanceof Error ? err.message : '画像の読み込みに失敗しました'
          );
        }
      }

      if (created.length > 0) {
        commitProject({
          ...curr,
          nodes: [...curr.nodes, ...created],
        });
        setSelectedNodeIds(created.map((n) => n.id));
        setSelectedEdgeId(null);
        setInspectorTab('element');
        showStatus(`${created.length}件の画像を追加しました`);
      }
    },
    [commitProject, getViewportCenter, showStatus]
  );

  // EDIT: Supports deleting current selection or explicit context-menu target IDs
  const deleteSelection = useCallback(
    (overrideNodeIds?: string[], overrideEdgeId?: string | null) => {
      const curr = projectRef.current;
      const targetNodeIds = overrideNodeIds ?? selectedNodeIds;
      const targetEdgeId =
        overrideEdgeId !== undefined ? overrideEdgeId : selectedEdgeId;

      if (targetNodeIds.length > 0) {
        const removed = new Set(targetNodeIds);
        commitProject({
          ...curr,
          nodes: curr.nodes.filter((n) => !removed.has(n.id)),
          edges: curr.edges.filter(
            (e) => !removed.has(e.fromNodeId) && !removed.has(e.toNodeId)
          ),
        });
        setSelectedNodeIds([]);
      } else if (targetEdgeId) {
        commitProject({
          ...curr,
          edges: curr.edges.filter((e) => e.id !== targetEdgeId),
        });
        setSelectedEdgeId(null);
      }
    },
    [commitProject, selectedEdgeId, selectedNodeIds]
  );

  // ADD: Copies specified nodes to internal clipboard
  const copyNodes = useCallback(
    (nodeIds: string[]) => {
      if (nodeIds.length === 0) return;
      const idSet = new Set(nodeIds);
      setClipboardNodes(
        projectRef.current.nodes.filter((n) => idSet.has(n.id))
      );
      showStatus(`${nodeIds.length}個の要素をコピーしました`);
    },
    [showStatus]
  );

  const duplicateNodes = useCallback(
    (nodeIds: string[]) => {
      if (nodeIds.length === 0) return;
      const curr = projectRef.current;
      const idSet = new Set(nodeIds);
      const targets = curr.nodes.filter((n) => idSet.has(n.id));
      let maxZ = curr.nodes.reduce((m, n) => Math.max(m, n.zIndex), 0);
      const clones = targets.map((n) => {
        maxZ += 1;
        return {
          ...n,
          id: createId('node'),
          x: n.x + 24,
          y: n.y + 24,
          style: { ...n.style },
          zIndex: maxZ,
        };
      });
      commitProject({
        ...curr,
        nodes: [...curr.nodes, ...clones],
      });
      setSelectedNodeIds(clones.map((c) => c.id));
      setSelectedEdgeId(null);
    },
    [commitProject]
  );

  // ADD: Keyboard shortcuts and clipboard image/node paste
  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      const target = e.target as HTMLElement | null;
      const isEditingText =
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT';

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 's') {
        e.preventDefault();
        exportProjectJson(projectRef.current);
        showStatus('JSONファイルをダウンロードしました');
        return;
      }

      if (isEditingText) return;

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z') {
        e.preventDefault();
        if (e.shiftKey) {
          handleRedo();
        } else {
          handleUndo();
        }
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'y') {
        e.preventDefault();
        handleRedo();
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'c') {
        copyNodes(selectedNodeIds);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'd') {
        e.preventDefault();
        duplicateNodes(selectedNodeIds);
        return;
      }

      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'a') {
        e.preventDefault();
        setSelectedNodeIds(projectRef.current.nodes.map((n) => n.id));
        setSelectedEdgeId(null);
        return;
      }

      if (e.key === 'Delete' || e.key === 'Backspace') {
        e.preventDefault();
        deleteSelection();
        return;
      }

      if (e.key.toLowerCase() === 'v') setToolMode('select');
      if (e.key.toLowerCase() === 'h') setToolMode('pan');
      if (e.key.toLowerCase() === 'c' && !e.ctrlKey && !e.metaKey) {
        setToolMode('connect');
      }

      // ADD: Number keys 1-9 switch tools in exact left-toolbar order
      if (!e.ctrlKey && !e.metaKey && !e.altKey) {
        switch (e.key) {
          case '1':
            setToolMode('select');
            break;
          case '2':
            setToolMode('pan');
            break;
          case '3':
            setToolMode('connect');
            break;
          case '4':
            setToolMode({ kind: 'shape', shape: 'rect' });
            break;
          case '5':
            setToolMode({ kind: 'shape', shape: 'rounded' });
            break;
          case '6':
            setToolMode({ kind: 'shape', shape: 'diamond' });
            break;
          case '7':
            setToolMode({ kind: 'shape', shape: 'circle' });
            break;
          case '8':
            setToolMode({ kind: 'text', shape: 'rect' });
            break;
          case '9':
            setIsLogoPanelOpen((o) => !o);
            break;
          case 'Escape':
            setToolMode('select');
            break;
        }
      }
    };

    const onPaste = (e: ClipboardEvent) => {
      const target = e.target as HTMLElement | null;
      if (
        target?.tagName === 'INPUT' ||
        target?.tagName === 'TEXTAREA' ||
        target?.tagName === 'SELECT'
      ) {
        return;
      }

      const items = e.clipboardData?.items;
      if (items) {
        const imageFiles: File[] = [];
        for (const item of Array.from(items)) {
          if (item.kind === 'file' && (item.type === 'image/png' || item.type === 'image/svg+xml')) {
            const f = item.getAsFile();
            if (f) imageFiles.push(f);
          }
        }
        if (imageFiles.length > 0) {
          e.preventDefault();
          void importImageFiles(imageFiles);
          return;
        }
      }

      if (clipboardNodes.length > 0) {
        e.preventDefault();
        const curr = projectRef.current;
        let maxZ = curr.nodes.reduce((m, n) => Math.max(m, n.zIndex), 0);
        const pasted = clipboardNodes.map((n) => {
          maxZ += 1;
          return {
            ...n,
            id: createId('node'),
            x: n.x + 28,
            y: n.y + 28,
            style: { ...n.style },
            zIndex: maxZ,
          };
        });
        commitProject({
          ...curr,
          nodes: [...curr.nodes, ...pasted],
        });
        setClipboardNodes(pasted);
        setSelectedNodeIds(pasted.map((p) => p.id));
      }
    };

    window.addEventListener('keydown', onKeyDown);
    window.addEventListener('paste', onPaste);
    return () => {
      window.removeEventListener('keydown', onKeyDown);
      window.removeEventListener('paste', onPaste);
    };
  }, [
    clipboardNodes,
    commitProject,
    copyNodes,
    deleteSelection,
    duplicateNodes,
    handleRedo,
    handleUndo,
    importImageFiles,
    selectedNodeIds,
    showStatus,
  ]);

  const handleFitView = () => {
    const bounds = getProjectBounds(project.nodes, 64);
    const viewW = Math.max(320, window.innerWidth - 360);
    const viewH = Math.max(240, window.innerHeight - 100);
    const zoom = Math.min(
      1.25,
      Math.max(0.3, Math.min(viewW / bounds.width, viewH / bounds.height))
    );
    const roundedZoom = Number(zoom.toFixed(2));
    const offsetX = (viewW - bounds.width * roundedZoom) / 2 - bounds.minX * roundedZoom + 48;
    const offsetY = (viewH - bounds.height * roundedZoom) / 2 - bounds.minY * roundedZoom;
    onChangeProject({
      ...project,
      viewport: { x: offsetX, y: offsetY, zoom: roundedZoom },
    });
  };

  const handleImportJson = async (file: File) => {
    try {
      const text = await file.text();
      const imported = parseImportedProjectsJson(text, true);
      if (imported.length === 0) {
        showStatus('プロジェクトが見つかりませんでした');
        return;
      }
      onImportAsNewProject(imported);
      showStatus(`${imported.length}件のプロジェクトを読み込みました`);
    } catch {
      showStatus('JSONの形式が正しくありません');
    }
  };

  const selectedNodes = useMemo(() => {
    const set = new Set(selectedNodeIds);
    return project.nodes.filter((n) => set.has(n.id));
  }, [project.nodes, selectedNodeIds]);

  const selectedEdge = useMemo(
    () => project.edges.find((e) => e.id === selectedEdgeId) ?? null,
    [project.edges, selectedEdgeId]
  );

  const handleSelectNodes = (ids: string[]) => {
    setSelectedNodeIds(ids);
    if (ids.length > 0) {
      setInspectorTab('element');
    }
  };

  const handleSelectEdge = (id: string | null) => {
    setSelectedEdgeId(id);
    if (id) {
      setInspectorTab('element');
    }
  };

  return (
    <div className="flex h-screen w-screen flex-col overflow-hidden bg-[var(--bg-page)]">
      {/* ADD: Top Editor Header */}
      <header className="flex h-[52px] shrink-0 items-center justify-between gap-3 border-b border-[var(--border-hairline)] bg-[var(--bg-card)] px-3">
        <div className="flex min-w-0 items-center gap-2">
          <button
            type="button"
            onClick={onBackHome}
            className="flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2.5 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)]"
          >
            <ArrowLeft size={15} strokeWidth={1.5} />
            <span className="hidden sm:inline">ホーム</span>
          </button>

          <div className="h-4 w-px bg-[var(--border-hairline)]" />

          <input
            type="text"
            value={project.name}
            onChange={(e) =>
              onChangeProject({
                ...project,
                name: e.target.value,
                updatedAt: new Date().toISOString(),
              })
            }
            aria-label="プロジェクト名"
            className="h-8 min-w-[140px] max-w-[260px] rounded-[6px] border border-transparent px-2 text-[14px] font-medium text-[var(--text-primary)] hover:border-[var(--border-hairline)] focus:border-[var(--accent)] focus:bg-[var(--bg-page)] focus:outline-none"
          />
        </div>

        {/* ADD: Canvas history, grid, and zoom controls */}
        <div className="hidden items-center gap-1 md:flex">
          <button
            type="button"
            onClick={handleUndo}
            disabled={historyPast.length === 0}
            title="元に戻す (Ctrl+Z)"
            className="flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] disabled:opacity-35"
          >
            <Undo2 size={16} strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={handleRedo}
            disabled={historyFuture.length === 0}
            title="やり直す (Ctrl+Y)"
            className="flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] disabled:opacity-35"
          >
            <Redo2 size={16} strokeWidth={1.5} />
          </button>

          <div className="mx-1 h-4 w-px bg-[var(--border-hairline)]" />

          <button
            type="button"
            onClick={() => setSnapToGrid((s) => !s)}
            title="グリッドスナップ切替"
            className={`flex h-8 items-center gap-1.5 rounded-[6px] px-2.5 text-[12px] font-medium transition-colors ${
              snapToGrid
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]'
            }`}
          >
            <Grid size={14} strokeWidth={1.5} />
            <span>スナップ</span>
          </button>

          <div className="mx-1 h-4 w-px bg-[var(--border-hairline)]" />

          <button
            type="button"
            onClick={() =>
              onChangeProject({
                ...project,
                viewport: {
                  ...project.viewport,
                  zoom: Math.max(0.25, Number((project.viewport.zoom - 0.1).toFixed(2))),
                },
              })
            }
            title="縮小"
            className="flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]"
          >
            <Minus size={15} strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeProject({
                ...project,
                viewport: { ...project.viewport, zoom: 1 },
              })
            }
            title="100%に戻す"
            className="font-mono-meta h-8 min-w-[52px] rounded-[6px] px-1.5 text-[12px] text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]"
          >
            {Math.round(project.viewport.zoom * 100)}%
          </button>
          <button
            type="button"
            onClick={() =>
              onChangeProject({
                ...project,
                viewport: {
                  ...project.viewport,
                  zoom: Math.min(2.5, Number((project.viewport.zoom + 0.1).toFixed(2))),
                },
              })
            }
            title="拡大"
            className="flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]"
          >
            <Plus size={15} strokeWidth={1.5} />
          </button>
          <button
            type="button"
            onClick={handleFitView}
            title="全体を表示"
            className="flex h-8 items-center gap-1 rounded-[6px] px-2 text-[12px] text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]"
          >
            <Maximize2 size={14} strokeWidth={1.5} />
            <span>全体</span>
          </button>
        </div>

        {/* ADD: Export / Import / Theme controls */}
        <div className="flex items-center gap-1.5">
          <input
            ref={jsonInputRef}
            type="file"
            accept=".json,application/json"
            className="hidden"
            onChange={(e) => {
              const f = e.target.files?.[0];
              if (f) {
                void handleImportJson(f);
                e.target.value = '';
              }
            }}
          />
          <button
            type="button"
            onClick={() => jsonInputRef.current?.click()}
            title="JSONファイルを読み込む"
            className="flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2.5 text-[12px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)]"
          >
            <Upload size={14} strokeWidth={1.5} />
            <span className="hidden lg:inline">JSON読込</span>
          </button>
          <button
            type="button"
            onClick={() => {
              downloadProjectSvg(project);
              showStatus('SVG画像をダウンロードしました');
            }}
            title="図をSVG画像として書き出し"
            className="flex h-8 items-center gap-1.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2.5 text-[12px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)]"
          >
            <FileCode2 size={14} strokeWidth={1.5} />
            <span className="hidden lg:inline">SVG</span>
          </button>
          <button
            type="button"
            onClick={() => {
              exportProjectJson(project);
              showStatus('JSONファイルをダウンロードしました');
            }}
            title="消えて困るプロジェクトはJSONで保存してください"
            className="flex h-8 items-center gap-1.5 rounded-[8px] bg-[var(--accent)] px-3 text-[12px] font-medium text-white transition-colors hover:bg-[var(--accent-hover)]"
          >
            <Download size={14} strokeWidth={1.5} />
            <span>JSON保存</span>
          </button>
          <button
            type="button"
            onClick={() => {
              setInspectorTab('theme');
              setIsInspectorOpen((v) => (inspectorTab === 'theme' ? !v : true));
            }}
            title="プロジェクト全体テーマ"
            className={`flex h-8 items-center gap-1.5 rounded-[8px] border px-2.5 text-[12px] font-medium transition-colors ${
              isInspectorOpen && inspectorTab === 'theme'
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-primary)] hover:bg-[var(--bg-raised)]'
            }`}
          >
            <Palette size={14} strokeWidth={1.5} />
            <span className="hidden sm:inline">テーマ</span>
          </button>
        </div>
      </header>

      {/* ADD: Main workspace area */}
      <div className="relative flex min-h-0 flex-1 overflow-hidden">
        {/* EDIT: Slim left shape & tool strip with 1-9 number key shortcuts */}
        <nav
          aria-label="描画ツール"
          className="z-20 flex w-12 shrink-0 flex-col items-center gap-1 border-r border-[var(--border-hairline)] bg-[var(--bg-card)] py-2"
        >
          <button
            type="button"
            onClick={() => setToolMode('select')}
            title="選択ツール (1 / V)"
            className={`relative flex h-9 w-9 items-center justify-center rounded-[8px] transition-colors ${
              toolMode === 'select'
                ? 'bg-[var(--accent)] text-white'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]'
            }`}
          >
            <MousePointer2 size={17} strokeWidth={1.5} />
            <span className="font-mono-meta pointer-events-none absolute right-1 bottom-0.5 text-[9px] opacity-65">
              1
            </span>
          </button>
          <button
            type="button"
            onClick={() => setToolMode('pan')}
            title="キャンバス移動 (2 / H / Space)"
            className={`relative flex h-9 w-9 items-center justify-center rounded-[8px] transition-colors ${
              toolMode === 'pan'
                ? 'bg-[var(--accent)] text-white'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]'
            }`}
          >
            <Hand size={17} strokeWidth={1.5} />
            <span className="font-mono-meta pointer-events-none absolute right-1 bottom-0.5 text-[9px] opacity-65">
              2
            </span>
          </button>
          <button
            type="button"
            onClick={() => setToolMode('connect')}
            title="矢印接続モード (3 / C)"
            className={`relative flex h-9 w-9 items-center justify-center rounded-[8px] transition-colors ${
              toolMode === 'connect'
                ? 'bg-[var(--accent)] text-white'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]'
            }`}
          >
            <ArrowUpRight size={17} strokeWidth={1.5} />
            <span className="font-mono-meta pointer-events-none absolute right-1 bottom-0.5 text-[9px] opacity-65">
              3
            </span>
          </button>

          <div className="my-1.5 h-px w-6 bg-[var(--border-hairline)]" />

          {(
            [
              {
                num: '4',
                label: '四角形',
                kind: 'shape' as const,
                shape: 'rect' as const,
                icon: <Square size={17} strokeWidth={1.5} />,
              },
              {
                num: '5',
                label: '角丸四角形',
                kind: 'shape' as const,
                shape: 'rounded' as const,
                icon: <RectangleHorizontal size={17} strokeWidth={1.5} />,
              },
              {
                num: '6',
                label: 'ひし形(条件分岐)',
                kind: 'shape' as const,
                shape: 'diamond' as const,
                icon: <Diamond size={17} strokeWidth={1.5} />,
              },
              {
                num: '7',
                label: '円',
                kind: 'shape' as const,
                shape: 'circle' as const,
                icon: <Circle size={17} strokeWidth={1.5} />,
              },
              {
                num: '8',
                label: 'テキストブロック',
                kind: 'text' as const,
                shape: 'rect' as const,
                icon: <Type size={17} strokeWidth={1.5} />,
              },
            ] as const
          ).map((item) => {
            const isActive =
              typeof toolMode === 'object' &&
              toolMode.kind === item.kind &&
              toolMode.shape === item.shape;
            return (
              <button
                key={`${item.kind}-${item.shape}`}
                type="button"
                draggable
                onDragStart={(e) => {
                  e.dataTransfer.setData(
                    'application/x-mizu-shape',
                    JSON.stringify({ kind: item.kind, shape: item.shape })
                  );
                }}
                onClick={() => {
                  if (isActive) {
                    addShapeNode(item.kind, item.shape);
                    setToolMode('select');
                  } else {
                    setToolMode({ kind: item.kind, shape: item.shape });
                  }
                }}
                title={`${item.label} (${item.num}) ・ クリックで配置モード / ドラッグで直接配置`}
                className={`relative flex h-9 w-9 items-center justify-center rounded-[8px] transition-colors ${
                  isActive
                    ? 'bg-[var(--accent)] text-white'
                    : 'text-[var(--text-secondary)] hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]'
                }`}
              >
                {item.icon}
                <span className="font-mono-meta pointer-events-none absolute right-1 bottom-0.5 text-[9px] opacity-65">
                  {item.num}
                </span>
              </button>
            );
          })}

          <div className="my-1.5 h-px w-6 bg-[var(--border-hairline)]" />

          <button
            type="button"
            onClick={() => setIsLogoPanelOpen((o) => !o)}
            title="ロゴ・画像インポートウィンドウを開閉 (9)"
            className={`relative flex h-9 w-9 items-center justify-center rounded-[8px] transition-colors ${
              isLogoPanelOpen
                ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]'
            }`}
          >
            <ImagePlus size={17} strokeWidth={1.5} />
            <span className="font-mono-meta pointer-events-none absolute right-1 bottom-0.5 text-[9px] opacity-65">
              9
            </span>
          </button>
        </nav>

        {/* ADD: Full-bleed interactive canvas */}
        <div className="relative min-w-0 flex-1">
          <FlowCanvas
            project={project}
            toolMode={toolMode}
            snapToGrid={snapToGrid}
            selectedNodeIds={selectedNodeIds}
            selectedEdgeId={selectedEdgeId}
            onSelectNodes={handleSelectNodes}
            onSelectEdge={handleSelectEdge}
            onUpdateNodes={(updater, recordHistory = false) => {
              commitProject(
                {
                  ...projectRef.current,
                  nodes: updater(projectRef.current.nodes),
                },
                recordHistory
              );
            }}
            onCreateEdge={(fromNodeId, fromPort, toNodeId, toPort) => {
              const curr = projectRef.current;
              const edge: FlowEdge = {
                id: createId('edge'),
                fromNodeId,
                fromPort,
                toNodeId,
                toPort,
                label: '',
                style: { ...curr.theme.arrow },
              };
              commitProject({
                ...curr,
                edges: [...curr.edges, edge],
              });
              setSelectedNodeIds([]);
              setSelectedEdgeId(edge.id);
              setInspectorTab('element');
            }}
            onUpdateEdge={(edgeId, updater, recordHistory = false) => {
              commitProject(
                {
                  ...projectRef.current,
                  edges: projectRef.current.edges.map((e) =>
                    e.id === edgeId ? updater(e) : e
                  ),
                },
                recordHistory
              );
            }}
            onViewportChange={(vp: ViewportState) => {
              onChangeProject({
                ...projectRef.current,
                viewport: vp,
              });
            }}
            onDropLogo={(logo, x, y) => insertServiceLogo(logo, x, y)}
            onDropFiles={(files, x, y) => void importImageFiles(files, x, y)}
            onPlaceShapeAt={(kind, shape, x, y) =>
              addShapeNode(kind, shape, x, y)
            }
            onFinishPlaceTool={() => setToolMode('select')}
            onCopyNodes={copyNodes}
            onDuplicateNodes={duplicateNodes}
            onDeleteSelection={deleteSelection}
            onExportSelectionPng={(nodeIds) => {
              void downloadSelectionAsPng(projectRef.current, nodeIds)
                .then(() => showStatus('選択したブロックをPNG書き出ししました'))
                .catch(() => showStatus('PNG書き出しに失敗しました'));
            }}
            onOpenLogoPanel={() => setIsLogoPanelOpen(true)}
          />

          {/* ADD: Collapsible Quick Service Logo & PNG/SVG import overlay */}
          <div className="pointer-events-none absolute top-3 left-3 z-20">
            <LogoQuickPanel
              isOpen={isLogoPanelOpen}
              onToggle={() => setIsLogoPanelOpen((v) => !v)}
              onInsertLogo={(logo) => insertServiceLogo(logo)}
              onImportImageFiles={(files) => void importImageFiles(files)}
            />
          </div>

          {/* ADD: Collapsible Project Note drawer at bottom-left so it never blocks the diagram */}
          <div className="pointer-events-none absolute bottom-3 left-3 z-20">
            <ProjectNotePanel
              note={project.note}
              isOpen={isNoteOpen}
              onToggle={() => setIsNoteOpen((v) => !v)}
              onChange={(nextNote) =>
                onChangeProject({
                  ...project,
                  note: nextNote,
                  updatedAt: new Date().toISOString(),
                })
              }
            />
          </div>

          {/* EDIT: Quiet bottom-center status/shortcut/backup reminder pill */}
          <div className="pointer-events-none absolute bottom-3 left-1/2 z-10 hidden -translate-x-1/2 xl:flex items-center gap-3 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-card)]/90 px-3 py-1.5 text-[11px] text-[var(--text-muted)] shadow-[var(--shadow-sm)]">
            {statusMessage ? (
              <span className="font-medium text-[var(--accent)]">{statusMessage}</span>
            ) : (
              <span>
                ホイール: ズーム ・ ドラッグ: 移動 ・ Shift+ドラッグ: 範囲選択 ・ 右クリック: メニュー ・ © 2026 SuitoShizuku
              </span>
            )}
          </div>

          {/* ADD: Right Inspector (Selected Element + Project Global Theme) */}
          <div className="pointer-events-none absolute top-3 right-3 z-20">
            <RightInspector
              project={project}
              isOpen={isInspectorOpen}
              activeTab={inspectorTab}
              selectedNodes={selectedNodes}
              selectedEdge={selectedEdge}
              onToggleOpen={() => setIsInspectorOpen((v) => !v)}
              onChangeTab={setInspectorTab}
              onUpdateNodesStyle={(ids, patch: Partial<NodeStyle>) => {
                const set = new Set(ids);
                commitProject({
                  ...projectRef.current,
                  nodes: projectRef.current.nodes.map((n) =>
                    set.has(n.id) ? { ...n, style: { ...n.style, ...patch } } : n
                  ),
                });
              }}
              onUpdateNodesShape={(ids, shape) => {
                const set = new Set(ids);
                commitProject({
                  ...projectRef.current,
                  nodes: projectRef.current.nodes.map((n) =>
                    set.has(n.id) ? { ...n, shape } : n
                  ),
                });
              }}
              onUpdateNodeText={(nodeId, text) => {
                commitProject({
                  ...projectRef.current,
                  nodes: projectRef.current.nodes.map((n) =>
                    n.id === nodeId ? { ...n, text } : n
                  ),
                });
              }}
              onBringForward={(ids) => {
                const set = new Set(ids);
                const maxZ = projectRef.current.nodes.reduce(
                  (m, n) => Math.max(m, n.zIndex),
                  0
                );
                commitProject({
                  ...projectRef.current,
                  nodes: projectRef.current.nodes.map((n) =>
                    set.has(n.id) ? { ...n, zIndex: maxZ + 1 } : n
                  ),
                });
              }}
              onSendBackward={(ids) => {
                const set = new Set(ids);
                const minZ = projectRef.current.nodes.reduce(
                  (m, n) => Math.min(m, n.zIndex),
                  1
                );
                commitProject({
                  ...projectRef.current,
                  nodes: projectRef.current.nodes.map((n) =>
                    set.has(n.id) ? { ...n, zIndex: Math.max(0, minZ - 1) } : n
                  ),
                });
              }}
              onDuplicateNodes={duplicateNodes}
              // EDIT: Wrap deleteSelection so click MouseEvent is not passed as overrideNodeIds
              onDeleteSelection={() => deleteSelection()}
              onUpdateEdge={(edgeId, updater, recordHistory = true) => {
                commitProject(
                  {
                    ...projectRef.current,
                    edges: projectRef.current.edges.map((e) =>
                      e.id === edgeId ? updater(e) : e
                    ),
                  },
                  recordHistory
                );
              }}
              onUpdateThemeDraft={(nextTheme: ProjectTheme) => {
                onChangeProject({
                  ...projectRef.current,
                  theme: nextTheme,
                  updatedAt: new Date().toISOString(),
                });
              }}
              onBatchApplyTheme={(
                nextTheme: ProjectTheme,
                options: BatchApplyOptions
              ) => {
                const updated = applyThemeToProjectElements(
                  projectRef.current,
                  nextTheme,
                  options
                );
                commitProject(updated, true);
              }}
            />
          </div>
        </div>
      </div>
    </div>
  );
};
