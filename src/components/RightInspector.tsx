// ADD: Collapsible right inspector for selected element properties and project-wide global theme

import React, { useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpToLine,
  Check,
  ChevronRight,
  Copy,
  Layers,
  Palette,
  SlidersHorizontal,
  Trash2,
} from 'lucide-react';
import {
  ArrowCapType,
  BorderStyleKind,
  EdgeRouteType,
  ElementThemeStyle,
  FlowEdge,
  FlowNode,
  FlowProject,
  NodeShape,
  NodeStyle,
  ProjectTheme,
} from '../types/project';
import {
  BatchApplyOptions,
  cloneTheme,
  FONT_OPTIONS,
  THEME_PRESETS,
} from '../data/themes';

export type InspectorTab = 'element' | 'theme';

interface RightInspectorProps {
  project: FlowProject;
  isOpen: boolean;
  activeTab: InspectorTab;
  selectedNodes: FlowNode[];
  selectedEdge: FlowEdge | null;
  onToggleOpen: () => void;
  onChangeTab: (tab: InspectorTab) => void;
  onUpdateNodesStyle: (nodeIds: string[], patch: Partial<NodeStyle>) => void;
  onUpdateNodesShape: (nodeIds: string[], shape: NodeShape) => void;
  onUpdateNodeText: (nodeId: string, text: string) => void;
  onBringForward: (nodeIds: string[]) => void;
  onSendBackward: (nodeIds: string[]) => void;
  onDuplicateNodes: (nodeIds: string[]) => void;
  onDeleteSelection: () => void;
  onUpdateEdge: (
    edgeId: string,
    updater: (edge: FlowEdge) => FlowEdge,
    recordHistory?: boolean
  ) => void;
  onUpdateThemeDraft: (theme: ProjectTheme) => void;
  onBatchApplyTheme: (theme: ProjectTheme, options: BatchApplyOptions) => void;
}

const SHAPE_OPTIONS: { value: NodeShape; label: string }[] = [
  { value: 'rect', label: '四角' },
  { value: 'rounded', label: '角丸' },
  { value: 'pill', label: 'ピル' },
  { value: 'diamond', label: 'ひし形' },
  { value: 'circle', label: '円' },
  { value: 'parallelogram', label: '入出力' },
];

const BORDER_STYLE_OPTIONS: { value: BorderStyleKind; label: string }[] = [
  { value: 'solid', label: '実線' },
  { value: 'dashed', label: '破線' },
  { value: 'dotted', label: '点線' },
];

const ROUTE_OPTIONS: { value: EdgeRouteType; label: string }[] = [
  { value: 'orthogonal', label: '直交' },
  { value: 'bezier', label: '曲線' },
  { value: 'straight', label: '直線' },
];

const CAP_OPTIONS: { value: ArrowCapType; label: string }[] = [
  { value: 'arrow', label: '矢印' },
  { value: 'dot', label: '丸' },
  { value: 'none', label: 'なし' },
];

interface ColorFieldProps {
  label: string;
  value: string;
  allowTransparent?: boolean;
  onChange: (next: string) => void;
}

