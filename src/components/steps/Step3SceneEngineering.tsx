import { useState } from 'react';
import {
  ArrowLeft,
  Loader2,
  Plus,
  Scissors,
  Sparkles,
  Trash2,
} from 'lucide-react';
import type {
  CameraMotion,
  CharacterMood,
  EnvironmentType,
  ProjectData,
  ScenePlan,
} from '../../types/studio';
import { buildHyperFramesSceneCode } from '../../data/demoProject';
import { extractHighlightedKeywords } from '../../utils/ttsCleaner';

interface Step3Props {
  project: ProjectData;
  onUpdate: (patch: Partial<ProjectData>) => void;
  onCompleteAndNext: () => void;
}

const CAMERA_OPTIONS: Array<{ value: CameraMotion; label: string }> = [
  { value: 'zoom_in', label: 'تقريب تدريجي (Zoom In)' },
  { value: 'zoom_out', label: 'تبعيد سينمائي (Zoom Out)' },
  { value: 'pan_left', label: 'تحريك أفقي يسار (Pan Left)' },
  { value: 'pan_right', label: 'تحريك أفقي يمين (Pan Right)' },
  { value: 'split_3way', label: 'تقسيم ثلاثي للشاشة (3-Way Split)' },
  { value: 'static', label: 'كاميرا ثابتة (Static)' },
];

const ENV_OPTIONS: Array<{ value: EnvironmentType; label: string }> = [
  { value: 'city_street', label: 'شارع مدينة ومحلات عربية' },
  { value: 'office', label: 'مكتب شركة حديث' },
  { value: 'grocery', label: 'واجهة بقالة السعادة ومخبز' },
  { value: 'mall', label: 'مول تجاري ومحلات عطور' },
  { value: 'bedroom', label: 'غرفة نوم ليلية' },
  { value: 'bank_phone', label: 'لقطة هاتف الرصيد البنكي' },
  { value: 'split_stage', label: 'منصة انقسام ثلاثي' },
];

const MOOD_OPTIONS: Array<{ value: CharacterMood; label: string }> = [
  { value: 'happy', label: 'سعيد ومبتسم' },
  { value: 'shocked', label: 'مصدوم ومندهش' },
  { value: 'smug', label: 'واثق / متفاخر' },
  { value: 'determined', label: 'مركز وجاد' },
  { value: 'sad', label: 'حزين' },
];

