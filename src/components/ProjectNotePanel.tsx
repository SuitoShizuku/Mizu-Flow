// ADD: Collapsible project-wide note drawer positioned cleanly without obstructing the flowchart

import React from 'react';
import { ChevronDown, ChevronUp, FileText } from 'lucide-react';

interface ProjectNotePanelProps {
  note: string;
  isOpen: boolean;
  onToggle: () => void;
  onChange: (nextNote: string) => void;
}

export const ProjectNotePanel: React.FC<ProjectNotePanelProps> = ({
  note,
  isOpen,
  onToggle,
  onChange,
}) => {
  const charCount = note.length;

  if (!isOpen) {
    return (
      <div className="pointer-events-auto">
        <button
          type="button"
          onClick={onToggle}
          className="flex h-9 items-center gap-2 rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-card)] px-3 text-[13px] font-medium text-[var(--text-primary)] shadow-[var(--shadow-sm)] transition-colors duration-150 hover:bg-[var(--bg-raised)]"
        >
          <FileText size={16} strokeWidth={1.5} className="text-[var(--text-secondary)]" />
          <span>プロジェクトメモ</span>
          <span className="font-mono-meta text-[11px] text-[var(--text-muted)]">
            {charCount}
          </span>
          <ChevronUp size={14} strokeWidth={1.5} className="text-[var(--text-muted)]" />
        </button>
      </div>
    );
  }

  return (
    <div className="pointer-events-auto flex w-[340px] max-w-[calc(100vw-32px)] flex-col overflow-hidden rounded-[12px] border border-[var(--border-hairline)] bg-[var(--bg-card)] shadow-[var(--shadow-float)] animate-enter">
      <div className="flex h-10 items-center justify-between border-b border-[var(--border-hairline)] px-3">
        <div className="flex items-center gap-2">
          <FileText size={16} strokeWidth={1.5} className="text-[var(--accent)]" />
          <span className="text-[13px] font-medium text-[var(--text-primary)]">
            プロジェクトメモ
          </span>
          <span className="font-mono-meta text-[11px] text-[var(--text-muted)]">
            {charCount}文字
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
      <div className="p-3">
        <textarea
          value={note}
          onChange={(e) => onChange(e.target.value)}
          rows={7}
          placeholder="このプロジェクトの設計メモ・前提条件・URL・引き継ぎ事項などを記入できます"
          className="w-full resize-y rounded-[8px] border border-[var(--border-hairline)] bg-[var(--bg-page)] p-2.5 text-[13px] leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
        />
      </div>
    </div>
  );
};
