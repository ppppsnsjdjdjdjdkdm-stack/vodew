import test from 'node:test';
import assert from 'node:assert/strict';
import type { ScenePlan } from '../types/studio';
import { validateSceneSafeZone, autoFixSceneSafeZone } from './safeZoneValidator';

test('validateSceneSafeZone catches HUD/lower-third overlap and autoFix clamps safely', () => {
  const brokenScene: ScenePlan = {
    index: 1,
    title: 'مشهد اختبار',
    narration: 'نص تجريبي',
    highlightedKeywords: ['تجريبي'],
    start: 0,
    end: 4,
    cameraMotion: 'static',
    environment: 'city_street',
    hudLabel: 'مباشر | اليوم الأول',
    characterMood: 'happy',
    shopSigns: ['بقالة السعادة'],
    particles: 'money',
    visualPrompt: 'مشهد شارع',
    safeZoneMarginPct: 6,
    renderEngine: 'hyperframes',
    generatedCode: '<div></div>',
    qaStatus: 'pending',
    elements: [
      {
        id: 'el1',
        type: 'callout',
        label: 'فقاعة خارج الحدود',
        xPct: 1,
        yPct: 4,
        wPct: 30,
        hPct: 20,
        enterAtFraction: 0.2,
      },
      {
        id: 'el2',
        type: 'character',
        label: 'الشخصية تتداخل مع الترجمة',
        xPct: 35,
        yPct: 40,
        wPct: 30,
        hPct: 50,
        enterAtFraction: 0,
      },
    ],
  };

  const before = validateSceneSafeZone(brokenScene);
  assert.equal(before.passed, false);
  assert.ok(before.issues.length >= 2);

  const fixed = autoFixSceneSafeZone(brokenScene);
  const after = validateSceneSafeZone(fixed);
  assert.equal(after.passed, true);
  assert.equal(fixed.qaStatus, 'adjusted');
});
