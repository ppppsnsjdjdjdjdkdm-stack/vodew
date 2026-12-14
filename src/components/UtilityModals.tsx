import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Download,
  RefreshCw,
  Trash2,
  X,
  XCircle,
} from 'lucide-react';
import type {
  DeltaUpdateInfo,
  LogEntry,
  ProjectData,
  StudioSettings,
  ThemeId,
  ToolCheckResult,
} from '../types/studio';

interface UtilityModalsProps {
  activeModal: 'updates' | 'bug' | 'logs' | 'settings' | null;
  onClose: () => void;
  activeProject?: ProjectData;
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
}

export function UtilityModals({
  activeModal,
  onClose,
  activeProject,
  theme,
  onThemeChange,
}: UtilityModalsProps) {
  const [settings, setSettings] = useState<StudioSettings | null>(null);
  const [tools, setTools] = useState<ToolCheckResult[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [updateInfo, setUpdateInfo] = useState<DeltaUpdateInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [statusMessage, setStatusMessage] = useState('');
  const [copiedBug, setCopiedBug] = useState(false);

  const fetchEnvironment = async () => {
    setLoading(true);
    try {
      const [envRes, setRes] = await Promise.all([
        fetch('/api/environment'),
        fetch('/api/settings'),
      ]);
      const envData = await envRes.json();
      const setData = await setRes.json();
      setTools(envData.tools || []);
      setSettings(setData);
    } finally {
      setLoading(false);
    }
  };

  const fetchLogs = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/logs');
      setLogs(await res.json());
    } finally {
      setLoading(false);
    }
  };

  const checkUpdates = async () => {
    setLoading(true);
    setStatusMessage('');
    try {
      const res = await fetch('/api/updates/check');
      const data = await res.json();
      if (!res.ok) throw new Error(data.error || 'فشل فحص التحديثات');
      setUpdateInfo(data);
    } catch (err) {
      setStatusMessage(err instanceof Error ? err.message : String(err));
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    if (!activeModal) return;
    setStatusMessage('');
    if (activeModal === 'settings') {
      fetchEnvironment();
    } else if (activeModal === 'logs') {
      fetchLogs();
    } else if (activeModal === 'updates') {
      fetchEnvironment();
      checkUpdates();
    } else if (activeModal === 'bug') {
      fetchEnvironment();
      fetchLogs();
    }
  }, [activeModal]);

  if (!activeModal) return null;

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!settings) return;
    setLoading(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settings),
      });
      setSettings(await res.json());
      setStatusMessage('تم حفظ الإعدادات وتحديث المسارات بنجاح ✓');
      fetchEnvironment();
    } finally {
      setLoading(false);
    }
  };

  const handleApplyDeltaUpdate = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/updates/apply', { method: 'POST' });
      const data = await res.json();
      setStatusMessage(data.output || 'تم تنفيذ التحديث');
    } finally {
      setLoading(false);
    }
  };

  const handleClearLogs = async () => {
    await fetch('/api/logs', { method: 'DELETE' });
    setLogs([]);
  };

  const buildBugReportText = () => {
    const toolLines = tools
      .map((t) => `- ${t.name}: ${t.installed ? `موجود (${t.version})` : 'مفقود'}`)
      .join('\n');
    const errorLogs = logs
      .filter((l) => l.level === 'error' || l.level === 'warn')
      .slice(0, 8)
      .map((l) => `[${l.timestamp}] [${l.category}] ${l.message}`)
      .join('\n');

    return `=== تقرير مشكلة — كودكت • CodeCut v1.0.0 ===
التاريخ: ${new Date().toISOString()}
الخطوة الحالية: ${activeProject ? `الخطوة ${activeProject.currentStep} (${activeProject.name})` : 'لوحة المشاريع'}
عدد المشاهد: ${activeProject?.scenes.length || 0}

--- حالة أدوات البيئة ---
${toolLines || 'لم يتم الفحص'}

--- آخر أخطاء وتحذيرات السجل ---
${errorLogs || 'لا توجد أخطاء مسجلة'}
`;
  };

  const copyBugReport = async () => {
    await navigator.clipboard.writeText(buildBugReportText());
    setCopiedBug(true);
    setTimeout(() => setCopiedBug(false), 2000);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/70 p-4 backdrop-blur-xs"
    >
      <div className="flex max-h-[88vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)]">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            {activeModal === 'settings' && 'الإعدادات وفحص بيئة التشغيل'}
            {activeModal === 'logs' && 'سجل التنفيذ والأوامر الحي'}
            {activeModal === 'updates' && 'نظام التحديثات الخفيفة عبر GitHub'}
            {activeModal === 'bug' && 'تقرير المشكلة التشخيصي'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="إغلاق النافذة"
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-5 space-y-5">
          {statusMessage && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--accent-soft)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)]">
              {statusMessage}
            </div>
          )}

          {/* SETTINGS & ENVIRONMENT CHECKER */}
          {activeModal === 'settings' && settings && (
            <form onSubmit={handleSaveSettings} className="space-y-6">
              {/* Server AI Status */}
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                <div className="flex items-center justify-between gap-3">
                  <div>
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      محرك Gemini AI والرؤية البصرية (Server-Side)
                    </h3>
                    <p className="mt-1 text-xs text-[var(--text-secondary)]">
                      يتم الاتصال بنماذج النصوص والبرمجة والرؤية عبر الخادم الآمن ({settings.activeTextModel} / {settings.activeVisionModel}).
                    </p>
                  </div>
                  <span
                    className={`rounded-md px-2.5 py-1 text-xs font-bold whitespace-nowrap ${
                      settings.geminiConfigured
                        ? 'bg-[var(--success-soft)] text-[var(--success)]'
                        : 'bg-[var(--warning-soft)] text-[var(--warning)]'
                    }`}
                  >
                    {settings.geminiConfigured ? 'متصل وجاهز ✓' : 'ينتظر GEMINI_API_KEY في .env'}
                  </span>
                </div>
              </div>

              {/* Theme Selector (accessible on mobile & desktop) */}
              <div>
                <h3 className="mb-2 text-sm font-bold text-[var(--text-primary)]">مظهر الواجهة (الثيم)</h3>
                <div className="grid grid-cols-3 gap-2">
                  {(
                    [
                      { id: 'midnight', label: 'ليل أزرق' },
                      { id: 'forest', label: 'غابة هادية' },
                      { id: 'daylight', label: 'نهار' },
                    ] as const
                  ).map((item) => (
                    <button
                      key={item.id}
                      type="button"
                      onClick={() => onThemeChange(item.id)}
                      className={`rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                        theme === item.id
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                      }`}
                    >
                      {item.label}
                    </button>
                  ))}
                </div>
              </div>

              {/* Environment Checker */}
              <div>
                <div className="mb-3 flex items-center justify-between">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    فحص أدوات الإنتاج المحلية (6 أدوات)
                  </h3>
                  <button
                    type="button"
                    onClick={fetchEnvironment}
                    className="flex items-center gap-1.5 text-xs font-semibold text-[var(--accent)] hover:underline"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                    <span>إعادة الفحص</span>
                  </button>
                </div>

                <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                  {tools.map((tool) => (
                    <div
                      key={tool.id}
                      className="flex flex-col gap-2 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                    >
                      <div className="min-w-0">
                        <div className="flex items-center gap-2">
                          {tool.installed ? (
                            <CheckCircle2 className="h-4 w-4 shrink-0 text-[var(--success)]" />
                          ) : (
                            <XCircle className="h-4 w-4 shrink-0 text-[var(--warning)]" />
                          )}
                          <span className="text-sm font-bold text-[var(--text-primary)]">
                            {tool.name}
                          </span>
                          <span
                            className={`text-xs font-semibold ${
                              tool.installed ? 'text-[var(--success)]' : 'text-[var(--warning)]'
                            }`}
                          >
                            {tool.installed ? 'موجود ✓' : 'مفقود ✗'}
                          </span>
                        </div>
                        <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                          {tool.description}
                        </p>
                      </div>

                      <div className="text-left shrink-0">
                        {tool.installed ? (
                          <code className="block max-w-[230px] truncate rounded bg-[var(--bg-elevated)] px-2 py-1 text-[11px] font-mono-tabular text-[var(--text-secondary)]">
                            {tool.version}
                          </code>
                        ) : (
                          <code className="block rounded bg-[var(--bg-elevated)] px-2 py-1 text-[11px] font-mono-tabular text-[var(--warning)]">
                            {tool.installCmd}
                          </code>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>

              {/* GitHub & Export Preferences */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    مستودع GitHub للتحديثات (owner/repo)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={settings.githubRepo}
                    onChange={(e) => setSettings({ ...settings, githubRepo: e.target.value })}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-sm font-mono-tabular text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    الفرع (Branch)
                  </label>
                  <input
                    type="text"
                    dir="ltr"
                    value={settings.githubBranch}
                    onChange={(e) => setSettings({ ...settings, githubBranch: e.target.value })}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-sm font-mono-tabular text-[var(--text-primary)]"
                  />
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    دقة التصدير الافتراضية (16:9 أفقي)
                  </label>
                  <select
                    value={settings.exportResolution}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        exportResolution: e.target.value as '1920x1080' | '1280x720',
                      })
                    }
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  >
                    <option value="1920x1080">1920x1080 (Full HD 16:9)</option>
                    <option value="1280x720">1280x720 (HD 16:9)</option>
                  </select>
                </div>
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    معدل الإطارات (FPS)
                  </label>
                  <select
                    value={settings.exportFps}
                    onChange={(e) =>
                      setSettings({
                        ...settings,
                        exportFps: Number(e.target.value) === 60 ? 60 : 30,
                      })
                    }
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--text-primary)]"
                  >
                    <option value={30}>30 إطار/ثانية</option>
                    <option value={60}>60 إطار/ثانية</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="submit"
                  className="rounded-lg bg-[var(--accent)] px-5 py-2 text-sm font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
                >
                  حفظ الإعدادات
                </button>
              </div>
            </form>
          )}

          {/* LOGS */}
          {activeModal === 'logs' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--text-secondary)] tabular-nums">
                  إجمالي السجلات: {logs.length}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={fetchLogs}
                    className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>تحديث</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleClearLogs}
                    className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>مسح السجل</span>
                  </button>
                </div>
              </div>

              {logs.length === 0 ? (
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-8 text-center text-sm text-[var(--text-muted)]">
                  لا توجد سجلات تنفيذ مسجلة بعد.
                </div>
              ) : (
                <div className="max-h-[420px] space-y-2 overflow-y-auto rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3">
                  {logs.map((log) => (
                    <div
                      key={log.id}
                      className="rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="font-bold text-[var(--text-primary)]">
                          [{log.category}] {log.message}
                        </span>
                        <span className="font-mono-tabular text-[11px] text-[var(--text-muted)] shrink-0">
                          {new Date(log.timestamp).toLocaleTimeString('ar-SA')}
                        </span>
                      </div>
                      {log.command && (
                        <code
                          dir="ltr"
                          className="mt-1 block truncate rounded bg-[var(--bg-canvas)] px-2 py-1 text-[11px] font-mono-tabular text-[var(--accent)]"
                        >
                          {log.command}
                        </code>
                      )}
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* DELTA UPDATES */}
          {activeModal === 'updates' && (
            <div className="space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                <div>
                  <div className="text-sm font-bold text-[var(--text-primary)]">
                    الإصدار المثبت: {updateInfo?.currentVersion || 'v1.0.0'}
                  </div>
                  <div className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    المستودع: <span dir="ltr">{updateInfo?.repo || settings?.githubRepo}</span> ({updateInfo?.branch || settings?.githubBranch})
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={checkUpdates}
                    disabled={loading}
                    className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3 py-2 text-xs font-semibold text-[var(--text-primary)]"
                  >
                    <RefreshCw className={`h-3.5 w-3.5 ${loading ? 'animate-spin' : ''}`} />
                    <span>فحص التحديثات</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyDeltaUpdate}
                    disabled={loading}
                    className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-bold text-[var(--accent-fg)]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>تطبيق الفروقات (Delta)</span>
                  </button>
                </div>
              </div>

              {updateInfo && (
                <>
                  <div>
                    <h3 className="mb-2 text-xs font-bold text-[var(--text-secondary)]">
                      الملفات المتغيرة ({updateInfo.changedFiles.length})
                    </h3>
                    {updateInfo.changedFiles.length === 0 ? (
                      <p className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-muted)]">
                        لا توجد ملفات متغيرة متاحة للسحب حالياً.
                      </p>
                    ) : (
                      <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                        {updateInfo.changedFiles.map((f) => (
                          <div key={f.path} className="flex items-center justify-between px-3 py-2 text-xs">
                            <code dir="ltr" className="font-mono-tabular text-[var(--text-primary)]">
                              {f.path}
                            </code>
                            <span className="font-mono-tabular text-[var(--text-secondary)]">
                              {f.sizeKb} KB · {f.status === 'added' ? 'جديد' : 'محدّث'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="mb-2 text-xs font-bold text-[var(--text-secondary)]">
                      سجل التغييرات الأخير
                    </h3>
                    <ul className="space-y-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-secondary)]">
                      {updateInfo.changelog.map((line, i) => (
                        <li key={i}>{line}</li>
                      ))}
                    </ul>
                  </div>
                </>
              )}
            </div>
          )}

          {/* BUG REPORTER */}
          {activeModal === 'bug' && (
            <div className="space-y-4">
              <div className="flex items-start gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                <AlertCircle className="mt-0.5 h-5 w-5 shrink-0 text-[var(--accent)]" />
                <div className="text-xs leading-relaxed text-[var(--text-secondary)]">
                  يجمع هذا القالب حالة أدوات البيئة، آخر الأخطاء المسجلة، وبيانات الخطوة الحالية تلقائياً لتنسخه وترسله مباشرة إلى Google AI Studio لإصلاحه في التحديث التالي.
                </div>
              </div>

              <textarea
                readOnly
                dir="rtl"
                rows={12}
                value={buildBugReportText()}
                className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3.5 text-xs font-mono-tabular text-[var(--text-primary)]"
              />

              <div className="flex justify-end">
                <button
                  type="button"
                  onClick={copyBugReport}
                  className="flex items-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-sm font-bold text-[var(--accent-fg)]"
                >
                  <Copy className="h-4 w-4" />
                  <span>{copiedBug ? 'تم نسخ التقرير ✓' : 'نسخ التقرير'}</span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
