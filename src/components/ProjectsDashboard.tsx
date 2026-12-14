import { useState } from 'react';
import { Clapperboard, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { LanguageId, ProjectData } from '../types/studio';
import { getStrings } from '../utils/i18n';
import { formatArabicDuration } from '../utils/timingEngine';
import { SceneStageCanvas } from './SceneStageCanvas';

interface ProjectsDashboardProps {
  language: LanguageId;
  projects: ProjectData[];
  onOpenProject: (project: ProjectData) => void;
  onCreateProject: (name: string) => void;
  onCreateDemoProject: () => void;
  onDeleteProject: (projectId: string) => void;
}

export function ProjectsDashboard({
  language,
  projects,
  onOpenProject,
  onCreateProject,
  onCreateDemoProject,
  onDeleteProject,
}: ProjectsDashboardProps) {
  const [showNewForm, setShowNewForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');
  const s = getStrings(language);

  const handleSubmitNew = (e: React.FormEvent) => {
    e.preventDefault();
    const trimmed = newTitle.trim();
    if (!trimmed) return;
    onCreateProject(trimmed);
    setNewTitle('');
    setShowNewForm(false);
  };

  return (
    <main className="mx-auto max-w-[1440px] px-4 py-8 lg:px-6">
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">{s.dashboard.title}</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">{s.dashboard.subtitle}</p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowNewForm((prev) => !prev)}
            className="flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>{s.dashboard.newProject}</span>
          </button>

          <button
            type="button"
            onClick={onCreateDemoProject}
            className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4 text-[var(--accent)]" />
            <span>{s.dashboard.demoProject}</span>
          </button>
        </div>
      </div>

      {showNewForm && (
        <form
          onSubmit={handleSubmitNew}
          className="mb-8 rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)] p-5"
        >
          <div className="flex flex-col gap-3 sm:flex-row sm:items-end">
            <div className="flex-1">
              <label
                htmlFor="new-project-name"
                className="mb-1.5 block text-sm font-semibold text-[var(--text-primary)]"
              >
                {s.dashboard.newProjectLabel}
              </label>
              <input
                id="new-project-name"
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder={s.dashboard.newProjectPlaceholder}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
                autoFocus
              />
            </div>
            <div className="flex items-center gap-2 shrink-0">
              <button
                type="submit"
                disabled={!newTitle.trim()}
                className="rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-bold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-45 whitespace-nowrap"
              >
                {s.dashboard.createAndStart}
              </button>
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap"
              >
                {s.dashboard.cancel}
              </button>
            </div>
          </div>
        </form>
      )}

      {projects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-16 text-center">
          <Clapperboard className="mx-auto mb-3 h-10 w-10 text-[var(--text-muted)]" />
          <h2 className="text-lg font-bold text-[var(--text-primary)]">{s.dashboard.emptyTitle}</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--text-secondary)]">
            {s.dashboard.emptyDesc}
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => setShowNewForm(true)}
              className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--accent-fg)]"
            >
              + {s.dashboard.newProject}
            </button>
            <button
              type="button"
              onClick={onCreateDemoProject}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)]"
            >
              {s.dashboard.demoProject}
            </button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
          {projects.map((project) => {
            const firstScene = project.scenes[0];
            const duration =
              project.timingAnalysis?.audioDuration ||
              project.audio?.duration ||
              (project.scenes.length > 0
                ? project.scenes[project.scenes.length - 1].end
                : 0);

            return (
              <article
                key={project.id}
                className="flex flex-col overflow-hidden rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] transition-colors hover:border-[var(--border-strong)]"
              >
                <div className="p-2.5 pb-0">
                  {firstScene ? (
                    <SceneStageCanvas scene={firstScene} localProgress={0.45} />
                  ) : (
                    <div className="flex aspect-video w-full items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]">
                      <Clapperboard className="h-8 w-8" />
                    </div>
                  )}
                </div>

                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <h2 className="line-clamp-1 text-base font-bold text-[var(--text-primary)]">
                      {project.name}
                    </h2>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-secondary)] tabular-nums">
                      <span>{s.steps[project.currentStep] || project.statusLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>
                        {project.scenes.length} {s.dashboard.clipUnit}
                      </span>
                      <span aria-hidden="true">·</span>
                      <span>{formatArabicDuration(duration)}</span>
                    </div>

                    <div className="mt-1 flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                      <span>
                        {s.dashboard.lastUpdated} {project.updatedAt}
                      </span>
                      {project.videoReady && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[var(--success)]">
                            {s.dashboard.readyBadge}
                          </span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="mt-4 flex items-center justify-between gap-2 pt-3 border-t border-[var(--border-subtle)]">
                    <button
                      type="button"
                      onClick={() => onOpenProject(project)}
                      className="flex-1 rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-bold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap"
                    >
                      {s.dashboard.openProject}
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProject(project.id)}
                      aria-label={`${s.dashboard.deleteProject} ${project.name}`}
                      className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--danger)] hover:text-[var(--danger)] whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>{s.dashboard.deleteProject}</span>
                    </button>
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}
    </main>
  );
}
