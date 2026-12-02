// ADD: Browser storage (IndexedDB with localStorage fallback) and JSON project export/import

// EDIT: Import NodeKind for explicit type narrowing during normalization
import { FlowProject, NodeKind } from '../types/project';
import { cloneTheme, getDefaultTheme } from '../data/themes';
import { createId } from './id';

const DB_NAME = 'mizu-flow-db';
const DB_VERSION = 1;
const STORE_NAME = 'projects';
const LS_FALLBACK_KEY = 'mizu_flow_projects_v1';
const INITIALIZED_FLAG = 'mizu_flow_initialized_v1';

function openDatabase(): Promise<IDBDatabase> {
  return new Promise((resolve, reject) => {
    if (typeof indexedDB === 'undefined') {
      reject(new Error('IndexedDB unavailable'));
      return;
    }
    const request = indexedDB.open(DB_NAME, DB_VERSION);
    request.onupgradeneeded = () => {
      const db = request.result;
      if (!db.objectStoreNames.contains(STORE_NAME)) {
        db.createObjectStore(STORE_NAME, { keyPath: 'id' });
      }
    };
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error ?? new Error('IndexedDB open failed'));
  });
}

function readLocalFallback(): FlowProject[] {
  try {
    const raw = localStorage.getItem(LS_FALLBACK_KEY);
    if (!raw) return [];
    const parsed = JSON.parse(raw);
    return Array.isArray(parsed) ? parsed.map(normalizeProject) : [];
  } catch {
    return [];
  }
}

function writeLocalFallback(projects: FlowProject[]): void {
  try {
    localStorage.setItem(LS_FALLBACK_KEY, JSON.stringify(projects));
  } catch {
    // ADD: Ignore quota error on fallback mirror
  }
}

export function isFirstRun(): boolean {
  try {
    return !localStorage.getItem(INITIALIZED_FLAG);
  } catch {
    return false;
  }
}

export function markInitialized(): void {
  try {
    localStorage.setItem(INITIALIZED_FLAG, '1');
  } catch {
    // ADD: Ignore storage restriction
  }
}

export async function listProjects(): Promise<FlowProject[]> {
  try {
    const db = await openDatabase();
    return await new Promise((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readonly');
      const store = tx.objectStore(STORE_NAME);
      const req = store.getAll();
      req.onsuccess = () => {
        const items = (req.result as unknown[]).map(normalizeProject);
        items.sort(
          (a, b) =>
            new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
        );
        resolve(items);
      };
      req.onerror = () => reject(req.error);
    });
  } catch {
    const items = readLocalFallback();
    items.sort(
      (a, b) => new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime()
    );
    return items;
  }
}

export async function saveProject(project: FlowProject): Promise<FlowProject> {
  const stamped: FlowProject = {
    ...project,
    updatedAt: new Date().toISOString(),
  };
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.put(stamped);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    const existing = readLocalFallback().filter((p) => p.id !== stamped.id);
    writeLocalFallback([stamped, ...existing]);
  }
  return stamped;
}

export async function deleteProject(projectId: string): Promise<void> {
  try {
    const db = await openDatabase();
    await new Promise<void>((resolve, reject) => {
      const tx = db.transaction(STORE_NAME, 'readwrite');
      const store = tx.objectStore(STORE_NAME);
      const req = store.delete(projectId);
      req.onsuccess = () => resolve();
      req.onerror = () => reject(req.error);
    });
  } catch {
    const remaining = readLocalFallback().filter((p) => p.id !== projectId);
    writeLocalFallback(remaining);
  }
}

// ADD: Normalizes and validates imported or legacy project payloads
export function normalizeProject(input: unknown): FlowProject {
  const fallbackTheme = getDefaultTheme();
  const obj = (typeof input === 'object' && input !== null ? input : {}) as Partial<FlowProject>;
  const now = new Date().toISOString();

  const rawTheme = (obj.theme ?? {}) as Partial<FlowProject['theme']>;
  const mergedTheme = cloneTheme({
    ...fallbackTheme,
    ...rawTheme,
    textBlock: { ...fallbackTheme.textBlock, ...(rawTheme.textBlock ?? {}) },
    arrow: { ...fallbackTheme.arrow, ...(rawTheme.arrow ?? {}) },
    image: { ...fallbackTheme.image, ...(rawTheme.image ?? {}) },
  });

  const nodes = Array.isArray(obj.nodes)
    ? obj.nodes.map((n, index) => {
        const kind: NodeKind =
          n.kind === 'image' || n.kind === 'text' ? n.kind : 'shape';
        return {
          id: typeof n.id === 'string' ? n.id : createId('node'),
          kind,
          shape: n.shape ?? 'rounded',
          x: Number.isFinite(n.x) ? n.x : 100,
          y: Number.isFinite(n.y) ? n.y : 100,
          width: Number.isFinite(n.width) ? Math.max(40, n.width) : 160,
          height: Number.isFinite(n.height) ? Math.max(32, n.height) : 80,
          text: typeof n.text === 'string' ? n.text : '',
          imageData: typeof n.imageData === 'string' ? n.imageData : undefined,
          logoId: typeof n.logoId === 'string' ? n.logoId : undefined,
          style: {
            ...mergedTheme.textBlock,
            ...(n.style ?? {}),
          },
          zIndex: Number.isFinite(n.zIndex) ? n.zIndex : index + 1,
        };
      })
    : [];

  const edges = Array.isArray(obj.edges)
    ? obj.edges.map((e) => ({
        id: typeof e.id === 'string' ? e.id : createId('edge'),
        fromNodeId: String(e.fromNodeId ?? ''),
        fromPort: e.fromPort ?? 'right',
        toNodeId: String(e.toNodeId ?? ''),
        toPort: e.toPort ?? 'left',
        label: typeof e.label === 'string' ? e.label : '',
        style: {
          ...mergedTheme.arrow,
          ...(e.style ?? {}),
        },
      }))
    : [];

  return {
    id: typeof obj.id === 'string' && obj.id ? obj.id : createId('proj'),
    version: 1,
    name: typeof obj.name === 'string' && obj.name.trim() ? obj.name : 'インポートされたプロジェクト',
    note: typeof obj.note === 'string' ? obj.note : '',
    createdAt: typeof obj.createdAt === 'string' ? obj.createdAt : now,
    updatedAt: typeof obj.updatedAt === 'string' ? obj.updatedAt : now,
    theme: mergedTheme,
    nodes,
    edges,
    viewport: {
      x: Number.isFinite(obj.viewport?.x) ? obj.viewport!.x : 60,
      y: Number.isFinite(obj.viewport?.y) ? obj.viewport!.y : 60,
      zoom: Number.isFinite(obj.viewport?.zoom) ? obj.viewport!.zoom : 1,
    },
  };
}