export function Step3SceneEngineering({
  project,
  onUpdate,
  onCompleteAndNext,
}: Step3Props) {
  const [loadingAI, setLoadingAI] = useState(false);
  const [errorMsg, setErrorMsg] = useState('');

  const handleEngineerWithAI = async () => {
    const segments = project.timingAnalysis?.segments || [];
    if (segments.length === 0) {
      setErrorMsg('يرجى تشغيل المحرك الحسابي للتوقيت في الخطوة 2 أولاً.');
      return;
    }

    setLoadingAI(true);
    setErrorMsg('');
    try {
      const res = await fetch('/api/ai/engineer-scenes', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          segments,
          projectTitle: project.name,
        }),
      });
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل هندسة المشاهد');

      const engineered = (data.scenes as ScenePlan[]).map((s) => ({
        ...s,
        generatedCode: buildHyperFramesSceneCode(s),
      }));
      onUpdate({ scenes: engineered });
    } catch (err) {
      setErrorMsg(err instanceof Error ? err.message : String(err));
    } finally {
      setLoadingAI(false);
    }
  };

  const handleBuildManualBaseline = () => {
    const segments = project.timingAnalysis?.segments || [];
    if (segments.length === 0) {
      setErrorMsg('لا توجد مقاطع زمنية في الخطوة 2.');
      return;
    }
    const envs: EnvironmentType[] = ['split_stage', 'office', 'grocery', 'mall', 'bank_phone', 'city_street'];
    const scenes: ScenePlan[] = segments.map((seg, idx) => {
      const env = envs[idx % envs.length];
      const base: Omit<ScenePlan, 'generatedCode'> = {
        index: seg.index,
        title: `المشهد ${seg.index}`,
        narration: seg.text,
        highlightedKeywords: extractHighlightedKeywords(seg.text),
        start: seg.start,
        end: seg.end,
        cameraMotion: env === 'split_stage' ? 'split_3way' : 'zoom_in',
        environment: env,
        hudLabel: 'اليوم الأول | 07:07 صباحاً',
        characterName: 'فيصل',
        characterAge: '23 سنة',
        characterMood: 'determined',
        shopSigns: ['بقالة السعادة', 'مخبز الحارة', 'شاورما الحي'],
        particles: idx === 0 ? 'money' : 'none',
        visualPrompt: `مشهد كرتوني 2D بخطوط تحديد سوداء سميكة وتلوين Cel-Shaded يعرض: ${seg.text}`,
        safeZoneMarginPct: 6,
        renderEngine: 'hyperframes',
        qaStatus: 'pending',
        elements: [
          {
            id: `s${seg.index}-char`,
            type: 'character',
            label: 'الشخصية الرئيسية',
            xPct: 34,
            yPct: 20,
            wPct: 32,
            hPct: 54,
            enterAtFraction: 0,
          },
        ],
      };
      return { ...base, generatedCode: buildHyperFramesSceneCode(base) };
    });
    onUpdate({ scenes });
  };

  const updateScene = (index: number, patch: Partial<ScenePlan>) => {
    const next = project.scenes.map((s) => {
      if (s.index !== index) return s;
      const merged = { ...s, ...patch };
      return { ...merged, generatedCode: buildHyperFramesSceneCode(merged) };
    });
    onUpdate({ scenes: next });
  };

  const splitScene = (index: number) => {
    const idx = project.scenes.findIndex((s) => s.index === index);
    if (idx === -1) return;
    const orig = project.scenes[idx];
    const mid = Math.round(((orig.start + orig.end) / 2) * 100) / 100;
    const words = orig.narration.split(/\s+/);
    const half = Math.max(1, Math.floor(words.length / 2));

    const firstHalf: ScenePlan = {
      ...orig,
      end: mid,
      narration: words.slice(0, half).join(' '),
    };
    const secondHalf: ScenePlan = {
      ...orig,
      title: `${orig.title} (تكملة)`,
      start: mid,
      narration: words.slice(half).join(' ') || orig.narration,
    };

    const rawList = [
      ...project.scenes.slice(0, idx),
      firstHalf,
      secondHalf,
      ...project.scenes.slice(idx + 1),
    ];
    const reindexed = rawList.map((s, i) => ({
      ...s,
      index: i + 1,
      generatedCode: buildHyperFramesSceneCode({ ...s, index: i + 1 }),
    }));
    onUpdate({ scenes: reindexed });
  };

  const deleteScene = (index: number) => {
    const filtered = project.scenes.filter((s) => s.index !== index);
    const reindexed = filtered.map((s, i) => ({
      ...s,
      index: i + 1,
      generatedCode: buildHyperFramesSceneCode({ ...s, index: i + 1 }),
    }));
    onUpdate({ scenes: reindexed });
  };

  return (
    <section className="space-y-6">
      <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
        <div>
          <h1 className="text-xl font-bold text-[var(--text-primary)]">
            3. هندسة المشاهد والتفاصيل البصرية العميقة
          </h1>
          <p className="mt-1 text-sm text-[var(--text-secondary)]">
            توليد ومراجعة الخطة البصرية لكل مشهد وفق دستور الستايل المعتمد (2D Cel-Shaded، اللافتات العربية، الكلمات المميزة بالأصفر، ومنطقة الأمان).
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleEngineerWithAI}
            disabled={loadingAI}
            className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2.5 text-xs font-bold text-[var(--text-primary)] hover:border-[var(--accent)] disabled:opacity-50 whitespace-nowrap"
          >
            {loadingAI ? <Loader2 className="h-4 w-4 animate-spin" /> : <Sparkles className="h-4 w-4 text-[var(--accent)]" />}
            <span>هندسة المشاهد عبر Gemini</span>
          </button>

          <button
            type="button"
            onClick={() => {
              if (project.scenes.length === 0) {
                handleBuildManualBaseline();
                return;
              }
              onCompleteAndNext();
            }}
            className="flex items-center gap-2 rounded-lg bg-[var(--accent)] px-5 py-2.5 text-sm font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)] whitespace-nowrap"
          >
            <span>اعتماد المشاهد والانتقال للتكوين</span>
            <ArrowLeft className="h-4 w-4" />
          </button>
        </div>
      </div>

      {errorMsg && (
        <div className="rounded-lg border border-[var(--danger)] bg-[var(--danger-soft)] px-4 py-3 text-xs font-semibold text-[var(--danger)]">
          {errorMsg}
        </div>
      )}

      {project.scenes.length === 0 ? (
        <div className="rounded-xl border border-dashed border-[var(--border-strong)] bg-[var(--bg-surface)] p-10 text-center space-y-4">
          <p className="text-sm text-[var(--text-secondary)]">
            لم يتم هندسة المشاهد بعد. اضغط على «هندسة المشاهد عبر Gemini» أو أنشئ قالباً أساسياً من التوقيت الحسابي لتعديله يدوياً.
          </p>
          <div className="flex justify-center gap-3">
            <button
              type="button"
              onClick={handleEngineerWithAI}
              disabled={loadingAI}
              className="flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--accent-fg)]"
            >
              <Sparkles className="h-4 w-4" />
              <span>توليد الخطة البصرية بالذكاء الاصطناعي</span>
            </button>
            <button
              type="button"
              onClick={handleBuildManualBaseline}
              className="flex items-center gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)]"
            >
              <Plus className="h-4 w-4" />
              <span>إنشاء مشاهد أولية من التوقيت</span>
            </button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {project.scenes.map((scene) => (
            <div
              key={scene.index}
              className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 space-y-4"
            >
              {/* Scene Top Bar */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-[var(--border-subtle)] pb-3">
                <div className="flex items-center gap-3 min-w-0 flex-1">
                  <span className="flex h-7 w-7 shrink-0 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-xs font-mono-tabular font-bold text-[var(--accent)]">
                    #{scene.index}
                  </span>
                  <input
                    type="text"
                    value={scene.title}
                    onChange={(e) => updateScene(scene.index, { title: e.target.value })}
                    className="min-w-0 flex-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-1.5 text-sm font-bold text-[var(--text-primary)]"
                  />
                  <span className="font-mono-tabular text-xs text-[var(--text-secondary)] whitespace-nowrap shrink-0">
                    {scene.start.toFixed(1)}s ← {scene.end.toFixed(1)}s
                  </span>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    onClick={() => splitScene(scene.index)}
                    className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] hover:border-[var(--accent)]"
                  >
                    <Scissors className="h-3.5 w-3.5" />
                    <span>تقسيم</span>
                  </button>
                  <button
                    type="button"
                    onClick={() => deleteScene(scene.index)}
                    aria-label={`حذف المشهد ${scene.index}`}
                    className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--danger)] hover:border-[var(--danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>حذف</span>
                  </button>
                </div>
              </div>

              {/* Scene Properties Grid */}
              <div className="grid grid-cols-1 gap-4 md:grid-cols-2 lg:grid-cols-4">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    البيئة والخلفية
                  </label>
                  <select
                    value={scene.environment}
                    onChange={(e) =>
                      updateScene(scene.index, { environment: e.target.value as EnvironmentType })
                    }
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--text-primary)]"
                  >
                    {ENV_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    حركة الكاميرا
                  </label>
                  <select
                    value={scene.cameraMotion}
                    onChange={(e) =>
                      updateScene(scene.index, { cameraMotion: e.target.value as CameraMotion })
                    }
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--text-primary)]"
                  >
                    {CAMERA_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    تعبير الشخصية
                  </label>
                  <select
                    value={scene.characterMood}
                    onChange={(e) =>
                      updateScene(scene.index, { characterMood: e.target.value as CharacterMood })
                    }
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--text-primary)]"
                  >
                    {MOOD_OPTIONS.map((o) => (
                      <option key={o.value} value={o.value}>
                        {o.label}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    جزيئات بصرية
                  </label>
                  <select
                    value={scene.particles}
                    onChange={(e) =>
                      updateScene(scene.index, {
                        particles: e.target.value as ScenePlan['particles'],
                      })
                    }
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--text-primary)]"
                  >
                    <option value="none">بدون جزيئات</option>
                    <option value="money">تساقط أوراق نقدية ($)</option>
                    <option value="sparkles">بريق ولمعان</option>
                    <option value="confetti">قصاصات احتفال</option>
                  </select>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    اسم الشخصية والفقاعة البارزة
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={scene.characterName || ''}
                      placeholder="الاسم"
                      onChange={(e) => updateScene(scene.index, { characterName: e.target.value })}
                      className="w-1/2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
                    />
                    <input
                      type="text"
                      value={scene.calloutText || ''}
                      placeholder="فقاعة مثل: مغلق"
                      onChange={(e) => updateScene(scene.index, { calloutText: e.target.value })}
                      className="w-1/2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-2.5 py-2 text-xs text-[var(--text-primary)]"
                    />
                  </div>
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    شارة البث العلوية (HUD)
                  </label>
                  <input
                    type="text"
                    value={scene.hudLabel}
                    onChange={(e) => updateScene(scene.index, { hudLabel: e.target.value })}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--text-primary)]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    الكلمات المميزة بالأصفر (#FACC15)
                  </label>
                  <input
                    type="text"
                    value={scene.highlightedKeywords.join('، ')}
                    onChange={(e) =>
                      updateScene(scene.index, {
                        highlightedKeywords: e.target.value
                          .split(/[،,]/)
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--warning)] font-semibold"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    لافتات الخلفية العربية
                  </label>
                  <input
                    type="text"
                    value={scene.shopSigns.join('، ')}
                    onChange={(e) =>
                      updateScene(scene.index, {
                        shopSigns: e.target.value
                          .split(/[،,]/)
                          .map((s) => s.trim())
                          .filter(Boolean),
                      })
                    }
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-xs text-[var(--text-primary)]"
                  />
                </div>
              </div>

              {/* Narration & Visual Prompt */}
              <div className="grid grid-cols-1 gap-4 lg:grid-cols-2">
                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    نص الترجمة السفلي (Lower-Third)
                  </label>
                  <textarea
                    rows={2}
                    value={scene.narration}
                    onChange={(e) => updateScene(scene.index, { narration: e.target.value })}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] p-2.5 text-xs text-[var(--text-primary)]"
                  />
                </div>

                <div>
                  <label className="mb-1 block text-xs font-semibold text-[var(--text-secondary)]">
                    التوجيه البصري التفصيلي (Visual Style Bible)
                  </label>
                  <textarea
                    rows={2}
                    value={scene.visualPrompt}
                    onChange={(e) => updateScene(scene.index, { visualPrompt: e.target.value })}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] p-2.5 text-xs text-[var(--text-primary)]"
                  />
                </div>
              </div>
            </div>
          ))}
        </div>
      )}
    </section>
  );
}
