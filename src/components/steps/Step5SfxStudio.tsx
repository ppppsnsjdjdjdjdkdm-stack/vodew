import { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  Loader2,
  Maximize2,
  Music,
  Pause,
  Play,
  Plus,
  RotateCcw,
  Sparkles,
  Trash2,
  Upload,
  Volume2,
} from 'lucide-react';
import type { ProjectData, SfxPresetKey, SfxTrackItem } from '../../types/studio';
import { sfxAudioEngine } from '../../utils/sfxAudioPlayer';
import { formatTimecode } from '../../utils/timingEngine';
import { SceneStageCanvas } from '../SceneStageCanvas';

interface Step5Props {
  project: ProjectData;
  onUpdate: (patch: Partial<ProjectData>) => void;
  onBackToStep4: () => void;
  onCompleteAndNext: () => void;
}

const BUILTIN_SFX: Array<{ key: SfxPresetKey; label: string; duration: number }> = [
  { key: 'cash_register', label: 'رنين كاش ومليونيرات', duration: 1.0 },
  { key: 'whoosh', label: 'انتقال هوائي سريع (Whoosh)', duration: 0.7 },
  { key: 'pop', label: 'ظهور عنصر (Pop)', duration: 0.5 },
  { key: 'ding', label: 'تنبيه فكرة (Ding)', duration: 0.8 },
  { key: 'shock_hit', label: 'صدمة درامية (Impact)', duration: 1.1 },
  { key: 'door_slam', label: 'إغلاق باب قوي', duration: 0.7 },
  { key: 'crowd_cheer', label: 'احتفال وجمهور', duration: 1.5 },
  { key: 'typing', label: 'كتابة سريعة', duration: 0.5 },
];

