import 'dotenv/config';
import express from 'express';
import fs from 'node:fs';
import path from 'node:path';
import multer from 'multer';
import { createServer as createViteServer } from 'vite';
import { createDemoProject } from './src/data/demoProject';
import type { ProjectData } from './src/types/studio';
import {
  distributeSfxWithAI,
  engineerScenesFromTiming,
  generateCleanNarrationScript,
  generateSceneCode,
  generateVideoIdeas,
  inspectSceneFrameWithVision,
  testAiConnection,
} from './server/geminiService';
import {
  cleanSilenceWithAutoEditor,
  ensureDemoAudioFile,
  extractWaveformPeaks,
  probeAudioFile,
  renderFinalMp4,
} from './server/mediaPipeline';
import {
  APP_VERSION,
  appendLog,
  applyGithubDeltaUpdate,
  checkEnvironmentTools,
  checkGithubDeltaUpdates,
  ensureDataDirs,
  installMissingTool,
  loadLogs,
  loadSettings,
  LOGS_FILE,
  PROJECTS_FILE,
  RENDERS_DIR,
  saveSettings,
  scanAndBindHighestToolVersions,
  UPLOADS_DIR,
} from './server/systemTools';

ensureDataDirs();

function loadProjects(): ProjectData[] {
  if (!fs.existsSync(PROJECTS_FILE)) {
    const seeded = [createDemoProject()];
    fs.writeFileSync(PROJECTS_FILE, JSON.stringify(seeded, null, 2), 'utf8');
    return seeded;
  }
  try {
    const parsed = JSON.parse(fs.readFileSync(PROJECTS_FILE, 'utf8'));
    return Array.isArray(parsed) && parsed.length > 0 ? parsed : [createDemoProject()];
  } catch {
    return [createDemoProject()];
  }
}

function saveProjects(projects: ProjectData[]) {
  fs.writeFileSync(PROJECTS_FILE, JSON.stringify(projects, null, 2), 'utf8');
}

const storage = multer.diskStorage({
  destination: (_req, _file, cb) => cb(null, UPLOADS_DIR),
  filename: (_req, file, cb) => {
    const safeName = file.originalname.replace(/[^a-zA-Z0-9._-]/g, '_');
    cb(null, `${Date.now()}-${safeName}`);
  },
});

const upload = multer({
  storage,
  limits: { fileSize: 120 * 1024 * 1024 },
});

