// ADD: Factory functions for creating blank or starter sample flowchart projects

import { FlowProject } from '../types/project';
import { getDefaultTheme } from './themes';
import { SERVICE_LOGOS, serviceLogoToDataUrl } from './serviceLogos';
import { createId } from '../utils/id';

export function createBlankProject(name = '無題のプロジェクト'): FlowProject {
  const now = new Date().toISOString();
  return {
    id: createId('proj'),
    version: 1,
    name,
    note: '',
    createdAt: now,
    updatedAt: now,
    theme: getDefaultTheme(),
    nodes: [],
    edges: [],
    viewport: { x: 80, y: 60, zoom: 1 },
  };
}

export function createStarterProject(): FlowProject {
  const now = new Date().toISOString();
  const theme = getDefaultTheme();
  const cfLogo = SERVICE_LOGOS.find((l) => l.id === 'cloudflare');
  const discordLogo = SERVICE_LOGOS.find((l) => l.id === 'discord');
  const gmailLogo = SERVICE_LOGOS.find((l) => l.id === 'gmail');

  const n1Id = createId('node');
  const n2Id = createId('node');
  const n3Id = createId('node');
  const n4Id = createId('node');
  const n5Id = createId('node');

  return {
    id: createId('proj'),
    version: 1,
    name: '通知パイプライン構成図',
    note: 'Cloudflare Workers でフォーム入力を受け付け、条件に応じて Discord と Gmail に振り分けるサンプルプロジェクトです。\n\n左上の「ロゴ」からサービスアイコンを追加でき、右側の「テーマ」から全体の配色や枠線を一括変更できます。',
    createdAt: now,
    updatedAt: now,
    theme,
    viewport: { x: 60, y: 60, zoom: 1 },
    nodes: [
      {
        id: n1Id,
        kind: 'image',
        shape: theme.image.frameShape,
        x: 80,
        y: 160,
        width: 144,
        height: 112,
        text: 'Cloudflare',
        logoId: cfLogo?.id,
        imageData: cfLogo ? serviceLogoToDataUrl(cfLogo) : undefined,
        style: {
          backgroundColor: theme.image.backgroundColor,
          borderWidth: theme.image.borderWidth,
          borderColor: theme.image.borderColor,
          borderStyle: theme.image.borderStyle,
          fontSize: theme.image.fontSize,
          fontFamily: theme.image.fontFamily,
          textColor: theme.image.textColor,
        },
        zIndex: 1,
      },
      {
        id: n2Id,
        kind: 'shape',
        shape: 'diamond',
        x: 320,
        y: 156,
        width: 160,
        height: 120,
        text: '優先度判定',
        style: {
          backgroundColor: theme.textBlock.backgroundColor,
          borderWidth: theme.textBlock.borderWidth,
          borderColor: theme.textBlock.borderColor,
          borderStyle: theme.textBlock.borderStyle,
          fontSize: theme.textBlock.fontSize,
          fontFamily: theme.textBlock.fontFamily,
          textColor: theme.textBlock.textColor,
        },
        zIndex: 2,
      },
      {
        id: n3Id,
        kind: 'image',
        shape: theme.image.frameShape,
        x: 592,
        y: 64,
        width: 144,
        height: 112,
        text: 'Discord 通知',
        logoId: discordLogo?.id,
        imageData: discordLogo ? serviceLogoToDataUrl(discordLogo) : undefined,
        style: {
          backgroundColor: theme.image.backgroundColor,
          borderWidth: theme.image.borderWidth,
          borderColor: theme.image.borderColor,
          borderStyle: theme.image.borderStyle,
          fontSize: theme.image.fontSize,
          fontFamily: theme.image.fontFamily,
          textColor: theme.image.textColor,
        },
        zIndex: 3,
      },
      {
        id: n4Id,
        kind: 'image',
        shape: theme.image.frameShape,
        x: 592,
        y: 256,
        width: 144,
        height: 112,
        text: 'Gmail 送信',
        logoId: gmailLogo?.id,
        imageData: gmailLogo ? serviceLogoToDataUrl(gmailLogo) : undefined,
        style: {
          backgroundColor: theme.image.backgroundColor,
          borderWidth: theme.image.borderWidth,
          borderColor: theme.image.borderColor,
          borderStyle: theme.image.borderStyle,
          fontSize: theme.image.fontSize,
          fontFamily: theme.image.fontFamily,
          textColor: theme.image.textColor,
        },
        zIndex: 4,
      },
      {
        id: n5Id,
        kind: 'shape',
        shape: 'rounded',
        x: 840,
        y: 168,
        width: 152,
        height: 96,
        text: '履歴ログ保存',
        style: {
          backgroundColor: theme.textBlock.backgroundColor,
          borderWidth: theme.textBlock.borderWidth,
          borderColor: theme.textBlock.borderColor,
          borderStyle: theme.textBlock.borderStyle,
          fontSize: theme.textBlock.fontSize,
          fontFamily: theme.textBlock.fontFamily,
          textColor: theme.textBlock.textColor,
        },
        zIndex: 5,
      },
    ],
    edges: [
      {
        id: createId('edge'),
        fromNodeId: n1Id,
        fromPort: 'right',
        toNodeId: n2Id,
        toPort: 'left',
        label: 'Webhook',
        style: { ...theme.arrow },
      },
      {
        id: createId('edge'),
        fromNodeId: n2Id,
        fromPort: 'top',
        toNodeId: n3Id,
        toPort: 'left',
        label: '即時',
        style: { ...theme.arrow },
      },
      {
        id: createId('edge'),
        fromNodeId: n2Id,
        fromPort: 'bottom',
        toNodeId: n4Id,
        toPort: 'left',
        label: '通常',
        style: { ...theme.arrow },
      },
      {
        id: createId('edge'),
        fromNodeId: n3Id,
        fromPort: 'right',
        toNodeId: n5Id,
        toPort: 'top',
        label: '',
        style: { ...theme.arrow },
      },
      {
        id: createId('edge'),
        fromNodeId: n4Id,
        fromPort: 'right',
        toNodeId: n5Id,
        toPort: 'bottom',
        label: '',
        style: { ...theme.arrow },
      },
    ],
  };
}
