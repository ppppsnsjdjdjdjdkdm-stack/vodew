import { execFile } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { promisify } from 'node:util';
import type { DeltaUpdateInfo, LogEntry, StudioSettings, ToolCheckResult } from '../src/types/studio';
import { pickHighestVersionCandidate } from '../src/utils/versionCompare';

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
    language: 'ar',
    aiProvider: 'gemini',
    openaiBaseUrl: process.env.OPENAI_BASE_URL || 'http://localhost:11434/v1',
    openaiModel: 'gpt-4o-mini',
    openaiKeyConfigured: Boolean(process.env.OPENAI_API_KEY),
    githubRepo: 'codecut-studio/codecut',
    githubBranch: 'main',
    exportResolution: '1920x1080',
    exportFps: 30,
    toolPaths: {
      node: 'node',
      python: process.platform === 'win32' ? 'python' : 'python3',
      ffmpeg: 'ffmpeg',
      ffprobe: 'ffprobe',
      autoEditor: 'auto-editor',
      manim: 'manim',
      hyperframes: 'hyperframes',
    },
    boundToolVersions: {},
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
      boundToolVersions: { ...defaults.boundToolVersions, ...(parsed.boundToolVersions || {}) },
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      openaiKeyConfigured: Boolean(process.env.OPENAI_API_KEY),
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
    boundToolVersions: { ...current.boundToolVersions, ...(partial.boundToolVersions || {}) },
    geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
    openaiKeyConfigured: Boolean(process.env.OPENAI_API_KEY),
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

async function discoverBinaryCandidates(
  preferredCmd: string,
  names: string[],
  extraDirs: string[] = [],
): Promise<string[]> {
  const found = new Set<string>();
  if (preferredCmd) found.add(preferredCmd);

  const locator = process.platform === 'win32' ? 'where' : 'which';
  const locatorArgs = process.platform === 'win32' ? [] : ['-a'];

  for (const name of names) {
    try {
      const { stdout } = await execFileAsync(locator, [...locatorArgs, name], { timeout: 2000 });
      stdout
        .split(/\r?\n/)
        .map((l) => l.trim())
        .filter(Boolean)
        .forEach((p) => found.add(p));
    } catch {
      // ignore missing name
    }
  }

  for (const dir of extraDirs) {
    if (!dir || !fs.existsSync(dir)) continue;
    for (const name of names) {
      const candidate = path.join(dir, name);
      if (fs.existsSync(candidate)) found.add(candidate);
      if (process.platform === 'win32') {
        const exe = path.join(dir, `${name}.exe`);
        const cmd = path.join(dir, `${name}.cmd`);
        if (fs.existsSync(exe)) found.add(exe);
        if (fs.existsSync(cmd)) found.add(cmd);
      }
    }
  }

  return Array.from(found);
}

async function probeCandidate(
  cmd: string,
  args: string[],
): Promise<{ path: string; version: string } | null> {
  try {
    const { stdout, stderr } = await execFileAsync(cmd, args, { timeout: 3500 });
    const raw = (stdout || stderr || '').trim().split(/\r?\n/)[0] || '';
    if (!raw) return null;
    return { path: cmd, version: raw.slice(0, 64) };
  } catch {
    return null;
  }
}

function getSystemExtraDirs(): string[] {
  const home = os.homedir();
  const dirs = [
    path.join(process.cwd(), 'node_modules', '.bin'),
    path.join(home, '.local', 'bin'),
    '/usr/local/bin',
    '/usr/bin',
  ];
  if (process.platform === 'win32') {
    const localAppData = process.env.LOCALAPPDATA || '';
    const appData = process.env.APPDATA || '';
    dirs.push(
      'C:\\Program Files\\nodejs',
      'C:\\ffmpeg\\bin',
      path.join(appData, 'npm'),
      path.join(localAppData, 'Programs', 'Python', 'Python313'),
      path.join(localAppData, 'Programs', 'Python', 'Python312'),
      path.join(localAppData, 'Programs', 'Python', 'Python311'),
      path.join(localAppData, 'Programs', 'Python', 'Python312', 'Scripts'),
      path.join(localAppData, 'Programs', 'Python', 'Python311', 'Scripts'),
    );
  }
  return dirs;
}

async function scanSingleTool(
  preferred: string,
  names: string[],
  versionArgs: string[],
  extraDirs: string[],
): Promise<{
  installed: boolean;
  path: string;
  version: string;
  candidateCount: number;
}> {
  const candidates = await discoverBinaryCandidates(preferred, names, extraDirs);
  const probed = await Promise.all(candidates.map((c) => probeCandidate(c, versionArgs)));
  const valid = probed.filter((x): x is { path: string; version: string } => Boolean(x));

  if (valid.length === 0) {
    return { installed: false, path: '', version: 'غير مثبت', candidateCount: 0 };
  }

  const best = pickHighestVersionCandidate(valid) || valid[0];
  return {
    installed: true,
    path: best.path,
    version: best.version,
    candidateCount: valid.length,
  };
}

