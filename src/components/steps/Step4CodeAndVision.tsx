import { useEffect, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Code2,
  Eye,
  Loader2,
  Play,
  Pause,
  ShieldCheck,
  Sparkles,
} from 'lucide-react';
import type { ProjectData, ScenePlan } from '../../types/studio';
import { autoFixSceneSafeZone, validateSceneSafeZone } from '../../utils/safeZoneValidator';
import { captureScenePngBase64, SceneStageCanvas } from '../SceneStageCanvas';

interface Step4Props {
  project: ProjectData;
  onUpdate: (patch: Partial<ProjectData>) => void;
  onCompleteAndNext: () => void;
}

export function Step4CodeAndVision({
  project,
  onUpdate,
  onCompleteAndNext,
}: Step4Props) {
  const [selectedIdx, setSelectedIdx] = useState<number>(
    project.scenes[0]?.index || 1,
  );
  const [progress, setProgress] = useState(0.45);
  const [isPlaying, setIsPlaying] = useState(false);
  const [showSafeZone, setShowSafeZone] = useState(true);
  const [loadingCode, setLoadingCode] = useState(false);
  const [loadingVision, setLoadingVision] = useState(false);
  const [statusMsg, setStatusMsg] = useState('');

  const activeScene =
    project.scenes.find((s) => s.index === selectedIdx) || project.scenes[0];

  useEffect(() => {
    if (!isPlaying) return;
    let frameId = 0;
    let last = performance.now();
    const tick = (now: number) => {
      const dt = (now - last) / 1000;
      last = now;
      const dur = activeScene ? Math.max(1, activeScene.end - activeScene.start) : 4;
      setProgress((prev) => (prev + dt / dur) % 1);
      frameId = requestAnimationFrame(tick);
    };
    frameId = requestAnimationFrame(tick);
    return () => cancelAnimationFrame(frameId);
  }, [isPlaying, activeScene]);

  if (!activeScene) {
    return (
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-10 text-center text-sm text-[var(--text-secondary)]">
        لا توجد مشاهد متاحة. ارجع للخطوة 3 لهندسة المشاهد أولاً.
      </div>
    );
  }

  const updateActiveScene = (patch: Partial<ScenePlan>) => {
    const next = project.scenes.map((s) =>
      s.index === activeScene.index ? { ...s, ...patch } : s,
    );
    onUpdate({ scenes: next });
  };

  const handleGenerateAiCode = async (engine: 'hyperframes' | 'manim') => {
    setLoadingCode(true);
    setStatusMsg('');
    try {
      const res = await fetch('/api/ai/generate-code', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scene: activeScene, engine }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل توليد الكود');
      updateActiveScene({ renderEngine: engine, generatedCode: data.code });
      setStatusMsg(`تم توليد كود ${engine === 'hyperframes' ? 'HyperFrames' : 'Manim'} للمشهد #${activeScene.index} بنجاح ✓`);
    } catch (err) {
      setStatusMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingCode(false);
    }
  };

  const handleVisionAutoQA = async () => {
    setLoadingVision(true);
    setStatusMsg('');
    try {
      // 1. Geometric Safe-Zone Check first
      const geoReport = validateSceneSafeZone(activeScene);
      let workingScene = activeScene;
      if (!geoReport.passed) {
        workingScene = autoFixSceneSafeZone(activeScene);
      }

      // 2. Capture real 16:9 frame PNG and inspect via Gemini Vision API
      const pngBase64 = captureScenePngBase64(workingScene, 1280, 720);
      const res = await fetch('/api/ai/vision-qa', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ scene: workingScene, imageBase64: pngBase64 }),
      });

      if (res.ok) {
        const vision = await res.json();
        const finalScene =
          vision.adjustmentsNeeded || !geoReport.passed
            ? {
                ...autoFixSceneSafeZone({
                  ...workingScene,
                  safeZoneMarginPct: Math.max(6, vision.recommendedMarginPct || 6),
                }),
                qaStatus: 'adjusted' as const,
                qaNotes: vision.notes,
              }
            : {
                ...workingScene,
                qaStatus: 'passed' as const,
                qaNotes: vision.notes,
              };
        updateActiveScene(finalScene);
        setStatusMsg(`Vision Auto-QA: ${vision.notes}`);
      } else {
        // Fallback: geometric Safe-Zone validation report if API key isn't configured
        const errData = await res.json().catch(() => ({}));
        const nextStatus = geoReport.passed ? 'passed' : 'adjusted';
        updateActiveScene({
          ...workingScene,
          qaStatus: nextStatus,
          qaNotes: geoReport.passed
            ? 'فحص الأمان الهندسي (16:9 Safe-Zone) اجتاز بنجاح.'
            : 'تم تعديل إحداثيات العناصر لتفادي القص أو التداخل.',
        });
        setStatusMsg(
          errData.error
            ? `تم تطبيق الفحص الهندسي محلياً (${errData.error})`
            : 'تم تطبيق الفحص الهندسي بنجاح ✓',
        );
      }
    } finally {
      setLoadingVision(false);
    }
  };

  return (
    <section className="space-y-6">
      {/* Header */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-primary)]">
            4. التوليد البرمجي ومشاهد التكوين + Vision Auto-QA
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            عاين كل مشهد كرتوني بدقة 16:9 قبل الدمج، افحص حدود الأمان بالرؤية البصرية (Vision)، وعدّل كود HyperFrames أو Manim.
          </p>
        </div>

        <button
          type="button"
          onClick={onCompleteAndNext}
          className="flex items-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] whitespace-nowrap shrink-0"
        >
          <span>المتابعة إلى استوديو المؤثرات الصوتية</span>
          <ArrowLeft className="h-4 w-4" />
        </button>
      </div>

      {statusMsg && (
        <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--accent-soft)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)]">
          {statusMsg}
        </div>
      )}

      {/* Scene Selector Strip */}
      <div className="flex items-center gap-2 overflow-x-auto pb-1">
        {project.scenes.map((sc) => {
          const active = sc.index === activeScene.index;
          return (
            <button
              key={sc.index}
              type="button"
              onClick={() => {
                setSelectedIdx(sc.index);
                setIsPlaying(false);
                setProgress(0.45);
              }}
              className={`flex items-center gap-2 rounded-lg border px-3 py-2 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                active
                  ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-surface)] text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
              }`}
            >
              <span className="font-mono-tabular">#{sc.index}</span>
              <span className="max-w-[140px] truncate">{sc.title}</span>
              {sc.qaStatus === 'passed' || sc.qaStatus === 'adjusted' ? (
                <CheckCircle2 className="h-3.5 w-3.5 text-[var(--success)]" />
              ) : null}
            </button>
          );
        })}
      </div>

      {/* Main Split: Live 16:9 Stage Preview (Right) + Code & Vision QA (Left) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Live 16:9 Preview */}
        <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Eye className="h-4 w-4 text-[var(--accent)]" />
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                مشهد التكوين #{activeScene.index}: {activeScene.title}
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <label className="flex items-center gap-1.5 text-xs text-[var(--text-secondary)] cursor-pointer">
                <input
                  type="checkbox"
                  checked={showSafeZone}
                  onChange={(e) => setShowSafeZone(e.target.checked)}
                  className="h-3.5 w-3.5 accent-[var(--success)]"
                />
                <span>حدود الأمان (Safe-Zone)</span>
              </label>
            </div>
          </div>

          <SceneStageCanvas
            scene={activeScene}
            localProgress={progress}
            isPlaying={isPlaying}
            showSafeZoneGuides={showSafeZone}
          />

          {/* Playback & Scrubbing Controls */}
          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => setIsPlaying((p) => !p)}
                className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--accent-fg)]"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlaying ? 'إيقاف' : 'تشغيل حركة المشهد'}</span>
              </button>

              <button
                type="button"
                onClick={handleVisionAutoQA}
                disabled={loadingVision}
                className="flex items-center gap-1.5 rounded-lg border border-[var(--success)] bg-[var(--success-soft)] px-3.5 py-2 text-xs font-bold text-[var(--success)] hover:opacity-90 disabled:opacity-50"
              >
                {loadingVision ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <ShieldCheck className="h-3.5 w-3.5" />}
                <span>فحص بصري تلقائي (Vision QA)</span>
              </button>
            </div>

            <div className="flex flex-1 items-center gap-2 min-w-[160px]">
              <input
                type="range"
                min={0}
                max={1}
                step={0.01}
                value={progress}
                onChange={(e) => {
                  setIsPlaying(false);
                  setProgress(Number(e.target.value));
                }}
                aria-label="تقدم المشهد"
                className="w-full accent-[var(--accent)]"
              />
              <span className="font-mono-tabular text-xs text-[var(--text-secondary)]">
                {Math.round(progress * 100)}%
              </span>
            </div>
          </div>

          {activeScene.qaNotes && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2 text-xs text-[var(--text-secondary)]">
              <span className="font-bold text-[var(--success)]">تقرير الفحص البصري: </span>
              {activeScene.qaNotes}
            </div>
          )}
        </div>

        {/* Code Editor & Engine Switcher */}
        <div className="flex flex-col space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <Code2 className="h-4 w-4 text-[var(--accent)]" />
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                كود الأنيميشن البرمجي
              </h2>
            </div>

            <div className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-0.5">
              <button
                type="button"
                onClick={() => updateActiveScene({ renderEngine: 'hyperframes' })}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                  activeScene.renderEngine === 'hyperframes'
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                HyperFrames
              </button>
              <button
                type="button"
                onClick={() => updateActiveScene({ renderEngine: 'manim' })}
                className={`rounded-md px-2.5 py-1 text-xs font-semibold ${
                  activeScene.renderEngine === 'manim'
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'text-[var(--text-secondary)]'
                }`}
              >
                Manim
              </button>
            </div>
          </div>

          <button
            type="button"
            onClick={() => handleGenerateAiCode(activeScene.renderEngine)}
            disabled={loadingCode}
            className="flex items-center justify-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-50"
          >
            {loadingCode ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5 text-[var(--accent)]" />}
            <span>
              توليد كود {activeScene.renderEngine === 'hyperframes' ? 'HyperFrames HTML/GSAP' : 'Manim Python'} عبر Gemini
            </span>
          </button>

          <textarea
            dir="ltr"
            rows={15}
            value={activeScene.generatedCode}
            onChange={(e) => updateActiveScene({ generatedCode: e.target.value })}
            className="flex-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-mono-tabular text-xs leading-relaxed text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
          />
        </div>
      </div>
    </section>
  );
}
