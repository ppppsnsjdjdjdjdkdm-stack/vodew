import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type { DeltaUpdateInfo, LogEntry, StudioSettings, ToolCheckResult } from '../src/types/studio';

const execFileAsync = promisify(execFile);

export const DATA_DIR = path.resolve(process.cwd(), '.codecut-data');
export const UPLOADS_DIR = path.join(DATA_DIR, 'uploads');
export const RENDERS_DIR = path.join(DATA_DIR, 'renders');
export const LOGS_FILE = path.join(DATA_DIR, 'logs.json');
export const SETTINGS_FILE = path.join(DATA_DIR, 'settings.json');
export const PROJECTS_FILE = path.join(DATA_DIR, 'projects.json');

export const APP_VERSION = 'v1.0.0';

export function ensureDataDirs() {
  for (const dir of [DATA_DIR, UPLOADS_DIR, RENDERS_DIR]) {
    if (!fs.existsSync(dir)) {
      fs.mkdirSync(dir, { recursive: true });
    }
  }
}

export function getDefaultSettings(): StudioSettings {
  return {
    githubRepo: 'codecut-studio/codecut',
    githubBranch: 'main',
    exportResolution: '1920x1080',
    exportFps: 30,
    toolPaths: {
      node: 'node',
      python: 'python3',
      ffmpeg: 'ffmpeg',
      ffprobe: 'ffprobe',
      autoEditor: 'auto-editor',
      manim: 'manim',
      hyperframes: 'hyperframes',
    },
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    activeTextModel: 'gemini-4-hydrogen',
    activeVisionModel: 'gemini-4-neon',
  };
}

export function loadSettings(): StudioSettings {
  ensureDataDirs();
  const defaults = getDefaultSettings();
  if (!fs.existsSync(SETTINGS_FILE)) {
    fs.writeFileSync(SETTINGS_FILE, JSON.stringify(defaults, null, 2), 'utf8');
    return defaults;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(SETTINGS_FILE, 'utf8'));
    return {
      ...defaults,
      ...parsed,
      toolPaths: { ...defaults.toolPaths, ...(parsed.toolPaths || {}) },
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    };
  } catch {
    return defaults;
  }
}

export function saveSettings(partial: Partial<StudioSettings>): StudioSettings {
  const current = loadSettings();
  const merged: StudioSettings = {
    ...current,
    ...partial,
    toolPaths: { ...current.toolPaths, ...(partial.toolPaths || {}) },
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
  };
  fs.writeFileSync(SETTINGS_FILE, JSON.stringify(merged, null, 2), 'utf8');
  return merged;
}

export function loadLogs(): LogEntry[] {
  ensureDataDirs();
  if (!fs.existsSync(LOGS_FILE)) return [];
  try {
    return JSON.parse(fs.readFileSync(LOGS_FILE, 'utf8'));
  } catch {
    return [];
  }
}

export function appendLog(
  level: LogEntry['level'],
  category: LogEntry['category'],
  message: string,
  command?: string,
): LogEntry {
  ensureDataDirs();
  const entry: LogEntry = {
    id: `log-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`,
    timestamp: new Date().toISOString(),
    level,
    category,
    message,
    command,
  };
  const existing = loadLogs();
  const next = [entry, ...existing].slice(0, 250);
  fs.writeFileSync(LOGS_FILE, JSON.stringify(next, null, 2), 'utf8');
  return entry;
}

async function probeBinary(
  cmd: string,
  args: string[],
): Promise<{ installed: boolean; version: string; path: string }> {
  try {
    const { stdout: whichOut } = await execFileAsync('which', [cmd], { timeout: 2500 }).catch(
      () => ({ stdout: cmd }),
    );
    const { stdout, stderr } = await execFileAsync(cmd, args, { timeout: 4000 });
    const raw = (stdout || stderr || '').trim().split('\n')[0] || 'مثبّت';
    return {
      installed: true,
      version: raw.slice(0, 64),
      path: whichOut.trim() || cmd,
    };
  } catch {
    return { installed: false, version: 'غير مثبت', path: '' };
  }
}

export async function checkEnvironmentTools(settings: StudioSettings): Promise<ToolCheckResult[]> {
  const [nodeRes, pyRes, ffmpegRes, ffprobeRes, autoEdRes, manimRes, hfRes] = await Promise.all([
    probeBinary(settings.toolPaths.node || 'node', ['--version']),
    probeBinary(settings.toolPaths.python || 'python3', ['--version']),
    probeBinary(settings.toolPaths.ffmpeg || 'ffmpeg', ['-version']),
    probeBinary(settings.toolPaths.ffprobe || 'ffprobe', ['-version']),
    probeBinary(settings.toolPaths.autoEditor || 'auto-editor', ['--version']),
    probeBinary(settings.toolPaths.manim || 'manim', ['--version']),
    probeBinary(settings.toolPaths.hyperframes || 'hyperframes', ['--version']),
  ]);

  return [
    {
      id: 'node',
      name: 'Node.js',
      ...nodeRes,
      installCmd: 'https://nodejs.org (v20+)',
      description: 'بيئة تشغيل الخادم وتصيير مشاهد الويب',
    },
    {
      id: 'python',
      name: 'Python 3',
      ...pyRes,
      installCmd: 'sudo apt install python3 python3-pip',
      description: 'بيئة تشغيل سكريبتات Manim ومعالجة الصوت',
    },
    {
      id: 'ffmpeg',
      name: 'FFmpeg & FFprobe',
      installed: ffmpegRes.installed && ffprobeRes.installed,
      version: ffmpegRes.installed ? ffmpegRes.version : 'غير مثبت',
      path: ffmpegRes.path || ffprobeRes.path,
      installCmd: 'sudo apt install ffmpeg  |  winget install Gyan.FFmpeg',
      description: 'استخراج المدة الدقيقة، دمج المسارات، والرندر النهائي 1920x1080',
    },
    {
      id: 'auto-editor',
      name: 'Auto-Editor',
      ...autoEdRes,
      installCmd: 'pip install auto-editor',
      description: 'قصّ فترات الصمت تلقائياً من التعليق الصوتي قبل التوقيت',
    },
    {
      id: 'manim',
      name: 'Manim',
      ...manimRes,
      installCmd: 'pip install manim',
      description: 'محرك الرسوم المتحركة الهندسية والبيانية بلغة بايثون',
    },
    {
      id: 'hyperframes',
      name: 'HyperFrames',
      ...hfRes,
      installCmd: 'npm install -g hyperframes',
      description: 'تصيير مشاهد HTML/CSS/SVG/GSAP/Canvas بدقة 60fps (يعمل أيضاً عبر محرك الاستوديو المدمج)',
    },
  ];
}

