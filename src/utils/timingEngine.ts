import type {
  SceneFractions,
  TimedSegment,
  TimingAnalysis,
  TranscriptFormat,
  WordTimestamp,
} from '../types/studio';
import { splitNarrationIntoSentences } from './ttsCleaner';

interface RawSegment {
  text: string;
  start?: number;
  end?: number;
  words?: WordTimestamp[];
}

function parseTimestampToSec(raw: string): number {
  const cleaned = raw.trim().replace(',', '.');
  const parts = cleaned.split(':').map(Number);
  if (parts.some((n) => Number.isNaN(n))) return 0;
  if (parts.length === 3) {
    return parts[0] * 3600 + parts[1] * 60 + parts[2];
  }
  if (parts.length === 2) {
    return parts[0] * 60 + parts[1];
  }
  return parts[0] || 0;
}

function stripDiacritics(word: string): string {
  return word.replace(/[\u064B-\u065F\u0670]/g, '');
}

function computeFractions(start: number, end: number): SceneFractions {
  const dur = Math.max(0.01, end - start);
  const t1 = round3(start + dur / 3);
  const t2 = round3(start + (dur * 2) / 3);
  return {
    firstThird: [round3(start), t1],
    secondThird: [t1, t2],
    finalThird: [t2, round3(end)],
  };
}

function round3(n: number): number {
  return Math.round(n * 1000) / 1000;
}

function estimateWordTimestamps(
  text: string,
  start: number,
  end: number,
  existingWords?: WordTimestamp[],
): WordTimestamp[] {
  const tokens = text.trim().split(/\s+/).filter(Boolean);
  if (tokens.length === 0) return [];

  if (existingWords && existingWords.length === tokens.length) {
    const segDur = Math.max(0.1, end - start);
    const origStart = existingWords[0].start;
    const origEnd = existingWords[existingWords.length - 1].end;
    const origSpan = Math.max(0.1, origEnd - origStart);
    return existingWords.map((w) => ({
      word: w.word,
      start: round3(start + ((w.start - origStart) / origSpan) * segDur),
      end: round3(start + ((w.end - origStart) / origSpan) * segDur),
    }));
  }

  const weights = tokens.map((t) => Math.max(2, stripDiacritics(t).length));
  const totalWeight = weights.reduce((a, b) => a + b, 0);
  const totalDur = Math.max(0.1, end - start);

  let cursor = start;
  return tokens.map((word, idx) => {
    const share = (weights[idx] / totalWeight) * totalDur;
    const wStart = round3(cursor);
    const wEnd = idx === tokens.length - 1 ? round3(end) : round3(cursor + share);
    cursor += share;
    return { word, start: wStart, end: wEnd };
  });
}

export function detectTranscriptFormat(raw: string): TranscriptFormat {
  const trimmed = raw.trim();
  if (!trimmed) return 'plain';
  if (trimmed.startsWith('{') || trimmed.startsWith('[')) {
    try {
      JSON.parse(trimmed);
      return 'json';
    } catch {
      // fall through
    }
  }
  if (/^WEBVTT/i.test(trimmed)) return 'vtt';
  if (/\d{2}:\d{2}:\d{2},\d{3}\s*-->\s*\d{2}:\d{2}:\d{2},\d{3}/.test(trimmed)) {
    return 'srt';
  }
  if (/\d{2}:\d{2}(?::\d{2})?\.\d{3}\s*-->\s*\d{2}:\d{2}(?::\d{2})?\.\d{3}/.test(trimmed)) {
    return 'vtt';
  }
  if (/^\s*(?:\[\d+\]|\d+[.)])/m.test(trimmed)) {
    return 'numbered';
  }
  return 'plain';
}

export function parseRawTranscript(raw: string): {
  format: TranscriptFormat;
  rawSegments: RawSegment[];
} {
  const format = detectTranscriptFormat(raw);
  const trimmed = raw.trim();
  if (!trimmed) return { format, rawSegments: [] };

  if (format === 'json') {
    const parsed = JSON.parse(trimmed);
    const list = Array.isArray(parsed)
      ? parsed
      : Array.isArray(parsed.segments)
        ? parsed.segments
        : [];
    const rawSegments: RawSegment[] = list
      .map((item: Record<string, unknown>) => ({
        text: String(item.text || '').trim(),
        start: typeof item.start === 'number' ? item.start : undefined,
        end: typeof item.end === 'number' ? item.end : undefined,
        words: Array.isArray(item.words)
          ? (item.words as Array<Record<string, unknown>>).map((w) => ({
              word: String(w.word || w.text || '').trim(),
              start: Number(w.start || 0),
              end: Number(w.end || 0),
            }))
          : undefined,
      }))
      .filter((s: RawSegment) => s.text.length > 0);
    return { format, rawSegments };
  }

  if (format === 'srt' || format === 'vtt') {
    const body = trimmed.replace(/^WEBVTT[^\n]*\n+/i, '');
    const blocks = body.split(/\r?\n\r?\n+/);
    const rawSegments: RawSegment[] = [];
    for (const block of blocks) {
      const lines = block.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
      const timeLineIdx = lines.findIndex((l) => l.includes('-->'));
      if (timeLineIdx === -1) continue;
      const [startRaw, endRaw] = lines[timeLineIdx].split('-->').map((s) => s.trim().split(' ')[0]);
      const text = lines.slice(timeLineIdx + 1).join(' ').replace(/<[^>]+>/g, '').trim();
      if (!text) continue;
      rawSegments.push({
        start: parseTimestampToSec(startRaw),
        end: parseTimestampToSec(endRaw),
        text,
      });
    }
    return { format, rawSegments };
  }

  if (format === 'numbered') {
    const lines = trimmed.split(/\r?\n/).map((l) => l.trim()).filter(Boolean);
    const rawSegments = lines
      .map((line) => line.replace(/^\[\d+\]\s*|^\d+[.)]\s*/, '').trim())
      .filter(Boolean)
      .map((text) => ({ text }));
    return { format, rawSegments };
  }

  // Plain prose fallback: split cleanly into narration sentences
  const sentences = splitNarrationIntoSentences(trimmed);
  return {
    format: 'plain',
    rawSegments: sentences.map((text) => ({ text })),
  };
}

