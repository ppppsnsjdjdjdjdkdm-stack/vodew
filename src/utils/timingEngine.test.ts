import test from 'node:test';
import assert from 'node:assert/strict';
import { detectTranscriptFormat, runFractionalTimingEngine } from './timingEngine';

test('detectTranscriptFormat distinguishes SRT, VTT, JSON, numbered, and plain', () => {
  assert.equal(
    detectTranscriptFormat('1\n00:00:00,000 --> 00:00:02,500\nمرحبا بكم'),
    'srt',
  );
  assert.equal(
    detectTranscriptFormat('WEBVTT\n\n00:00.000 --> 00:02.500\nمرحبا بكم'),
    'vtt',
  );
  assert.equal(detectTranscriptFormat('[{"text":"أهلاً","start":0,"end":2}]'), 'json');
  assert.equal(detectTranscriptFormat('[1] الجملة الأولى\n[2] الجملة الثانية'), 'numbered');
});

test('runFractionalTimingEngine calibrates timestamps to FFprobe duration and computes thirds', () => {
  const srt = `1
00:00:00,000 --> 00:00:04,000
الناس كلها صارت مليونيرات في عشر دقائق

2
00:00:04,500 --> 00:00:08,000
إلا شخص واحد فيصل رصيده ظل مية دولار`;

  const result = runFractionalTimingEngine(srt, 10.0);
  assert.equal(result.audioDuration, 10);
  assert.equal(result.segments.length, 2);
  assert.equal(result.segments[0].index, 1);
  assert.equal(result.segments[0].start, 0);
  assert.equal(result.segments[1].end, 10);

  const seg1 = result.segments[0];
  assert.equal(seg1.fractions.firstThird[0], seg1.start);
  assert.equal(seg1.fractions.finalThird[1], seg1.end);
  assert.ok(seg1.words.length >= 6);
  assert.equal(seg1.words[0].start, seg1.start);
  assert.equal(seg1.words[seg1.words.length - 1].end, seg1.end);
});
