import { useCallback, useEffect, useRef, useState } from 'react';
import { ProjectsDashboard } from './components/ProjectsDashboard';
import { StepperBar } from './components/StepperBar';
import { TopHeader } from './components/TopHeader';
import { UtilityModals } from './components/UtilityModals';
import { Step1IdeaScript } from './components/steps/Step1IdeaScript';
import { Step2AudioTiming } from './components/steps/Step2AudioTiming';
import { Step3SceneEngineering } from './components/steps/Step3SceneEngineering';
import { Step4CodeAndVision } from './components/steps/Step4CodeAndVision';
import { Step5SfxStudio } from './components/steps/Step5SfxStudio';
import { Step6RenderExport } from './components/steps/Step6RenderExport';
import { createDemoProject } from './data/demoProject';
import type { LanguageId, ProjectData, ThemeId, WorkflowStep } from './types/studio';

function createBlankProject(name: string, language: LanguageId): ProjectData {
  return {
    id: `proj-${Date.now()}`,
    name,
    currentStep: 1,
    completedSteps: [],
    statusLabel: language === 'ar' ? 'الفكرة والسكريبت' : 'Idea & Script',
    videoReady: false,
    updatedAt: new Date().toLocaleDateString(language === 'ar' ? 'ar-SA' : 'en-US'),
    thumbnailType: 'city_street',
    ideaTopic: name,
    scriptRaw: '',
    scriptClean: '',
    transcriptRaw: '',
    scenes: [],
    sfxItems: [],
    customSfxLibrary: [],
    audioProtection: {
      masterSfxLevel: 25,
      maxCeilingPct: 39,
      autoDucking: true,
      duckingReductionPct: 55,
    },
    exportResolution: '1920x1080',
    exportFps: 30,
  };
}

