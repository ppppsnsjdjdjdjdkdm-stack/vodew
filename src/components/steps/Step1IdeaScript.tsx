import { useState } from 'react';
import { ArrowLeft, Check, Copy, Loader2, Sparkles, Wand2 } from 'lucide-react';
import type { ProjectData, ScriptIdea } from '../../types/studio';
import { cleanScriptForTTS } from '../../utils/ttsCleaner';

interface Step1Props {
  project: ProjectData;
  onUpdate: (patch: Partial<ProjectData>) => void;
  onCompleteAndNext: () => void;
}

export function Step1IdeaScript({ project, onUpdate, onCompleteAndNext }: Step1Props) {
  const [topicHint, setTopicHint] = useState(project.ideaTopic || '');
  const [targetSeconds, setTargetSeconds] = useState(45);
  const [ideas, setIdeas] = useState<ScriptIdea[]>([]);
  const [selectedHook, setSelectedHook] = useState('');
  const [loadingIdeas, setLoadingIdeas] = useState(false);
  const [loadingScript, setLoadingScript] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');
  const [copied, setCopied] = useState(false);

  const handleSuggestIdeas = async () => {
    setLoadingIdeas(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/ai/ideas', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ topicHint }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر توليد الأفكار');
      setIdeas(data.ideas || []);
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingIdeas(false);
    }
  };

  const handleGenerateScript = async () => {
    const title = topicHint.trim() || project.name;
    setLoadingScript(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/ai/script', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          ideaTitle: title,
          hookOrNotes: selectedHook,
          targetSeconds,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'تعذر توليد السكريبت');
      onUpdate({
        ideaTopic: title,
        scriptRaw: data.rawScript,
        scriptClean: data.cleanScript,
      });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingScript(false);
    }
  };

  const handleCleanText = () => {
    const cleaned = cleanScriptForTTS(project.scriptClean || project.scriptRaw);
    onUpdate({ scriptClean: cleaned });
  };

  const handleCopyClean = async () => {
    const text = cleanScriptForTTS(project.scriptClean || project.scriptRaw);
    if (!text) return;
    await navigator.clipboard.writeText(text);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const wordCount = (project.scriptClean || '').split(/\s+/).filter(Boolean).length;
  const estSeconds = Math.round(wordCount / 2.3);

  return (
    <section className="space-y-6">
      {/* Header Row */}
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-primary)]">
            1. الفكرة وكتابة السكريبت (Zero-Gaps TTS Clean Text)
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            اقترح أفكاراً بالذكاء الاصطناعي أو أدخل فكرتك مباشرة، ثم ولّد نص سرد عربي متصل ونظيف وجاهز للنسخ إلى مولد الصوت.
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            if (!project.scriptClean.trim()) {
              setErrorMsg('يرجى كتابة أو توليد نص السكريبت أولاً قبل الانتقال للخطوة التالية.');
              return;
            }
            onUpdate({ scriptClean: cleanScriptForTTS(project.scriptClean) });
            onCompleteAndNext();
          }}
          className="flex items-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-bold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] whitespace-nowrap shrink-0"
        >
          <span>اعتماد والانتقال للصوت والتوقيت</span>
          <ArrowLeft className="h-4 w-4" />
        </button>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-xs font-semibold text-[var(--danger)]">
          {errorMsg}
        </div>
      )}

      {/* Two-Column Builder */}
      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Right Column: Idea & AI Generator */}
        <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-5">
          <h2 className="text-sm font-bold text-[var(--text-primary)]">
            إعداد الفكرة والتوليد الذكي
          </h2>

          <div>
            <label
              htmlFor="idea-topic-input"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
            >
              عنوان أو فكرة الفيديو
            </label>
            <input
              id="idea-topic-input"
              type="text"
              value={topicHint}
              onChange={(e) => {
                setTopicHint(e.target.value);
                onUpdate({ ideaTopic: e.target.value });
              }}
              placeholder="مثال: يوم صار فيه كل أهل المدينة مليونيرات إلا شخص واحد"
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2.5 text-sm text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="target-seconds-select"
              className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
            >
              المدة التقريبية للسكريبت
            </label>
            <select
              id="target-seconds-select"
              value={targetSeconds}
              onChange={(e) => setTargetSeconds(Number(e.target.value))}
              className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3.5 py-2 text-sm text-[var(--text-primary)]"
            >
              <option value={30}>30 ثانية (قصير وسريع)</option>
              <option value={45}>45 ثانية (متوسط مثالي)</option>
              <option value={60}>60 ثانية (قصة كاملة)</option>
              <option value={90}>90 ثانية (مفصّل)</option>
            </select>
          </div>

          <div className="flex flex-wrap gap-2.5 pt-1">
            <button
              type="button"
              onClick={handleSuggestIdeas}
              disabled={loadingIdeas}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-2.5 text-xs font-bold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] disabled:opacity-50 whitespace-nowrap"
            >
              {loadingIdeas ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4 text-[var(--accent)]" />}
              <span>اقتراح أفكار ذكية</span>
            </button>

            <button
              type="button"
              onClick={handleGenerateScript}
              disabled={loadingScript}
              className="flex flex-1 items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-3 py-2.5 text-xs font-bold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-50 whitespace-nowrap"
            >
              {loadingScript ? <Loader2 className="h-4 w-4 animate-spin" /> : <Wand2 className="h-4 w-4" />}
              <span>توليد النص</span>
            </button>
          </div>

          {/* Suggested Ideas List */}
          {ideas.length > 0 && (
            <div className="space-y-2 pt-2">
              <div className="text-xs font-semibold text-[var(--text-secondary)]">
                اختر فكرة لاعتمادها:
              </div>
              {ideas.map((idea) => (
                <button
                  key={idea.id}
                  type="button"
                  onClick={() => {
                    setTopicHint(idea.title);
                    setSelectedHook(idea.hook);
                    onUpdate({ ideaTopic: idea.title });
                  }}
                  className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-right transition-colors hover:border-[var(--accent)]"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-[var(--text-primary)]">{idea.title}</span>
                    <span className="font-mono-tabular text-[11px] text-[var(--accent)] shrink-0">
                      ~{idea.estimatedSeconds}ث
                    </span>
                  </div>
                  <p className="mt-1 text-xs text-[var(--text-secondary)]">{idea.hook}</p>
                </button>
              ))}
            </div>
          )}
        </div>

        {/* Left Column: Clean TTS Text Editor */}
        <div className="flex flex-col rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 lg:col-span-7">
          <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
            <div>
              <h2 className="text-sm font-bold text-[var(--text-primary)]">
                محرر النص النظيف للراوي (Zero-Gaps TTS)
              </h2>
              <div className="mt-0.5 flex items-center gap-2 text-xs text-[var(--text-secondary)] tabular-nums">
                <span>{wordCount} كلمة</span>
                <span aria-hidden="true">·</span>
                <span>{project.scriptClean.length} حرف</span>
                <span aria-hidden="true">·</span>
                <span>مدة متوقعة: ~{estSeconds} ثانية</span>
              </div>
            </div>

            <div className="flex items-center gap-2">
              <button
                type="button"
                onClick={handleCleanText}
                className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--border-strong)] whitespace-nowrap"
              >
                تنظيف الفراغات والأسطر
              </button>
              <button
                type="button"
                onClick={handleCopyClean}
                className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--accent)] hover:border-[var(--accent)] whitespace-nowrap"
              >
                {copied ? <Check className="h-3.5 w-3.5" /> : <Copy className="h-3.5 w-3.5" />}
                <span>{copied ? 'تم النسخ ✓' : 'نسخ النص النظيف'}</span>
              </button>
            </div>
          </div>

          <textarea
            id="clean-script-editor"
            rows={11}
            value={project.scriptClean}
            onChange={(e) => onUpdate({ scriptClean: e.target.value })}
            placeholder="اكتب أو الصق أو ولّد سكريبت السرد العربي هنا. عند الضغط على (تنظيف الفراغات) سيُزال أي سطر فارغ أو فراغ زائد ليكون جاهزاً للصق المباشر في Google AI Studio TTS..."
            className="flex-1 w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] p-4 text-sm leading-loose text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent)] focus:outline-none"
          />

          <div className="mt-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] px-3.5 py-2.5 text-xs text-[var(--text-secondary)]">
            قاعدة النطق الصارمة: النص المتصل الخالي من الفواصل الزائدة أو الأسهم يضمن قراءة طبيعية من مولد الصوت الخارجي بدون توقفات مفاجئة.
          </div>
        </div>
      </div>
    </section>
  );
}
