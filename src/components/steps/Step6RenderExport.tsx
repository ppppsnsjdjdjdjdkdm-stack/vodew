import { useState } from 'react';
import {
  CheckCircle2,
  Download,
  Film,
  Loader2,
  Play,
  Terminal,
} from 'lucide-react';
import type { ProjectData } from '../../types/studio';
import { formatArabicDuration } from '../../utils/timingEngine';
import { captureScenePngBase64 } from '../SceneStageCanvas';

interface Step6Props {
  project: ProjectData;
  onUpdate: (patch: Partial<ProjectData>) => void;
}

export function Step6RenderExport({ project, onUpdate }: Step6Props) {
  const [rendering, setRendering] = useState(false);
  const [progressPct, setProgressPct] = useState(0);
  const [progressLabel, setProgressLabel] = useState('');
  const [ffmpegLogs, setFfmpegLogs] = useState<string[]>([]);
  const [errorMsg, setErrorMsg] = useState('');

  const totalDuration =
    project.timingAnalysis?.audioDuration ||
    project.audio?.duration ||
    (project.scenes.length > 0 ? project.scenes[project.scenes.length - 1].end : 0);

  const handleStartRender = async () => {
    if (project.scenes.length === 0) {
      setErrorMsg('لا توجد مشاهد للرندر.');
      return;
    }

    setRendering(true);
    setErrorMsg('');
    setFfmpegLogs([]);
    setProgressPct(15);
    setProgressLabel('التقاط إطارات المشاهد بدقة 16:9 عالية الوضوح...');

    try {
      const [wStr, hStr] = (project.exportResolution || '1920x1080').split('x');
      const targetW = Number(wStr) || 1920;
      const targetH = Number(hStr) || 1080;

      const sceneFramesBase64: Record<number, string> = {};
      project.scenes.forEach((scene, idx) => {
        sceneFramesBase64[scene.index] = captureScenePngBase64(scene, targetW, targetH);
        setProgressPct(15 + Math.round(((idx + 1) / project.scenes.length) * 30));
      });

      setProgressPct(55);
      setProgressLabel('دمج المشاهد وصوت الراوي والمؤثرات الموزونة عبر FFmpeg...');

      const res = await fetch('/api/render', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          projectId: project.id,
          projectName: project.name,
          scenes: project.scenes,
          sceneFramesBase64,
          audioFileUrl: project.audio?.fileUrl,
          sfxItems: project.sfxItems,
          audioProtection: project.audioProtection,
          resolution: project.exportResolution,
          fps: project.exportFps,
        }),
      });

      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل تصدير الفيديو عبر FFmpeg');

      setFfmpegLogs(data.ffmpegLogs || []);
      setProgressPct(100);
      setProgressLabel('تم تصدير الفيديو النهائي بنجاح ✓');

      onUpdate({
        videoReady: true,
        exportedVideoUrl: data.outputUrl,
        statusLabel: 'فيديو جاهز ✓',
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
      setProgressPct(0);
      setProgressLabel('');
    } finally {
      setRendering(false);
    }
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-primary)]">
            6. الرندر والتصدير النهائي (FFmpeg 16:9 MP4)
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            تجميع مقاطع المشاهد المصيّرة ودمج صوت الراوي مع مسارات المؤثرات الصوتية المحمية في ملف فيديو MP4 نهائي جاهز للنشر.
          </p>
        </div>

        <button
          type="button"
          onClick={handleStartRender}
          disabled={rendering}
          className="flex items-center gap-2 rounded-lg bg-[var(--accent)] px-6 py-2.5 text-sm font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] disabled:opacity-50 whitespace-nowrap shrink-0"
        >
          {rendering ? <Loader2 className="h-4 w-4 animate-spin" /> : <Play className="h-4 w-4" />}
          <span>{rendering ? 'جاري الرندر...' : 'بدء الرندر والتصدير النهائي'}</span>
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-xs font-semibold text-[var(--danger)]">
          {errorMsg}
        </div>
      )}

      {/* Export Config & Summary */}
      <div className="grid grid-cols-2 gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 sm:grid-cols-4">
        <div>
          <div className="text-xs text-[var(--text-secondary)]">دقة الفيديو</div>
          <select
            value={project.exportResolution}
            onChange={(e) =>
              onUpdate({ exportResolution: e.target.value as '1920x1080' | '1280x720' })
            }
            className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs font-mono-tabular font-bold text-[var(--text-primary)]"
          >
            <option value="1920x1080">1920x1080 (Full HD)</option>
            <option value="1280x720">1280x720 (HD 720p)</option>
          </select>
        </div>

        <div>
          <div className="text-xs text-[var(--text-secondary)]">معدل الإطارات</div>
          <select
            value={project.exportFps}
            onChange={(e) =>
              onUpdate({ exportFps: Number(e.target.value) === 60 ? 60 : 30 })
            }
            className="mt-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1.5 text-xs font-mono-tabular font-bold text-[var(--text-primary)]"
          >
            <option value={30}>30 FPS</option>
            <option value={60}>60 FPS</option>
          </select>
        </div>

        <div>
          <div className="text-xs text-[var(--text-secondary)]">عدد المشاهد والمدة</div>
          <div className="mt-2 font-mono-tabular text-sm font-bold text-[var(--text-primary)]">
            {project.scenes.length} مشهد · {formatArabicDuration(totalDuration)}
          </div>
        </div>

        <div>
          <div className="text-xs text-[var(--text-secondary)]">حماية الراوي والمؤثرات</div>
          <div className="mt-2 font-mono-tabular text-sm font-bold text-[var(--success)]">
            {project.sfxItems.length} مؤثر · سقف {project.audioProtection.maxCeilingPct}%
          </div>
        </div>
      </div>

      {/* Progress Bar */}
      {(rendering || progressPct > 0) && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-2.5">
          <div className="flex items-center justify-between text-xs font-bold">
            <span className="text-[var(--text-primary)]">{progressLabel}</span>
            <span className="font-mono-tabular text-[var(--accent)]">{progressPct}%</span>
          </div>
          <div className="h-2.5 w-full overflow-hidden rounded-full bg-[var(--bg-canvas)]">
            <div
              className="h-full rounded-full bg-[var(--accent)] transition-all duration-300"
              style={{ width: `${progressPct}%` }}
            />
          </div>
        </div>
      )}

      {/* Final Exported Video Player + FFmpeg Output */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-7 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <Film className="h-4 w-4 text-[var(--accent)]" />
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                الفيديو النهائي الجاهز
              </h2>
            </div>

            {project.exportedVideoUrl && (
              <span className="flex items-center gap-1 text-xs font-bold text-[var(--success)]">
                <CheckCircle2 className="h-4 w-4" />
                <span>جاهز للتحميل</span>
              </span>
            )}
          </div>

          {project.exportedVideoUrl ? (
            <>
              <video
                controls
                src={project.exportedVideoUrl}
                className="w-full aspect-video rounded-xl border border-[var(--border-subtle)] bg-black"
              />
              <div className="flex flex-wrap items-center justify-between gap-3">
                <span className="text-xs text-[var(--text-secondary)]">
                  تم الدمج بصيغة MP4 (H.264 + AAC) مع احترام سقف المؤثرات وحماية الراوي.
                </span>
                <a
                  href={project.exportedVideoUrl}
                  download={`${project.name.replace(/\s+/g, '_')}.mp4`}
                  className="flex items-center gap-2 rounded-lg bg-[var(--success)] px-4 py-2 text-xs font-bold text-white hover:opacity-90"
                >
                  <Download className="h-4 w-4" />
                  <span>تحميل الفيديو (MP4)</span>
                </a>
              </div>
            </>
          ) : (
            <div className="flex aspect-video flex-col items-center justify-center rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-canvas)] p-6 text-center">
              <Film className="mb-2 h-10 w-10 text-[var(--text-muted)]" />
              <p className="text-sm font-semibold text-[var(--text-primary)]">
                اضغط على «بدء الرندر والتصدير النهائي» لتجميع الفيديو
              </p>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                سيقوم الخادم بدمج جميع المشاهد المصيّرة وصوت الراوي والمؤثرات الصوتية عبر FFmpeg بدقة {project.exportResolution}.
              </p>
            </div>
          )}
        </div>

        {/* FFmpeg Live Command Output */}
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-5 space-y-3">
          <div className="flex items-center gap-2">
            <Terminal className="h-4 w-4 text-[var(--accent)]" />
            <h2 className="text-sm font-bold text-[var(--text-primary)]">
              مخرجات أوامر FFmpeg المباشرة
            </h2>
          </div>

          <div
            dir="ltr"
            className="h-[300px] overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 font-mono-tabular text-[11px] leading-relaxed text-[var(--text-secondary)] space-y-2"
          >
            {ffmpegLogs.length === 0 ? (
              <div className="text-center text-[var(--text-muted)] pt-12" dir="rtl">
                ستظهر هنا أوامر FFmpeg الفعلية فور بدء الرندر.
              </div>
            ) : (
              ffmpegLogs.map((line, i) => (
                <div key={i} className="break-all border-b border-[var(--border-subtle)] pb-1.5">
                  <span className="text-[var(--success)]">$ </span>
                  {line}
                </div>
              ))
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
