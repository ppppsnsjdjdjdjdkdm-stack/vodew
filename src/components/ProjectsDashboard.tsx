import { useState } from 'react';
import { Clapperboard, Plus, Sparkles, Trash2 } from 'lucide-react';
import type { ProjectData } from '../types/studio';
import { formatArabicDuration } from '../utils/timingEngine';
import { SceneStageCanvas } from './SceneStageCanvas';

interface ProjectsDashboardProps {
  projects: ProjectData[];
  onOpenProject: (project: ProjectData) => void;
  onCreateProject: (name: string) => void;
  onCreateDemoProject: () => void;
  onDeleteProject: (projectId: string) => void;
}

const STEP_NAMES: Record<number, string> = {
  1: 'الفكرة والسكريبت',
  2: 'الصوت والتوقيت',
  3: 'هندسة المشاهد',
  4: 'مشاهد التكوين',
  5: 'المؤثرات الصوتية',
  6: 'التصدير النهائي',
};

export function ProjectsDashboard({
  projects,
  onOpenProject,
  onCreateProject,
  onCreateDemoProject,
  onDeleteProject,
}: ProjectsDashboardProps) {
  const [showNewForm, setShowNewForm] = useState(false);
  const [newTitle, setNewTitle] = useState('');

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
      {/* Top Action Row */}
      <div className="mb-8 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-2xl font-bold text-[var(--text-primary)]">مشاريع كودكت</h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            أنتج فيديوهات أنيميشن ثنائية الأبعاد احترافية بالكود بالكامل عبر 6 خطوات إشرافية متسلسلة.
          </p>
        </div>

        <div className="flex items-center gap-3 shrink-0">
          <button
            type="button"
            onClick={() => setShowNewForm((prev) => !prev)}
            className="flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap shrink-0"
          >
            <Plus className="h-4 w-4" />
            <span>مشروع جديد</span>
          </button>

          <button
            type="button"
            onClick={onCreateDemoProject}
            className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-4 py-2.5 text-sm font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] whitespace-nowrap shrink-0"
          >
            <Sparkles className="h-4 w-4 text-[var(--accent)]" />
            <span>مشروع تجريبي</span>
          </button>
        </div>
      </div>

      {/* New Project Form Panel */}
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
                اسم المشروع الجديد
              </label>
              <input
                id="new-project-name"
                type="text"
                value={newTitle}
                onChange={(e) => setNewTitle(e.target.value)}
                placeholder="مثال: قصة المبرمج الذي بنى مدينة كاملة في 24 ساعة"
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
                إنشاء والبدء
              </button>
              <button
                type="button"
                onClick={() => setShowNewForm(false)}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-sm font-medium text-[var(--text-secondary)] hover:text-[var(--text-primary)] whitespace-nowrap"
              >
                إلغاء
              </button>
            </div>
          </div>
        </form>
      )}

      {/* Projects Grid */}
      {projects.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] px-6 py-16 text-center">
          <Clapperboard className="mx-auto mb-3 h-10 w-10 text-[var(--text-muted)]" />
          <h2 className="text-lg font-bold text-[var(--text-primary)]">لا توجد مشاريع بعد</h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-[var(--text-secondary)]">
            ابدأ بإنشاء مشروع جديد من الصفر أو افتح المشروع التجريبي لاستكشاف جميع مراحل الإنتاج الست.
          </p>
          <div className="mt-5 flex justify-center gap-3">
            <button
              type="button"
              onClick={() => setShowNewForm(true)}
              className="rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--accent-fg)]"
            >
              + مشروع جديد
            </button>
            <button
              type="button"
              onClick={onCreateDemoProject}
              className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-sm font-semibold text-[var(--text-primary)]"
            >
              مشروع تجريبي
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
                {/* 16:9 Scene Thumbnail */}
                <div className="p-2.5 pb-0">
                  {firstScene ? (
                    <SceneStageCanvas scene={firstScene} localProgress={0.45} />
                  ) : (
                    <div className="flex aspect-video w-full items-center justify-center rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-muted)]">
                      <Clapperboard className="h-8 w-8" />
                    </div>
                  )}
                </div>

                {/* Card Body */}
                <div className="flex flex-1 flex-col justify-between p-4">
                  <div>
                    <h2 className="line-clamp-1 text-base font-bold text-[var(--text-primary)]">
                      {project.name}
                    </h2>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-xs text-[var(--text-secondary)] tabular-nums">
                      <span>{STEP_NAMES[project.currentStep] || project.statusLabel}</span>
                      <span aria-hidden="true">·</span>
                      <span>{project.scenes.length} مقطع</span>
                      <span aria-hidden="true">·</span>
                      <span>{formatArabicDuration(duration)}</span>
                    </div>

                    <div className="mt-1 flex items-center gap-1.5 text-xs text-[var(--text-muted)]">
                      <span>آخر تحديث: {project.updatedAt}</span>
                      {project.videoReady && (
                        <>
                          <span aria-hidden="true">·</span>
                          <span className="font-semibold text-[var(--success)]">فيديو جاهز ✓</span>
                        </>
                      )}
                    </div>
                  </div>

                  {/* Card Footer Buttons */}
                  <div className="mt-4 flex items-center justify-between gap-2 pt-3 border-t border-[var(--border-subtle)]">
                    <button
                      type="button"
                      onClick={() => onOpenProject(project)}
                      className="flex-1 rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-bold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap"
                    >
                      فتح المشروع
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteProject(project.id)}
                      aria-label={`حذف مشروع ${project.name}`}
                      className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--danger)] hover:text-[var(--danger)] whitespace-nowrap"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                      <span>حذف</span>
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