export function Step5SfxStudio({
  project,
  onUpdate,
  onBackToStep4,
  onCompleteAndNext,
}: Step5Props) {
  const [playhead, setPlayhead] = useState(0);
  const [isPlaying, setIsPlaying] = useState(false);
  const [loadingAiSfx, setLoadingAiSfx] = useState(false);
  const [uploadingSfx, setUploadingSfx] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const audioRef = useRef<HTMLAudioElement | null>(null);
  const previewContainerRef = useRef<HTMLDivElement | null>(null);
  const sfxFileInputRef = useRef<HTMLInputElement | null>(null);
  const triggeredSfxIdsRef = useRef<Set<string>>(new Set());
  const prevPlayheadRef = useRef(0);

  const totalDuration = Math.max(
    1,
    project.timingAnalysis?.audioDuration ||
      project.audio?.duration ||
      (project.scenes.length > 0 ? project.scenes[project.scenes.length - 1].end : 27),
  );

  const activeScene =
    project.scenes.find((s) => playhead >= s.start && playhead <= s.end) ||
    project.scenes[0];

  const sceneProgress = activeScene
    ? Math.max(
        0,
        Math.min(1, (playhead - activeScene.start) / Math.max(0.1, activeScene.end - activeScene.start)),
      )
    : 0;

  useEffect(() => {
    if (!isPlaying) return;

    if (audioRef.current && project.audio?.fileUrl) {
      audioRef.current.currentTime = playhead;
      audioRef.current.play().catch(() => {});
    }

    let rafId = 0;
    let lastTs = performance.now();

    const tick = (now: number) => {
      const dt = (now - lastTs) / 1000;
      lastTs = now;

      setPlayhead((prev) => {
        const next = prev + dt;
        if (next >= totalDuration) {
          setIsPlaying(false);
          triggeredSfxIdsRef.current.clear();
          if (audioRef.current) audioRef.current.pause();
          return 0;
        }
        return next;
      });

      rafId = requestAnimationFrame(tick);
    };

    rafId = requestAnimationFrame(tick);
    return () => {
      cancelAnimationFrame(rafId);
      if (audioRef.current) audioRef.current.pause();
    };
  }, [isPlaying, totalDuration, project.audio?.fileUrl]);

  // Trigger SFX audio cues when playhead crosses them during playback
  useEffect(() => {
    if (!isPlaying) {
      prevPlayheadRef.current = playhead;
      return;
    }

    const prev = prevPlayheadRef.current;
    for (const item of project.sfxItems) {
      if (
        item.time >= prev &&
        item.time <= playhead + 0.08 &&
        !triggeredSfxIdsRef.current.has(item.id)
      ) {
        triggeredSfxIdsRef.current.add(item.id);
        sfxAudioEngine.playSfxItem(item, project.audioProtection);
      }
    }
    prevPlayheadRef.current = playhead;
  }, [playhead, isPlaying, project.sfxItems, project.audioProtection]);

  const handleRestart = () => {
    setIsPlaying(false);
    triggeredSfxIdsRef.current.clear();
    setPlayhead(0);
    if (audioRef.current) {
      audioRef.current.pause();
      audioRef.current.currentTime = 0;
    }
  };

  const handleFullscreen = () => {
    if (previewContainerRef.current?.requestFullscreen) {
      previewContainerRef.current.requestFullscreen().catch(() => {});
    }
  };

  const handleAiDistributeSfx = async () => {
    if (!project.timingAnalysis?.segments?.length) {
      setErrorMsg('يرجى تشغيل محرك التوقيت في الخطوة 2 أولاً.');
      return;
    }
    setLoadingAiSfx(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/ai/distribute-sfx', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          segments: project.timingAnalysis.segments,
          scenes: project.scenes,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل التوزيع الذكي للمؤثرات');
      onUpdate({ sfxItems: data.items || [] });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingAiSfx(false);
    }
  };

  const addSfxAtTime = (
    name: string,
    sourceType: SfxTrackItem['sourceType'],
    duration: number,
    presetKey?: SfxPresetKey,
    fileUrl?: string,
    targetTime = playhead,
  ) => {
    const sc =
      project.scenes.find((s) => targetTime >= s.start && targetTime <= s.end) ||
      project.scenes[0];
    const sceneIdx = sc?.index || 1;
    const scDur = sc ? Math.max(0.1, sc.end - sc.start) : totalDuration;
    const fracPct = sc ? Math.round(((targetTime - sc.start) / scDur) * 100) : 0;
    const thirdName =
      fracPct < 33 ? 'الثلث الأول' : fracPct < 66 ? 'الثلث الثاني' : 'الثلث الأخير';

    const newItem: SfxTrackItem = {
      id: `sfx-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
      name,
      sourceType,
      presetKey,
      fileUrl,
      sceneIndex: sceneIdx,
      fractionLabel: `${thirdName} (${Math.max(0, Math.min(100, fracPct))}%)`,
      time: Math.round(targetTime * 100) / 100,
      duration,
      gain: 0.35,
    };

    sfxAudioEngine.playSfxItem(newItem, project.audioProtection);
    onUpdate({ sfxItems: [...project.sfxItems, newItem].sort((a, b) => a.time - b.time) });
  };

  const handleUploadCustomSfx = async (file: File) => {
    setUploadingSfx(true);
    setErrorMsg('');
    try {
      const fd = new FormData();
      fd.append('sfx', file);
      const res = await fetch('/api/sfx/upload', { method: 'POST', body: fd });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل رفع المؤثر الصوتي');
      onUpdate({
        customSfxLibrary: [...project.customSfxLibrary, data],
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setUploadingSfx(false);
    }
  };

  const protection = project.audioProtection;

  return (
    <section className="space-y-6">
      {project.audio?.fileUrl && (
        <audio ref={audioRef} src={project.audio.fileUrl} preload="auto" className="hidden" />
      )}

      {/* Header Row matching reference screenshot */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-primary)]">
            5. استوديو المؤثرات الصوتية ({project.sfxItems.length} مؤثر على الخط الزمني)
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            عاين الفيديو مع صوت الراوي والمؤثرات قبل الرندر، وعدّل يدوياً على التايم لاين أو وزّع المؤثرات بالذكاء الاصطناعي بأمان دون تغطية صوت المتكلم.
          </p>
        </div>

        <div className="flex items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={onBackToStep4}
            className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--border-strong)] whitespace-nowrap"
          >
            <ArrowRight className="h-3.5 w-3.5" />
            <span>تعديل الحركات</span>
          </button>

          <button
            type="button"
            onClick={() => {
              setIsPlaying(false);
              onCompleteAndNext();
            }}
            className="flex items-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] whitespace-nowrap"
          >
            <span>المتابعة إلى الرندر والتصدير</span>
            <ArrowLeft className="h-4 w-4" />
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-xs font-semibold text-[var(--danger)]">
          {errorMsg}
        </div>
      )}

      {/* Main 2-Column Studio Grid matching reference screenshot */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Right Column: Live Video + Narrator + SFX Preview Player */}
        <div
          ref={previewContainerRef}
          className="space-y-3 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-4 lg:col-span-6"
        >
          <div className="relative">
            {activeScene ? (
              <>
                <SceneStageCanvas
                  scene={activeScene}
                  localProgress={sceneProgress}
                  isPlaying={isPlaying}
                />
                <span className="absolute bottom-3 left-3 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-canvas)]/90 px-2.5 py-1 text-xs font-bold text-[var(--text-primary)]">
                  مشهد #{activeScene.index}
                </span>
              </>
            ) : (
              <div className="flex aspect-video items-center justify-center rounded-xl bg-[var(--bg-canvas)] text-sm text-[var(--text-muted)]">
                لا توجد مشاهد للمعاينة
              </div>
            )}
          </div>

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={() => {
                  if (!isPlaying) triggeredSfxIdsRef.current.clear();
                  setIsPlaying((p) => !p);
                }}
                className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
              >
                {isPlaying ? <Pause className="h-3.5 w-3.5" /> : <Play className="h-3.5 w-3.5" />}
                <span>{isPlaying ? 'إيقاف المعاينة' : 'تشغيل المعاينة'}</span>
              </button>

              <button
                type="button"
                onClick={handleRestart}
                className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
              >
                <RotateCcw className="h-3.5 w-3.5" />
                <span>من البداية</span>
              </button>

              <button
                type="button"
                onClick={handleFullscreen}
                className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
              >
                <Maximize2 className="h-3.5 w-3.5" />
                <span>ملء الشاشة</span>
              </button>
            </div>

            <div className="font-mono-tabular text-xs font-bold text-[var(--text-primary)]" dir="ltr">
              {formatTimecode(playhead)} / {formatTimecode(totalDuration)}
            </div>
          </div>
        </div>

        {/* Left Column: Narrator Protection Panel matching reference */}
        <div className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-6 space-y-5">
          <div className="flex items-center justify-between gap-3">
            <h2 className="text-base font-bold text-[var(--text-primary)]">
              التحكم العام بمستوى المؤثرات (حماية صوت الراوي)
            </h2>
            <span className="rounded-md border border-[var(--success)] bg-[var(--success-soft)] px-2.5 py-1 text-xs font-mono-tabular font-bold text-[var(--success)] whitespace-nowrap">
              الحد الأقصى: {protection.maxCeilingPct}%
            </span>
          </div>

          <div className="space-y-5">
            {/* Master SFX Slider */}
            <div className="flex items-center gap-4">
              <label
                htmlFor="master-sfx-slider"
                className="w-48 shrink-0 text-xs font-semibold text-[var(--text-secondary)]"
              >
                مستوى المؤثرات كلها:
              </label>
              <input
                id="master-sfx-slider"
                type="range"
                min={0}
                max={100}
                value={protection.masterSfxLevel}
                onChange={(e) =>
                  onUpdate({
                    audioProtection: {
                      ...protection,
                      masterSfxLevel: Number(e.target.value),
                    },
                  })
                }
                className="flex-1 accent-[var(--accent)]"
              />
              <span className="w-10 text-left font-mono-tabular text-xs font-bold text-[var(--text-primary)]">
                {protection.masterSfxLevel}%
              </span>
            </div>

            {/* Max Ceiling Slider */}
            <div className="flex items-center gap-4">
              <label
                htmlFor="max-ceiling-slider"
                className="w-48 shrink-0 text-xs font-semibold text-[var(--text-secondary)]"
              >
                السقف الأقصى للمؤثر مقارنة بالراوي (حد أقصى 45%):
              </label>
              <input
                id="max-ceiling-slider"
                type="range"
                min={10}
                max={45}
                value={protection.maxCeilingPct}
                onChange={(e) =>
                  onUpdate({
                    audioProtection: {
                      ...protection,
                      maxCeilingPct: Number(e.target.value),
                    },
                  })
                }
                className="flex-1 accent-[var(--accent)]"
              />
              <span className="w-10 text-left font-mono-tabular text-xs font-bold text-[var(--text-primary)]">
                {protection.maxCeilingPct}%
              </span>
            </div>

            {/* Auto-Ducking Toggle */}
            <label className="flex items-center gap-2.5 text-xs font-semibold text-[var(--text-primary)] cursor-pointer pt-1">
              <input
                type="checkbox"
                checked={protection.autoDucking}
                onChange={(e) =>
                  onUpdate({
                    audioProtection: {
                      ...protection,
                      autoDucking: e.target.checked,
                    },
                  })
                }
                className="h-4 w-4 rounded accent-[var(--accent)]"
              />
              <span>
                خفض تلقائي للمؤثر وقت كلام الراوي (Auto-Ducking) — يُطبّق في المعاينة والرندر
              </span>
            </label>
          </div>

          <p className="border-t border-[var(--border-subtle)] pt-3 text-xs text-[var(--text-secondary)]">
            لن تتجاوز أي مؤثرات صوتية — حتى لو اقترحها الذكاء الاصطناعي — سقف {protection.maxCeilingPct}% من صوت المتكلم.
          </p>
        </div>
      </div>

      {/* Multi-Track Timeline */}
      <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h3 className="text-sm font-bold text-[var(--text-primary)]">
            الخط الزمني التفاعلي (المشاهد + موجة الراوي + مسار المؤثرات)
          </h3>
          <div className="flex items-center gap-2 text-xs">
            <span className="text-[var(--text-secondary)]">الموضع الحالي:</span>
            <span className="font-mono-tabular font-bold text-[var(--accent)]">
              {playhead.toFixed(2)}s
            </span>
          </div>
        </div>

        {/* Playhead Scrubber */}
        <input
          type="range"
          min={0}
          max={totalDuration}
          step={0.05}
          value={playhead}
          onChange={(e) => {
            setIsPlaying(false);
            triggeredSfxIdsRef.current.clear();
            setPlayhead(Number(e.target.value));
          }}
          aria-label="تحريك مؤشر الخط الزمني"
          className="w-full accent-[var(--accent)]"
        />

        {/* Scene Blocks Track */}
        <div className="space-y-2">
          <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
            كتل المشاهد المرقمة:
          </div>
          <div className="flex h-10 w-full overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
            {project.scenes.map((sc) => {
              const widthPct = ((sc.end - sc.start) / totalDuration) * 100;
              const isCurrent = activeScene?.index === sc.index;
              return (
                <button
                  key={sc.index}
                  type="button"
                  onClick={() => {
                    setIsPlaying(false);
                    setPlayhead(sc.start);
                  }}
                  style={{ width: `${Math.max(4, widthPct)}%` }}
                  title={`${sc.title} (${sc.start.toFixed(1)}s - ${sc.end.toFixed(1)}s)`}
                  className={`flex items-center justify-center border-l border-[var(--border-subtle)] px-1 text-[11px] font-bold transition-colors truncate ${
                    isCurrent
                      ? 'bg-[var(--accent-soft)] text-[var(--accent)]'
                      : 'text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)]'
                  }`}
                >
                  #{sc.index}
                </button>
              );
            })}
          </div>
        </div>

        {/* Narrator Waveform Track */}
        <div className="space-y-1.5">
          <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
            موجة صوت الراوي:
          </div>
          <div className="flex h-10 items-end gap-0.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-2 py-1.5">
            {(project.audio?.waveformPeaks || Array.from({ length: 80 }, () => 0.45)).map(
              (peak, idx) => (
                <div
                  key={idx}
                  className="flex-1 rounded-t-xs bg-[var(--success)]/60"
                  style={{ height: `${Math.round(peak * 100)}%` }}
                />
              ),
            )}
          </div>
        </div>

        {/* SFX Track Markers List */}
        <div className="space-y-2">
          <div className="text-[11px] font-semibold text-[var(--text-secondary)]">
            المؤثرات الموضوعة على الخط الزمني ({project.sfxItems.length}):
          </div>
          {project.sfxItems.length === 0 ? (
            <p className="rounded-lg border border-dashed border-[var(--border-subtle)] p-4 text-center text-xs text-[var(--text-muted)]">
              لا توجد مؤثرات بعد. استخدم «توزيع ذكي عبر Gemini» أو أضف من المكتبة أدناه.
            </p>
          ) : (
            <div className="grid grid-cols-1 gap-2 md:grid-cols-2">
              {project.sfxItems.map((item) => (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => sfxAudioEngine.playSfxItem(item, protection)}
                        aria-label={`تشغيل مؤثر ${item.name}`}
                        className="rounded bg-[var(--accent-soft)] p-1 text-[var(--accent)] hover:opacity-80"
                      >
                        <Volume2 className="h-3.5 w-3.5" />
                      </button>
                      <span className="truncate font-bold text-[var(--text-primary)]">{item.name}</span>
                    </div>
                    <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] text-[var(--text-secondary)]">
                      <span>مشهد #{item.sceneIndex}</span>
                      <span>·</span>
                      <span>{item.fractionLabel}</span>
                      {item.triggerWord && (
                        <>
                          <span>·</span>
                          <span className="text-[var(--warning)]">كلمة: {item.triggerWord}</span>
                        </>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <input
                      type="number"
                      step={0.1}
                      min={0}
                      max={totalDuration}
                      value={item.time}
                      onChange={(e) => {
                        const nextTime = Math.max(0, Math.min(totalDuration, Number(e.target.value)));
                        onUpdate({
                          sfxItems: project.sfxItems.map((x) =>
                            x.id === item.id ? { ...x, time: nextTime } : x,
                          ),
                        });
                      }}
                      className="w-16 rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-1.5 py-1 text-center font-mono-tabular text-[11px] text-[var(--text-primary)]"
                    />
                    <button
                      type="button"
                      onClick={() =>
                        onUpdate({
                          sfxItems: project.sfxItems.filter((x) => x.id !== item.id),
                        })
                      }
                      aria-label={`حذف مؤثر ${item.name}`}
                      className="rounded p-1 text-[var(--text-muted)] hover:text-[var(--danger)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>

      {/* Two SFX Modes: AI / Built-in Library vs Manual User Upload */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* Mode 1: AI & Built-in Library */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              الوضع 1: التوزيع الذكي عبر AI والمكتبة المدمجة
            </h3>
            <button
              type="button"
              onClick={handleAiDistributeSfx}
              disabled={loadingAiSfx}
              className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-1.5 text-xs font-bold text-[var(--accent-fg)]"
            >
              {loadingAiSfx ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Sparkles className="h-3.5 w-3.5" />}
              <span>توزيع ذكي عبر Gemini</span>
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2">
            {BUILTIN_SFX.map((preset) => (
              <button
                key={preset.key}
                type="button"
                onClick={() =>
                  addSfxAtTime(preset.label, 'builtin', preset.duration, preset.key)
                }
                className="flex items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
              >
                <span className="truncate">{preset.label}</span>
                <Plus className="h-3.5 w-3.5 shrink-0 text-[var(--accent)]" />
              </button>
            ))}
          </div>
        </div>

        {/* Mode 2: User Custom Uploaded SFX Library */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="flex items-center justify-between gap-2">
            <h3 className="text-sm font-bold text-[var(--text-primary)]">
              الوضع 2: مكتبة مؤثراتي الخاصة (رفع يدوي)
            </h3>
            <input
              ref={sfxFileInputRef}
              type="file"
              accept="audio/*,.wav,.mp3,.ogg,.m4a"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleUploadCustomSfx(f);
              }}
            />
            <button
              type="button"
              onClick={() => sfxFileInputRef.current?.click()}
              disabled={uploadingSfx}
              className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--accent)]"
            >
              {uploadingSfx ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              <span>رفع ملف مؤثر</span>
            </button>
          </div>

          {project.customSfxLibrary.length === 0 ? (
            <div className="rounded-lg border border-dashed border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-6 text-center text-xs text-[var(--text-muted)]">
              ارفع ملفاتك الصوتية الخاصة (WAV / MP3) لتظهر هنا ويمكنك إضافتها لأي نقطة زمنية عند موضع المؤشر ({playhead.toFixed(1)}s).
            </div>
          ) : (
            <div className="space-y-2">
              {project.customSfxLibrary.map((asset) => (
                <div
                  key={asset.id}
                  className="flex items-center justify-between rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3 py-2 text-xs"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <Music className="h-3.5 w-3.5 text-[var(--accent)] shrink-0" />
                    <span className="truncate font-semibold text-[var(--text-primary)]">{asset.name}</span>
                    <span className="font-mono-tabular text-[var(--text-muted)]">({asset.duration.toFixed(1)}s)</span>
                  </div>
                  <button
                    type="button"
                    onClick={() =>
                      addSfxAtTime(asset.name, 'uploaded', asset.duration, undefined, asset.fileUrl)
                    }
                    className="rounded-md bg-[var(--accent-soft)] px-2.5 py-1 text-[11px] font-bold text-[var(--accent)]"
                  >
                    إضافة عند {playhead.toFixed(1)}s
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>
      </div>
    </section>
  );
}
