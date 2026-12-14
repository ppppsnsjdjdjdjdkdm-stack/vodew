import { execFile } from 'node:child_process';
import fs from 'node:fs';
import path from 'node:path';
import { promisify } from 'node:util';
import type { AudioProtectionConfig, ScenePlan, SfxPresetKey, SfxTrackItem } from '../src/types/studio';
import { appendLog, loadSettings, RENDERS_DIR, UPLOADS_DIR } from './systemTools';

const execFileAsync = promisify(execFile);

function getToolBinaries() {
  const { toolPaths } = loadSettings();
  return {
    ffmpeg: toolPaths.ffmpeg || 'ffmpeg',
    ffprobe: toolPaths.ffprobe || 'ffprobe',
    autoEditor: toolPaths.autoEditor || 'auto-editor',
  };
}

export async function probeAudioFile(filePath: string): Promise<{
  duration: number;
  sampleRate: number;
  channels: number;
}> {
  try {
    const cmdArgs = [
      '-v',
      'error',
      '-show_entries',
      'format=duration:stream=sample_rate,channels',
      '-of',
      'json',
      filePath,
    ];
    const { ffprobe } = getToolBinaries();
    appendLog('info', 'ffmpeg', `Probing audio duration via ffprobe`, `${ffprobe} ${cmdArgs.join(' ')}`);
    const { stdout } = await execFileAsync(ffprobe, cmdArgs, { timeout: 10000 });
    const parsed = JSON.parse(stdout || '{}');
    const duration = Math.round(Number(parsed.format?.duration || 0) * 1000) / 1000;
    const stream = Array.isArray(parsed.streams) ? parsed.streams[0] || {} : {};
    return {
      duration: duration > 0 ? duration : 15,
      sampleRate: Number(stream.sample_rate || 44100),
      channels: Number(stream.channels || 1),
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    appendLog('error', 'ffmpeg', `ffprobe failed: ${msg}`);
    throw new Error(`فشل استخراج مدة الصوت عبر FFprobe: ${msg}`);
  }
}

export async function extractWaveformPeaks(filePath: string, bars = 80): Promise<number[]> {
  try {
    const { ffmpeg } = getToolBinaries();
    const { stdout } = await execFileAsync(
      ffmpeg,
      ['-i', filePath, '-ac', '1', '-ar', '800', '-f', 's16le', '-'],
      { encoding: 'buffer', maxBuffer: 10 * 1024 * 1024, timeout: 15000 },
    );
    const buf = stdout as unknown as Buffer;
    const totalSamples = Math.floor(buf.length / 2);
    if (totalSamples < bars) {
      return Array.from({ length: bars }, () => 0.35);
    }
    const step = Math.floor(totalSamples / bars);
    const peaks: number[] = [];
    for (let i = 0; i < bars; i++) {
      let maxVal = 0;
      const startIdx = i * step;
      for (let j = 0; j < step; j += 2) {
        const sample = Math.abs(buf.readInt16LE((startIdx + j) * 2)) / 32768;
        if (sample > maxVal) maxVal = sample;
      }
      peaks.push(Math.round(Math.max(0.12, Math.min(1, maxVal * 1.4)) * 100) / 100);
    }
    return peaks;
  } catch {
    return Array.from({ length: bars }, (_, idx) =>
      Math.round((0.25 + 0.55 * Math.abs(Math.sin(idx * 0.4))) * 100) / 100,
    );
  }
}

export async function cleanSilenceWithAutoEditor(
  inputPath: string,
  outputPath: string,
): Promise<{ cleaned: boolean; finalPath: string; note: string }> {
  try {
    const { autoEditor } = getToolBinaries();
    appendLog('info', 'auto-editor', `Removing dead silence with auto-editor`, `${autoEditor} "${inputPath}" -o "${outputPath}" --no-open`);
    await execFileAsync(autoEditor, [inputPath, '-o', outputPath, '--no-open'], { timeout: 30000 });
    if (fs.existsSync(outputPath)) {
      appendLog('success', 'auto-editor', `Audio cleaned successfully`);
      return { cleaned: true, finalPath: outputPath, note: 'تم تنظيف الصمت عبر Auto-Editor بنجاح.' };
    }
    return { cleaned: false, finalPath: inputPath, note: 'تعذر إنتاج الملف المنظف، تم إبقاء الصوت الأصلي.' };
  } catch {
    appendLog('warn', 'auto-editor', `auto-editor not installed on host — keeping original audio`);
    return {
      cleaned: false,
      finalPath: inputPath,
      note: 'أداة Auto-Editor غير مثبتة محلياً — تم إبقاء الصوت الأصلي.',
    };
  }
}

export async function ensureDemoAudioFile(): Promise<string> {
  const demoWav = path.join(UPLOADS_DIR, 'demo-narration.wav');
  if (fs.existsSync(demoWav)) return demoWav;

  // Synthesize a clean 27s gentle rhythmic narration cadence tone WAV via FFmpeg
  // so HTML5 audio playback & FFmpeg final stitch work 100% offline/sandboxed.
  try {
    const { ffmpeg } = getToolBinaries();
    await execFileAsync(
      ffmpeg,
      [
        '-y',
        '-f',
        'lavfi',
        '-i',
        'sine=frequency=210:duration=27',
        '-af',
        'volume=0.04,tremolo=f=3.2:d=0.65',
        '-ar',
        '44100',
        '-ac',
        '1',
        demoWav,
      ],
      { timeout: 10000 },
    );
  } catch {
    // Write minimal silent 27s WAV header fallback
    const sampleRate = 8000;
    const numSamples = sampleRate * 27;
    const buffer = Buffer.alloc(44 + numSamples * 2);
    buffer.write('RIFF', 0);
    buffer.writeUInt32LE(36 + numSamples * 2, 4);
    buffer.write('WAVE', 8);
    buffer.write('fmt ', 12);
    buffer.writeUInt32LE(16, 16);
    buffer.writeUInt16LE(1, 20);
    buffer.writeUInt16LE(1, 22);
    buffer.writeUInt32LE(sampleRate, 24);
    buffer.writeUInt32LE(sampleRate * 2, 28);
    buffer.writeUInt16LE(2, 32);
    buffer.writeUInt16LE(16, 34);
    buffer.write('data', 36);
    buffer.writeUInt32LE(numSamples * 2, 40);
    fs.writeFileSync(demoWav, buffer);
  }
  return demoWav;
}

async function synthesizePresetSfxWav(preset: SfxPresetKey, outWav: string, duration = 0.9): Promise<void> {
  const freqMap: Record<SfxPresetKey, string> = {
    whoosh: 'anoisesrc=color=pink:duration=' + duration,
    cash_register: `sine=frequency=1568:duration=${duration}`,
    pop: `sine=frequency=620:duration=${Math.min(0.45, duration)}`,
    ding: `sine=frequency=1180:duration=${duration}`,
    shock_hit: `sine=frequency=95:duration=${duration}`,
    crowd_cheer: `anoisesrc=color=white:duration=${duration}`,
    door_slam: `sine=frequency=72:duration=${Math.min(0.6, duration)}`,
    typing: `sine=frequency=920:duration=${Math.min(0.3, duration)}`,
    ambient_city: `anoisesrc=color=brown:duration=${duration}`,
  };

  const { ffmpeg } = getToolBinaries();
  const srcFilter = freqMap[preset] || freqMap.pop;
  await execFileAsync(
    ffmpeg,
    [
      '-y',
      '-f',
      'lavfi',
      '-i',
      srcFilter,
      '-af',
      `afade=t=in:st=0:d=0.03,afade=t=out:st=${Math.max(0.05, duration - 0.15)}:d=0.14`,
      '-ar',
      '44100',
      '-ac',
      '1',
      outWav,
    ],
    { timeout: 10000 },
  );
}

export async function renderFinalMp4(params: {
  projectId: string;
  projectName: string;
  scenes: ScenePlan[];
  sceneFramesBase64: Record<number, string>;
  audioFilePath?: string;
  sfxItems: SfxTrackItem[];
  audioProtection: AudioProtectionConfig;
  resolution: '1920x1080' | '1280x720';
  fps: 30 | 60;
}): Promise<{ outputFile: string; outputUrl: string; ffmpegLogs: string[] }> {
  const {
    projectId,
    scenes,
    sceneFramesBase64,
    audioFilePath,
    sfxItems,
    audioProtection,
    resolution,
    fps,
  } = params;

  const { ffmpeg } = getToolBinaries();
  const jobDir = path.join(RENDERS_DIR, `${projectId}-${Date.now()}`);
  fs.mkdirSync(jobDir, { recursive: true });
  const ffmpegLogs: string[] = [];

  const [widthStr, heightStr] = resolution.split('x');
  const width = Number(widthStr) || 1920;
  const height = Number(heightStr) || 1080;

  try {
    const segmentVideos: string[] = [];

    // 1. Render each scene PNG frame (or color matte fallback) into a timed video clip with camera motion!
    for (const scene of scenes) {
      const dur = Math.max(0.8, scene.end - scene.start);
      const segOut = path.join(jobDir, `scene_${scene.index}.mp4`);
      const frameBase64 = sceneFramesBase64[scene.index];

      if (frameBase64) {
        const framePath = path.join(jobDir, `scene_${scene.index}.png`);
        fs.writeFileSync(
          framePath,
          Buffer.from(frameBase64.replace(/^data:image\/\w+;base64,/, ''), 'base64'),
        );

        const totalFrames = Math.max(10, Math.round(dur * fps));
        const zoomExpr =
          scene.cameraMotion === 'zoom_in'
            ? `zoom='min(zoom+0.0012,1.12)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`
            : scene.cameraMotion === 'zoom_out'
              ? `zoom='max(1.12-on*0.0012,1.0)':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`
              : scene.cameraMotion === 'pan_left'
                ? `zoom='1.08':x='max(0,(iw-iw/zoom)*(1-on/${totalFrames}))':y='ih/2-(ih/zoom/2)'`
                : scene.cameraMotion === 'pan_right'
                  ? `zoom='1.08':x='min(iw-iw/zoom,(iw-iw/zoom)*(on/${totalFrames}))':y='ih/2-(ih/zoom/2)'`
                  : `zoom='1.0':x='iw/2-(iw/zoom/2)':y='ih/2-(ih/zoom/2)'`;

        const args = [
          '-y',
          '-loop',
          '1',
          '-i',
          framePath,
          '-vf',
          `scale=${width}:${height},zoompan=${zoomExpr}:d=${totalFrames}:s=${width}x${height}:fps=${fps},format=yuv420p`,
          '-t',
          dur.toFixed(3),
          '-c:v',
          'libx264',
          '-preset',
          'ultrafast',
          segOut,
        ];
        ffmpegLogs.push(`${ffmpeg} ${args.join(' ')}`);
        await execFileAsync(ffmpeg, args, { timeout: 60000 });
      } else {
        const args = [
          '-y',
          '-f',
          'lavfi',
          '-i',
          `color=c=#131b26:s=${width}x${height}:r=${fps}:d=${dur.toFixed(3)}`,
          '-c:v',
          'libx264',
          '-preset',
          'ultrafast',
          '-pix_fmt',
          'yuv420p',
          segOut,
        ];
        ffmpegLogs.push(`${ffmpeg} ${args.join(' ')}`);
        await execFileAsync(ffmpeg, args, { timeout: 30000 });
      }
      segmentVideos.push(segOut);
    }

    // 2. Concatenate scene clips
    const concatListPath = path.join(jobDir, 'concat.txt');
    fs.writeFileSync(
      concatListPath,
      segmentVideos.map((p) => `file '${p.replace(/'/g, "'\\''")}'`).join('\n'),
      'utf8',
    );
    const videoOnlyPath = path.join(jobDir, 'video_only.mp4');
    const concatArgs = ['-y', '-f', 'concat', '-safe', '0', '-i', concatListPath, '-c', 'copy', videoOnlyPath];
    ffmpegLogs.push(`${ffmpeg} ${concatArgs.join(' ')}`);
    await execFileAsync(ffmpeg, concatArgs, { timeout: 60000 });

    // 3. Prepare audio mix (Narrator + Protected/Ducked SFX)
    const narratorSource =
      audioFilePath && fs.existsSync(audioFilePath) ? audioFilePath : await ensureDemoAudioFile();

    const finalOutName = `codecut_${projectId}_${Date.now()}.mp4`;
    const finalOutPath = path.join(RENDERS_DIR, finalOutName);

    const masterFactor = Math.max(0, Math.min(1, audioProtection.masterSfxLevel / 100));
    const ceilingFactor = Math.max(0.05, Math.min(0.45, audioProtection.maxCeilingPct / 100));
    const duckFactor = audioProtection.autoDucking
      ? Math.max(0.25, 1 - audioProtection.duckingReductionPct / 100)
      : 1;

    const validSfxInputs: Array<{ wavPath: string; item: SfxTrackItem }> = [];
    for (let i = 0; i < sfxItems.length; i++) {
      const item = sfxItems[i];
      if (item.fileUrl && item.fileUrl.startsWith('/uploads/')) {
        const localSfx = path.join(UPLOADS_DIR, path.basename(item.fileUrl));
        if (fs.existsSync(localSfx)) {
          validSfxInputs.push({ wavPath: localSfx, item });
          continue;
        }
      }
      const synthPath = path.join(jobDir, `sfx_${i}.wav`);
      await synthesizePresetSfxWav(item.presetKey || 'pop', synthPath, item.duration || 0.8);
      validSfxInputs.push({ wavPath: synthPath, item });
    }

    if (validSfxInputs.length === 0) {
      const muxArgs = [
        '-y',
        '-i',
        videoOnlyPath,
        '-i',
        narratorSource,
        '-c:v',
        'copy',
        '-c:a',
        'aac',
        '-b:a',
        '192k',
        '-movflags',
        '+faststart',
        '-shortest',
        finalOutPath,
      ];
      ffmpegLogs.push(`${ffmpeg} ${muxArgs.join(' ')}`);
      await execFileAsync(ffmpeg, muxArgs, { timeout: 60000 });
    } else {
      const inputs: string[] = ['-y', '-i', videoOnlyPath, '-i', narratorSource];
      const filterParts: string[] = ['[1:a]aresample=44100[narr]'];
      const mixInputs: string[] = ['[narr]'];

      validSfxInputs.forEach(({ wavPath, item }, idx) => {
        const inputIdx = idx + 2;
        inputs.push('-i', wavPath);
        const delayMs = Math.max(0, Math.round(item.time * 1000));
        const effectiveGain = Math.min(ceilingFactor, item.gain * masterFactor * 2.2 * duckFactor);
        filterParts.push(
          `[${inputIdx}:a]aresample=44100,adelay=${delayMs}|${delayMs},volume=${effectiveGain.toFixed(3)}[sfx${idx}]`,
        );
        mixInputs.push(`[sfx${idx}]`);
      });

      filterParts.push(
        `${mixInputs.join('')}amix=inputs=${mixInputs.length}:duration=first:normalize=0[aout]`,
      );

      const finalArgs = [
        ...inputs,
        '-filter_complex',
        filterParts.join(';'),
        '-map',
        '0:v:0',
        '-map',
        '[aout]',
        '-c:v',
        'copy',
        '-c:a',
        'aac',
        '-b:a',
        '192k',
        '-movflags',
        '+faststart',
        '-shortest',
        finalOutPath,
      ];
      ffmpegLogs.push(`${ffmpeg} ${finalArgs.join(' ')}`);
      await execFileAsync(ffmpeg, finalArgs, { timeout: 90000 });
    }

    appendLog('success', 'ffmpeg', `Rendered final 16:9 MP4: ${finalOutName}`);
    return {
      outputFile: finalOutPath,
      outputUrl: `/renders/${finalOutName}`,
      ffmpegLogs,
    };
  } finally {
    fs.rmSync(jobDir, { recursive: true, force: true });
  }
}