export async function checkEnvironmentTools(settings: StudioSettings): Promise<ToolCheckResult[]> {
  const extraDirs = getSystemExtraDirs();
  const [nodeRes, pyRes, ffmpegRes, ffprobeRes, autoEdRes, manimRes, hfRes] = await Promise.all([
    scanSingleTool(settings.toolPaths.node, ['node'], ['--version'], extraDirs),
    scanSingleTool(
      settings.toolPaths.python,
      ['python3', 'python3.13', 'python3.12', 'python3.11', 'python'],
      ['--version'],
      extraDirs,
    ),
    scanSingleTool(settings.toolPaths.ffmpeg, ['ffmpeg'], ['-version'], extraDirs),
    scanSingleTool(settings.toolPaths.ffprobe, ['ffprobe'], ['-version'], extraDirs),
    scanSingleTool(settings.toolPaths.autoEditor, ['auto-editor'], ['--version'], extraDirs),
    scanSingleTool(settings.toolPaths.manim, ['manim'], ['--version'], extraDirs),
    scanSingleTool(settings.toolPaths.hyperframes, ['hyperframes'], ['--version'], extraDirs),
  ]);

  return [
    {
      id: 'node',
      name: 'Node.js',
      installed: nodeRes.installed,
      boundPermanently: Boolean(settings.boundToolVersions.node && nodeRes.installed),
      candidateCount: nodeRes.candidateCount,
      canAutoInstall: false,
      version: nodeRes.version,
      path: nodeRes.path,
      installCmd: 'https://nodejs.org (v20+)',
      description: 'بيئة تشغيل الخادم وتصيير مشاهد الويب',
    },
    {
      id: 'python',
      name: 'Python 3',
      installed: pyRes.installed,
      boundPermanently: Boolean(settings.boundToolVersions.python && pyRes.installed),
      candidateCount: pyRes.candidateCount,
      canAutoInstall: false,
      version: pyRes.version,
      path: pyRes.path,
      installCmd: process.platform === 'win32' ? 'winget install Python.Python.3.12' : 'sudo apt install python3 python3-pip',
      description: 'بيئة تشغيل سكريبتات Manim ومعالجة الصوت',
    },
    {
      id: 'ffmpeg',
      name: 'FFmpeg & FFprobe',
      installed: ffmpegRes.installed && ffprobeRes.installed,
      boundPermanently: Boolean(settings.boundToolVersions.ffmpeg && ffmpegRes.installed),
      candidateCount: ffmpegRes.candidateCount,
      canAutoInstall: process.platform === 'win32',
      version: ffmpegRes.installed ? ffmpegRes.version : 'غير مثبت',
      path: ffmpegRes.path || ffprobeRes.path,
      installCmd: process.platform === 'win32' ? 'winget install Gyan.FFmpeg' : 'sudo apt install ffmpeg',
      description: 'استخراج المدة الدقيقة، دمج المسارات، والرندر النهائي 1920x1080',
    },
    {
      id: 'auto-editor',
      name: 'Auto-Editor',
      installed: autoEdRes.installed,
      boundPermanently: Boolean(settings.boundToolVersions.autoEditor && autoEdRes.installed),
      candidateCount: autoEdRes.candidateCount,
      canAutoInstall: true,
      version: autoEdRes.version,
      path: autoEdRes.path,
      installCmd: 'pip install auto-editor',
      description: 'قصّ فترات الصمت تلقائياً من التعليق الصوتي قبل التوقيت',
    },
    {
      id: 'manim',
      name: 'Manim',
      installed: manimRes.installed,
      boundPermanently: Boolean(settings.boundToolVersions.manim && manimRes.installed),
      candidateCount: manimRes.candidateCount,
      canAutoInstall: true,
      version: manimRes.version,
      path: manimRes.path,
      installCmd: 'pip install manim',
      description: 'محرك الرسوم المتحركة الهندسية والبيانية بلغة بايثون',
    },
    {
      id: 'hyperframes',
      name: 'HyperFrames',
      installed: hfRes.installed,
      boundPermanently: Boolean(settings.boundToolVersions.hyperframes && hfRes.installed),
      candidateCount: hfRes.candidateCount,
      canAutoInstall: true,
      version: hfRes.version,
      path: hfRes.path,
      installCmd: 'npm install -g hyperframes',
      description: 'تصيير مشاهد HTML/CSS/SVG/GSAP/Canvas بدقة 60fps',
    },
  ];
}

