// ADD: Collapsible quick-import panel for service logos (Discord, Cloudflare, Gmail, etc.) and custom PNG/SVG files

import React, { useMemo, useRef, useState } from 'react';
import {
  ChevronDown,
  ChevronRight,
  ImagePlus,
  Search,
  X,
} from 'lucide-react';
import { SERVICE_LOGOS, ServiceLogoItem } from '../data/serviceLogos';

interface LogoQuickPanelProps {
  isOpen: boolean;
  onToggle: () => void;
  onInsertLogo: (logo: ServiceLogoItem) => void;
  onImportImageFiles: (files: FileList) => void;
}

const CATEGORIES = [
  'すべて',
  '通信・メール',
  'クラウド・インフラ',
  '開発・DB',
  'ツール',
] as const;

export const LogoQuickPanel: React.FC<LogoQuickPanelProps> = ({
  isOpen,
  onToggle,
  onInsertLogo,
  onImportImageFiles,
}) => {
  const [query, setQuery] = useState('');
  const [category, setCategory] = useState<(typeof CATEGORIES)[number]>('すべて');
  const fileInputRef = useRef<HTMLInputElement>(null);

  const filteredLogos = useMemo(() => {
    const q = query.trim().toLowerCase();
    return SERVICE_LOGOS.filter((logo) => {
      const matchCat = category === 'すべて' || logo.category === category;
      const matchQuery = !q || logo.name.toLowerCase().includes(q) || logo.id.includes(q);
      return matchCat && matchQuery;
    });
  }, [query, category]);

  if (!isOpen) {
    return (
      <div className="pointer-events-auto">
        <button
          type="button"
          onClick={onToggle}
          className="flex h-9 items-center gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-[13px] font-medium text-[var(--text-primary)] shadow-[var(--shadow-sm)] transition-colors duration-150 hover:bg-[var(--bg-raised)]"
        >
          <ImagePlus size={16} strokeWidth={1.5} className="text-[var(--text-secondary)]" />
          <span>ロゴ・画像</span>
          <ChevronRight size={14} strokeWidth={1.5} className="text-[var(--text-muted)]" />
        </button>
      </div>
    );
  }

  return (
    <div className="pointer-events-auto flex w-[280px] max-h-[calc(100vh-144px)] flex-col overflow-hidden rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-[var(--shadow-float)] animate-enter">
      {/* ADD: Panel header with collapse toggle */}
      <div className="flex h-10 shrink-0 items-center justify-between border-b border-[var(--border-hairline)] px-3">
        <div className="flex items-center gap-2">
          <ImagePlus size={16} strokeWidth={1.5} className="text-[var(--accent)]" />
          <span className="text-[13px] font-medium text-[var(--text-primary)]">
            ロゴ・画像インポート
          </span>
        </div>
        <button
          type="button"
          onClick={onToggle}
          title="折りたたむ"
          className="flex h-7 w-7 items-center justify-center rounded-[6px] text-[var(--text-muted)] transition-colors duration-150 hover:bg-[var(--bg-raised)] hover:text-[var(--text-primary)]"
        >
          <ChevronDown size={16} strokeWidth={1.5} />
        </button>
      </div>

      {/* ADD: Custom PNG / SVG file upload section */}
      <div className="border-b border-[var(--border-hairline)] p-3">
        <input
          ref={fileInputRef}
          type="file"
          accept=".png,.svg,image/png,image/svg+xml"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files && e.target.files.length > 0) {
              onImportImageFiles(e.target.files);
              e.target.value = '';
            }
          }}
        />
        <button
          type="button"
          onClick={() => fileInputRef.current?.click()}
          className="flex h-9 w-full items-center justify-center gap-2 rounded-[8px] border border-dashed border-[var(--border-strong)] bg-[var(--bg-page)] px-3 text-[13px] font-medium text-[var(--text-primary)] transition-colors duration-150 hover:border-[var(--accent)] hover:bg-[var(--accent-soft)]"
        >
          <ImagePlus size={16} strokeWidth={1.5} className="text-[var(--accent)]" />
          <span>PNG / SVGを読み込む</span>
        </button>
        <p className="mt-1.5 text-[11px] leading-snug text-[var(--text-muted)]">
          キャンバスへ直接ドラッグ&ドロップや貼り付け(Ctrl+V)もできます
        </p>
      </div>

      {/* ADD: Quick service logo search and category filter */}
      <div className="flex flex-col gap-2 border-b border-[var(--border-hairline)] p-3">
        <div className="relative flex items-center">
          <Search
            size={14}
            strokeWidth={1.5}
            className="pointer-events-none absolute left-2.5 text-[var(--text-muted)]"
          />
          <input
            type="text"
            value={query}
            onChange={(e) => setQuery(e.target.value)}
            placeholder="サービス名を検索"
            className="h-8 w-full rounded-[6px] border border-[var(--border-hairline)] bg-[var(--bg-page)] pl-8 pr-7 text-[12px] text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />
          {query && (
            <button
              type="button"
              onClick={() => setQuery('')}
              className="absolute right-2 text-[var(--text-muted)] hover:text-[var(--text-primary)]"
            >
              <X size={13} strokeWidth={1.5} />
            </button>
          )}
        </div>
        <div className="flex flex-wrap gap-1">
          {CATEGORIES.map((cat) => (
            <button
              key={cat}
              type="button"
              onClick={() => setCategory(cat)}
              className={`rounded-[6px] px-2 py-1 text-[11px] font-medium transition-colors duration-150 ${
                category === cat
                  ? 'bg-[var(--accent)] text-white'
                  : 'bg-[var(--bg-raised)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              {cat}
            </button>
          ))}
        </div>
      </div>

      {/* ADD: Service logo grid (click or drag to canvas) */}
      <div className="grid grid-cols-3 gap-2 overflow-y-auto p-3">
        {filteredLogos.map((logo) => (
          <button
            key={logo.id}
            type="button"
            draggable
            onDragStart={(e) => {
              e.dataTransfer.setData('application/x-mizu-logo', JSON.stringify(logo));
              e.dataTransfer.effectAllowed = 'copy';
            }}
            onClick={() => onInsertLogo(logo)}
            title={`${logo.name} を追加`}
            className="flex flex-col items-center gap-1.5 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-2 text-center transition-colors duration-150 hover:border-[var(--accent)] hover:bg-[var(--bg-card)]"
          >
            <svg viewBox="0 0 24 24" className="h-6 w-6 shrink-0">
              <g dangerouslySetInnerHTML={{ __html: logo.svgBody }} />
            </svg>
            <span className="w-full truncate text-[11px] font-medium text-[var(--text-secondary)]">
              {logo.name}
            </span>
          </button>
        ))}
        {filteredLogos.length === 0 && (
          <div className="col-span-3 py-6 text-center text-[12px] text-[var(--text-muted)]">
            一致するロゴがありません
          </div>
        )}
      </div>
    </div>
  );
};
