import test from 'node:test';
import assert from 'node:assert/strict';
import { cleanScriptForTTS, splitNarrationIntoSentences, extractHighlightedKeywords } from './ttsCleaner';

test('cleanScriptForTTS removes extra gaps, newlines, and stage directions', () => {
  const dirty = `
    [مشهد 1]   الناس   كلها   صارت   مليونيرات
    في   عشر   دقائق   ...   إلا   شخص   واحد .
    **فيصل**   !!
  `;
  const clean = cleanScriptForTTS(dirty);
  assert.equal(clean.includes('  '), false);
  assert.equal(clean.includes('\n'), false);
  assert.equal(clean.includes('['), false);
  assert.equal(clean.includes('*'), false);
  assert.match(clean, /الناس كلها صارت مليونيرات/);
});

test('splitNarrationIntoSentences splits clean Arabic narration accurately', () => {
  const clean = 'في دقائق، المدينة كلها انقلبت احتفال! مديره رمى أوراق الشركة في الزبالة. راعي البقالة قفل محله ورمى المفتاح.';
  const sentences = splitNarrationIntoSentences(clean);
  assert.equal(sentences.length, 3);
  assert.equal(sentences[0], 'في دقائق، المدينة كلها انقلبت احتفال!');
});

test('extractHighlightedKeywords prioritizes impactful nouns and numbers', () => {
  const kw = extractHighlightedKeywords('رصيده ظل واقف على مية 100$ دولار بس!', 2);
  assert.ok(kw.includes('100$'));
});