export async function scanAndBindHighestToolVersions(
  currentSettings: StudioSettings,
): Promise<{ settings: StudioSettings; tools: ToolCheckResult[] }> {
  const tools = await checkEnvironmentTools(currentSettings);
  const nextPaths = { ...currentSettings.toolPaths };
  const nextVersions = { ...currentSettings.boundToolVersions };

  for (const t of tools) {
    if (!t.installed || !t.path) continue;
    if (t.id === 'node') {
      nextPaths.node = t.path;
      nextVersions.node = t.version;
    } else if (t.id === 'python') {
      nextPaths.python = t.path;
      nextVersions.python = t.version;
    } else if (t.id === 'ffmpeg') {
      nextPaths.ffmpeg = t.path;
      nextPaths.ffprobe = t.path.replace(/ffmpeg(\.exe)?$/i, 'ffprobe$1');
      nextVersions.ffmpeg = t.version;
    } else if (t.id === 'auto-editor') {
      nextPaths.autoEditor = t.path;
      nextVersions.autoEditor = t.version;
    } else if (t.id === 'manim') {
      nextPaths.manim = t.path;
      nextVersions.manim = t.version;
    } else if (t.id === 'hyperframes') {
      nextPaths.hyperframes = t.path;
      nextVersions.hyperframes = t.version;
    }
  }

  const saved = saveSettings({
    toolPaths: nextPaths,
    boundToolVersions: nextVersions,
  });
  const refreshedTools = await checkEnvironmentTools(saved);
  appendLog('success', 'system', 'Scanned system tools and permanently bound highest versions');
  return { settings: saved, tools: refreshedTools };
}

export async function installMissingTool(
  toolId: string,
  settings: StudioSettings,
): Promise<{
  ok: boolean;
  output: string;
  settings: StudioSettings;
  tools: ToolCheckResult[];
}> {
  const pyCmd = settings.toolPaths.python || (process.platform === 'win32' ? 'python' : 'python3');

  let cmd = '';
  let args: string[] = [];

  if (toolId === 'auto-editor') {
    cmd = pyCmd;
    args = ['-m', 'pip', 'install', '--user', '--upgrade', 'auto-editor'];
  } else if (toolId === 'manim') {
    cmd = pyCmd;
    args = ['-m', 'pip', 'install', '--user', '--upgrade', 'manim'];
  } else if (toolId === 'hyperframes') {
    cmd = process.platform === 'win32' ? 'npm.cmd' : 'npm';
    args = ['install', '-g', 'hyperframes'];
  } else if (toolId === 'ffmpeg' && process.platform === 'win32') {
    cmd = 'winget';
    args = ['install', '--id', 'Gyan.FFmpeg', '--accept-source-agreements', '--accept-package-agreements'];
  } else {
    return {
      ok: false,
      output: 'هذه الأداة تتطلب التثبيت اليدوي من حزمة نظام التشغيل.',
      settings,
      tools: await checkEnvironmentTools(settings),
    };
  }

  appendLog('info', 'system', `Installing missing tool ${toolId}`, `${cmd} ${args.join(' ')}`);

  try {
    const { stdout, stderr } = await execFileAsync(cmd, args, { timeout: 120000 });
    const scanRes = await scanAndBindHighestToolVersions(settings);
    appendLog('success', 'system', `Installed and bound tool ${toolId}`);
    return {
      ok: true,
      output: (stdout || stderr || 'تم التثبيت والربط الدائم بنجاح ✓').slice(-600),
      ...scanRes,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    appendLog('error', 'system', `Failed installing ${toolId}: ${msg}`);
    return {
      ok: false,
      output: msg,
      settings,
      tools: await checkEnvironmentTools(settings),
    };
  }
}

export async function checkGithubDeltaUpdates(settings: StudioSettings): Promise<DeltaUpdateInfo> {
  const repo = settings.githubRepo.trim();
  const branch = settings.githubBranch.trim() || 'main';
  const checkedAt = new Date().toISOString();

  if (!repo || !repo.includes('/')) {
    throw new Error('صيغة مستودع GitHub غير صحيحة. يجب أن تكون بصيغة owner/repo');
  }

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
  const hasGit = fs.existsSync(path.resolve(process.cwd(), '.git'));
  if (!hasGit) {
    appendLog('info', 'updater', `Delta update simulated check complete (no local .git folder in sandbox)`);
    return {
      applied: false,
      output:
        'المجلد الحالي لا يحتوي على مستودع .git محلي. في التشغيل المحلي استنسخ المستودع عبر git clone لتطبيق فروقات الملفات تلقائياً.',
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