const ColorField: React.FC<ColorFieldProps> = ({
  label,
  value,
  allowTransparent,
  onChange,
}) => {
  const isTransparent = value === 'transparent';
  const pickerValue = isTransparent ? '#ffffff' : value;

  return (
    <div className="flex items-center justify-between gap-2">
      <span className="text-[12px] text-[var(--text-secondary)]">{label}</span>
      <div className="flex items-center gap-1.5">
        {allowTransparent && (
          <button
            type="button"
            onClick={() => onChange(isTransparent ? '#ffffff' : 'transparent')}
            className={`h-6 rounded-[4px] border px-1.5 text-[11px] transition-colors ${
              isTransparent
                ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--accent)]'
                : 'border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-muted)]'
            }`}
          >
            透過
          </button>
        )}
        <label className="flex h-7 cursor-pointer items-center gap-1.5 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-1.5">
          <input
            type="color"
            value={/^#[0-9a-fA-F]{6}$/.test(pickerValue) ? pickerValue : '#ffffff'}
            onChange={(e) => onChange(e.target.value)}
            className="h-4 w-4 cursor-pointer border-0 bg-transparent p-0"
          />
          <span className="font-mono-meta w-[54px] truncate text-[11px] text-[var(--text-secondary)]">
            {isTransparent ? 'none' : value}
          </span>
        </label>
      </div>
    </div>
  );
};

interface ElementThemeFieldsProps {
  style: ElementThemeStyle;
  showFrameShape: boolean;
  onChange: (next: ElementThemeStyle) => void;
}

const ElementThemeFields: React.FC<ElementThemeFieldsProps> = ({
  style,
  showFrameShape,
  onChange,
}) => (
  <div className="flex flex-col gap-2.5">
    <ColorField
      label="背景色"
      value={style.backgroundColor}
      allowTransparent
      onChange={(v) => onChange({ ...style, backgroundColor: v })}
    />
    <ColorField
      label="枠線色"
      value={style.borderColor}
      onChange={(v) => onChange({ ...style, borderColor: v })}
    />
    <div className="flex items-center justify-between gap-2">
      <span className="text-[12px] text-[var(--text-secondary)]">枠線サイズ</span>
      <div className="flex items-center gap-1.5">
        <input
          type="range"
          min={0}
          max={6}
          step={0.5}
          value={style.borderWidth}
          onChange={(e) =>
            onChange({ ...style, borderWidth: Number(e.target.value) })
          }
          className="w-20 accent-[var(--accent)]"
        />
        <span className="font-mono-meta w-8 text-right text-[11px] text-[var(--text-secondary)]">
          {style.borderWidth}px
        </span>
      </div>
    </div>
    <div className="flex items-center justify-between gap-2">
      <span className="text-[12px] text-[var(--text-secondary)]">枠線の形</span>
      <div className="flex rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-0.5">
        {BORDER_STYLE_OPTIONS.map((opt) => (
          <button
            key={opt.value}
            type="button"
            onClick={() => onChange({ ...style, borderStyle: opt.value })}
            className={`rounded-[4px] px-2 py-0.5 text-[11px] font-medium transition-colors ${
              style.borderStyle === opt.value
                ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            {opt.label}
          </button>
        ))}
      </div>
    </div>
    {showFrameShape && (
      <div className="flex items-center justify-between gap-2">
        <span className="text-[12px] text-[var(--text-secondary)]">図形の形</span>
        <select
          value={style.frameShape}
          onChange={(e) =>
            onChange({ ...style, frameShape: e.target.value as NodeShape })
          }
          className="h-7 w-[124px] rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 text-[12px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
        >
          {SHAPE_OPTIONS.map((opt) => (
            <option key={opt.value} value={opt.value}>
              {opt.label}
            </option>
          ))}
        </select>
      </div>
    )}
    <ColorField
      label="文字色"
      value={style.textColor}
      onChange={(v) => onChange({ ...style, textColor: v })}
    />
    <div className="flex items-center justify-between gap-2">
      <span className="text-[12px] text-[var(--text-secondary)]">文字サイズ</span>
      <div className="flex items-center gap-1">
        <input
          type="number"
          min={10}
          max={40}
          value={style.fontSize}
          onChange={(e) =>
            onChange({
              ...style,
              fontSize: Math.max(10, Math.min(40, Number(e.target.value) || 14)),
            })
          }
          className="font-mono-meta h-7 w-16 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 text-right text-[12px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
        />
        <span className="text-[11px] text-[var(--text-muted)]">px</span>
      </div>
    </div>
    <div className="flex flex-col gap-1">
      <span className="text-[12px] text-[var(--text-secondary)]">フォント</span>
      <select
        value={style.fontFamily}
        onChange={(e) => onChange({ ...style, fontFamily: e.target.value })}
        className="h-7 w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 text-[12px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
      >
        {FONT_OPTIONS.map((f) => (
          <option key={f.id} value={f.value}>
            {f.label}
          </option>
        ))}
      </select>
    </div>
  </div>
);

export const RightInspector: React.FC<RightInspectorProps> = ({
  project,
  isOpen,
  activeTab,
  selectedNodes,
  selectedEdge,
  onToggleOpen,
  onChangeTab,
  onUpdateNodesStyle,
  onUpdateNodesShape,
  onUpdateNodeText,
  onBringForward,
  onSendBackward,
  onDuplicateNodes,
  onDeleteSelection,
  onUpdateEdge,
  onUpdateThemeDraft,
  onBatchApplyTheme,
}) => {
  const [themeSection, setThemeSection] = useState<'textBlock' | 'arrow' | 'image'>(
    'textBlock'
  );
  const [unifyTextBlockShape, setUnifyTextBlockShape] = useState(false);
  const [unifyImageShape, setUnifyImageShape] = useState(true);
  const [appliedNotice, setAppliedNotice] = useState<string | null>(null);

  const flashNotice = (label: string) => {
    setAppliedNotice(label);
    window.setTimeout(() => {
      setAppliedNotice((prev) => (prev === label ? null : prev));
    }, 1800);
  };

  if (!isOpen) {
    return (
      <div className="pointer-events-auto flex flex-col gap-2">
        <button
          type="button"
          onClick={() => {
            onChangeTab('theme');
            onToggleOpen();
          }}
          className="flex h-9 items-center gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-[13px] font-medium text-[var(--text-primary)] shadow-[var(--shadow-sm)] transition-colors hover:bg-[var(--bg-raised)]"
        >
          <Palette size={16} strokeWidth={1.5} className="text-[var(--text-secondary)]" />
          <span>テーマ・プロパティ</span>
        </button>
      </div>
    );
  }

  const theme = project.theme;
  const selectedIds = selectedNodes.map((n) => n.id);
  const primaryNode = selectedNodes[0] ?? null;

  return (
    <aside className="pointer-events-auto flex w-[296px] max-h-[calc(100vh-88px)] flex-col overflow-hidden rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-[var(--shadow-float)] animate-enter">
      {/* ADD: Inspector header tabs + collapse toggle */}
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-[var(--border-hairline)] px-2">
        <div className="flex items-center gap-1">
          <button
            type="button"
            onClick={() => onChangeTab('element')}
            className={`flex h-7 items-center gap-1.5 rounded-[6px] px-2.5 text-[12px] font-medium transition-colors ${
              activeTab === 'element'
                ? 'bg-[var(--bg-raised)] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <SlidersHorizontal size={14} strokeWidth={1.5} />
            <span>選択要素</span>
          </button>
          <button
            type="button"
            onClick={() => onChangeTab('theme')}
            className={`flex h-7 items-center gap-1.5 rounded-[6px] px-2.5 text-[12px] font-medium transition-colors ${
              activeTab === 'theme'
                ? 'bg-[var(--bg-raised)] text-[var(--text-primary)]'
                : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
            }`}
          >
            <Palette size={14} strokeWidth={1.5} />
            <span>全体テーマ</span>
          </button>
        </div>
        <button
          type="button"
          onClick={onToggleOpen}
          title="パネルを閉じる"
          className="flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--text-muted)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
        >
          <ChevronRight size={16} strokeWidth={1.5} />
        </button>
      </div>

      {/* ADD: Scrollable inspector body */}
      <div className="flex-1 overflow-y-auto p-3">
        {activeTab === 'element' ? (
          selectedNodes.length > 0 && primaryNode ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium text-[var(--text-primary)]">
                  {selectedNodes.length > 1
                    ? `${selectedNodes.length}個の要素を選択中`
                    : primaryNode.kind === 'image'
                    ? '画像ノード'
                    : primaryNode.kind === 'text'
                    ? 'テキストブロック'
                    : '図形ノード'}
                </span>
                <div className="flex items-center gap-1">
                  <button
                    type="button"
                    onClick={() => onDuplicateNodes(selectedIds)}
                    title="複製"
                    className="flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]"
                  >
                    <Copy size={14} strokeWidth={1.5} />
                  </button>
                  <button
                    type="button"
                    onClick={onDeleteSelection}
                    title="削除"
                    className="flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--negative)] hover:bg-red-50"
                  >
                    <Trash2 size={14} strokeWidth={1.5} />
                  </button>
                </div>
              </div>

              {selectedNodes.length === 1 && (
                <div className="flex flex-col gap-1">
                  <span className="text-[12px] text-[var(--text-secondary)]">
                    {primaryNode.kind === 'image' ? 'キャプション' : 'テキスト'}
                  </span>
                  <textarea
                    rows={2}
                    value={primaryNode.text}
                    onChange={(e) => onUpdateNodeText(primaryNode.id, e.target.value)}
                    className="w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-2 text-[12px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>
              )}

              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-[var(--text-secondary)]">枠・図形の形</span>
                <select
                  value={primaryNode.shape}
                  onChange={(e) =>
                    onUpdateNodesShape(selectedIds, e.target.value as NodeShape)
                  }
                  className="h-7 w-[124px] rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 text-[12px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                >
                  {SHAPE_OPTIONS.map((opt) => (
                    <option key={opt.value} value={opt.value}>
                      {opt.label}
                    </option>
                  ))}
                </select>
              </div>

              <ColorField
                label="背景色"
                value={primaryNode.style.backgroundColor}
                allowTransparent
                onChange={(v) =>
                  onUpdateNodesStyle(selectedIds, { backgroundColor: v })
                }
              />
              <ColorField
                label="枠線色"
                value={primaryNode.style.borderColor}
                onChange={(v) =>
                  onUpdateNodesStyle(selectedIds, { borderColor: v })
                }
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-[var(--text-secondary)]">枠線サイズ</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="range"
                    min={0}
                    max={6}
                    step={0.5}
                    value={primaryNode.style.borderWidth}
                    onChange={(e) =>
                      onUpdateNodesStyle(selectedIds, {
                        borderWidth: Number(e.target.value),
                      })
                    }
                    className="w-20 accent-[var(--accent)]"
                  />
                  <span className="font-mono-meta w-8 text-right text-[11px] text-[var(--text-secondary)]">
                    {primaryNode.style.borderWidth}px
                  </span>
                </div>
              </div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-[var(--text-secondary)]">枠線の形</span>
                <div className="flex rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-0.5">
                  {BORDER_STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        onUpdateNodesStyle(selectedIds, { borderStyle: opt.value })
                      }
                      className={`rounded-[4px] px-2 py-0.5 text-[11px] font-medium transition-colors ${
                        primaryNode.style.borderStyle === opt.value
                          ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
                          : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="h-px bg-[var(--border-hairline)]" />

              <ColorField
                label="文字色"
                value={primaryNode.style.textColor}
                onChange={(v) => onUpdateNodesStyle(selectedIds, { textColor: v })}
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-[var(--text-secondary)]">文字サイズ</span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={10}
                    max={40}
                    value={primaryNode.style.fontSize}
                    onChange={(e) =>
                      onUpdateNodesStyle(selectedIds, {
                        fontSize: Math.max(10, Math.min(40, Number(e.target.value) || 14)),
                      })
                    }
                    className="font-mono-meta h-7 w-16 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 text-right text-[12px] text-[var(--text-primary)]"
                  />
                  <span className="text-[11px] text-[var(--text-muted)]">px</span>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[12px] text-[var(--text-secondary)]">フォント</span>
                <select
                  value={primaryNode.style.fontFamily}
                  onChange={(e) =>
                    onUpdateNodesStyle(selectedIds, { fontFamily: e.target.value })
                  }
                  className="h-7 w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 text-[12px] text-[var(--text-primary)]"
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.id} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>

              <div className="h-px bg-[var(--border-hairline)]" />

              <div className="flex items-center justify-between gap-2">
                <span className="flex items-center gap-1 text-[12px] text-[var(--text-secondary)]">
                  <Layers size={13} strokeWidth={1.5} />
                  重なり順
                </span>
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => onBringForward(selectedIds)}
                    className="flex h-7 items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <ArrowUpToLine size={12} strokeWidth={1.5} />
                    前面
                  </button>
                  <button
                    type="button"
                    onClick={() => onSendBackward(selectedIds)}
                    className="flex h-7 items-center gap-1 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 text-[11px] text-[var(--text-secondary)] hover:text-[var(--text-primary)]"
                  >
                    <ArrowDownToLine size={12} strokeWidth={1.5} />
                    背面
                  </button>
                </div>
              </div>
            </div>
          ) : selectedEdge ? (
            <div className="flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <span className="text-[12px] font-medium text-[var(--text-primary)]">
                  矢印・コネクタ
                </span>
                <button
                  type="button"
                  onClick={onDeleteSelection}
                  title="削除"
                  className="flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--negative)] hover:bg-red-50"
                >
                  <Trash2 size={14} strokeWidth={1.5} />
                </button>
              </div>

              <div className="flex flex-col gap-1">
                <span className="text-[12px] text-[var(--text-secondary)]">ラベル</span>
                <input
                  type="text"
                  value={selectedEdge.label}
                  placeholder="条件や処理名を入力"
                  onChange={(e) =>
                    onUpdateEdge(
                      selectedEdge.id,
                      (prev) => ({ ...prev, label: e.target.value }),
                      true
                    )
                  }
                  className="h-8 w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 text-[12px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                />
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-[var(--text-secondary)]">経路</span>
                <div className="flex rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-0.5">
                  {ROUTE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        onUpdateEdge(
                          selectedEdge.id,
                          (prev) => ({
                            ...prev,
                            style: { ...prev.style, routeType: opt.value },
                          }),
                          true
                        )
                      }
                      className={`rounded-[4px] px-2 py-0.5 text-[11px] font-medium ${
                        selectedEdge.style.routeType === opt.value
                          ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <ColorField
                label="線の色"
                value={selectedEdge.style.strokeColor}
                onChange={(v) =>
                  onUpdateEdge(
                    selectedEdge.id,
                    (prev) => ({ ...prev, style: { ...prev.style, strokeColor: v } }),
                    true
                  )
                }
              />

              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-[var(--text-secondary)]">線の太さ</span>
                <div className="flex items-center gap-1.5">
                  <input
                    type="range"
                    min={1}
                    max={6}
                    step={0.25}
                    value={selectedEdge.style.strokeWidth}
                    onChange={(e) =>
                      onUpdateEdge(
                        selectedEdge.id,
                        (prev) => ({
                          ...prev,
                          style: {
                            ...prev.style,
                            strokeWidth: Number(e.target.value),
                          },
                        }),
                        true
                      )
                    }
                    className="w-20 accent-[var(--accent)]"
                  />
                  <span className="font-mono-meta w-8 text-right text-[11px] text-[var(--text-secondary)]">
                    {selectedEdge.style.strokeWidth}px
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-[var(--text-secondary)]">線の形</span>
                <div className="flex rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-0.5">
                  {BORDER_STYLE_OPTIONS.map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      onClick={() =>
                        onUpdateEdge(
                          selectedEdge.id,
                          (prev) => ({
                            ...prev,
                            style: { ...prev.style, lineStyle: opt.value },
                          }),
                          true
                        )
                      }
                      className={`rounded-[4px] px-2 py-0.5 text-[11px] font-medium ${
                        selectedEdge.style.lineStyle === opt.value
                          ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
                          : 'text-[var(--text-muted)]'
                      }`}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>
              </div>

              <div className="grid grid-cols-2 gap-2">
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] text-[var(--text-secondary)]">始点</span>
                  <select
                    value={selectedEdge.style.arrowStart}
                    onChange={(e) =>
                      onUpdateEdge(
                        selectedEdge.id,
                        (prev) => ({
                          ...prev,
                          style: {
                            ...prev.style,
                            arrowStart: e.target.value as ArrowCapType,
                          },
                        }),
                        true
                      )
                    }
                    className="h-7 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 text-[12px]"
                  >
                    {CAP_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="flex flex-col gap-1">
                  <span className="text-[11px] text-[var(--text-secondary)]">終点</span>
                  <select
                    value={selectedEdge.style.arrowEnd}
                    onChange={(e) =>
                      onUpdateEdge(
                        selectedEdge.id,
                        (prev) => ({
                          ...prev,
                          style: {
                            ...prev.style,
                            arrowEnd: e.target.value as ArrowCapType,
                          },
                        }),
                        true
                      )
                    }
                    className="h-7 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 text-[12px]"
                  >
                    {CAP_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="h-px bg-[var(--border-hairline)]" />

              <ColorField
                label="ラベル背景色"
                value={selectedEdge.style.labelBackgroundColor}
                onChange={(v) =>
                  onUpdateEdge(
                    selectedEdge.id,
                    (prev) => ({
                      ...prev,
                      style: { ...prev.style, labelBackgroundColor: v },
                    }),
                    true
                  )
                }
              />
              <ColorField
                label="ラベル枠線色"
                value={selectedEdge.style.labelBorderColor}
                onChange={(v) =>
                  onUpdateEdge(
                    selectedEdge.id,
                    (prev) => ({
                      ...prev,
                      style: { ...prev.style, labelBorderColor: v },
                    }),
                    true
                  )
                }
              />
              <ColorField
                label="ラベル文字色"
                value={selectedEdge.style.textColor}
                onChange={(v) =>
                  onUpdateEdge(
                    selectedEdge.id,
                    (prev) => ({ ...prev, style: { ...prev.style, textColor: v } }),
                    true
                  )
                }
              />
              <div className="flex items-center justify-between gap-2">
                <span className="text-[12px] text-[var(--text-secondary)]">文字サイズ</span>
                <div className="flex items-center gap-1">
                  <input
                    type="number"
                    min={10}
                    max={32}
                    value={selectedEdge.style.fontSize}
                    onChange={(e) =>
                      onUpdateEdge(
                        selectedEdge.id,
                        (prev) => ({
                          ...prev,
                          style: {
                            ...prev.style,
                            fontSize: Math.max(10, Math.min(32, Number(e.target.value) || 12)),
                          },
                        }),
                        true
                      )
                    }
                    className="font-mono-meta h-7 w-16 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 text-right text-[12px]"
                  />
                  <span className="text-[11px] text-[var(--text-muted)]">px</span>
                </div>
              </div>
              <div className="flex flex-col gap-1">
                <span className="text-[12px] text-[var(--text-secondary)]">フォント</span>
                <select
                  value={selectedEdge.style.fontFamily}
                  onChange={(e) =>
                    onUpdateEdge(
                      selectedEdge.id,
                      (prev) => ({
                        ...prev,
                        style: { ...prev.style, fontFamily: e.target.value },
                      }),
                      true
                    )
                  }
                  className="h-7 w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 text-[12px]"
                >
                  {FONT_OPTIONS.map((f) => (
                    <option key={f.id} value={f.value}>
                      {f.label}
                    </option>
                  ))}
                </select>
              </div>
            </div>
          ) : (
            <div className="flex flex-col items-center py-8 text-center">
              <p className="text-[13px] font-medium text-[var(--text-secondary)]">
                要素が選択されていません
              </p>
              <p className="mt-1 text-[12px] leading-relaxed text-[var(--text-muted)]">
                図形・画像・矢印をクリックすると個別のスタイルやテキストを編集できます
              </p>
              <button
                type="button"
                onClick={() => onChangeTab('theme')}
                className="mt-4 h-8 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 text-[12px] font-medium text-[var(--text-primary)] hover:bg-[var(--bg-raised)]"
              >
                全体テーマを開く
              </button>
            </div>
          )
        ) : (
          /* ADD: Global Project Theme Editor */
          <div className="flex flex-col gap-3">
            {/* ADD: Theme presets */}
            <div>
              <span className="text-[12px] font-medium text-[var(--text-primary)]">
                テーマプリセット
              </span>
              <div className="mt-1.5 grid grid-cols-1 gap-1.5">
                {THEME_PRESETS.map((preset) => {
                  const active = theme.presetId === preset.presetId;
                  return (
                    <button
                      key={preset.presetId}
                      type="button"
                      onClick={() => {
                        const cloned = cloneTheme(preset);
                        onBatchApplyTheme(cloned, {
                          applyTextBlocks: true,
                          applyTextBlockShape: false,
                          applyArrows: true,
                          applyImages: true,
                          applyImageShape: true,
                        });
                        flashNotice(`「${preset.name}」を全体に適用しました`);
                      }}
                      className={`flex h-9 items-center justify-between rounded-[8px] border px-2.5 text-left text-[12px] transition-colors ${
                        active
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] font-medium text-[var(--text-primary)]'
                          : 'border-[var(--border-hairline)] bg-[var(--bg-page)] text-[var(--text-secondary)] hover:bg-[var(--bg-raised)]'
                      }`}
                    >
                      <span>{preset.name}</span>
                      <span className="flex items-center gap-1">
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-black/15"
                          style={{ backgroundColor: preset.canvasBackground }}
                        />
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-black/15"
                          style={{ backgroundColor: preset.textBlock.borderColor }}
                        />
                        <span
                          className="h-3.5 w-3.5 rounded-full border border-black/15"
                          style={{ backgroundColor: preset.arrow.strokeColor }}
                        />
                      </span>
                    </button>
                  );
                })}
              </div>
            </div>

            <div className="h-px bg-[var(--border-hairline)]" />

            {/* ADD: Canvas background and grid settings */}
            <div className="flex flex-col gap-2">
              <span className="text-[12px] font-medium text-[var(--text-primary)]">
                キャンバス背景
              </span>
              <ColorField
                label="背景色"
                value={theme.canvasBackground}
                onChange={(v) =>
                  onUpdateThemeDraft({ ...theme, canvasBackground: v, presetId: 'custom' })
                }
              />
              <ColorField
                label="グリッド色"
                value={theme.gridColor}
                onChange={(v) =>
                  onUpdateThemeDraft({ ...theme, gridColor: v, presetId: 'custom' })
                }
              />
              <label className="flex items-center justify-between text-[12px] text-[var(--text-secondary)]">
                <span>ドットグリッドを表示</span>
                <input
                  type="checkbox"
                  checked={theme.showGrid}
                  onChange={(e) =>
                    onUpdateThemeDraft({ ...theme, showGrid: e.target.checked })
                  }
                  className="h-4 w-4 accent-[var(--accent)]"
                />
              </label>
            </div>

            <div className="h-px bg-[var(--border-hairline)]" />

            {/* ADD: Category selector for granular theme editing */}
            <div className="flex flex-col gap-2.5">
              <span className="text-[12px] font-medium text-[var(--text-primary)]">
                要素種別ごとの一括スタイル
              </span>
              <div className="grid grid-cols-3 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-0.5">
                {(
                  [
                    { id: 'textBlock', label: 'テキスト・図形' },
                    { id: 'arrow', label: '矢印' },
                    { id: 'image', label: '画像' },
                  ] as const
                ).map((item) => (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => setThemeSection(item.id)}
                    className={`rounded-[6px] py-1 text-[11px] font-medium transition-colors ${
                      themeSection === item.id
                        ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
                        : 'text-[var(--text-muted)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    {item.label}
                  </button>
                ))}
              </div>

              {themeSection === 'textBlock' && (
                <div className="flex flex-col gap-2.5">
                  <ElementThemeFields
                    style={theme.textBlock}
                    showFrameShape
                    onChange={(next) =>
                      onUpdateThemeDraft({
                        ...theme,
                        presetId: 'custom',
                        textBlock: next,
                      })
                    }
                  />
                  <label className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
                    <input
                      type="checkbox"
                      checked={unifyTextBlockShape}
                      onChange={(e) => setUnifyTextBlockShape(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[var(--accent)]"
                    />
                    <span>既存図形の形(ひし形など)も一括で揃える</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      onBatchApplyTheme(theme, {
                        applyTextBlocks: true,
                        applyTextBlockShape: unifyTextBlockShape,
                        applyArrows: false,
                        applyImages: false,
                        applyImageShape: false,
                      });
                      flashNotice('テキスト・図形を一括更新しました');
                    }}
                    className="h-8 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-[12px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--border-hairline)]"
                  >
                    テキスト・図形のみ一括適用
                  </button>
                </div>
              )}

              {themeSection === 'arrow' && (
                <div className="flex flex-col gap-2.5">
                  <ColorField
                    label="線の色"
                    value={theme.arrow.strokeColor}
                    onChange={(v) =>
                      onUpdateThemeDraft({
                        ...theme,
                        presetId: 'custom',
                        arrow: { ...theme.arrow, strokeColor: v },
                      })
                    }
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] text-[var(--text-secondary)]">
                      線の太さ
                    </span>
                    <div className="flex items-center gap-1.5">
                      <input
                        type="range"
                        min={1}
                        max={6}
                        step={0.25}
                        value={theme.arrow.strokeWidth}
                        onChange={(e) =>
                          onUpdateThemeDraft({
                            ...theme,
                            presetId: 'custom',
                            arrow: {
                              ...theme.arrow,
                              strokeWidth: Number(e.target.value),
                            },
                          })
                        }
                        className="w-20 accent-[var(--accent)]"
                      />
                      <span className="font-mono-meta w-8 text-right text-[11px] text-[var(--text-secondary)]">
                        {theme.arrow.strokeWidth}px
                      </span>
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] text-[var(--text-secondary)]">
                      線の形
                    </span>
                    <div className="flex rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-0.5">
                      {BORDER_STYLE_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            onUpdateThemeDraft({
                              ...theme,
                              presetId: 'custom',
                              arrow: { ...theme.arrow, lineStyle: opt.value },
                            })
                          }
                          className={`rounded-[4px] px-2 py-0.5 text-[11px] font-medium ${
                            theme.arrow.lineStyle === opt.value
                              ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
                              : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] text-[var(--text-secondary)]">
                      経路タイプ
                    </span>
                    <div className="flex rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-0.5">
                      {ROUTE_OPTIONS.map((opt) => (
                        <button
                          key={opt.value}
                          type="button"
                          onClick={() =>
                            onUpdateThemeDraft({
                              ...theme,
                              presetId: 'custom',
                              arrow: { ...theme.arrow, routeType: opt.value },
                            })
                          }
                          className={`rounded-[4px] px-2 py-0.5 text-[11px] font-medium ${
                            theme.arrow.routeType === opt.value
                              ? 'bg-[var(--bg-card)] text-[var(--text-primary)] shadow-[var(--shadow-sm)]'
                              : 'text-[var(--text-muted)]'
                          }`}
                        >
                          {opt.label}
                        </button>
                      ))}
                    </div>
                  </div>
                  <ColorField
                    label="ラベル背景色"
                    value={theme.arrow.labelBackgroundColor}
                    onChange={(v) =>
                      onUpdateThemeDraft({
                        ...theme,
                        presetId: 'custom',
                        arrow: { ...theme.arrow, labelBackgroundColor: v },
                      })
                    }
                  />
                  <ColorField
                    label="ラベル枠線色"
                    value={theme.arrow.labelBorderColor}
                    onChange={(v) =>
                      onUpdateThemeDraft({
                        ...theme,
                        presetId: 'custom',
                        arrow: { ...theme.arrow, labelBorderColor: v },
                      })
                    }
                  />
                  <ColorField
                    label="ラベル文字色"
                    value={theme.arrow.textColor}
                    onChange={(v) =>
                      onUpdateThemeDraft({
                        ...theme,
                        presetId: 'custom',
                        arrow: { ...theme.arrow, textColor: v },
                      })
                    }
                  />
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[12px] text-[var(--text-secondary)]">
                      文字サイズ
                    </span>
                    <div className="flex items-center gap-1">
                      <input
                        type="number"
                        min={10}
                        max={32}
                        value={theme.arrow.fontSize}
                        onChange={(e) =>
                          onUpdateThemeDraft({
                            ...theme,
                            presetId: 'custom',
                            arrow: {
                              ...theme.arrow,
                              fontSize: Math.max(
                                10,
                                Math.min(32, Number(e.target.value) || 12)
                              ),
                            },
                          })
                        }
                        className="font-mono-meta h-7 w-16 rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 text-right text-[12px]"
                      />
                      <span className="text-[11px] text-[var(--text-muted)]">px</span>
                    </div>
                  </div>
                  <div className="flex flex-col gap-1">
                    <span className="text-[12px] text-[var(--text-secondary)]">
                      フォント
                    </span>
                    <select
                      value={theme.arrow.fontFamily}
                      onChange={(e) =>
                        onUpdateThemeDraft({
                          ...theme,
                          presetId: 'custom',
                          arrow: { ...theme.arrow, fontFamily: e.target.value },
                        })
                      }
                      className="h-7 w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2 text-[12px]"
                    >
                      {FONT_OPTIONS.map((f) => (
                        <option key={f.id} value={f.value}>
                          {f.label}
                        </option>
                      ))}
                    </select>
                  </div>
                  <button
                    type="button"
                    onClick={() => {
                      onBatchApplyTheme(theme, {
                        applyTextBlocks: false,
                        applyTextBlockShape: false,
                        applyArrows: true,
                        applyImages: false,
                        applyImageShape: false,
                      });
                      flashNotice('矢印を一括更新しました');
                    }}
                    className="h-8 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-[12px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--border-hairline)]"
                  >
                    矢印のみ一括適用
                  </button>
                </div>
              )}

              {themeSection === 'image' && (
                <div className="flex flex-col gap-2.5">
                  <ElementThemeFields
                    style={theme.image}
                    showFrameShape
                    onChange={(next) =>
                      onUpdateThemeDraft({
                        ...theme,
                        presetId: 'custom',
                        image: next,
                      })
                    }
                  />
                  <label className="flex items-center gap-2 text-[11px] text-[var(--text-secondary)]">
                    <input
                      type="checkbox"
                      checked={unifyImageShape}
                      onChange={(e) => setUnifyImageShape(e.target.checked)}
                      className="h-3.5 w-3.5 accent-[var(--accent)]"
                    />
                    <span>画像枠の形も一括で揃える</span>
                  </label>
                  <button
                    type="button"
                    onClick={() => {
                      onBatchApplyTheme(theme, {
                        applyTextBlocks: false,
                        applyTextBlockShape: false,
                        applyArrows: false,
                        applyImages: true,
                        applyImageShape: unifyImageShape,
                      });
                      flashNotice('画像ノードを一括更新しました');
                    }}
                    className="h-8 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-raised)] px-3 text-[12px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--border-hairline)]"
                  >
                    画像のみ一括適用
                  </button>
                </div>
              )}
            </div>

            <div className="h-px bg-[var(--border-hairline)]" />

            {/* ADD: Master batch apply button across all elements */}
            <button
              type="button"
              onClick={() => {
                onBatchApplyTheme(theme, {
                  applyTextBlocks: true,
                  applyTextBlockShape: unifyTextBlockShape,
                  applyArrows: true,
                  applyImages: true,
                  applyImageShape: unifyImageShape,
                });
                flashNotice('全要素へテーマを一括適用しました');
              }}
              className="flex h-9 w-full items-center justify-center gap-1.5 rounded-[8px] bg-[var(--accent)] px-3 text-[13px] font-medium text-white transition-colors duration-150 hover:bg-[var(--accent-hover)]"
            >
              <Check size={15} strokeWidth={1.75} />
              <span>すべての要素に一括適用</span>
            </button>

            {appliedNotice && (
              <div className="rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-2.5 py-1.5 text-center text-[11px] font-medium text-[var(--positive)]">
                {appliedNotice}
              </div>
            )}
          </div>
        )}
      </div>
    </aside>
  );
};
