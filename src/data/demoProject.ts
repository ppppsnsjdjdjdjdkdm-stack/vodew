import type { ProjectData, ScenePlan } from '../types/studio';
import { cleanScriptForTTS } from '../utils/ttsCleaner';
import { runFractionalTimingEngine } from '../utils/timingEngine';

export function buildHyperFramesSceneCode(scene: Omit<ScenePlan, 'generatedCode'>): string {
  const duration = Math.max(1, (scene.end - scene.start)).toFixed(2);
  const signsHtml = scene.shopSigns
    .map((s) => `<div class="shop-sign">${s}</div>`)
    .join('\n      ');

  return `<!-- HyperFrames 2D Scene #${scene.index}: ${scene.title} (${scene.start.toFixed(1)}s - ${scene.end.toFixed(1)}s) -->
<div class="hf-stage" data-scene="${scene.index}" data-motion="${scene.cameraMotion}" data-duration="${duration}s">
  <div class="hf-sky-layer"></div>
  <div class="hf-city-parallax">
    <div class="hf-shops-row">
      ${signsHtml || '<div class="shop-sign">بقالة السعادة</div>'}
    </div>
  </div>
  <div class="hf-safe-zone" style="inset: 11% 6% 21% 6%;">
    <div class="hf-character" data-mood="${scene.characterMood}">
      ${scene.characterName ? `<div class="hf-char-tag">${scene.characterName} · ${scene.characterAge || ''}</div>` : ''}
    </div>
    ${scene.calloutText ? `<div class="hf-callout-pop">${scene.calloutText}</div>` : ''}
  </div>
  <div class="hf-hud-top-left">● مباشر | ${scene.hudLabel}</div>
  <div class="hf-narrator-circle">الراوي</div>
  <div class="hf-lower-third">${scene.narration}</div>
</div>`;
}