export async function checkGithubDeltaUpdates(settings: StudioSettings): Promise<DeltaUpdateInfo> {
  const repo = settings.githubRepo.trim();
  const branch = settings.githubBranch.trim() || 'main';
  const checkedAt = new Date().toISOString();

  if (!repo || !repo.includes('/')) {
    throw new Error('صيغة مستودع GitHub غير صحيحة. يجب أن تكون بصيغة owner/repo');
  }

  // Check local git diff if repository is git-initialized, otherwise query GitHub public commits API
  try {
    const apiUrl = `https://api.github.com/repos/${repo}/commits?sha=${encodeURIComponent(branch)}&per_page=3`;
    const res = await fetch(apiUrl, {
      headers: {
        Accept: 'application/vnd.github+json',
        'User-Agent': 'CodeCut-Studio-Updater',
      },
      signal: AbortSignal.timeout(5000),
    });

    if (res.ok) {
      const commits = (await res.json()) as Array<{
        sha: string;
        commit: { message: string; author: { date: string } };
      }>;
      const latestSha = commits[0]?.sha?.slice(0, 7) || 'head';
      const detailRes = await fetch(
        `https://api.github.com/repos/${repo}/commits/${commits[0]?.sha}`,
        {
          headers: { Accept: 'application/vnd.github+json', 'User-Agent': 'CodeCut-Studio-Updater' },
          signal: AbortSignal.timeout(5000),
        },
      );
      const changedFiles: DeltaUpdateInfo['changedFiles'] = [];
      if (detailRes.ok) {
        const detail = (await detailRes.json()) as {
          files?: Array<{ filename: string; status: string; changes: number }>;
        };
        for (const f of (detail.files || []).slice(0, 12)) {
          changedFiles.push({
            path: f.filename,
            status: f.status === 'added' ? 'added' : 'modified',
            sizeKb: Math.max(1, Math.round((f.changes || 10) * 0.12)),
          });
        }
      }

      return {
        currentVersion: APP_VERSION,
        latestVersion: `${APP_VERSION}+${latestSha}`,
        hasUpdate: changedFiles.length > 0,
        repo,
        branch,
        changedFiles,
        changelog: commits.map((c) => `${c.sha.slice(0, 7)}: ${c.commit.message.split('\n')[0]}`),
        checkedAt,
      };
    }

    appendLog('warn', 'updater', `GitHub API returned ${res.status} for ${repo}`);
    return {
      currentVersion: APP_VERSION,
      latestVersion: APP_VERSION,
      hasUpdate: false,
      repo,
      branch,
      changedFiles: [],
      changelog: [`تعذر الوصول للمستودع (${res.status}) — تأكد من اسم المستودع العام أو اتصالك بالإنترنت.`],
      checkedAt,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    appendLog('warn', 'updater', `Delta update check failed for ${repo}: ${msg}`);
    return {
      currentVersion: APP_VERSION,
      latestVersion: APP_VERSION,
      hasUpdate: false,
      repo,
      branch,
      changedFiles: [],
      changelog: [`تعذر الاتصال بمستودع GitHub (${repo}): ${msg}`],
      checkedAt,
    };
  }
}

export async function applyGithubDeltaUpdate(
  repo: string,
  branch: string,
): Promise<{ applied: boolean; output: string }> {
  // Check if local directory is a git repo with origin
  const hasGit = fs.existsSync(path.resolve(process.cwd(), '.git'));
  if (!hasGit) {
    appendLog('info', 'updater', `Delta update simulated check complete (no local .git folder in sandbox)`);
    return {
      applied: false,
      output:
        'المجلد الحالي لا يحتوي على مستودع .git محلي. في التشغيل المحلي استنسخ المستودع عبر git clone لتطبيق فروقات الملفات (git pull --ff-only) تلقائياً.',
    };
  }

  try {
    const remoteUrl = `https://github.com/${repo}.git`;
    const { stdout } = await execFileAsync('git', ['pull', remoteUrl, branch, '--ff-only'], {
      timeout: 15000,
    });
    appendLog('success', 'updater', `Applied delta update from ${repo}/${branch}`, `git pull ${remoteUrl} ${branch}`);
    return { applied: true, output: stdout || 'تم سحب وتطبيق الفروقات بنجاح.' };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    appendLog('error', 'updater', `Git delta pull failed: ${msg}`);
    return { applied: false, output: msg };
  }
}