function triggerJsonDownload(filename: string, data: unknown): void {
  const json = JSON.stringify(data, null, 2);
  const blob = new Blob([json], { type: 'application/json;charset=utf-8' });
  const url = URL.createObjectURL(blob);
  const anchor = document.createElement('a');
  anchor.href = url;
  anchor.download = filename;
  document.body.appendChild(anchor);
  anchor.click();
  document.body.removeChild(anchor);
  URL.revokeObjectURL(url);
}

function sanitizeFileName(name: string): string {
  return (
    name
      .trim()
      .replace(/[\\/:*?"<>|]+/g, '_')
      .replace(/\s+/g, '_') || 'mizu-flow-project'
  );
}

export function exportProjectJson(project: FlowProject): void {
  const filename = `${sanitizeFileName(project.name)}.mizuflow.json`;
  triggerJsonDownload(filename, project);
}

export function exportAllProjectsJson(projects: FlowProject[]): void {
  const datePart = new Date().toISOString().slice(0, 10);
  triggerJsonDownload(`mizu-flow-backup-${datePart}.json`, {
    app: 'Mizu-Flow',
    version: 1,
    exportedAt: new Date().toISOString(),
    projects,
  });
}

// ADD: Parses either a single FlowProject JSON or a multi-project backup bundle
export function parseImportedProjectsJson(
  rawText: string,
  reassignIds = true
): FlowProject[] {
  const parsed = JSON.parse(rawText) as unknown;
  const list: unknown[] = [];

  if (Array.isArray(parsed)) {
    list.push(...parsed);
  } else if (
    typeof parsed === 'object' &&
    parsed !== null &&
    'projects' in parsed &&
    Array.isArray((parsed as { projects: unknown[] }).projects)
  ) {
    list.push(...(parsed as { projects: unknown[] }).projects);
  } else if (typeof parsed === 'object' && parsed !== null) {
    list.push(parsed);
  } else {
    throw new Error('有効なJSONオブジェクトではありません');
  }

  return list.map((item) => {
    const project = normalizeProject(item);
    if (reassignIds) {
      return {
        ...project,
        id: createId('proj'),
        updatedAt: new Date().toISOString(),
      };
    }
    return project;
  });
}

// ADD: Reads an uploaded PNG or SVG file safely into a data URL
export function readImageFileAsDataUrl(file: File): Promise<{
  dataUrl: string;
  width: number;
  height: number;
  label: string;
}> {
  return new Promise((resolve, reject) => {
    const isSvg =
      file.type === 'image/svg+xml' || file.name.toLowerCase().endsWith('.svg');
    const isPng =
      file.type === 'image/png' || file.name.toLowerCase().endsWith('.png');

    if (!isSvg && !isPng) {
      reject(new Error('PNG または SVG ファイルのみ対応しています'));
      return;
    }

    const reader = new FileReader();
    reader.onerror = () => reject(new Error('ファイルの読み込みに失敗しました'));

    if (isSvg) {
      reader.onload = () => {
        const text = String(reader.result ?? '');
        // ADD: Strip script tags and inline event handlers from imported SVGs
        const sanitized = text
          .replace(/<script[\s\S]*?>[\s\S]*?<\/script>/gi, '')
          .replace(/\son[a-z]+\s*=\s*(['"])[\s\S]*?\1/gi, '');
        const dataUrl = `data:image/svg+xml;utf8,${encodeURIComponent(sanitized)}`;
        resolve({
          dataUrl,
          width: 144,
          height: 112,
          label: file.name.replace(/\.svg$/i, ''),
        });
      };
      reader.readAsText(file);
    } else {
      reader.onload = () => {
        const dataUrl = String(reader.result ?? '');
        const img = new Image();
        img.onload = () => {
          const maxDim = 200;
          const ratio = Math.min(1, maxDim / Math.max(img.width || 120, img.height || 120));
          const w = Math.max(88, Math.round((img.width || 120) * ratio));
          const h = Math.max(72, Math.round((img.height || 100) * ratio) + 28);
          resolve({
            dataUrl,
            width: w,
            height: h,
            label: file.name.replace(/\.png$/i, ''),
          });
        };
        img.onerror = () => {
          resolve({
            dataUrl,
            width: 144,
            height: 116,
            label: file.name.replace(/\.png$/i, ''),
          });
        };
        img.src = dataUrl;
      };
      reader.readAsDataURL(file);
    }
  });
}