/**
 * Mathematical Word-Rate & Fractional Timing Engine.
 * Calibrates timestamps against the actual FFprobe audio duration,
 * eliminates silence drift, numbers scenes [1], [2], ..., and computes
 * 0-33%, 33-66%, 66-100% fractional windows and per-word timestamps.
 */
export function runFractionalTimingEngine(
  transcriptRaw: string,
  actualAudioDurationSec: number,
  fallbackScript = '',
): TimingAnalysis {
  const sourceText = transcriptRaw.trim() || fallbackScript.trim();
  const { format, rawSegments } = parseRawTranscript(sourceText);

  if (rawSegments.length === 0) {
    return {
      format,
      audioDuration: round3(Math.max(0, actualAudioDurationSec)),
      totalWords: 0,
      totalChars: 0,
      wordsPerSecond: 0,
      charsPerSecond: 0,
      driftCorrectedSec: 0,
      segments: [],
    };
  }

  const allHaveTimestamps = rawSegments.every(
    (s) => typeof s.start === 'number' && typeof s.end === 'number' && s.end > s.start,
  );

  const totalWords = rawSegments.reduce(
    (sum, s) => sum + s.text.split(/\s+/).filter(Boolean).length,
    0,
  );
  const totalChars = rawSegments.reduce(
    (sum, s) => sum + Math.max(1, stripDiacritics(s.text.replace(/\s+/g, '')).length),
    0,
  );

  const targetDuration =
    actualAudioDurationSec > 0
      ? actualAudioDurationSec
      : allHaveTimestamps
        ? Math.max(...rawSegments.map((s) => s.end || 0))
        : Math.max(3, totalWords * 0.48);

  const wordsPerSecond = round3(totalWords / Math.max(0.1, targetDuration));
  const charsPerSecond = round3(totalChars / Math.max(0.1, targetDuration));

  let driftCorrectedSec = 0;
  const timedSegments: TimedSegment[] = [];

  if (allHaveTimestamps) {
    const rawMin = rawSegments[0].start || 0;
    const rawMax = rawSegments[rawSegments.length - 1].end || targetDuration;
    const rawSpan = Math.max(0.1, rawMax - rawMin);
    driftCorrectedSec = round3(Math.abs(targetDuration - rawMax));

    let prevEnd = 0;
    rawSegments.forEach((seg, i) => {
      const scaledStart = i === 0 ? 0 : prevEnd;
      const rawEndNorm = ((seg.end! - rawMin) / rawSpan) * targetDuration;
      const scaledEnd =
        i === rawSegments.length - 1
          ? round3(targetDuration)
          : round3(Math.max(scaledStart + 0.35, rawEndNorm));
      prevEnd = scaledEnd;

      const wordsInSeg = seg.text.split(/\s+/).filter(Boolean);
      const charsInSeg = Math.max(1, stripDiacritics(seg.text.replace(/\s+/g, '')).length);
      timedSegments.push({
        index: i + 1,
        text: seg.text,
        start: round3(scaledStart),
        end: scaledEnd,
        duration: round3(scaledEnd - scaledStart),
        wordCount: wordsInSeg.length,
        charCount: charsInSeg,
        words: estimateWordTimestamps(seg.text, scaledStart, scaledEnd, seg.words),
        fractions: computeFractions(scaledStart, scaledEnd),
      });
    });
  } else {
    // Proportional word + character weighted distribution
    const weights = rawSegments.map((s) => {
      const wc = s.text.split(/\s+/).filter(Boolean).length;
      const cc = stripDiacritics(s.text.replace(/\s+/g, '')).length;
      return Math.max(3, wc * 2.2 + cc * 0.6);
    });
    const totalWeight = weights.reduce((a, b) => a + b, 0);

    let cursor = 0;
    rawSegments.forEach((seg, i) => {
      const segDur = (weights[i] / totalWeight) * targetDuration;
      const start = round3(cursor);
      const end =
        i === rawSegments.length - 1
          ? round3(targetDuration)
          : round3(cursor + segDur);
      cursor += segDur;

      const wordsInSeg = seg.text.split(/\s+/).filter(Boolean);
      const charsInSeg = Math.max(1, stripDiacritics(seg.text.replace(/\s+/g, '')).length);
      timedSegments.push({
        index: i + 1,
        text: seg.text,
        start,
        end,
        duration: round3(end - start),
        wordCount: wordsInSeg.length,
        charCount: charsInSeg,
        words: estimateWordTimestamps(seg.text, start, end),
        fractions: computeFractions(start, end),
      });
    });
  }

  return {
    format,
    audioDuration: round3(targetDuration),
    totalWords,
    totalChars,
    wordsPerSecond,
    charsPerSecond,
    driftCorrectedSec,
    segments: timedSegments,
  };
}

export function formatTimecode(seconds: number): string {
  const safe = Math.max(0, seconds);
  const mins = Math.floor(safe / 60);
  const secs = Math.floor(safe % 60);
  const tenths = Math.floor((safe - Math.floor(safe)) * 10);
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}.${tenths}`;
}

export function formatArabicDuration(seconds: number): string {
  const safe = Math.max(0, Math.round(seconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${mins} د ${secs} ث`;
}