export default function App() {
  const [theme, setTheme] = useState<ThemeId>(() => {
    const saved = localStorage.getItem('codecut-theme');
    if (saved === 'forest' || saved === 'daylight' || saved === 'midnight') {
      return saved;
    }
    return 'midnight';
  });

  const [language, setLanguage] = useState<LanguageId>(() => {
    const saved = localStorage.getItem('codecut-language');
    return saved === 'en' ? 'en' : 'ar';
  });

  const [projects, setProjects] = useState<ProjectData[]>([]);
  const [activeProjectId, setActiveProjectId] = useState<string | null>(null);
  const [loading, setLoading] = useState(true);
  const [saveStatus, setSaveStatus] = useState<'saved' | 'saving'>('saved');
  const [activeModal, setActiveModal] = useState<'updates' | 'bug' | 'logs' | 'settings' | null>(null);

  const saveTimerRef = useRef<number | null>(null);

  useEffect(() => {
    document.documentElement.setAttribute('data-theme', theme);
    localStorage.setItem('codecut-theme', theme);
  }, [theme]);

  useEffect(() => {
    document.documentElement.lang = language;
    document.documentElement.dir = language === 'ar' ? 'rtl' : 'ltr';
    localStorage.setItem('codecut-language', language);
  }, [language]);

  const handleLanguageChange = useCallback((nextLang: LanguageId) => {
    setLanguage(nextLang);
    fetch('/api/settings', {
      method: 'PUT',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ language: nextLang }),
    }).catch(() => {
      // ignore offline error; localStorage still holds selection
    });
  }, []);

  useEffect(() => {
    const loadInitial = async () => {
      try {
        const [projRes, settingsRes] = await Promise.all([
          fetch('/api/projects'),
          fetch('/api/settings').catch(() => null),
        ]);
        const list = (await projRes.json()) as ProjectData[];
        const safeList = Array.isArray(list) && list.length > 0 ? list : [createDemoProject()];
        setProjects(safeList);

        if (settingsRes && settingsRes.ok) {
          const serverSettings = (await settingsRes.json()) as { language?: LanguageId };
          if (serverSettings.language === 'en' || serverSettings.language === 'ar') {
            setLanguage(serverSettings.language);
          }
        }

        const params = new URLSearchParams(window.location.search);
        if (params.get('autostart') === '1' && safeList[0]) {
          setActiveProjectId(safeList[0].id);
        }
      } catch {
        const demo = createDemoProject();
        setProjects([demo]);
      } finally {
        setLoading(false);
      }
    };
    loadInitial();
  }, []);

  const activeProject = projects.find((p) => p.id === activeProjectId);

  const persistProject = useCallback((proj: ProjectData) => {
    setSaveStatus('saving');
    if (saveTimerRef.current) window.clearTimeout(saveTimerRef.current);
    saveTimerRef.current = window.setTimeout(async () => {
      try {
        await fetch(`/api/projects/${encodeURIComponent(proj.id)}`, {
          method: 'PUT',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(proj),
        });
      } finally {
        setSaveStatus('saved');
      }
    }, 350);
  }, []);

  const updateActiveProject = useCallback(
    (patch: Partial<ProjectData>) => {
      if (!activeProjectId) return;
      setProjects((prev) =>
        prev.map((p) => {
          if (p.id !== activeProjectId) return p;
          const updated: ProjectData = {
            ...p,
            ...patch,
            updatedAt: new Date().toLocaleDateString(language === 'ar' ? 'ar-SA' : 'en-US'),
          };
          persistProject(updated);
          return updated;
        }),
      );
    },
    [activeProjectId, language, persistProject],
  );

  const goToStep = (step: WorkflowStep, markPreviousComplete?: WorkflowStep) => {
    if (!activeProject) return;
    const completed = new Set<WorkflowStep>(activeProject.completedSteps);
    if (markPreviousComplete) completed.add(markPreviousComplete);
    updateActiveProject({
      currentStep: step,
      completedSteps: Array.from(completed),
    });
  };

  const handleCreateProject = async (name: string) => {
    const newProj = createBlankProject(name, language);
    setProjects((prev) => [newProj, ...prev]);
    setActiveProjectId(newProj.id);
    await fetch('/api/projects', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify(newProj),
    });
  };

  const handleCreateDemoProject = async () => {
    const res = await fetch('/api/projects/demo', { method: 'POST' });
    const demo = (await res.json()) as ProjectData;
    setProjects((prev) => [demo, ...prev]);
    setActiveProjectId(demo.id);
  };

  const handleDeleteProject = async (projectId: string) => {
    setProjects((prev) => prev.filter((p) => p.id !== projectId));
    if (activeProjectId === projectId) setActiveProjectId(null);
    await fetch(`/api/projects/${encodeURIComponent(projectId)}`, {
      method: 'DELETE',
    });
  };

  return (
    <div className="min-h-screen bg-[var(--bg-canvas)] text-[var(--text-primary)]">
      <TopHeader
        theme={theme}
        onThemeChange={setTheme}
        language={language}
        onLanguageChange={handleLanguageChange}
        activeProjectName={activeProject?.name}
        saveStatus={saveStatus}
        onBackToDashboard={() => setActiveProjectId(null)}
        onOpenModal={(m) => setActiveModal(m)}
      />

      {loading ? (
        <div className="mx-auto max-w-[1440px] px-6 py-16 text-center text-sm text-[var(--text-secondary)]">
          {language === 'ar' ? 'جاري تحميل استوديو كودكت...' : 'Loading CodeCut Studio...'}
        </div>
      ) : !activeProject ? (
        <ProjectsDashboard
          language={language}
          projects={projects}
          onOpenProject={(proj) => setActiveProjectId(proj.id)}
          onCreateProject={handleCreateProject}
          onCreateDemoProject={handleCreateDemoProject}
          onDeleteProject={handleDeleteProject}
        />
      ) : (
        <>
          <StepperBar
            language={language}
            currentStep={activeProject.currentStep}
            completedSteps={activeProject.completedSteps}
            onSelectStep={(step) => goToStep(step)}
          />

          <main className="mx-auto max-w-[1440px] px-4 py-6 lg:px-6">
            {activeProject.currentStep === 1 && (
              <Step1IdeaScript
                project={activeProject}
                onUpdate={updateActiveProject}
                onCompleteAndNext={() => goToStep(2, 1)}
              />
            )}

            {activeProject.currentStep === 2 && (
              <Step2AudioTiming
                project={activeProject}
                onUpdate={updateActiveProject}
                onCompleteAndNext={() => goToStep(3, 2)}
              />
            )}

            {activeProject.currentStep === 3 && (
              <Step3SceneEngineering
                project={activeProject}
                onUpdate={updateActiveProject}
                onCompleteAndNext={() => goToStep(4, 3)}
              />
            )}

            {activeProject.currentStep === 4 && (
              <Step4CodeAndVision
                project={activeProject}
                onUpdate={updateActiveProject}
                onCompleteAndNext={() => goToStep(5, 4)}
              />
            )}

            {activeProject.currentStep === 5 && (
              <Step5SfxStudio
                project={activeProject}
                onUpdate={updateActiveProject}
                onBackToStep4={() => goToStep(4)}
                onCompleteAndNext={() => goToStep(6, 5)}
              />
            )}

            {activeProject.currentStep === 6 && (
              <Step6RenderExport
                project={activeProject}
                onUpdate={updateActiveProject}
              />
            )}
          </main>
        </>
      )}

      <UtilityModals
        activeModal={activeModal}
        onClose={() => setActiveModal(null)}
        activeProject={activeProject}
        theme={theme}
        onThemeChange={setTheme}
        language={language}
        onLanguageChange={handleLanguageChange}
      />
    </div>
  );
}