async function startServer() {
  const app = express();
  const port = Number(process.env.PORT || 3000);

  app.use(express.json({ limit: '60mb' }));
  app.use('/uploads', express.static(UPLOADS_DIR));
  app.use('/renders', express.static(RENDERS_DIR));

  // Health & Version
  app.get('/api/health', (_req, res) => {
    res.json({ ok: true, version: APP_VERSION });
  });

  // Demo Audio WAV
  app.get('/api/demo-audio', async (_req, res) => {
    try {
      const wavPath = await ensureDemoAudioFile();
      res.sendFile(wavPath);
    } catch (err) {
      res.status(500).json({ error: String(err) });
    }
  });

  // Projects CRUD
  app.get('/api/projects', (_req, res) => {
    res.json(loadProjects());
  });

  app.post('/api/projects/demo', (_req, res) => {
    const projects = loadProjects();
    const demo = createDemoProject();
    demo.id = `demo-${Date.now()}`;
    demo.name = 'فيصل والمليونيرات (تجريبي)';
    const next = [demo, ...projects];
    saveProjects(next);
    appendLog('info', 'system', `Created demo project ${demo.id}`);
    res.json(demo);
  });

  app.post('/api/projects', (req, res) => {
    const projects = loadProjects();
    const project = req.body as ProjectData;
    const next = [project, ...projects.filter((p) => p.id !== project.id)];
    saveProjects(next);
    appendLog('info', 'system', `Created project "${project.name}"`);
    res.json(project);
  });

  app.put('/api/projects/:id', (req, res) => {
    const projects = loadProjects();
    const updated = req.body as ProjectData;
    const idx = projects.findIndex((p) => p.id === req.params.id);
    if (idx === -1) {
      projects.unshift(updated);
    } else {
      projects[idx] = updated;
    }
    saveProjects(projects);
    res.json(updated);
  });

  app.delete('/api/projects/:id', (req, res) => {
    const projects = loadProjects();
    const next = projects.filter((p) => p.id !== req.params.id);
    saveProjects(next);
    appendLog('info', 'system', `Deleted project ${req.params.id}`);
    res.json({ ok: true });
  });

  // Settings & Environment Checker
  app.get('/api/settings', (_req, res) => {
    res.json(loadSettings());
  });

  app.put('/api/settings', (req, res) => {
    const saved = saveSettings(req.body || {});
    appendLog('info', 'system', 'Updated studio settings');
    res.json(saved);
  });

  app.get('/api/environment', async (_req, res) => {
    const settings = loadSettings();
    const tools = await checkEnvironmentTools(settings);
    res.json({
      version: APP_VERSION,
      platform: process.platform,
      arch: process.arch,
      nodeVersion: process.version,
      geminiConfigured: Boolean(process.env.GEMINI_API_KEY),
      openaiKeyConfigured: Boolean(process.env.OPENAI_API_KEY),
      tools,
    });
  });

  app.post('/api/environment/scan', async (_req, res) => {
    const settings = loadSettings();
    const result = await scanAndBindHighestToolVersions(settings);
    res.json(result);
  });

  app.post('/api/environment/install', async (req, res) => {
    const toolId = String(req.body?.toolId || '');
    if (!toolId) {
      res.status(400).json({ error: 'toolId required' });
      return;
    }
    const settings = loadSettings();
    const result = await installMissingTool(toolId, settings);
    res.json(result);
  });

  app.post('/api/ai/test-connection', async (req, res) => {
    const result = await testAiConnection(req.body || {});
    res.json(result);
  });

  // Logs
  app.get('/api/logs', (_req, res) => {
    res.json(loadLogs());
  });

  app.delete('/api/logs', (_req, res) => {
    fs.writeFileSync(LOGS_FILE, '[]', 'utf8');
    res.json({ ok: true });
  });

  // GitHub Delta Updates
  app.get('/api/updates/check', async (_req, res) => {
    try {
      const settings = loadSettings();
      const info = await checkGithubDeltaUpdates(settings);
      res.json(info);
    } catch (err) {
      res.status(400).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  app.post('/api/updates/apply', async (_req, res) => {
    const settings = loadSettings();
    const result = await applyGithubDeltaUpdate(settings.githubRepo, settings.githubBranch);
    res.json(result);
  });

  // Audio Upload + FFprobe + Auto-Editor + Waveform
  app.post('/api/audio/upload', upload.single('audio'), async (req, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'لم يتم إرفاق ملف صوتي.' });
        return;
      }
      const cleanSilence = req.body?.cleanSilence === 'true';
      let targetPath = req.file.path;
      let cleanedWithAutoEditor = false;
      let autoEditorNote = '';

      if (cleanSilence) {
        const cleanedOut = path.join(UPLOADS_DIR, `cleaned-${req.file.filename}.wav`);
        const aeRes = await cleanSilenceWithAutoEditor(req.file.path, cleanedOut);
        targetPath = aeRes.finalPath;
        cleanedWithAutoEditor = aeRes.cleaned;
        autoEditorNote = aeRes.note;
      }

      const probe = await probeAudioFile(targetPath);
      const waveformPeaks = await extractWaveformPeaks(targetPath, 80);
      const fileUrl = `/uploads/${path.basename(targetPath)}`;

      res.json({
        fileName: req.file.originalname,
        fileUrl,
        duration: probe.duration,
        sampleRate: probe.sampleRate,
        channels: probe.channels,
        cleanedWithAutoEditor,
        autoEditorNote,
        waveformPeaks,
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // Custom SFX Upload
  app.post('/api/sfx/upload', upload.single('sfx'), async (req, res) => {
    try {
      if (!req.file) {
        res.status(400).json({ error: 'لم يتم إرفاق ملف مؤثر صوتي.' });
        return;
      }
      const probe = await probeAudioFile(req.file.path).catch(() => ({ duration: 1.0 }));
      res.json({
        id: `custom-sfx-${Date.now()}`,
        name: req.file.originalname.replace(/\.[^.]+$/, ''),
        fileUrl: `/uploads/${path.basename(req.file.path)}`,
        duration: Math.max(0.2, Math.min(8, probe.duration)),
      });
    } catch (err) {
      res.status(500).json({ error: err instanceof Error ? err.message : String(err) });
    }
  });

  // AI Endpoints (Gemini 4 Hydrogen & Neon + Vision)
  app.post('/api/ai/ideas', async (req, res) => {
    try {
      const ideas = await generateVideoIdeas(String(req.body?.topicHint || ''));
      res.json({ ideas });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      appendLog('error', 'api', `Ideas generation failed: ${msg}`);
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/ai/script', async (req, res) => {
    try {
      const { ideaTitle, hookOrNotes, targetSeconds } = req.body || {};
      const result = await generateCleanNarrationScript(
        String(ideaTitle || 'قصة أنيميشن مشوقة'),
        String(hookOrNotes || ''),
        Number(targetSeconds || 45),
      );
      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      appendLog('error', 'api', `Script generation failed: ${msg}`);
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/ai/engineer-scenes', async (req, res) => {
    try {
      const { segments, projectTitle } = req.body || {};
      if (!Array.isArray(segments) || segments.length === 0) {
        res.status(400).json({ error: 'لا توجد مقاطع زمنية مرقمة لهندسة المشاهد.' });
        return;
      }
      const scenes = await engineerScenesFromTiming(segments, String(projectTitle || 'مشروع كودكت'));
      res.json({ scenes });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      appendLog('error', 'api', `Scene engineering failed: ${msg}`);
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/ai/generate-code', async (req, res) => {
    try {
      const { scene, engine } = req.body || {};
      const code = await generateSceneCode(scene, engine === 'manim' ? 'manim' : 'hyperframes');
      res.json({ code });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      appendLog('error', 'api', `Code generation failed: ${msg}`);
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/ai/vision-qa', async (req, res) => {
    try {
      const { scene, imageBase64 } = req.body || {};
      if (!imageBase64) {
        res.status(400).json({ error: 'لم يتم إرسال لقطة المشهد للفحص البصري.' });
        return;
      }
      const report = await inspectSceneFrameWithVision(scene, imageBase64);
      res.json(report);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      appendLog('error', 'vision', `Vision QA failed: ${msg}`);
      res.status(500).json({ error: msg });
    }
  });

  app.post('/api/ai/distribute-sfx', async (req, res) => {
    try {
      const { segments, scenes } = req.body || {};
      const items = await distributeSfxWithAI(segments || [], scenes || []);
      res.json({ items });
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      appendLog('error', 'api', `SFX distribution failed: ${msg}`);
      res.status(500).json({ error: msg });
    }
  });

  // Final 1920x1080 FFmpeg Render
  app.post('/api/render', async (req, res) => {
    try {
      const {
        projectId,
        projectName,
        scenes,
        sceneFramesBase64,
        audioFileUrl,
        sfxItems,
        audioProtection,
        resolution,
        fps,
      } = req.body || {};

      if (!Array.isArray(scenes) || scenes.length === 0) {
        res.status(400).json({ error: 'لا توجد مشاهد مصيّرة للدمج.' });
        return;
      }

      let resolvedAudioPath: string | undefined;
      if (typeof audioFileUrl === 'string' && audioFileUrl.startsWith('/uploads/')) {
        resolvedAudioPath = path.join(UPLOADS_DIR, path.basename(audioFileUrl));
      } else if (audioFileUrl === '/api/demo-audio') {
        resolvedAudioPath = await ensureDemoAudioFile();
      }

      const result = await renderFinalMp4({
        projectId: String(projectId || 'project'),
        projectName: String(projectName || 'CodeCut Video'),
        scenes,
        sceneFramesBase64: sceneFramesBase64 || {},
        audioFilePath: resolvedAudioPath,
        sfxItems: Array.isArray(sfxItems) ? sfxItems : [],
        audioProtection: audioProtection || {
          masterSfxLevel: 25,
          maxCeilingPct: 39,
          autoDucking: true,
          duckingReductionPct: 55,
        },
        resolution: resolution === '1280x720' ? '1280x720' : '1920x1080',
        fps: fps === 60 ? 60 : 30,
      });

      res.json(result);
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      appendLog('error', 'ffmpeg', `Final render failed: ${msg}`);
      res.status(500).json({ error: msg });
    }
  });

  // Vite middleware in dev, static dist in prod
  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(process.cwd(), 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  app.listen(port, '0.0.0.0', () => {
    appendLog('info', 'system', `CodeCut Studio server started on http://0.0.0.0:${port}`);
    console.log(`CodeCut Studio running on http://localhost:${port}`);
  });
}

startServer();
