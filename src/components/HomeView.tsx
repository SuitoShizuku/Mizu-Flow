// ADD: Home screen displaying all browser-stored projects, JSON upload/download, and storage notice

import React, { useMemo, useRef, useState } from 'react';
import {
  Archive,
  Copy,
  Download,
  FileText,
  FolderOpen,
  Info,
  Plus,
  Search,
  Trash2,
  Upload,
} from 'lucide-react';
import { FlowProject } from '../types/project';
import { ProjectThumbnail } from './ProjectThumbnail';
import {
  exportAllProjectsJson,
  exportProjectJson,
  parseImportedProjectsJson,
} from '../utils/storage';

interface HomeViewProps {
  projects: FlowProject[];
  onOpenProject: (projectId: string) => void;
  onCreateBlankProject: () => void;
  onCreateSampleProject: () => void;
  onDuplicateProject: (project: FlowProject) => void;
  onDeleteProject: (projectId: string) => void;
  onImportProjects: (projects: FlowProject[]) => void;
}

function formatDateTime(iso: string): string {
  try {
    const d = new Date(iso);
    return new Intl.DateTimeFormat('ja-JP', {
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    }).format(d);
  } catch {
    return iso;
  }
}

export const HomeView: React.FC<HomeViewProps> = ({
  projects,
  onOpenProject,
  onCreateBlankProject,
  onCreateSampleProject,
  onDuplicateProject,
  onDeleteProject,
  onImportProjects,
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [sortBy, setSortBy] = useState<'updated' | 'name'>('updated');
  const [confirmDeleteId, setConfirmDeleteId] = useState<string | null>(null);
  const [isDraggingJson, setIsDraggingJson] = useState(false);
  const [feedback, setFeedback] = useState<string | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const showFeedback = (msg: string) => {
    setFeedback(msg);
    window.setTimeout(() => {
      setFeedback((prev) => (prev === msg ? null : prev));
    }, 3000);
  };

  const handleFiles = async (files: FileList | File[]) => {
    const importedAll: FlowProject[] = [];
    for (const file of Array.from(files)) {
      try {
        const text = await file.text();
        const parsed = parseImportedProjectsJson(text, true);
        importedAll.push(...parsed);
      } catch {
        showFeedback(`「${file.name}」の読み込みに失敗しました`);
      }
    }
    if (importedAll.length > 0) {
      onImportProjects(importedAll);
      showFeedback(`${importedAll.length}件のプロジェクトを読み込みました`);
    }
  };

  const filteredProjects = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const list = projects.filter(
      (p) =>
        !q ||
        p.name.toLowerCase().includes(q) ||
        p.note.toLowerCase().includes(q)
    );
    return list.sort((a, b) => {
      if (sortBy === 'name') {
        return a.name.localeCompare(b.name, 'ja');
      }
      return new Date(b.updatedAt).getTime() - new Date(a.updatedAt).getTime();
    });
  }, [projects, searchQuery, sortBy]);

  return (
    <div
      className="flex min-h-screen flex-col bg-[var(--bg-page)]"
      onDragOver={(e) => {
        e.preventDefault();
        setIsDraggingJson(true);
      }}
      onDragLeave={(e) => {
        if (e.currentTarget === e.target) setIsDraggingJson(false);
      }}
      onDrop={(e) => {
        e.preventDefault();
        setIsDraggingJson(false);
        if (e.dataTransfer.files && e.dataTransfer.files.length > 0) {
          void handleFiles(e.dataTransfer.files);
        }
      }}
    >
      {/* ADD: Quiet app header */}
      <header className="sticky top-0 z-20 border-b border-[var(--border-hairline)] bg-[var(--bg-card)]">
        <div className="mx-auto flex h-16 max-w-[1440px] items-center justify-between gap-4 px-6">
          <div className="flex items-center gap-3">
            <div className="flex h-8 w-8 items-center justify-center rounded-[8px] bg-[var(--accent)]">
              <svg viewBox="0 0 24 24" className="h-5 w-5" fill="none">
                <rect x="3" y="4" width="7" height="5" rx="1.5" fill="#ffffff" />
                <rect x="14" y="15" width="7" height="5" rx="1.5" fill="#ffffff" />
                <path
                  d="M10 6.5h4a2 2 0 0 1 2 2V15"
                  stroke="#ffffff"
                  strokeWidth="1.75"
                  strokeLinecap="round"
                />
              </svg>
            </div>
            <div>
              <h1 className="text-[16px] font-semibold tracking-tight text-[var(--text-primary)] leading-none">
                Mizu-Flow
              </h1>
              <p className="mt-1 text-[12px] text-[var(--text-muted)] leading-none">
                フローチャートプロジェクト管理
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <input
              ref={fileInputRef}
              type="file"
              accept=".json,application/json"
              multiple
              className="hidden"
              onChange={(e) => {
                if (e.target.files && e.target.files.length > 0) {
                  void handleFiles(e.target.files);
                  e.target.value = '';
                }
              }}
            />
            {projects.length > 0 && (
              <button
                type="button"
                onClick={() => {
                  exportAllProjectsJson(projects);
                  showFeedback('全プロジェクトのバックアップJSONをダウンロードしました');
                }}
                className="hidden sm:flex h-9 items-center gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3.5 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)]"
              >
                <Archive size={15} strokeWidth={1.5} className="text-[var(--text-secondary)]" />
                <span>すべてバックアップ</span>
              </button>
            )}
            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="flex h-9 items-center gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3.5 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)]"
            >
              <Upload size={15} strokeWidth={1.5} className="text-[var(--text-secondary)]" />
              <span>JSONをアップロード</span>
            </button>
            <button
              type="button"
              onClick={onCreateBlankProject}
              className="flex h-9 items-center gap-2 rounded-[8px] bg-[var(--accent)] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[var(--accent-hover)]"
            >
              <Plus size={16} strokeWidth={1.75} />
              <span>新規プロジェクト</span>
            </button>
          </div>
        </div>
      </header>

      {/* ADD: Main content container */}
      <main className="mx-auto flex w-full max-w-[1440px] flex-1 flex-col gap-6 px-6 py-6">
        {/* ADD: Browser storage warning & JSON download prompt */}
        <section className="flex flex-col justify-between gap-3 rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-card)] p-4 sm:flex-row sm:items-center">
          <div className="flex items-start gap-3">
            <Info
              size={18}
              strokeWidth={1.5}
              className="mt-0.5 shrink-0 text-[var(--accent)]"
            />
            <div className="text-[13px] leading-relaxed text-[var(--text-secondary)]">
              <span className="font-medium text-[var(--text-primary)]">
                データはブラウザストレージに保存されます
              </span>
              <span className="mx-1.5 text-[var(--text-muted)]">・</span>
              ブラウザのキャッシュ削除や別デバイスではデータが消えるため、消えて困るプロジェクトはJSON形式でダウンロードして保管してください。
            </div>
          </div>
          {projects.length > 0 && (
            <button
              type="button"
              onClick={() => exportAllProjectsJson(projects)}
              className="flex h-8 shrink-0 items-center gap-1.5 self-start rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-3 text-[12px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)] sm:self-center"
            >
              <Download size={14} strokeWidth={1.5} />
              <span>一括ダウンロード</span>
            </button>
          )}
        </section>

        {feedback && (
          <div className="rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-card)] px-4 py-2.5 text-[13px] font-medium text-[var(--accent)]">
            {feedback}
          </div>
        )}

        {/* ADD: Search, sort, and project count toolbar */}
        <section className="flex flex-col justify-between gap-3 sm:flex-row sm:items-center">
          <div className="flex items-center gap-3">
            <h2 className="text-[18px] font-medium text-[var(--text-primary)]">
              プロジェクト一覧
            </h2>
            <span className="font-mono-meta rounded-[6px] bg-[var(--bg-raised)] px-2 py-0.5 text-[12px] text-[var(--text-secondary)]">
              {filteredProjects.length}件
            </span>
          </div>

          <div className="flex items-center gap-2">
            <div className="relative flex items-center">
              <Search
                size={15}
                strokeWidth={1.5}
                className="pointer-events-none absolute left-3 text-[var(--text-muted)]"
              />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="プロジェクトを検索"
                className="h-9 w-[220px] rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-card)] pl-9 pr-3 text-[13px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
              />
            </div>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as 'updated' | 'name')}
              className="h-9 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-[13px] text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            >
              <option value="updated">更新日時順</option>
              <option value="name">名前順</option>
            </select>
          </div>
        </section>

        {/* ADD: Drag-and-drop JSON overlay hint */}
        {isDraggingJson && (
          <div className="rounded-[12px] border-2 border-dashed border-[var(--accent)] bg-[var(--accent-soft)] p-6 text-center text-[14px] font-medium text-[var(--accent)]">
            JSONファイルをここにドロップしてプロジェクトを読み込む
          </div>
        )}

        {/* ADD: Project grid */}
        {filteredProjects.length > 0 ? (
          <section className="grid grid-cols-1 gap-5 md:grid-cols-2 lg:grid-cols-3">
            {filteredProjects.map((proj) => {
              const isConfirming = confirmDeleteId === proj.id;
              return (
                <article
                  key={proj.id}
                  className="flex flex-col overflow-hidden rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-[var(--shadow-sm)] transition-colors duration-150 hover:border-[var(--border-strong)]"
                >
                  <button
                    type="button"
                    onClick={() => onOpenProject(proj.id)}
                    className="h-[176px] w-full text-left focus:outline-none"
                  >
                    <ProjectThumbnail project={proj} />
                  </button>

                  <div className="flex flex-1 flex-col justify-between gap-3 p-4">
                    <div>
                      <div className="flex items-start justify-between gap-2">
                        <button
                          type="button"
                          onClick={() => onOpenProject(proj.id)}
                          className="text-left text-[15px] font-medium text-[var(--text-primary)] hover:text-[var(--accent)]"
                        >
                          {proj.name}
                        </button>
                        {proj.note.trim() && (
                          <span
                            title="プロジェクトメモあり"
                            className="mt-0.5 shrink-0 text-[var(--text-muted)]"
                          >
                            <FileText size={14} strokeWidth={1.5} />
                          </span>
                        )}
                      </div>
                      <div className="font-mono-meta mt-1.5 flex flex-wrap items-center gap-2 text-[12px] text-[var(--text-muted)]">
                        <span>要素 {proj.nodes.length}</span>
                        <span>・</span>
                        <span>矢印 {proj.edges.length}</span>
                        <span>・</span>
                        <span>{formatDateTime(proj.updatedAt)}</span>
                      </div>
                    </div>

                    <div className="flex items-center justify-between border-t border-[var(--border-hairline)] pt-3">
                      <button
                        type="button"
                        onClick={() => onOpenProject(proj.id)}
                        className="flex h-8 items-center gap-1.5 rounded-[8px] bg-[var(--bg-raised)] px-3 text-[12px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--accent)] hover:text-white"
                      >
                        <FolderOpen size={14} strokeWidth={1.5} />
                        <span>開く</span>
                      </button>

                      <div className="flex items-center gap-1">
                        <button
                          type="button"
                          onClick={() => {
                            exportProjectJson(proj);
                            showFeedback(`「${proj.name}」をダウンロードしました`);
                          }}
                          title="JSONダウンロード"
                          className="flex h-8 items-center gap-1 rounded-[6px] px-2 text-[12px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                        >
                          <Download size={14} strokeWidth={1.5} />
                          <span>保存</span>
                        </button>
                        <button
                          type="button"
                          onClick={() => onDuplicateProject(proj)}
                          title="複製"
                          className="flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
                        >
                          <Copy size={14} strokeWidth={1.5} />
                        </button>

                        {isConfirming ? (
                          <div className="flex items-center gap-1 pl-1">
                            <button
                              type="button"
                              onClick={() => {
                                onDeleteProject(proj.id);
                                setConfirmDeleteId(null);
                              }}
                              className="h-7 rounded-[6px] bg-[var(--negative)] px-2 text-[11px] font-medium text-white"
                            >
                              削除確定
                            </button>
                            <button
                              type="button"
                              onClick={() => setConfirmDeleteId(null)}
                              className="h-7 rounded-[6px] border border-[var(--border-hairline)] px-2 text-[11px] text-[var(--text-secondary)]"
                            >
                              戻る
                            </button>
                          </div>
                        ) : (
                          <button
                            type="button"
                            onClick={() => setConfirmDeleteId(proj.id)}
                            title="削除"
                            className="flex h-8 w-8 items-center justify-center rounded-[6px] text-[var(--text-muted)] transition-colors hover:bg-red-50 hover:text-[var(--negative)]"
                          >
                            <Trash2 size={14} strokeWidth={1.5} />
                          </button>
                        )}
                      </div>
                    </div>
                  </div>
                </article>
              );
            })}
          </section>
        ) : (
          <section className="flex flex-col items-center justify-center rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-card)] px-6 py-16 text-center">
            <p className="text-[15px] font-medium text-[var(--text-primary)]">
              {searchQuery
                ? '条件に一致するプロジェクトがありません'
                : '保存されているプロジェクトはまだありません'}
            </p>
            <p className="mt-1.5 text-[13px] text-[var(--text-muted)]">
              新規作成するか、お手元のJSONファイルをアップロードして作業を始められます
            </p>
            <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
              <button
                type="button"
                onClick={onCreateBlankProject}
                className="flex h-9 items-center gap-2 rounded-[8px] bg-[var(--accent)] px-4 text-[13px] font-medium text-white transition-colors hover:bg-[var(--accent-hover)]"
              >
                <Plus size={15} strokeWidth={1.75} />
                <span>空のプロジェクトを作成</span>
              </button>
              <button
                type="button"
                onClick={onCreateSampleProject}
                className="flex h-9 items-center gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] px-4 text-[13px] font-medium text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-raised)]"
              >
                <span>サンプル構成から始める</span>
              </button>
            </div>
          </section>
        )}
      </main>

      {/* ADD: Footer with required copyright */}
      <footer className="border-t border-[var(--border-hairline)] bg-[var(--bg-card)]">
        <div className="mx-auto flex h-12 max-w-[1440px] items-center justify-between px-6 text-[12px] text-[var(--text-muted)]">
          <span>© 2026 SuitoShizuku</span>
          <span>Mizu-Flow ・ Local Browser Workspace</span>
        </div>
      </footer>
    </div>
  );
};