export function createDemoProject(): ProjectData {
  const rawScript = `الناس كلها صارت مليونيرات في عشر دقائق!
في دقائق، المدينة كلها انقلبت احتفال، مديره رمى أوراق الشركة في الزبالة.
راعي البقالة قفل محله ورمى المفتاح، وكتب على الباب مغلق للأبد.
وحتى أخته نورة في نفس الساعة كانت داخلة المول تشتري أحدث آيفون برو ماكس وأغلى عطور ومكياج!
إلا شخص واحد فقط، فيصل، رصيده ظل واقف على مية دولار بس!
الكل ضحك عليه وقالوا إنه أغبى إنسان على وجه الأرض، لكنه كان عارف الحقيقة.`;

  const scriptClean = cleanScriptForTTS(rawScript);

  const demoSrt = `1
00:00:00,000 --> 00:00:04,200
الناس كلها صارت مليونيرات في عشر دقائق!

2
00:00:04,200 --> 00:00:08,800
في دقائق، المدينة كلها انقلبت احتفال، مديره رمى أوراق الشركة في الزبالة.

3
00:00:08,800 --> 00:00:13,200
راعي البقالة قفل محله ورمى المفتاح، وكتب على الباب مغلق للأبد.

4
00:00:13,200 --> 00:00:18,400
وحتى أخته نورة في نفس الساعة كانت داخلة المول تشتري أحدث آيفون برو ماكس وأغلى عطور ومكياج!

5
00:00:18,400 --> 00:00:22,600
إلا شخص واحد فقط، فيصل، رصيده ظل واقف على مية دولار بس!

6
00:00:22,600 --> 00:00:27,000
الكل ضحك عليه وقالوا إنه أغبى إنسان على وجه الأرض، لكنه كان عارف الحقيقة.`;

  const timingAnalysis = runFractionalTimingEngine(demoSrt, 27.0, scriptClean);

  const baseScenes: Array<Omit<ScenePlan, 'generatedCode'>> = [
    {
      index: 1,
      title: 'انقسام الشاشة الثلاثي: الجميع مليونيرات',
      narration: 'الناس كلها صارت مليونيرات في عشر دقائق!',
      highlightedKeywords: ['الناس', 'مليونيرات'],
      start: timingAnalysis.segments[0].start,
      end: timingAnalysis.segments[0].end,
      cameraMotion: 'split_3way',
      environment: 'split_stage',
      hudLabel: 'اليوم الأول | 07:07 صباحاً',
      characterName: 'أهل المدينة',
      characterMood: 'happy',
      calloutText: 'مليونيرات!',
      shopSigns: ['صيدلية', 'مطعم', 'إلكترونيات'],
      particles: 'money',
      visualPrompt:
        'تقسيم الشاشة ثلاثياً (3-Way Split Screen) بأسلوب كرتوني 2D بخطوط سوداء عريضة وتلوين Cel-Shaded، تظهر فيه شخصيات تحتفل بتساقط أوراق النقود الخضراء مع لافتة صفراء بارزة في الأعلى "مليونيرات!"',
      safeZoneMarginPct: 6,
      renderEngine: 'hyperframes',
      qaStatus: 'passed',
      qaNotes: 'جميع العناصر الثلاثية ولافتة العنوان داخل منطقة الأمان 16:9.',
      elements: [
        { id: 's1-e1', type: 'split_panel', label: 'لوحة الاحتفال الثلاثية', xPct: 8, yPct: 14, wPct: 84, hPct: 60, enterAtFraction: 0 },
        { id: 's1-e2', type: 'callout', label: 'شارة مليونيرات', xPct: 36, yPct: 14, wPct: 28, hPct: 12, enterAtFraction: 0.15 },
      ],
    },
    {
      index: 2,
      title: 'مكتب المدير ورمي أوراق الشركة',
      narration: 'في دقائق، المدينة كلها انقلبت احتفال، مديره رمى أوراق الشركة في الزبالة.',
      highlightedKeywords: ['انقلبت', 'أوراق'],
      start: timingAnalysis.segments[1].start,
      end: timingAnalysis.segments[1].end,
      cameraMotion: 'zoom_in',
      environment: 'office',
      hudLabel: 'اليوم الأول | 07:04 صباحاً',
      characterName: 'المدير',
      characterAge: '45 سنة',
      characterMood: 'smug',
      calloutText: '+1,000,000$',
      shopSigns: ['الراشد', 'المدير'],
      particles: 'money',
      visualPrompt:
        'مكتب حديث بنوافذ زجاجية تطل على المدينة، المدير ببدلة رسمية ونظارة ذهبية يبتسم بحماس ويرمي أوراق العمل في الهواء نحو سلة المهملات مع تطاير الأوراق النقدية.',
      safeZoneMarginPct: 6,
      renderEngine: 'hyperframes',
      qaStatus: 'passed',
      qaNotes: 'متوافق مع Safe-Zone ولا يتعارض مع صورة الراوي.',
      elements: [
        { id: 's2-e1', type: 'character', label: 'المدير في المكتب', xPct: 30, yPct: 20, wPct: 38, hPct: 54, enterAtFraction: 0 },
        { id: 's2-e2', type: 'callout', label: 'بطاقة المدير', xPct: 14, yPct: 18, wPct: 18, hPct: 11, enterAtFraction: 0.25 },
      ],
    },
    {
      index: 3,
      title: 'راعي البقالة يغلق محله',
      narration: 'راعي البقالة قفل محله ورمى المفتاح، وكتب على الباب مغلق للأبد.',
      highlightedKeywords: ['قفل', 'مغلق'],
      start: timingAnalysis.segments[2].start,
      end: timingAnalysis.segments[2].end,
      cameraMotion: 'pan_left',
      environment: 'grocery',
      hudLabel: 'اليوم الأول | 07:04 صباحاً',
      characterName: 'راعي البقالة',
      characterMood: 'happy',
      calloutText: 'مغلق',
      shopSigns: ['بقالة السعادة', 'مخبز الحارة', 'شاورما الحي'],
      particles: 'none',
      visualPrompt:
        'واجهة شارع تجاري عربي بثلاثة محلات متجاورة (بقالة السعادة، مخبز الحارة، شاورما الحي)، البائع بمريول أخضر يلوّح بيده ويرفع لافتة حمراء مكتوب عليها "مغلق".',
      safeZoneMarginPct: 6,
      renderEngine: 'hyperframes',
      qaStatus: 'passed',
      qaNotes: 'اللافتات العربية واضحة وضمن الإطار الآمن.',
      elements: [
        { id: 's3-e1', type: 'character', label: 'راعي البقالة', xPct: 34, yPct: 24, wPct: 32, hPct: 50, enterAtFraction: 0 },
        { id: 's3-e2', type: 'callout', label: 'لوحة مغلق الحمراء', xPct: 58, yPct: 42, wPct: 20, hPct: 14, enterAtFraction: 0.55 },
      ],
    },
    {
      index: 4,
      title: 'نورة تتسوق في المول التجاري',
      narration: 'وحتى أخته نورة في نفس الساعة كانت داخلة المول تشتري أحدث آيفون برو ماكس وأغلى عطور ومكياج!',
      highlightedKeywords: ['نورة', 'آيفون'],
      start: timingAnalysis.segments[3].start,
      end: timingAnalysis.segments[3].end,
      cameraMotion: 'zoom_in',
      environment: 'mall',
      hudLabel: 'اليوم الأول | 07:07 صباحاً',
      characterName: 'نورة',
      characterAge: 'أخته • 20 سنة',
      characterMood: 'happy',
      calloutText: 'أحدث آيفون!',
      shopSigns: ['مجوهرات', 'عطور'],
      particles: 'sparkles',
      visualPrompt:
        'داخل مركز تسوق مضيء بخلفيات محلات مجوهرات وعطور بألوان دافئة، نورة تحمل حقائب التسوق وتعرض علبة هاتف جديدة بسعادة غامرة مع بطاقة تعريف "نورة • أخته 20 سنة".',
      safeZoneMarginPct: 6,
      renderEngine: 'hyperframes',
      qaStatus: 'passed',
      qaNotes: 'تباين ممتاز بين بطاقة التعريف واللافتات.',
      elements: [
        { id: 's4-e1', type: 'character', label: 'نورة في المول', xPct: 33, yPct: 20, wPct: 34, hPct: 55, enterAtFraction: 0 },
        { id: 's4-e2', type: 'callout', label: 'أحدث آيفون', xPct: 38, yPct: 13, wPct: 24, hPct: 10, enterAtFraction: 0.45 },
      ],
    },
    {
      index: 5,
      title: 'غرفة فيصل ورصيد المئة دولار',
      narration: 'إلا شخص واحد فقط، فيصل، رصيده ظل واقف على مية دولار بس!',
      highlightedKeywords: ['فيصل', 'دولار'],
      start: timingAnalysis.segments[4].start,
      end: timingAnalysis.segments[4].end,
      cameraMotion: 'zoom_in',
      environment: 'bank_phone',
      hudLabel: 'اليوم الأول | 07:10 صباحاً',
      hudCounter: 'رصيد فيصل: 100$',
      characterName: 'فيصل',
      characterAge: '23 سنة',
      characterMood: 'determined',
      calloutText: '$100.00',
      shopSigns: ['الرصيد المتاح'],
      particles: 'none',
      visualPrompt:
        'لقطة قريبة لهاتف فيصل في غرفته الهادئة ليلاً، شاشة التطبيق البنكي تعرض الرصيد المتاح $100.00 بوضوح تام، بينما يظهر في الخلفية السرير والنافذة المطلة على أضواء المدينة.',
      safeZoneMarginPct: 6,
      renderEngine: 'hyperframes',
      qaStatus: 'passed',
      qaNotes: 'تم التحقق من وضوح رقم $100.00 على شاشة الهاتف.',
      elements: [
        { id: 's5-e1', type: 'prop', label: 'هاتف الرصيد البنكي', xPct: 36, yPct: 15, wPct: 28, hPct: 60, enterAtFraction: 0.1 },
        { id: 's5-e2', type: 'character', label: 'فيصل', xPct: 14, yPct: 26, wPct: 22, hPct: 48, enterAtFraction: 0 },
      ],
    },
    {
      index: 6,
      title: 'سخرية الناس وثقة فيصل',
      narration: 'الكل ضحك عليه وقالوا إنه أغبى إنسان على وجه الأرض، لكنه كان عارف الحقيقة.',
      highlightedKeywords: ['أغبى', 'الحقيقة'],
      start: timingAnalysis.segments[5].start,
      end: timingAnalysis.segments[5].end,
      cameraMotion: 'zoom_out',
      environment: 'city_street',
      hudLabel: 'اليوم الأول | 07:10 صباحاً',
      hudCounter: 'رصيد فيصل: 100$',
      characterName: 'فيصل',
      characterAge: '23 سنة',
      characterMood: 'smug',
      calloutText: 'أغبى إنسان!؟',
      shopSigns: ['+1,000,000$', 'مليونيرات'],
      particles: 'money',
      visualPrompt:
        'فيصل في المقدمة يبتسم بثقة ويمسك هاتفه ($100.00) بينما في الخلفية يضحك الأغنياء وسط تطاير الأوراق النقدية الخضراء وفقاعة نصية صفراء "أغبى إنسان!؟" في الأعلى.',
      safeZoneMarginPct: 6,
      renderEngine: 'hyperframes',
      qaStatus: 'passed',
      qaNotes: 'توازن بصري مثالي بين المقدمة والخلفية.',
      elements: [
        { id: 's6-e1', type: 'character', label: 'فيصل الواثق', xPct: 35, yPct: 20, wPct: 32, hPct: 56, enterAtFraction: 0 },
        { id: 's6-e2', type: 'callout', label: 'أغبى إنسان!؟', xPct: 18, yPct: 16, wPct: 24, hPct: 12, enterAtFraction: 0.3 },
      ],
    },
  ];

  const scenes: ScenePlan[] = baseScenes.map((s) => ({
    ...s,
    generatedCode: buildHyperFramesSceneCode(s),
  }));

  // Deterministic waveform peaks (80 bars)
  const waveformPeaks = Array.from({ length: 80 }, (_, idx) => {
    const wave = Math.abs(Math.sin(idx * 0.45) * 0.6 + Math.cos(idx * 0.9) * 0.35);
    return Math.round(Math.max(0.18, Math.min(0.98, wave)) * 100) / 100;
  });

  return {
    id: 'demo-faisal-millionaires',
    name: 'فيصل والمليونيرات (مشروع تجريبي)',
    isDemo: true,
    currentStep: 5,
    completedSteps: [1, 2, 3, 4],
    statusLabel: 'استوديو المؤثرات الصوتية',
    videoReady: true,
    updatedAt: '14 ديسمبر 2026',
    thumbnailType: 'split_stage',
    ideaTopic: 'قصة فيصل الذي احتفظ بمئة دولار فقط عندما أصبح الجميع مليونيرات فجأة',
    scriptRaw: rawScript,
    scriptClean,
    audio: {
      fileName: 'faisal_narration_demo.wav',
      fileUrl: '/api/demo-audio',
      duration: 27.0,
      sampleRate: 44100,
      channels: 1,
      cleanedWithAutoEditor: true,
      waveformPeaks,
    },
    transcriptRaw: demoSrt,
    timingAnalysis,
    scenes,
    sfxItems: [
      {
        id: 'sfx-1',
        name: 'انفجار كاش ومليونيرات',
        sourceType: 'ai',
        presetKey: 'cash_register',
        sceneIndex: 1,
        fractionLabel: 'الثلث الأول (12%)',
        triggerWord: 'مليونيرات',
        time: 0.5,
        duration: 1.1,
        gain: 0.36,
      },
      {
        id: 'sfx-2',
        name: 'تطاير أوراق وانتقال سريع',
        sourceType: 'ai',
        presetKey: 'whoosh',
        sceneIndex: 2,
        fractionLabel: 'الثلث الثاني (48%)',
        triggerWord: 'أوراق',
        time: 6.4,
        duration: 0.7,
        gain: 0.32,
      },
      {
        id: 'sfx-3',
        name: 'إغلاق باب البقالة',
        sourceType: 'ai',
        presetKey: 'door_slam',
        sceneIndex: 3,
        fractionLabel: 'الثلث الثاني (55%)',
        triggerWord: 'مغلق',
        time: 11.2,
        duration: 0.8,
        gain: 0.38,
      },
      {
        id: 'sfx-4',
        name: 'ظهور بطاقة هاتف نورة',
        sourceType: 'ai',
        presetKey: 'pop',
        sceneIndex: 4,
        fractionLabel: 'الثلث الأول (30%)',
        triggerWord: 'آيفون',
        time: 14.8,
        duration: 0.5,
        gain: 0.3,
      },
      {
        id: 'sfx-5',
        name: 'صدمة رصيد 100 دولار',
        sourceType: 'ai',
        presetKey: 'shock_hit',
        sceneIndex: 5,
        fractionLabel: 'الثلث الأخير (72%)',
        triggerWord: 'دولار',
        time: 21.4,
        duration: 1.2,
        gain: 0.39,
      },
    ],
    customSfxLibrary: [],
    audioProtection: {
      masterSfxLevel: 25,
      maxCeilingPct: 39,
      autoDucking: true,
      duckingReductionPct: 55,
    },
    exportResolution: '1920x1080',
    exportFps: 30,
  };
}
