// ADD: Font options, project theme presets, and batch-apply helpers

import {
  ArrowThemeStyle,
  ElementThemeStyle,
  FlowEdge,
  FlowNode,
  FlowProject,
  FontOption,
  ProjectTheme,
} from '../types/project';

export const FONT_OPTIONS: FontOption[] = [
  {
    id: 'noto-sans-jp',
    label: 'Noto Sans JP (ゴシック)',
    value: '"Noto Sans JP", "Inter", system-ui, sans-serif',
  },
  {
    id: 'inter',
    label: 'Inter (UIサンセリフ)',
    value: '"Inter", "Noto Sans JP", system-ui, sans-serif',
  },
  {
    id: 'ibm-plex-sans',
    label: 'IBM Plex Sans (設計書)',
    value: '"IBM Plex Sans", "Noto Sans JP", system-ui, sans-serif',
  },
  {
    id: 'noto-serif-jp',
    label: 'Noto Serif JP (明朝)',
    value: '"Noto Serif JP", Georgia, serif',
  },
  {
    id: 'mplus-rounded',
    label: 'M PLUS Rounded (丸ゴシック)',
    value: '"M PLUS Rounded 1c", "Noto Sans JP", sans-serif',
  },
  {
    id: 'jetbrains-mono',
    label: 'JetBrains Mono (等幅)',
    value: '"JetBrains Mono", ui-monospace, monospace',
  },
];

const DEFAULT_FONT = FONT_OPTIONS[0].value;
const MONO_FONT = FONT_OPTIONS[5].value;

export const THEME_PRESETS: ProjectTheme[] = [
  {
    presetId: 'ink-draft',
    name: 'インク製図 (標準)',
    canvasBackground: '#f8fafc',
    gridColor: '#cbd5e1',
    showGrid: true,
    textBlock: {
      backgroundColor: '#ffffff',
      borderWidth: 1.5,
      borderColor: '#1e293b',
      borderStyle: 'solid',
      frameShape: 'rounded',
      fontSize: 14,
      fontFamily: DEFAULT_FONT,
      textColor: '#0f172a',
    },
    arrow: {
      strokeColor: '#334155',
      strokeWidth: 1.75,
      lineStyle: 'solid',
      routeType: 'orthogonal',
      arrowStart: 'none',
      arrowEnd: 'arrow',
      labelBackgroundColor: '#ffffff',
      labelBorderColor: '#cbd5e1',
      labelBorderWidth: 1,
      labelBorderStyle: 'solid',
      textColor: '#334155',
      fontSize: 12,
      fontFamily: DEFAULT_FONT,
    },
    image: {
      backgroundColor: '#ffffff',
      borderWidth: 1,
      borderColor: '#cbd5e1',
      borderStyle: 'solid',
      frameShape: 'rounded',
      fontSize: 12,
      fontFamily: DEFAULT_FONT,
      textColor: '#334155',
    },
  },
  {
    presetId: 'cobalt-blueprint',
    name: 'コバルト設計図',
    canvasBackground: '#f0f6fb',
    gridColor: '#bfdbfe',
    showGrid: true,
    textBlock: {
      backgroundColor: '#ffffff',
      borderWidth: 1.5,
      borderColor: '#0369a1',
      borderStyle: 'solid',
      frameShape: 'rounded',
      fontSize: 14,
      fontFamily: FONT_OPTIONS[2].value,
      textColor: '#0c4a6e',
    },
    arrow: {
      strokeColor: '#0284c7',
      strokeWidth: 2,
      lineStyle: 'solid',
      routeType: 'orthogonal',
      arrowStart: 'none',
      arrowEnd: 'arrow',
      labelBackgroundColor: '#f0f9ff',
      labelBorderColor: '#bae6fd',
      labelBorderWidth: 1,
      labelBorderStyle: 'solid',
      textColor: '#0369a1',
      fontSize: 12,
      fontFamily: MONO_FONT,
    },
    image: {
      backgroundColor: '#ffffff',
      borderWidth: 1.5,
      borderColor: '#7dd3fc',
      borderStyle: 'solid',
      frameShape: 'rounded',
      fontSize: 12,
      fontFamily: FONT_OPTIONS[2].value,
      textColor: '#0c4a6e',
    },
  },
  {
    presetId: 'warm-paper',
    name: 'ウォームペーパー',
    canvasBackground: '#f7f4ee',
    gridColor: '#d6cfc2',
    showGrid: true,
    textBlock: {
      backgroundColor: '#fdfbf7',
      borderWidth: 1.5,
      borderColor: '#44403c',
      borderStyle: 'solid',
      frameShape: 'rect',
      fontSize: 14,
      fontFamily: FONT_OPTIONS[3].value,
      textColor: '#1f1b16',
    },
    arrow: {
      strokeColor: '#57534e',
      strokeWidth: 1.75,
      lineStyle: 'solid',
      routeType: 'bezier',
      arrowStart: 'none',
      arrowEnd: 'arrow',
      labelBackgroundColor: '#fdfbf7',
      labelBorderColor: '#d6cfc2',
      labelBorderWidth: 1,
      labelBorderStyle: 'solid',
      textColor: '#44403c',
      fontSize: 12,
      fontFamily: FONT_OPTIONS[3].value,
    },
    image: {
      backgroundColor: '#fdfbf7',
      borderWidth: 1,
      borderColor: '#d6cfc2',
      borderStyle: 'solid',
      frameShape: 'rounded',
      fontSize: 12,
      fontFamily: FONT_OPTIONS[3].value,
      textColor: '#44403c',
    },
  },
  {
    presetId: 'night-terminal',
    name: 'ナイトターミナル',
    canvasBackground: '#0b0d14',
    gridColor: '#1e293b',
    showGrid: true,
    textBlock: {
      backgroundColor: '#11141c',
      borderWidth: 1.5,
      borderColor: '#38bdf8',
      borderStyle: 'solid',
      frameShape: 'rounded',
      fontSize: 14,
      fontFamily: MONO_FONT,
      textColor: '#eef0f5',
    },
    arrow: {
      strokeColor: '#94a3b8',
      strokeWidth: 1.75,
      lineStyle: 'solid',
      routeType: 'orthogonal',
      arrowStart: 'none',
      arrowEnd: 'arrow',
      labelBackgroundColor: '#1a1e28',
      labelBorderColor: '#334155',
      labelBorderWidth: 1,
      labelBorderStyle: 'solid',
      textColor: '#e2e8f0',
      fontSize: 12,
      fontFamily: MONO_FONT,
    },
    image: {
      backgroundColor: '#1a1e28',
      borderWidth: 1,
      borderColor: '#334155',
      borderStyle: 'solid',
      frameShape: 'rounded',
      fontSize: 12,
      fontFamily: MONO_FONT,
      textColor: '#e2e8f0',
    },
  },
  {
    presetId: 'soft-wireframe',
    name: '破線ワイヤーフレーム',
    canvasBackground: '#ffffff',
    gridColor: '#e5e7eb',
    showGrid: true,
    textBlock: {
      backgroundColor: '#f9fafb',
      borderWidth: 1.5,
      borderColor: '#4b5563',
      borderStyle: 'dashed',
      frameShape: 'rounded',
      fontSize: 14,
      fontFamily: FONT_OPTIONS[4].value,
      textColor: '#111827',
    },
    arrow: {
      strokeColor: '#4b5563',
      strokeWidth: 1.5,
      lineStyle: 'dashed',
      routeType: 'orthogonal',
      arrowStart: 'none',
      arrowEnd: 'arrow',
      labelBackgroundColor: '#ffffff',
      labelBorderColor: '#d1d5db',
      labelBorderWidth: 1,
      labelBorderStyle: 'dashed',
      textColor: '#374151',
      fontSize: 12,
      fontFamily: FONT_OPTIONS[4].value,
    },
    image: {
      backgroundColor: '#ffffff',
      borderWidth: 1.5,
      borderColor: '#9ca3af',
      borderStyle: 'dashed',
      frameShape: 'rounded',
      fontSize: 12,
      fontFamily: FONT_OPTIONS[4].value,
      textColor: '#374151',
    },
  },
];

