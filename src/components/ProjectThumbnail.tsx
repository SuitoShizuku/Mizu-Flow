// ADD: Lightweight miniature flowchart preview rendered from actual project nodes and edges

import React, { useMemo } from 'react';
import { FlowProject } from '../types/project';
import { projectToSvgString } from '../utils/exportSvg';

interface ProjectThumbnailProps {
  project: FlowProject;
}

export const ProjectThumbnail: React.FC<ProjectThumbnailProps> = ({ project }) => {
  const dataUri = useMemo(() => {
    if (project.nodes.length === 0) return null;
    const svg = projectToSvgString(project);
    return `data:image/svg+xml;utf8,${encodeURIComponent(svg)}`;
  }, [project]);

  if (!dataUri) {
    return (
      <div
        className="flex h-full w-full items-center justify-center border-b border-[var(--border-hairline)] text-[12px] text-[var(--text-muted)]"
        style={{ backgroundColor: project.theme.canvasBackground }}
      >
        要素なし
      </div>
    );
  }

  return (
    <div
      className="relative flex h-full w-full items-center justify-center overflow-hidden border-b border-[var(--border-hairline)] p-3"
      style={{ backgroundColor: project.theme.canvasBackground }}
    >
      <img
        src={dataUri}
        alt={`${project.name} のプレビュー`}
        className="max-h-full max-w-full object-contain select-none"
        draggable={false}
      />
    </div>
  );
};
