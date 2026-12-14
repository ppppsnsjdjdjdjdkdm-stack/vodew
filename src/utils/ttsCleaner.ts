/**
 * Zero-Gaps TTS Clean Text engine.
 * Ensures Arabic narration scripts are completely clean, gap-free,
 * and ready for direct copy-paste into external TTS engines.
 */

export function cleanScriptForTTS(raw: string): string {
  if (!raw || !raw.trim()) return '';

  let text = raw
    // Remove markdown headings, bold/italic markers, bullet prefixes, code fences
    .replace(/```[\s\S]*?```/g, ' ')
    .replace(/^\s*[-*•#>0-9]+[.)]?\s+/gm, '')
    .replace(/[*_`~]/g, '')
    // Remove bracketed scene/stage cues like [مشهد 1] or (موسيقى)
    .replace(/\[[^\]]*\]/g, ' ')
    .replace(/\([^)]*(?:مشهد|موسيقى|مؤثر|صوت|كاميرا)[^)]*\)/gi, ' ')
    // Normalize Arabic/English ellipsis and stray dashes
    .replace(/\.{2,}/g, '، ')
    .replace(/[—–]+/g, '، ')
    // Normalize whitespace & collapse all newlines into single clean space
    .replace(/[\r\n\t]+/g, ' ')
    .replace(/\s{2,}/g, ' ')
    // Remove spaces before Arabic/English punctuation
    .replace(/\s+([،؛:.!؟?])/g, '$1')
    // Ensure a single space after punctuation when followed by a word
    .replace(/([،؛:.!؟?])(?=[^\s،؛:.!؟?])/g, '$1 ')
    // Collapse duplicate punctuation
    .replace(/([،؛:.!؟?])\s*\1+/g, '$1')
    .trim();

  // Guarantee clean ending punctuation
  if (text && !/[.!?؟]$/.test(text)) {
    text += '.';
  }

  return text;
}

export function splitNarrationIntoSentences(cleanText: string): string[] {
  const normalized = cleanScriptForTTS(cleanText);
  if (!normalized) return [];

  // Split by sentence-ending punctuation while keeping punctuation attached
  const rawParts = normalized
    .split(/(?<=[.!?؟])\s+/)
    .map((s) => s.trim())
    .filter(Boolean);

  // If the text is a single long sentence with Arabic commas, split gently on commas when > 14 words
  const result: string[] = [];
  for (const part of rawParts) {
    const words = part.split(/\s+/);
    if (words.length <= 16) {
      result.push(part);
    } else {
      const subParts = part.split(/(?<=[،؛])\s+/).filter(Boolean);
      let buffer = '';
      for (const sub of subParts) {
        const candidate = buffer ? `${buffer} ${sub}` : sub;
        if (candidate.split(/\s+/).length >= 8) {
          result.push(candidate.trim());
          buffer = '';
        } else {
          buffer = candidate;
        }
      }
      if (buffer.trim()) {
        if (result.length > 0 && buffer.split(/\s+/).length < 4) {
          result[result.length - 1] = `${result[result.length - 1]} ${buffer.trim()}`;
        } else {
          result.push(buffer.trim());
        }
      }
    }
  }

  return result;
}

const STOP_WORDS = new Set([
  'في', 'من', 'على', 'إلى', 'عن', 'أن', 'إن', 'كان', 'كانت', 'كل', 'هذا', 'هذه',
  'ذلك', 'التي', 'الذي', 'مع', 'بعد', 'قبل', 'حتى', 'بس', 'لكن', 'أو', 'و', 'هو',
  'هي', 'هم', 'ما', 'لا', 'لم', 'لن', 'قد', 'عند', 'بين', 'نفس', 'على', 'وجه',
]);

export function extractHighlightedKeywords(sentence: string, maxKeywords = 2): string[] {
  const tokens = sentence
    .replace(/[،؛:.!؟?"'()[\]]/g, '')
    .split(/\s+/)
    .filter((w) => w.length >= 3 && !STOP_WORDS.has(w));

  // Prefer numbers, currency, or longer impactful words
  const scored = tokens.map((word, idx) => {
    const hasDigit = /\d|\$|٪|%/.test(word) ? 10 : 0;
    return { word, score: hasDigit + Math.min(word.length, 9), idx };
  });

  scored.sort((a, b) => b.score - a.score);
  return scored
    .slice(0, maxKeywords)
    .sort((a, b) => a.idx - b.idx)
    .map((item) => item.word);
}
