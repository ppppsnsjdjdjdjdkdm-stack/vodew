import { useRef, useState } from 'react';
import {
  ArrowLeft,
  Calculator,
  CheckCircle2,
  FileAudio,
  Loader2,
  Upload,
} from 'lucide-react';
import type { ProjectData } from '../../types/studio';
import { formatTimecode, runFractionalTimingEngine } from '../../utils/timingEngine';

interface Step2Props {
  project: ProjectData;
  onUpdate: (patch: Partial<ProjectData>) => void;
  onCompleteAndNext: () => void;
}

export function Step2AudioTiming({ project, onUpdate, onCompleteAndNext }: Step2Props) {
  const audioInputRef = useRef<HTMLInputElement | null>(null);
  const transcriptFileRef = useRef<HTMLInputElement | null>(null);
  const [cleanSilence, setCleanSilence] = useState(true);
  const [uploadingAudio, setUploadingAudio] = useState(false);
  const [manualDuration, setManualDuration] = useState<string>(
    project.audio?.duration ? String(project.audio.duration) : '27',
  );
  const [uploadNote, setUploadNote] = useState('');
  const [errorMsg, setErrorMsg] = useState('');
  const [isDragging, setIsDragging] = useState(false);

  const handleAudioFile = async (file: File) => {
    setUploadingAudio(true);
    setErrorMsg('');
    setUploadNote('');
    try {
      const formData = new FormData();
      formData.append('audio', file);
      formData.append('cleanSilence', String(cleanSilence));

      const res = await fetch('/api/audio/upload', {
        method: 'POST',
        body: formData,
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل تحليل ملف الصوت');

      setManualDuration(String(data.duration));
      if (data.autoEditorNote) setUploadNote(data.autoEditorNote);

      const updatedTiming = project.transcriptRaw.trim()
        ? runFractionalTimingEngine(project.transcriptRaw, data.duration, project.scriptClean)
        : project.timingAnalysis;

      onUpdate({
        audio: {
          fileName: data.fileName,
          fileUrl: data.fileUrl,
          duration: data.duration,
          sampleRate: data.sampleRate,
          channels: data.channels,
          cleanedWithAutoEditor: data.cleanedWithAutoEditor,
          waveformPeaks: data.waveformPeaks,
        },
        timingAnalysis: updatedTiming,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setUploadingAudio(false);
    }
  };

  const handleRunTimingEngine = () => {
    const source = project.transcriptRaw.trim() || project.scriptClean.trim();
    if (!source) {
      setErrorMsg('يرجى إدخال التفريغ الصوتي أو التأكد من وجود سكريبت في الخطوة 1.');
      return;
    }
    setErrorMsg('');
    const targetDuration =
      project.audio?.duration && project.audio.duration > 0
        ? project.audio.duration
        : Math.max(3, Number(manualDuration) || 25);

    const analysis = runFractionalTimingEngine(source, targetDuration, project.scriptClean);
    onUpdate({
      transcriptRaw: project.transcriptRaw.trim() || source,
      timingAnalysis: analysis,
    });
  };

  const handleTranscriptFileUpload = async (file: File) => {
    const text = await file.text();
    onUpdate({ transcriptRaw: text });
    const targetDuration = project.audio?.duration || Number(manualDuration) || 25;
    const analysis = runFractionalTimingEngine(text, targetDuration, project.scriptClean);
    onUpdate({ transcriptRaw: text, timingAnalysis: analysis });
  };

  const analysis = project.timingAnalysis;

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-primary)]">
            2. المدخلات الصوتية، التفريغ، والمحرك الحسابي للتوقيت
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            ارفع ملف التعليق الصوتي الجاهز لاستخراج مدته الدقيقة عبر FFprobe، ثم الصق التفريغ الصوتي لحساب سرعة النطق والكسور الزمنية لكل مشهد.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!analysis || analysis.segments.length === 0) {
              handleRunTimingEngine();
              return;
            }
            onCompleteAndNext();
          }}
          className="flex items-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-bold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap shrink-0"
        >
          <span>اعتماد التوقيت والانتقال لهندسة المشاهد</span>
          <ArrowLeft className="h-4 w-4" />
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-xs font-semibold text-[var(--danger)]">
          {errorMsg}
        </div>
      )}

      {/* Top Two-Column Cards: Audio Upload (Right) + Transcript Paste (Left) */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-2">
        {/* 1. Audio Input */}
        <div className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="flex items-center justify-between">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent)]">
                1
              </span>
              <h2 className="text-sm font-bold text-[var(--text-primary)]">الصوت (Voiceover)</h2>
            </div>
            {project.audio && (
              <span className="flex items-center gap-1 rounded-md bg-[var(--success-soft)] px-2.5 py-0.5 text-xs font-bold text-[var(--success)]">
                <CheckCircle2 className="h-3.5 w-3.5" />
                <span>جاهز</span>
              </span>
            )}
          </div>

          <div
            onDragOver={(e) => {
              e.preventDefault();
              setIsDragging(true);
            }}
            onDragLeave={() => setIsDragging(false)}
            onDrop={(e) => {
              e.preventDefault();
              setIsDragging(false);
              const f = e.dataTransfer.files[0];
              if (f) handleAudioFile(f);
            }}
            className={`rounded-xl border-2 border-dashed p-6 text-center transition-colors ${
              isDragging
                ? 'border-[var(--accent)] bg-[var(--accent-soft)]'
                : 'border-[var(--border-strong)] bg-[var(--bg-canvas)]'
            }`}
          >
            <input
              ref={audioInputRef}
              type="file"
              accept="audio/*,.wav,.mp3,.m4a,.ogg"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) handleAudioFile(f);
              }}
            />

            <FileAudio className="mx-auto mb-2 h-8 w-8 text-[var(--accent)]" />
            <p className="text-sm font-semibold text-[var(--text-primary)]">
              اسحب ملف الصوت هنا أو انقر للاختيار
            </p>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              يدعم WAV · MP3 · M4A · OGG — استخراج المدة الدقيقة عبر FFprobe
            </p>

            <button
              type="button"
              onClick={() => audioInputRef.current?.click()}
              disabled={uploadingAudio}
              className="mt-3 inline-flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--accent)]"
            >
              {uploadingAudio ? <Loader2 className="h-3.5 w-3.5 animate-spin" /> : <Upload className="h-3.5 w-3.5" />}
              <span>{uploadingAudio ? 'جاري الفحص...' : 'اختيار ملف صوتي'}</span>
            </button>
          </div>

          <label className="flex items-center gap-2.5 text-xs text-[var(--text-secondary)] cursor-pointer">
            <input
              type="checkbox"
              checked={cleanSilence}
              onChange={(e) => setCleanSilence(e.target.checked)}
              className="h-4 w-4 rounded accent-[var(--accent)]"
            />
            <span>تنظيف فترات الصمت تلقائياً عبر Auto-Editor عند الرفع (أو إبقاء الصوت أصلياً)</span>
          </label>

          {uploadNote && (
            <p className="text-xs text-[var(--warning)]">{uploadNote}</p>
          )}

          {project.audio ? (
            <div className="space-y-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5">
              <div className="flex items-center justify-between text-xs">
                <span className="font-mono-tabular font-semibold text-[var(--text-primary)]" dir="ltr">
                  {project.audio.fileName}
                </span>
                <span className="font-mono-tabular font-bold text-[var(--accent)]">
                  {project.audio.duration.toFixed(2)} ثانية
                </span>
              </div>

              {/* Waveform */}
              <div className="flex h-10 items-end gap-0.5">
                {project.audio.waveformPeaks.map((peak, i) => (
                  <div
                    key={i}
                    className="flex-1 rounded-t-xs bg-[var(--accent)]/70"
                    style={{ height: `${Math.round(peak * 100)}%` }}
                  />
                ))}
              </div>

              <audio controls src={project.audio.fileUrl} className="w-full h-9" />
            </div>
          ) : (
            <div className="flex items-center gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5">
              <label htmlFor="manual-duration" className="text-xs text-[var(--text-secondary)] whitespace-nowrap">
                أو أدخل المدة التقديرية (ثانية):
              </label>
              <input
                id="manual-duration"
                type="number"
                min={3}
                step={0.5}
                value={manualDuration}
                onChange={(e) => setManualDuration(e.target.value)}
                className="w-24 rounded border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-1 text-xs font-mono-tabular text-[var(--text-primary)]"
              />
            </div>
          )}
        </div>

        {/* 2. Manual Transcript */}
        <div className="flex flex-col justify-between rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex items-center gap-2">
              <span className="flex h-6 w-6 items-center justify-center rounded-md bg-[var(--accent-soft)] text-xs font-bold text-[var(--accent)]">
                2
              </span>
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                التفريغ الصوتي اليدوي (SRT / VTT / JSON / نص مرقّم)
              </h2>
            </div>

            <div className="flex items-center gap-2">
              <input
                ref={transcriptFileRef}
                type="file"
                accept=".srt,.vtt,.json,.txt"
                className="hidden"
                onChange={(e) => {
                  const f = e.target.files?.[0];
                  if (f) handleTranscriptFileUpload(f);
                }}
              />
              <button
                type="button"
                onClick={() => transcriptFileRef.current?.click()}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--text-primary)]"
              >
                استيراد ملف
              </button>
              <button
                type="button"
                onClick={() => onUpdate({ transcriptRaw: project.scriptClean })}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 text-xs font-semibold text-[var(--accent)]"
              >
                استيراد من الخطوة 1
              </button>
            </div>
          </div>

          <textarea
            id="manual-transcript-input"
            rows={9}
            value={project.transcriptRaw}
            onChange={(e) => onUpdate({ transcriptRaw: e.target.value })}
            placeholder={`الصق التفريغ الصوتي هنا بأي صيغة (SRT, VTT, JSON أو أسطر مرقمة مثل [1] ...):\n1\n00:00:00,000 --> 00:00:04,200\nالناس كلها صارت مليونيرات في عشر دقائق!`}
            className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] p-3.5 text-xs font-mono-tabular leading-relaxed text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />

          <button
            type="button"
            onClick={handleRunTimingEngine}
            className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2.5 text-sm font-bold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)]"
          >
            <Calculator className="h-4 w-4" />
            <span>حساب سرعة النطق والكسور الزمنية</span>
          </button>
        </div>
      </div>

      {/* Mathematical Word-Rate & Fractional Timing Output */}
      {analysis && analysis.segments.length > 0 && (
        <div className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-4 border-b border-[var(--border-subtle)] pb-4">
            <div>
              <h3 className="text-base font-bold text-[var(--text-primary)]">
                نتائج المحرك الحسابي للتوقيت (الكسور الزمنية ومعدل الكلمات)
              </h3>
              <p className="text-xs text-[var(--text-secondary)]">
                تمت معايرة جميع الجمل على المدة الفعلية للصوت وتقسيم كل مشهد إلى ثلاثة أثلاث زمنية دقيقة.
              </p>
            </div>

            <div className="flex flex-wrap items-center gap-4 text-xs tabular-nums">
              <div>
                <span className="text-[var(--text-muted)]">الصيغة: </span>
                <span className="font-bold uppercase text-[var(--text-primary)]">{analysis.format}</span>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">المدة المعتمدة: </span>
                <span className="font-mono-tabular font-bold text-[var(--accent)]">{analysis.audioDuration.toFixed(2)}ث</span>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">معدل النطق: </span>
                <span className="font-mono-tabular font-bold text-[var(--success)]">{analysis.wordsPerSecond} كلمة/ث</span>
              </div>
              <div>
                <span className="text-[var(--text-muted)]">سرعة الأحرف: </span>
                <span className="font-mono-tabular font-bold text-[var(--text-primary)]">{analysis.charsPerSecond} حرف/ث</span>
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-right text-xs">
              <thead>
                <tr className="border-b border-[var(--border-subtle)] text-[var(--text-secondary)]">
                  <th className="py-2.5 px-3 font-semibold">المشهد</th>
                  <th className="py-2.5 px-3 font-semibold">البداية ← النهاية</th>
                  <th className="py-2.5 px-3 font-semibold">الثلث الأول (0-33%)</th>
                  <th className="py-2.5 px-3 font-semibold">الثلث الثاني (33-66%)</th>
                  <th className="py-2.5 px-3 font-semibold">الثلث الأخير (66-100%)</th>
                  <th className="py-2.5 px-3 font-semibold">النص وتوقيت الكلمات التقديري</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[var(--border-subtle)]">
                {analysis.segments.map((seg) => (
                  <tr key={seg.index} className="hover:bg-[var(--bg-elevated)]/50">
                    <td className="py-3 px-3 font-mono-tabular font-bold text-[var(--accent)]">
                      [{seg.index}]
                    </td>
                    <td className="py-3 px-3 font-mono-tabular whitespace-nowrap text-[var(--text-primary)]">
                      {formatTimecode(seg.start)} ← {formatTimecode(seg.end)}
                    </td>
                    <td className="py-3 px-3 font-mono-tabular whitespace-nowrap text-[var(--text-secondary)]">
                      {seg.fractions.firstThird[0].toFixed(1)}s–{seg.fractions.firstThird[1].toFixed(1)}s
                    </td>
                    <td className="py-3 px-3 font-mono-tabular whitespace-nowrap text-[var(--text-secondary)]">
                      {seg.fractions.secondThird[0].toFixed(1)}s–{seg.fractions.secondThird[1].toFixed(1)}s
                    </td>
                    <td className="py-3 px-3 font-mono-tabular whitespace-nowrap text-[var(--text-secondary)]">
                      {seg.fractions.finalThird[0].toFixed(1)}s–{seg.fractions.finalThird[1].toFixed(1)}s
                    </td>
                    <td className="py-3 px-3">
                      <div className="flex flex-wrap gap-1.5">
                        {seg.words.map((w, wi) => (
                          <span
                            key={wi}
                            title={`${w.start.toFixed(2)}s - ${w.end.toFixed(2)}s`}
                            className="rounded bg-[var(--bg-canvas)] px-1.5 py-0.5 text-[11px] text-[var(--text-primary)] border border-[var(--border-subtle)]"
                          >
                            {w.word}{' '}
                            <span className="font-mono-tabular text-[10px] text-[var(--text-muted)]">
                              {w.start.toFixed(1)}s
                            </span>
                          </span>
                        ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        </div>
      )}
    </section>
  );
}
