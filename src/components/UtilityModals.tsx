import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Copy,
  Download,
  Globe,
  Link2,
  PlugZap,
  RefreshCw,
  Save,
  SearchCheck,
  Trash2,
  Wrench,
  X,
  XCircle,
} from 'lucide-react';
import type {
  DeltaUpdateInfo,
  LanguageId,
  LogEntry,
  ProjectData,
  StudioSettings,
  ThemeId,
  ToolCheckResult,
} from '../types/studio';
import { getStrings } from '../utils/i18n';

interface UtilityModalsProps {
  activeModal: 'updates' | 'bug' | 'logs' | 'settings' | null;
  onClose: () => void;
  activeProject?: ProjectData;
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
  language: LanguageId;
  onLanguageChange: (lang: LanguageId) => void;
}

interface ConnectionTestResult {
  ok: boolean;
  provider: string;
  latencyMs: number;
  message: string;
  models?: string[];
}

export function UtilityModals({
  activeModal,
  onClose,
  activeProject,
  theme,
  onThemeChange,
  language,
  onLanguageChange,
}: UtilityModalsProps) {
  const s = getStrings(language);
  const isAr = language === 'ar';

  const [settings, setSettings] = useState<StudioSettings | null>(null);
  const [tools, setTools] = useState<ToolCheckResult[]>([]);
  const [logs, setLogs] = useState<LogEntry[]>([]);
  const [updateInfo, setUpdateInfo] = useState<DeltaUpdateInfo | null>(null);
  const [loading, setLoading] = useState(false);
  const [scanningTools, setScanningTools] = useState(false);
  const [installingToolId, setInstallingToolId] = useState<string | null>(null);
  const [testingConn, setTestingConn] = useState(false);
  const [connResult, setConnResult] = useState<ConnectionTestResult | null>(null);
  const [statusMessage, setStatusMessage] = useState('');
  const [copiedBug, setCopiedBug] = useState(false);
  const [copiedCmdId, setCopiedCmdId] = useState<string | null>(null);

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
      if (!res.ok) throw new Error(data.error || 'Update check failed');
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
    setConnResult(null);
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

  const persistSettings = async (override?: Partial<StudioSettings>) => {
    if (!settings) return;
    const effectiveUrl = (override?.openaiBaseUrl ?? settings.openaiBaseUrl).trim();
    const payload: StudioSettings = {
      ...settings,
      ...override,
      aiProvider: effectiveUrl ? 'openai_compatible' : 'gemini',
      language,
    };
    setLoading(true);
    try {
      const res = await fetch('/api/settings', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(payload),
      });
      const saved = (await res.json()) as StudioSettings;
      setSettings(saved);
      setStatusMessage(
        isAr
          ? 'تم حفظ الرابط والإعدادات نهائياً وتحديث الربط ✓'
          : 'URL & settings saved permanently ✓',
      );
      return saved;
    } finally {
      setLoading(false);
    }
  };

  const handleSaveSettings = async (e: React.FormEvent) => {
    e.preventDefault();
    await persistSettings();
    await fetchEnvironment();
  };

  const handleTestConnection = async () => {
    if (!settings) return;
    const effectiveUrl = settings.openaiBaseUrl.trim();
    const effectiveProvider = effectiveUrl ? 'openai_compatible' : 'gemini';
    setTestingConn(true);
    setConnResult(null);
    try {
      const res = await fetch('/api/ai/test-connection', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          aiProvider: effectiveProvider,
          openaiBaseUrl: effectiveUrl,
          openaiModel: settings.openaiModel,
        }),
      });
      const data = (await res.json()) as ConnectionTestResult;
      setConnResult(data);
    } catch (err) {
      setConnResult({
        ok: false,
        provider: effectiveProvider,
        latencyMs: 0,
        message: err instanceof Error ? err.message : String(err),
      });
    } finally {
      setTestingConn(false);
    }
  };

  const handleScanAndBindTools = async () => {
    setScanningTools(true);
    setStatusMessage('');
    try {
      const res = await fetch('/api/environment/scan', { method: 'POST' });
      const data = await res.json();
      if (data.tools) setTools(data.tools);
      if (data.settings) setSettings(data.settings);
      const installedCount = Array.isArray(data.tools)
        ? data.tools.filter((t: ToolCheckResult) => t.installed).length
        : 0;
      setStatusMessage(
        isAr
          ? `تم فحص الجهاز وربط أعلى الإصدارات المتاحة بشكل دائم (${installedCount}/${tools.length || 6} متوفرة) ✓`
          : `System scanned and latest tool versions bound permanently (${installedCount}/${tools.length || 6} available) ✓`,
      );
    } finally {
      setScanningTools(false);
    }
  };

  const handleInstallTool = async (toolId: string) => {
    setInstallingToolId(toolId);
    setStatusMessage('');
    try {
      const res = await fetch('/api/environment/install', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ toolId }),
      });
      const data = await res.json();
      if (data.tools) setTools(data.tools);
      if (data.settings) setSettings(data.settings);
      setStatusMessage(
        data.ok
          ? isAr
            ? `تم تثبيت وربط الأداة (${toolId}) بنجاح ✓`
            : `Installed & permanently bound (${toolId}) ✓`
          : data.output || (isAr ? 'تعذر التثبيت التلقائي' : 'Auto-install failed'),
      );
    } finally {
      setInstallingToolId(null);
    }
  };

  const handleCopyInstallCmd = async (tool: ToolCheckResult) => {
    await navigator.clipboard.writeText(tool.installCmd);
    setCopiedCmdId(tool.id);
    setTimeout(() => setCopiedCmdId(null), 1800);
  };

  const handleApplyDeltaUpdate = async () => {
    setLoading(true);
    try {
      const res = await fetch('/api/updates/apply', { method: 'POST' });
      const data = await res.json();
      setStatusMessage(data.output || (isAr ? 'تم تنفيذ التحديث' : 'Update executed'));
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
      .map(
        (t) =>
          `- ${t.name}: ${t.installed ? `${t.version} (${t.path || 'PATH'})` : isAr ? 'مفقود' : 'Missing'}`,
      )
      .join('\n');
    const errorLogs = logs
      .filter((l) => l.level === 'error' || l.level === 'warn')
      .slice(0, 8)
      .map((l) => `[${l.timestamp}] [${l.category}] ${l.message}`)
      .join('\n');

    return `=== CodeCut Studio v1.0.0 Diagnostic Report ===
Date: ${new Date().toISOString()}
Language: ${language}
Active Step: ${activeProject ? `Step ${activeProject.currentStep} (${activeProject.name})` : 'Dashboard'}
Scenes: ${activeProject?.scenes.length || 0}

--- Bound Local Tools ---
${toolLines || 'Not scanned'}

--- Recent Errors & Warnings ---
${errorLogs || 'None'}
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
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 p-4"
    >
      <div className="flex max-h-[90vh] w-full max-w-3xl flex-col overflow-hidden rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)]">
        {/* Modal Header */}
        <div className="flex items-center justify-between border-b border-[var(--border-subtle)] px-5 py-4">
          <h2 className="text-lg font-bold text-[var(--text-primary)]">
            {activeModal === 'settings' && s.modals.settingsTitle}
            {activeModal === 'logs' && s.modals.logsTitle}
            {activeModal === 'updates' && s.modals.updatesTitle}
            {activeModal === 'bug' && s.modals.bugTitle}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label={isAr ? 'إغلاق النافذة' : 'Close dialog'}
            className="rounded-lg p-1.5 text-[var(--text-secondary)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 space-y-5 overflow-y-auto p-5">
          {statusMessage && (
            <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--accent-soft)] px-4 py-2.5 text-xs font-semibold text-[var(--text-primary)]">
              {statusMessage}
            </div>
          )}

          {/* SETTINGS, API BASE URL & TOOLS SCANNER */}
          {activeModal === 'settings' && settings && (
            <form onSubmit={handleSaveSettings} className="space-y-6">
              {/* 1. Language & Theme */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <h3 className="mb-2 flex items-center gap-1.5 text-sm font-bold text-[var(--text-primary)]">
                    <Globe className="h-4 w-4 text-[var(--accent)]" />
                    <span>{s.modals.languageSectionTitle}</span>
                  </h3>
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      type="button"
                      onClick={() => onLanguageChange('ar')}
                      className={`rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                        language === 'ar'
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                      }`}
                    >
                      العربية (RTL)
                    </button>
                    <button
                      type="button"
                      onClick={() => onLanguageChange('en')}
                      className={`rounded-lg border px-3 py-2 text-xs font-bold transition-colors ${
                        language === 'en'
                          ? 'border-[var(--accent)] bg-[var(--accent-soft)] text-[var(--text-primary)]'
                          : 'border-[var(--border-subtle)] bg-[var(--bg-canvas)] text-[var(--text-secondary)]'
                      }`}
                    >
                      English (LTR)
                    </button>
                  </div>
                </div>

                <div>
                  <h3 className="mb-2 text-sm font-bold text-[var(--text-primary)]">
                    {s.modals.themeSectionTitle}
                  </h3>
                  <div className="grid grid-cols-3 gap-2">
                    {(
                      [
                        { id: 'midnight', label: s.themes.midnight },
                        { id: 'forest', label: s.themes.forest },
                        { id: 'daylight', label: s.themes.daylight },
                      ] as const
                    ).map((item) => (
                      <button
                        key={item.id}
                        type="button"
                        onClick={() => onThemeChange(item.id)}
                        className={`rounded-lg border px-2 py-2 text-xs font-bold transition-colors ${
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
              </div>

              {/* 2. API & OpenAI Base URL Binding */}
              <div className="space-y-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-4">
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Link2 className="h-4 w-4 text-[var(--accent)]" />
                    <h3 className="text-sm font-bold text-[var(--text-primary)]">
                      {s.modals.aiSectionTitle}
                    </h3>
                  </div>

                  {/* Read-only server .env status badges (never UI inputs for secrets) */}
                  <div className="flex flex-wrap items-center gap-2 text-[11px]">
                    <span className="text-[var(--text-secondary)]">{s.modals.envKeyStatusLabel}</span>
                    <span
                      dir="ltr"
                      className={`rounded px-2 py-0.5 font-mono-tabular font-bold ${
                        settings.geminiConfigured
                          ? 'bg-[var(--success-soft)] text-[var(--success)]'
                          : 'bg-[var(--warning-soft)] text-[var(--warning)]'
                      }`}
                    >
                      GEMINI_API_KEY: {settings.geminiConfigured ? '✓' : '✗'}
                    </span>
                    <span
                      dir="ltr"
                      className={`rounded px-2 py-0.5 font-mono-tabular font-bold ${
                        settings.openaiKeyConfigured
                          ? 'bg-[var(--success-soft)] text-[var(--success)]'
                          : 'bg-[var(--bg-surface)] text-[var(--text-muted)]'
                      }`}
                    >
                      OPENAI_API_KEY: {settings.openaiKeyConfigured ? '✓' : '.env'}
                    </span>
                  </div>
                </div>

                {/* Single OpenAI Base URL field (no extra model/key inputs mixed in) */}
                <div>
                  <label
                    htmlFor="openai-base-url"
                    className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]"
                  >
                    {s.modals.openaiBaseUrlLabel}
                  </label>
                  <input
                    id="openai-base-url"
                    type="url"
                    dir="ltr"
                    placeholder="http://localhost:11434/v1"
                    value={settings.openaiBaseUrl}
                    onChange={(e) => setSettings({ ...settings, openaiBaseUrl: e.target.value })}
                    className="w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-input)] px-3 py-2 text-sm font-mono-tabular text-[var(--text-primary)] focus:border-[var(--accent)] focus:outline-none"
                  />
                </div>

                {/* Test Connection + Save Permanently stacked cleanly */}
                <div className="flex flex-col gap-2 pt-1">
                  <button
                    type="button"
                    onClick={handleTestConnection}
                    disabled={testingConn}
                    className="flex w-full items-center justify-center gap-2 rounded-lg border border-[var(--accent)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-bold text-[var(--accent)] transition-colors hover:bg-[var(--accent-soft)] disabled:opacity-60"
                  >
                    <PlugZap className={`h-4 w-4 ${testingConn ? 'animate-pulse' : ''}`} />
                    <span>{testingConn ? s.modals.testingConnection : s.modals.testConnection}</span>
                  </button>

                  <button
                    type="button"
                    onClick={() => persistSettings()}
                    disabled={loading}
                    className="flex w-full items-center justify-center gap-2 rounded-lg bg-[var(--accent)] px-4 py-2 text-xs font-bold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
                  >
                    <Save className="h-4 w-4" />
                    <span>{s.modals.saveUrlAndSettings}</span>
                  </button>
                </div>

                {connResult && (
                  <div
                    className={`rounded-lg border px-3 py-2 text-xs ${
                      connResult.ok
                        ? 'border-[var(--success)]/40 bg-[var(--success-soft)] text-[var(--success)]'
                        : 'border-[var(--warning)]/40 bg-[var(--warning-soft)] text-[var(--warning)]'
                    }`}
                  >
                    <div className="font-bold">{connResult.message}</div>
                    {connResult.models && connResult.models.length > 0 && (
                      <div className="mt-1 font-mono-tabular text-[11px] opacity-90" dir="ltr">
                        Models: {connResult.models.join(', ')}
                      </div>
                    )}
                  </div>
                )}

                <p className="text-[11px] text-[var(--text-muted)]">
                  {isAr
                    ? 'للمزودين الذين يتطلبون مفتاح مصادقة، يُقرأ GEMINI_API_KEY أو OPENAI_API_KEY بأمان من ملف .env على الخادم فقط.'
                    : 'For authenticated endpoints, GEMINI_API_KEY and OPENAI_API_KEY are read securely from server-side .env.'}
                </p>
              </div>

              {/* 3. Local Tools Scanner, Highest Version Permanent Binding & Missing Auto-Install */}
              <div>
                <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
                  <h3 className="text-sm font-bold text-[var(--text-primary)]">
                    {s.modals.toolsSectionTitle}
                  </h3>
                  <button
                    type="button"
                    onClick={handleScanAndBindTools}
                    disabled={scanningTools}
                    className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3.5 py-2 text-xs font-bold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60"
                  >
                    <SearchCheck className={`h-4 w-4 ${scanningTools ? 'animate-spin' : ''}`} />
                    <span>{scanningTools ? s.modals.scanningBtn : s.modals.scanAndBindBtn}</span>
                  </button>
                </div>

                <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                  {tools.map((tool) => {
                    const isInstalling = installingToolId === tool.id;
                    return (
                      <div
                        key={tool.id}
                        className="flex flex-col gap-3 px-4 py-3 sm:flex-row sm:items-center sm:justify-between"
                      >
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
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
                              {tool.installed ? s.modals.installedBound : s.modals.missingLabel}
                            </span>
                            {tool.installed && tool.candidateCount > 1 && (
                              <span className="rounded bg-[var(--accent-soft)] px-1.5 py-0.5 text-[10px] font-bold text-[var(--accent)]">
                                {isAr
                                  ? `الأحدث من أصل ${tool.candidateCount} إصدارات`
                                  : `Highest of ${tool.candidateCount} versions`}
                              </span>
                            )}
                          </div>

                          <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                            {tool.description}
                          </p>

                          {tool.installed ? (
                            <div className="mt-1 flex flex-wrap items-center gap-1.5 text-[11px] font-mono-tabular text-[var(--text-muted)]">
                              <span dir="ltr">{tool.version}</span>
                              {tool.path && (
                                <>
                                  <span>·</span>
                                  <span>{s.modals.boundPathLabel}</span>
                                  <span dir="ltr" className="truncate max-w-[320px]">
                                    {tool.path}
                                  </span>
                                </>
                              )}
                            </div>
                          ) : (
                            <div className="mt-1.5 flex flex-wrap items-center gap-2">
                              <span className="text-[11px] font-semibold text-[var(--warning)]">
                                {isAr
                                  ? 'غير مثبتة على الجهاز — ثبّت عبر:'
                                  : 'Missing on system — install via:'}
                              </span>
                              <code
                                dir="ltr"
                                className="rounded bg-[var(--bg-elevated)] px-2 py-0.5 text-[11px] font-mono-tabular text-[var(--warning)]"
                              >
                                {tool.installCmd}
                              </code>
                            </div>
                          )}
                        </div>

                        <div className="flex items-center gap-2 shrink-0">
                          {tool.installed ? (
                            <span
                              className={`rounded-md border px-2.5 py-1 text-[11px] font-bold ${
                                tool.boundPermanently
                                  ? 'border-[var(--success)]/40 bg-[var(--success-soft)] text-[var(--success)]'
                                  : 'border-[var(--border-subtle)] bg-[var(--bg-elevated)] text-[var(--text-secondary)]'
                              }`}
                            >
                              {tool.boundPermanently
                                ? isAr
                                  ? 'ربط دائم ✓'
                                  : 'Bound ✓'
                                : isAr
                                  ? 'متاح'
                                  : 'Ready'}
                            </span>
                          ) : tool.canAutoInstall ? (
                            <button
                              type="button"
                              onClick={() => handleInstallTool(tool.id)}
                              disabled={Boolean(installingToolId)}
                              className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-1.5 text-xs font-bold text-[var(--accent-fg)] transition-colors hover:bg-[var(--accent-hover)] disabled:opacity-60 whitespace-nowrap"
                            >
                              <Wrench className={`h-3.5 w-3.5 ${isInstalling ? 'animate-spin' : ''}`} />
                              <span>{isInstalling ? s.modals.installingBtn : s.modals.installAndBind}</span>
                            </button>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleCopyInstallCmd(tool)}
                              className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-semibold text-[var(--text-primary)] hover:border-[var(--accent)] whitespace-nowrap"
                            >
                              <Copy className="h-3.5 w-3.5" />
                              <span>
                                {copiedCmdId === tool.id
                                  ? isAr
                                    ? 'تم النسخ ✓'
                                    : 'Copied ✓'
                                  : isAr
                                    ? 'نسخ الأمر'
                                    : 'Copy Cmd'}
                              </span>
                            </button>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* 4. GitHub & Export Preferences */}
              <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
                <div>
                  <label className="mb-1.5 block text-xs font-semibold text-[var(--text-secondary)]">
                    {s.modals.githubRepoLabel}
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
                    {s.modals.githubBranchLabel}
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
                    {s.modals.exportResLabel}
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
                    {s.modals.exportFpsLabel}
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
                    <option value={30}>30 FPS</option>
                    <option value={60}>60 FPS</option>
                  </select>
                </div>
              </div>

              <div className="flex justify-end gap-3 pt-2">
                <button
                  type="submit"
                  className="rounded-lg bg-[var(--accent)] px-5 py-2 text-sm font-bold text-[var(--accent-fg)] hover:bg-[var(--accent-hover)]"
                >
                  {s.modals.saveUrlAndSettings}
                </button>
              </div>
            </form>
          )}

          {/* LOGS */}
          {activeModal === 'logs' && (
            <div className="space-y-3">
              <div className="flex items-center justify-between">
                <span className="text-xs text-[var(--text-secondary)] tabular-nums">
                  {isAr ? `إجمالي السجلات: ${logs.length}` : `Total entries: ${logs.length}`}
                </span>
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={fetchLogs}
                    className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--text-primary)]"
                  >
                    <RefreshCw className="h-3.5 w-3.5" />
                    <span>{isAr ? 'تحديث' : 'Refresh'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleClearLogs}
                    className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3 py-1.5 text-xs font-medium text-[var(--danger)]"
                  >
                    <Trash2 className="h-3.5 w-3.5" />
                    <span>{isAr ? 'مسح السجل' : 'Clear Logs'}</span>
                  </button>
                </div>
              </div>

              {logs.length === 0 ? (
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-8 text-center text-sm text-[var(--text-muted)]">
                  {isAr ? 'لا توجد سجلات تنفيذ مسجلة بعد.' : 'No execution logs recorded yet.'}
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
                        <span className="shrink-0 font-mono-tabular text-[11px] text-[var(--text-muted)]">
                          {new Date(log.timestamp).toLocaleTimeString(isAr ? 'ar-SA' : 'en-US')}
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
                    {isAr ? 'الإصدار المثبت:' : 'Installed Version:'}{' '}
                    {updateInfo?.currentVersion || 'v1.0.0'}
                  </div>
                  <div className="mt-0.5 text-xs text-[var(--text-secondary)]">
                    {isAr ? 'المستودع:' : 'Repository:'}{' '}
                    <span dir="ltr">{updateInfo?.repo || settings?.githubRepo}</span> (
                    {updateInfo?.branch || settings?.githubBranch})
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
                    <span>{isAr ? 'فحص التحديثات' : 'Check Updates'}</span>
                  </button>
                  <button
                    type="button"
                    onClick={handleApplyDeltaUpdate}
                    disabled={loading}
                    className="flex items-center gap-1.5 rounded-lg bg-[var(--accent)] px-3 py-2 text-xs font-bold text-[var(--accent-fg)]"
                  >
                    <Download className="h-3.5 w-3.5" />
                    <span>{isAr ? 'تطبيق الفروقات (Delta)' : 'Apply Delta Update'}</span>
                  </button>
                </div>
              </div>

              {updateInfo && (
                <>
                  <div>
                    <h3 className="mb-2 text-xs font-bold text-[var(--text-secondary)]">
                      {isAr
                        ? `الملفات المتغيرة (${updateInfo.changedFiles.length})`
                        : `Changed Files (${updateInfo.changedFiles.length})`}
                    </h3>
                    {updateInfo.changedFiles.length === 0 ? (
                      <p className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-3 text-xs text-[var(--text-muted)]">
                        {isAr
                          ? 'لا توجد ملفات متغيرة متاحة للسحب حالياً.'
                          : 'No changed files available to pull right now.'}
                      </p>
                    ) : (
                      <div className="divide-y divide-[var(--border-subtle)] rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)]">
                        {updateInfo.changedFiles.map((f) => (
                          <div
                            key={f.path}
                            className="flex items-center justify-between px-3 py-2 text-xs"
                          >
                            <code dir="ltr" className="font-mono-tabular text-[var(--text-primary)]">
                              {f.path}
                            </code>
                            <span className="font-mono-tabular text-[var(--text-secondary)]">
                              {f.sizeKb} KB ·{' '}
                              {f.status === 'added'
                                ? isAr
                                  ? 'جديد'
                                  : 'added'
                                : isAr
                                  ? 'محدّث'
                                  : 'modified'}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  <div>
                    <h3 className="mb-2 text-xs font-bold text-[var(--text-secondary)]">
                      {isAr ? 'سجل التغييرات الأخير' : 'Recent Changelog'}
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
                  {isAr
                    ? 'يجمع هذا القالب حالة أدوات البيئة، آخر الأخطاء المسجلة، وبيانات الخطوة الحالية تلقائياً لتنسخه وترسله للمراجعة.'
                    : 'Automatically bundles your local tool bindings, recent errors, and current pipeline step for easy copying.'}
                </div>
              </div>

              <textarea
                readOnly
                dir="ltr"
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
                  <span>
                    {copiedBug
                      ? isAr
                        ? 'تم نسخ التقرير ✓'
                        : 'Copied ✓'
                      : isAr
                        ? 'نسخ التقرير'
                        : 'Copy Report'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
