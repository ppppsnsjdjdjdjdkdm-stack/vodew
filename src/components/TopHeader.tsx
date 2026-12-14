import {
  AlertCircle,
  Download,
  FileText,
  Film,
  Languages,
  Settings,
} from 'lucide-react';
import type { LanguageId, ThemeId } from '../types/studio';
import { getStrings } from '../utils/i18n';

interface TopHeaderProps {
  theme: ThemeId;
  onThemeChange: (theme: ThemeId) => void;
  language: LanguageId;
  onLanguageChange: (lang: LanguageId) => void;
  activeProjectName?: string;
  saveStatus?: 'saved' | 'saving';
  onBackToDashboard?: () => void;
  onOpenModal: (modal: 'updates' | 'bug' | 'logs' | 'settings') => void;
}

export function TopHeader({
  theme,
  onThemeChange,
  language,
  onLanguageChange,
  activeProjectName,
  saveStatus = 'saved',
  onBackToDashboard,
  onOpenModal,
}: TopHeaderProps) {
  const s = getStrings(language);
  const themes: Array<{ id: ThemeId; label: string }> = [
    { id: 'midnight', label: s.themes.midnight },
    { id: 'forest', label: s.themes.forest },
    { id: 'daylight', label: s.themes.daylight },
  ];

  return (
    <header className="sticky top-0 z-40 border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/95 backdrop-blur-sm">
      <div className="mx-auto flex max-w-[1440px] items-center justify-between gap-4 px-4 py-2.5 lg:px-6">
        {/* Start Zone: Brand + Version + Active Project */}
        <div className="flex min-w-0 items-center gap-2 sm:gap-3">
          <button
            type="button"
            onClick={onBackToDashboard}
            className="flex shrink-0 items-center gap-2 rounded-lg px-1 py-1 text-start transition-colors hover:bg-[var(--bg-elevated)] focus-visible:outline-2 focus-visible:outline-[var(--accent)]"
            aria-label={s.nav.backHome}
          >
            <span className="flex h-7 w-7 sm:h-8 sm:w-8 items-center justify-center rounded-lg bg-[var(--accent-soft)] text-[var(--accent)] border border-[var(--border-subtle)]">
              <Film className="h-4 w-4" />
            </span>
            <span className="text-sm sm:text-base font-bold tracking-tight text-[var(--text-primary)] whitespace-nowrap">
              {s.brand}
              {language === 'ar' && <span className="hidden sm:inline"> • CodeCut</span>}
            </span>
          </button>

          <span className="hidden sm:inline-block rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2 py-0.5 text-xs font-mono-tabular text-[var(--text-secondary)] whitespace-nowrap shrink-0">
            v1.0.0
          </span>

          {activeProjectName && (
            <div className="hidden md:flex items-center gap-2 text-xs whitespace-nowrap min-w-0">
              <span className="text-[var(--text-muted)]">/</span>
              <span className="truncate max-w-[180px] font-semibold text-[var(--text-primary)]">
                {activeProjectName}
              </span>
              <span className="text-[var(--success)] font-medium shrink-0">
                {saveStatus === 'saving' ? s.saving : s.saved}
              </span>
            </div>
          )}
        </div>

        {/* Center Zone: 3-Theme Switcher */}
        <div
          role="group"
          aria-label="Theme switcher"
          className="hidden md:flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-canvas)] p-1 shrink-0"
        >
          {themes.map((t) => {
            const active = theme === t.id;
            return (
              <button
                key={t.id}
                type="button"
                onClick={() => onThemeChange(t.id)}
                className={`rounded-md px-3 py-1 text-xs font-semibold transition-colors whitespace-nowrap shrink-0 ${
                  active
                    ? 'bg-[var(--accent)] text-[var(--accent-fg)]'
                    : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                }`}
              >
                {t.label}
              </button>
            );
          })}
        </div>

        {/* End Zone: Language + Utility Actions */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <button
            type="button"
            onClick={() => onLanguageChange(language === 'ar' ? 'en' : 'ar')}
            aria-label={language === 'ar' ? 'Switch to English' : 'التبديل إلى العربية'}
            className="flex items-center gap-1 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-bold text-[var(--accent)] transition-colors hover:border-[var(--accent)] whitespace-nowrap shrink-0"
          >
            <Languages className="h-3.5 w-3.5" />
            <span>{s.nav.langSwitch}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenModal('updates')}
            aria-label={s.nav.updates}
            className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 sm:px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] whitespace-nowrap shrink-0"
          >
            <Download className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
            <span className="hidden sm:inline">{s.nav.updates}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenModal('bug')}
            aria-label={s.nav.bug}
            className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 sm:px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] whitespace-nowrap shrink-0"
          >
            <AlertCircle className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
            <span className="hidden lg:inline">{s.nav.bug}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenModal('logs')}
            aria-label={s.nav.logs}
            className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 sm:px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] whitespace-nowrap shrink-0"
          >
            <FileText className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
            <span className="hidden sm:inline">{s.nav.logs}</span>
          </button>

          <button
            type="button"
            onClick={() => onOpenModal('settings')}
            className="flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 sm:px-3 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] whitespace-nowrap shrink-0"
          >
            <Settings className="h-3.5 w-3.5 text-[var(--text-secondary)]" />
            <span>{s.nav.settings}</span>
          </button>
        </div>
      </div>
    </header>
  );
}