export function cloneTheme(theme: ProjectTheme): ProjectTheme {
  return {
    ...theme,
    textBlock: { ...theme.textBlock },
    arrow: { ...theme.arrow },
    image: { ...theme.image },
  };
}

export function getDefaultTheme(): ProjectTheme {
  return cloneTheme(THEME_PRESETS[0]);
}

export interface BatchApplyOptions {
  applyTextBlocks: boolean;
  applyTextBlockShape: boolean;
  applyArrows: boolean;
  applyImages: boolean;
  applyImageShape: boolean;
}

function applyElementStyleToNode(
  node: FlowNode,
  themeStyle: ElementThemeStyle,
  applyFrameShape: boolean
): FlowNode {
  return {
    ...node,
    shape: applyFrameShape ? themeStyle.frameShape : node.shape,
    style: {
      backgroundColor: themeStyle.backgroundColor,
      borderWidth: themeStyle.borderWidth,
      borderColor: themeStyle.borderColor,
      borderStyle: themeStyle.borderStyle,
      fontSize: themeStyle.fontSize,
      fontFamily: themeStyle.fontFamily,
      textColor: themeStyle.textColor,
    },
  };
}

function applyArrowStyleToEdge(edge: FlowEdge, arrowStyle: ArrowThemeStyle): FlowEdge {
  return {
    ...edge,
    style: {
      ...arrowStyle,
    },
  };
}

// ADD: Batch-updates all matching elements in a project from the project's global theme
export function applyThemeToProjectElements(
  project: FlowProject,
  theme: ProjectTheme,
  options: BatchApplyOptions
): FlowProject {
  const nextNodes = project.nodes.map((node) => {
    if (node.kind === 'image' && options.applyImages) {
      return applyElementStyleToNode(node, theme.image, options.applyImageShape);
    }
    if ((node.kind === 'shape' || node.kind === 'text') && options.applyTextBlocks) {
      return applyElementStyleToNode(node, theme.textBlock, options.applyTextBlockShape);
    }
    return node;
  });

  const nextEdges = options.applyArrows
    ? project.edges.map((edge) => applyArrowStyleToEdge(edge, theme.arrow))
    : project.edges;

  return {
    ...project,
    theme: cloneTheme(theme),
    nodes: nextNodes,
    edges: nextEdges,
  };
}
