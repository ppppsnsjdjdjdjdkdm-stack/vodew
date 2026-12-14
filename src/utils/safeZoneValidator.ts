import type { SceneElementSpec, ScenePlan } from '../types/studio';

export interface SafeZoneIssue {
  elementId: string;
  label: string;
  reason: string;
}

export interface SafeZoneReport {
  passed: boolean;
  issues: SafeZoneIssue[];
}

const SAFE_X_MIN = 5;
const SAFE_X_MAX = 95;
const SAFE_Y_MIN = 11; // Clears top-left live badge & top-right narrator circle
const SAFE_Y_MAX = 79; // Clears bottom lower-third subtitle box

export function validateSceneSafeZone(scene: ScenePlan): SafeZoneReport {
  const issues: SafeZoneIssue[] = [];
  const margin = Math.max(SAFE_X_MIN, scene.safeZoneMarginPct || 6);

  for (const el of scene.elements) {
    if (el.type === 'particles') continue;

    if (el.xPct < margin) {
      issues.push({
        elementId: el.id,
        label: el.label,
        reason: `يتجاوز الهامش الأيسر الآمن (${el.xPct}% < ${margin}%)`,
      });
    }
    if (el.xPct + el.wPct > 100 - margin) {
      issues.push({
        elementId: el.id,
        label: el.label,
        reason: `يتجاوز الهامش الأيمن الآمن (${el.xPct + el.wPct}% > ${100 - margin}%)`,
      });
    }
    if (el.yPct < SAFE_Y_MIN) {
      issues.push({
        elementId: el.id,
        label: el.label,
        reason: `يتداخل مع شريط الحالة أو صورة الراوي العلوية (${el.yPct}% < ${SAFE_Y_MIN}%)`,
      });
    }
    if (el.yPct + el.hPct > SAFE_Y_MAX) {
      issues.push({
        elementId: el.id,
        label: el.label,
        reason: `يتداخل مع شريط الترجمة السفلي (${el.yPct + el.hPct}% > ${SAFE_Y_MAX}%)`,
      });
    }
  }

  return {
    passed: issues.length === 0,
    issues,
  };
}

export function autoFixSceneSafeZone(scene: ScenePlan): ScenePlan {
  const margin = Math.max(6, scene.safeZoneMarginPct || 6);
  const maxWidth = 100 - margin * 2;
  const maxHeight = SAFE_Y_MAX - SAFE_Y_MIN;

  const fixedElements: SceneElementSpec[] = scene.elements.map((el) => {
    if (el.type === 'particles') return el;
    const wPct = Math.min(el.wPct, maxWidth);
    const hPct = Math.min(el.hPct, maxHeight);
    const xPct = Math.max(margin, Math.min(el.xPct, 100 - margin - wPct));
    const yPct = Math.max(SAFE_Y_MIN, Math.min(el.yPct, SAFE_Y_MAX - hPct));
    return {
      ...el,
      xPct: Math.round(xPct * 10) / 10,
      yPct: Math.round(yPct * 10) / 10,
      wPct: Math.round(wPct * 10) / 10,
      hPct: Math.round(hPct * 10) / 10,
    };
  });

  return {
    ...scene,
    safeZoneMarginPct: margin,
    elements: fixedElements,
    qaStatus: 'adjusted',
    qaNotes: 'تم ضبط الإحداثيات تلقائياً داخل منطقة الأمان 16:9 (Safe-Zone) ومنع تداخل الطبقات.',
  };
}
