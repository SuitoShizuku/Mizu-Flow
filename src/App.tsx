// ADD: Root application managing browser-persisted projects and Home/Editor navigation

import React, { useCallback, useEffect, useState } from 'react';
import { FlowProject } from './types/project';
import { createBlankProject, createStarterProject } from './data/sampleProject';
import {
  deleteProject,
  isFirstRun,
  listProjects,
  markInitialized,
  saveProject,
} from './utils/storage';
import { createId } from './utils/id';
import { HomeView } from './components/HomeView';
import { EditorView } from './components/EditorView';

export const App: React.FC = () => {
  const [projects, setProjects] = useState<FlowProject[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [isLoaded, setIsLoaded] = useState(false);

  // ADD: Load projects from IndexedDB on startup and seed one starter example on first run
  useEffect(() => {
    let cancelled = false;
    const init = async () => {
      let existing = await listProjects();
      if (existing.length === 0 && isFirstRun()) {
        const starter = createStarterProject();
        await saveProject(starter);
        markInitialized();
        existing = [starter];
      } else {
        markInitialized();
      }
      if (!cancelled) {
        setProjects(existing);
        setIsLoaded(true);
      }
    };
    void init();
    return () => {
      cancelled = true;
    };
  }, []);

  // ADD: Hash URL sync (#/project/<id>) safe for static Cloudflare Pages hosting
  useEffect(() => {
    const syncFromHash = () => {
      const hash = window.location.hash;
      const match = hash.match(/^#\/project\/(.+)$/);
      if (match) {
        setActiveProjectId(decodeURIComponent(match[1]));
      } else {
        setActiveProjectId(null);
      }
    };
    syncFromHash();
    window.addEventListener('hashchange', syncFromHash);
    return () => window.removeEventListener('hashchange', syncFromHash);
  }, []);

  const openProject = useCallback((projectId: string) => {
    setActiveProjectId(projectId);
    window.location.hash = `#/project/${encodeURIComponent(projectId)}`;
  }, []);

  const goHome = useCallback(() => {
    setActiveProjectId(null);
    window.location.hash = '';
  }, []);

  const handleUpdateProject = useCallback((updated: FlowProject) => {
    setProjects((prev) =>
      prev.map((p) => (p.id === updated.id ? updated : p))
    );
    void saveProject(updated);
  }, []);

  const handleCreateBlank = useCallback(async () => {
    const count = projects.length + 1;
    const next = createBlankProject(`新規プロジェクト ${count}`);
    await saveProject(next);
    setProjects((prev) => [next, ...prev]);
    openProject(next.id);
  }, [openProject, projects.length]);

  const handleCreateSample = useCallback(async () => {
    const sample = createStarterProject();
    await saveProject(sample);
    setProjects((prev) => [sample, ...prev]);
    openProject(sample.id);
  }, [openProject]);

  const handleDuplicate = useCallback(async (project: FlowProject) => {
    const now = new Date().toISOString();
    const copy: FlowProject = {
      ...project,
      id: createId('proj'),
      name: `${project.name} (コピー)`,
      createdAt: now,
      updatedAt: now,
    };
    await saveProject(copy);
    setProjects((prev) => [copy, ...prev]);
  }, []);

  const handleDelete = useCallback(async (projectId: string) => {
    await deleteProject(projectId);
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    setActiveProjectId((curr) => (curr === projectId ? null : curr));
  }, []);

  const handleImportProjects = useCallback(
    async (imported: FlowProject[], openFirst = false) => {
      for (const p of imported) {
        await saveProject(p);
      }
      setProjects((prev) => [...imported, ...prev]);
      if (openFirst && imported.length > 0) {
        openProject(imported[0].id);
      }
    },
    [openProject]
  );

  if (!isLoaded) {
    return (
      <div className="flex h-screen w-screen items-center justify-center bg-[var(--bg-page)] text-[13px] text-[var(--text-muted)]">
        プロジェクトを読み込んでいます
      </div>
    );
  }

  const activeProject = activeProjectId
    ? projects.find((p) => p.id === activeProjectId) ?? null
    : null;

  if (activeProject) {
    return (
      <EditorView
        project={activeProject}
        onChangeProject={handleUpdateProject}
        onImportAsNewProject={(list) => void handleImportProjects(list, true)}
        onBackHome={goHome}
      />
    );
  }

  return (
    <HomeView
      projects={projects}
      onOpenProject={openProject}
      onCreateBlankProject={() => void handleCreateBlank()}
      onCreateSampleProject={() => void handleCreateSample()}
      onDuplicateProject={(proj) => void handleDuplicate(proj)}
      onDeleteProject={(id) => void handleDelete(id)}
      onImportProjects={(list) => void handleImportProjects(list, false)}
    />
  );
};

export default App;
