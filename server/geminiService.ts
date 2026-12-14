import { GoogleGenAI, ThinkingLevel, Type } from '@google/genai';
import type {
  ScenePlan,
  ScriptIdea,
  SfxTrackItem,
  StudioSettings,
  TimedSegment,
} from '../src/types/studio';
import { cleanScriptForTTS, extractHighlightedKeywords } from '../src/utils/ttsCleaner';
import { appendLog, loadSettings } from './systemTools';

function getClient(): GoogleGenAI {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    throw new Error('مفتاح GEMINI_API_KEY غير مضبوط في بيئة الخادم (.env أو Settings > Secrets).');
  }
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

function validateSafeBaseUrl(rawUrl: string): string {
  const cleaned = rawUrl.trim().replace(/\/+$/, '');
  let parsed: URL;
  try {
    parsed = new URL(cleaned);
  } catch {
    throw new Error('صيغة رابط OpenAI Base URL غير صالحة.');
  }
  if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
    throw new Error('رابط OpenAI Base URL يجب أن يبدأ بـ http:// أو https://');
  }
  if (parsed.hostname === '169.254.169.254' || parsed.hostname.endsWith('.internal')) {
    throw new Error('العنوان المحدد غير مسموح به.');
  }
  return cleaned;
}

async function callOpenAICompatibleText(
  settings: StudioSettings,
  prompt: string,
  jsonMode = false,
): Promise<string> {
  if (!settings.openaiBaseUrl.trim()) {
    throw new Error('رابط OpenAI Base URL غير مضبوط في الإعدادات.');
  }
  const baseUrl = validateSafeBaseUrl(settings.openaiBaseUrl);

  const headers: Record<string, string> = {
    'Content-Type': 'application/json',
  };
  if (process.env.OPENAI_API_KEY) {
    headers.Authorization = `Bearer ${process.env.OPENAI_API_KEY}`;
  }

  const res = await fetch(`${baseUrl}/chat/completions`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model: settings.openaiModel || 'gpt-4o-mini',
      messages: [{ role: 'user', content: prompt }],
      ...(jsonMode ? { response_format: { type: 'json_object' } } : {}),
    }),
    signal: AbortSignal.timeout(45000),
  });

  if (!res.ok) {
    const errText = await res.text().catch(() => res.statusText);
    throw new Error(`OpenAI Base URL (${res.status}): ${errText.slice(0, 200)}`);
  }

  const data = (await res.json()) as {
    choices?: Array<{ message?: { content?: string } }>;
  };
  return (data.choices?.[0]?.message?.content || '').trim();
}

export async function testAiConnection(
  overrideSettings?: Partial<StudioSettings>,
): Promise<{
  ok: boolean;
  provider: string;
  latencyMs: number;
  message: string;
  models?: string[];
}> {
  const base = loadSettings();
  const effective: StudioSettings = { ...base, ...overrideSettings };
  const started = Date.now();

  if (effective.aiProvider === 'openai_compatible') {
    let baseUrl = '';
    try {
      baseUrl = validateSafeBaseUrl(effective.openaiBaseUrl);
    } catch (err) {
      return {
        ok: false,
        provider: 'openai_compatible',
        latencyMs: 0,
        message: err instanceof Error ? err.message : String(err),
      };
    }

    try {
      const headers: Record<string, string> = {};
      if (process.env.OPENAI_API_KEY) {
        headers.Authorization = `Bearer ${process.env.OPENAI_API_KEY}`;
      }
      const res = await fetch(`${baseUrl}/models`, {
        headers,
        signal: AbortSignal.timeout(8000),
      });
      const latencyMs = Date.now() - started;

      if (!res.ok) {
        return {
          ok: false,
          provider: 'openai_compatible',
          latencyMs,
          message: `استجاب الخادم برمز خطأ (${res.status}) على ${baseUrl}/models`,
        };
      }

      const payload = (await res.json().catch(() => ({}))) as {
        data?: Array<{ id?: string }>;
      };
      const models = Array.isArray(payload.data)
        ? payload.data.map((m) => String(m.id || '')).filter(Boolean).slice(0, 8)
        : [];

      appendLog('success', 'api', `OpenAI Base URL connection verified (${latencyMs}ms): ${baseUrl}`);
      return {
        ok: true,
        provider: 'openai_compatible',
        latencyMs,
        models,
        message: `تم الاتصال بنجاح بـ ${baseUrl} (${latencyMs}ms)`,
      };
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      appendLog('error', 'api', `OpenAI Base URL connection failed: ${msg}`);
      return {
        ok: false,
        provider: 'openai_compatible',
        latencyMs: Date.now() - started,
        message: `تعذر الاتصال بالرابط ${baseUrl}: ${msg}`,
      };
    }
  }

  // Test server-side Gemini connection
  try {
    const ai = getClient();
    const res = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: 'Reply with OK',
      config: { thinkingConfig: { thinkingLevel: ThinkingLevel.LOW } },
    });
    const latencyMs = Date.now() - started;
    appendLog('success', 'api', `Gemini server connection verified (${latencyMs}ms)`);
    return {
      ok: Boolean(res.text),
      provider: 'gemini',
      latencyMs,
      models: ['gemini-4-hydrogen', 'gemini-4-neon'],
      message: `تم التحقق من اتصال Gemini API بنجاح (${latencyMs}ms)`,
    };
  } catch (err) {
    const msg = err instanceof Error ? err.message : String(err);
    return {
      ok: false,
      provider: 'gemini',
      latencyMs: Date.now() - started,
      message: msg,
    };
  }
}

const VISUAL_STYLE_BIBLE = `دستور الستايل البصري المعتمد (Visual Style Bible):
- الأبعاد: فيديو أفقي 16:9 (1920x1080) مع هوامش أمان صارمة (Safe-Zone 6% يمين/يسار، 11% أعلى لتفادي شارة البث وصورة الراوي، 21% أسفل لتفادي شريط الترجمة).
- أسلوب الرسم: أنيميشن 2D كرتوني غني بالتفاصيل، خطوط تحديد خارجية سوداء واضحة (Thick Black Outlines)، تلوين Cel-Shaded متناسق، تعبيرات وجه حية (رمش العين، حركة الحواجب والفم، إيماءات اليدين).
- الخلفيات والطبقات: شوارع عربية، محلات بلافتات عربية واضحة، مكاتب، مولات، غرف، مع عمق Parallax.
- واجهة الفيديو: شارة علوية يسرى (● مباشر | اليوم الأول | ...), دائرة الراوي العلوية اليمنى, شريط ترجمة سفلي داكن شبه شفاف بتلوين الكلمات المفتاحية بالأصفر (#FACC15).`;

export async function generateVideoIdeas(topicHint: string): Promise<ScriptIdea[]> {
  const settings = loadSettings();
  const prompt = `اقترح 4 أفكار فيديوهات أنيميشن 2D قصصية مشوقة باللغة العربية مناسبة لأسلوب السرد السريع والرسوم الكرتونية. ${topicHint ? `المجال أو الفكرة المطلوبة: "${topicHint}".` : ''}`;

  if (settings.aiProvider === 'openai_compatible') {
    const text = await callOpenAICompatibleText(
      settings,
      `${prompt}\nأعد JSON بالصيغة: {"ideas":[{"title":"...","hook":"...","angle":"...","estimatedSeconds":45}]}`,
      true,
    );
    const parsed = JSON.parse(text || '{}');
    const list = Array.isArray(parsed) ? parsed : parsed.ideas || [];
    return list.map((item: Omit<ScriptIdea, 'id'>, idx: number) => ({
      id: `idea-${Date.now()}-${idx}`,
      ...item,
    }));
  }

  const ai = getClient();
  appendLog('info', 'api', `Generating video ideas via gemini-4-hydrogen for hint: ${topicHint || 'general'}`);

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.ARRAY,
        items: {
          type: Type.OBJECT,
          properties: {
            title: { type: Type.STRING },
            hook: { type: Type.STRING },
            angle: { type: Type.STRING },
            estimatedSeconds: { type: Type.INTEGER },
          },
          required: ['title', 'hook', 'angle', 'estimatedSeconds'],
        },
      },
    },
  });

  const parsed = JSON.parse(response.text || '[]') as Array<Omit<ScriptIdea, 'id'>>;
  appendLog('success', 'api', `Generated ${parsed.length} Arabic story ideas`);
  return parsed.map((item, idx) => ({
    id: `idea-${Date.now()}-${idx}`,
    ...item,
  }));
}

export async function generateCleanNarrationScript(
  ideaTitle: string,
  hookOrNotes: string,
  targetSeconds = 45,
): Promise<{ rawScript: string; cleanScript: string }> {
  const settings = loadSettings();
  const prompt = `اكتب سكريبت سرد عربي كامل ومشوق لفيديو أنيميشن 2D بعنوان: "${ideaTitle}".
تفاصيل إضافية: "${hookOrNotes || 'أسلوب قصصي سريع وجذاب'}".
المدة المستهدفة: حوالي ${targetSeconds} ثانية.
قواعد صارمة:
1. اكتب نص السرد الصوتي فقط بدون أي أقواس، بدون عناوين مشاهد، بدون رموز نجوم أو ترقيم، وبدون سطور فارغة.
2. جمل قصيرة متماسكة بعلامات ترقيم سليمة لتعمل مباشرة في محركات تحويل النص إلى صوت (TTS).`;

  if (settings.aiProvider === 'openai_compatible') {
    const rawScript = await callOpenAICompatibleText(settings, prompt);
    return { rawScript, cleanScript: cleanScriptForTTS(rawScript) };
  }

  const ai = getClient();
  appendLog('info', 'api', `Generating Zero-Gaps narration script via gemini-4-hydrogen for "${ideaTitle}"`);

  const response = await ai.models.generateContent({
    model: 'gemini-4-hydrogen',
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const rawScript = (response.text || '').trim();
  const cleanScript = cleanScriptForTTS(rawScript);
  appendLog('success', 'api', `Generated clean TTS script (${cleanScript.split(/\s+/).length} words)`);
  return { rawScript, cleanScript };
}

export async function engineerScenesFromTiming(
  segments: TimedSegment[],
  projectTitle: string,
): Promise<ScenePlan[]> {
  const settings = loadSettings();
  const segmentsSummary = segments
    .map(
      (s) =>
        `[${s.index}] (${s.start.toFixed(2)}s - ${s.end.toFixed(2)}s | الثلث الأول: ${s.fractions.firstThird[0].toFixed(2)}-${s.fractions.firstThird[1].toFixed(2)}s): ${s.text}`,
    )
    .join('\n');

  const scenePrompt = `${VISUAL_STYLE_BIBLE}

اسم المشروع: "${projectTitle}"
حوّل الجمل المرقمة التالية إلى خطة مشاهد بصرية غنية ومفصلة بنفس العدد والترتيب تماماً:
${segmentsSummary}

لكل مشهد أعد:
- title: عنوان المشهد بالعربية
- highlightedKeywords: 1-2 كلمة مفتاحية من الجملة تبرز بالأصفر (#FACC15)
- cameraMotion: أحد القيم ('static' | 'zoom_in' | 'zoom_out' | 'pan_left' | 'pan_right' | 'split_3way')
- environment: أحد القيم ('city_street' | 'office' | 'bedroom' | 'mall' | 'grocery' | 'bank_phone' | 'split_stage')
- hudLabel: نص الشارة العلوية مثل "اليوم الأول | 07:07 صباحاً"
- hudCounter: نص اختياري مثل "رصيد فيصل: 100$" أو ""
- characterName: اسم الشخصية الظاهرة
- characterAge: العمر أو الصفة مثل "23 سنة"
- characterMood: أحد القيم ('happy' | 'shocked' | 'sad' | 'smug' | 'determined')
- calloutText: فقاعة نصية بارزة أو ""
- shopSigns: مصفوفة 1 إلى 3 نصوص للافتات عربية في الخلفية
- particles: أحد القيم ('none' | 'money' | 'sparkles' | 'confetti')
- visualPrompt: وصف بصري عميق ومكثف يشرح الكاميرا، الوضعية، تعبير الوجه، الملابس، الخلفية، وتوقيت دخول العناصر حسب الأثلاث الزمنية`;

  let aiScenes: Array<Record<string, unknown>> = [];

  if (settings.aiProvider === 'openai_compatible') {
    const text = await callOpenAICompatibleText(
      settings,
      `${scenePrompt}\nأعد JSON بالصيغة: {"scenes":[{...}]}`,
      true,
    );
    const parsed = JSON.parse(text || '{}');
    aiScenes = Array.isArray(parsed) ? parsed : parsed.scenes || [];
  } else {
    const ai = getClient();
    appendLog('info', 'api', `Engineering ${segments.length} visual scenes via gemini-4-neon`);

    const response = await ai.models.generateContent({
      model: 'gemini-4-neon',
      contents: scenePrompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.MEDIUM },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              index: { type: Type.INTEGER },
              title: { type: Type.STRING },
              highlightedKeywords: { type: Type.ARRAY, items: { type: Type.STRING } },
              cameraMotion: { type: Type.STRING },
              environment: { type: Type.STRING },
              hudLabel: { type: Type.STRING },
              hudCounter: { type: Type.STRING },
              characterName: { type: Type.STRING },
              characterAge: { type: Type.STRING },
              characterMood: { type: Type.STRING },
              calloutText: { type: Type.STRING },
              shopSigns: { type: Type.ARRAY, items: { type: Type.STRING } },
              particles: { type: Type.STRING },
              visualPrompt: { type: Type.STRING },
            },
            required: [
              'index',
              'title',
              'highlightedKeywords',
              'cameraMotion',
              'environment',
              'hudLabel',
              'characterMood',
              'shopSigns',
              'particles',
              'visualPrompt',
            ],
          },
        },
      },
    });

    aiScenes = JSON.parse(response.text || '[]') as Array<Record<string, unknown>>;
  }
  const validMotions = new Set(['static', 'zoom_in', 'zoom_out', 'pan_left', 'pan_right', 'split_3way']);
  const validEnvs = new Set(['city_street', 'office', 'bedroom', 'mall', 'grocery', 'bank_phone', 'split_stage']);
  const validMoods = new Set(['happy', 'shocked', 'sad', 'smug', 'determined']);
  const validParticles = new Set(['none', 'money', 'sparkles', 'confetti']);

  const engineered: ScenePlan[] = segments.map((seg, i) => {
    const match = aiScenes[i] || {};
    const motion = validMotions.has(String(match.cameraMotion))
      ? (match.cameraMotion as ScenePlan['cameraMotion'])
      : 'zoom_in';
    const env = validEnvs.has(String(match.environment))
      ? (match.environment as ScenePlan['environment'])
      : 'city_street';
    const mood = validMoods.has(String(match.characterMood))
      ? (match.characterMood as ScenePlan['characterMood'])
      : 'happy';
    const particles = validParticles.has(String(match.particles))
      ? (match.particles as ScenePlan['particles'])
      : 'none';
    const keywords =
      Array.isArray(match.highlightedKeywords) && match.highlightedKeywords.length > 0
        ? match.highlightedKeywords.map(String)
        : extractHighlightedKeywords(seg.text);

    return {
      index: seg.index,
      title: String(match.title || `المشهد ${seg.index}`),
      narration: seg.text,
      highlightedKeywords: keywords,
      start: seg.start,
      end: seg.end,
      cameraMotion: motion,
      environment: env,
      hudLabel: String(match.hudLabel || 'اليوم الأول | 07:07 صباحاً'),
      hudCounter: match.hudCounter ? String(match.hudCounter) : undefined,
      characterName: match.characterName ? String(match.characterName) : undefined,
      characterAge: match.characterAge ? String(match.characterAge) : undefined,
      characterMood: mood,
      calloutText: match.calloutText ? String(match.calloutText) : undefined,
      shopSigns: Array.isArray(match.shopSigns) ? match.shopSigns.map(String).slice(0, 3) : ['بقالة السعادة'],
      particles,
      visualPrompt: String(match.visualPrompt || seg.text),
      safeZoneMarginPct: 6,
      elements: [
        {
          id: `s${seg.index}-char`,
          type: motion === 'split_3way' ? 'split_panel' : 'character',
          label: String(match.characterName || `الشخصية ${seg.index}`),
          xPct: motion === 'split_3way' ? 8 : 34,
          yPct: 20,
          wPct: motion === 'split_3way' ? 84 : 32,
          hPct: 54,
          enterAtFraction: 0,
        },
        ...(match.calloutText
          ? [
              {
                id: `s${seg.index}-callout`,
                type: 'callout' as const,
                label: String(match.calloutText),
                xPct: 36,
                yPct: 14,
                wPct: 26,
                hPct: 12,
                enterAtFraction: 0.35,
              },
            ]
          : []),
      ],
      renderEngine: 'hyperframes',
      generatedCode: '',
      qaStatus: 'pending',
    };
  });

  appendLog('success', 'api', `Engineered ${engineered.length} scenes cleanly`);
  return engineered;
}

export async function generateSceneCode(
  scene: ScenePlan,
  engine: 'hyperframes' | 'manim',
): Promise<string> {
  const settings = loadSettings();
  const prompt =
    engine === 'hyperframes'
      ? `اكتب كود HTML/CSS/GSAP متكامل لمشهد HyperFrames أفقي 1920x1080 للمشهد التالي:
العنوان: ${scene.title}
المدة: ${(scene.end - scene.start).toFixed(2)} ثانية
الوصف البصري: ${scene.visualPrompt}
اللافتات العربية: ${scene.shopSigns.join('، ')}
النص السفلي: ${scene.narration}
احترم منطقة الأمان Safe-Zone (6% جانبي، 11% علوي، 21% سفلي) وأسلوب الخطوط السوداء السميكة Cel-Shaded. أعد الكود فقط دون شرح.`
      : `اكتب كود Python Manim احترافي (class Scene${scene.index}(Scene):) بدقة 16:9 للمشهد التالي:
العنوان: ${scene.title}
المدة: ${(scene.end - scene.start).toFixed(2)} ثانية
الوصف البصري: ${scene.visualPrompt}
النص: ${scene.narration}
أعد كود بايثون فقط دون شرح.`;

  if (settings.aiProvider === 'openai_compatible') {
    const raw = await callOpenAICompatibleText(settings, prompt);
    return raw.replace(/^```[a-zA-Z]*\n?/, '').replace(/\n?```$/, '').trim();
  }

  const ai = getClient();
  appendLog('info', engine, `Generating ${engine} code for Scene #${scene.index} via gemini-4-neon`);

  const response = await ai.models.generateContent({
    model: 'gemini-4-neon',
    contents: prompt,
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
    },
  });

  const cleaned = (response.text || '')
    .replace(/^```[a-zA-Z]*\n?/, '')
    .replace(/\n?```$/, '')
    .trim();
  appendLog('success', engine, `Generated ${engine} code (${cleaned.length} chars) for Scene #${scene.index}`);
  return cleaned;
}

export async function inspectSceneFrameWithVision(
  scene: ScenePlan,
  pngBase64: string,
): Promise<{
  passed: boolean;
  notes: string;
  adjustmentsNeeded: boolean;
  recommendedMarginPct: number;
}> {
  const ai = getClient();
  const base64Data = pngBase64.replace(/^data:image\/\w+;base64,/, '');
  appendLog('info', 'vision', `Running Gemini Vision Auto-QA on Scene #${scene.index}`);

  const response = await ai.models.generateContent({
    model: 'gemini-4-neon',
    contents: {
      parts: [
        {
          inlineData: {
            mimeType: 'image/png',
            data: base64Data,
          },
        },
        {
          text: `افحص هذه اللقطة (16:9) من المشهد رقم #${scene.index} ("${scene.title}") بصفتك مخرج فحص بصري:
1. هل يوجد أي عنصر أو شخصية أو لافتة مقصوصة من أطراف الشاشة؟
2. هل يوجد تداخل بين العناصر والشارة العلوية اليسرى أو صورة الراوي العلوية اليمنى أو شريط الترجمة السفلي؟
3. هل النص العربي واضح ومقروء؟
أعد JSON منظم.`,
        },
      ],
    },
    config: {
      thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
      responseMimeType: 'application/json',
      responseSchema: {
        type: Type.OBJECT,
        properties: {
          passed: { type: Type.BOOLEAN },
          notes: { type: Type.STRING },
          adjustmentsNeeded: { type: Type.BOOLEAN },
          recommendedMarginPct: { type: Type.NUMBER },
        },
        required: ['passed', 'notes', 'adjustmentsNeeded', 'recommendedMarginPct'],
      },
    },
  });

  const result = JSON.parse(response.text || '{}');
  appendLog(
    result.passed ? 'success' : 'warn',
    'vision',
    `Vision QA Scene #${scene.index}: ${result.notes || 'checked'}`,
  );
  return {
    passed: Boolean(result.passed),
    notes: String(result.notes || 'تم الفحص البصري'),
    adjustmentsNeeded: Boolean(result.adjustmentsNeeded),
    recommendedMarginPct: Number(result.recommendedMarginPct || 6),
  };
}

export async function distributeSfxWithAI(
  segments: TimedSegment[],
  scenes: ScenePlan[],
): Promise<SfxTrackItem[]> {
  const settings = loadSettings();
  const sceneSummary = segments
    .map((seg, i) => {
      const sc = scenes[i];
      return `المشهد [${seg.index}] (${seg.start.toFixed(2)}s -> ${seg.end.toFixed(2)}s): "${seg.text}" | الجو: ${sc?.environment || 'city_street'} | الفقاعة: ${sc?.calloutText || 'لا يوجد'}`;
    })
    .join('\n');

  const sfxPrompt = `وزّع مؤثرات صوتية ذكية ودقيقة زمنياً على المشاهد التالية باستخدام الكسور الزمنية المناسبة (0% - 100% داخل كل مشهد).
المؤثرات المدمجة المتاحة (presetKey):
whoosh, cash_register, pop, ding, shock_hit, crowd_cheer, door_slam, typing, ambient_city

المشاهد:
${sceneSummary}

اختر من 4 إلى 8 مؤثرات فقط في النقاط الدرامية الأهم دون إفراط.`;

  let rawList: Array<Record<string, unknown>> = [];

  if (settings.aiProvider === 'openai_compatible') {
    const text = await callOpenAICompatibleText(
      settings,
      `${sfxPrompt}\nأعد JSON بالصيغة: {"items":[{"name":"...","presetKey":"whoosh","sceneIndex":1,"fractionPct":25,"triggerWord":"","duration":0.8}]}`,
      true,
    );
    const parsed = JSON.parse(text || '{}');
    rawList = Array.isArray(parsed) ? parsed : parsed.items || [];
  } else {
    const ai = getClient();
    appendLog('info', 'api', `Distributing smart SFX via gemini-4-hydrogen for ${scenes.length} scenes`);

    const response = await ai.models.generateContent({
      model: 'gemini-4-hydrogen',
      contents: sfxPrompt,
      config: {
        thinkingConfig: { thinkingLevel: ThinkingLevel.LOW },
        responseMimeType: 'application/json',
        responseSchema: {
          type: Type.ARRAY,
          items: {
            type: Type.OBJECT,
            properties: {
              name: { type: Type.STRING },
              presetKey: { type: Type.STRING },
              sceneIndex: { type: Type.INTEGER },
              fractionPct: { type: Type.NUMBER },
              triggerWord: { type: Type.STRING },
              duration: { type: Type.NUMBER },
            },
            required: ['name', 'presetKey', 'sceneIndex', 'fractionPct', 'duration'],
          },
        },
      },
    });

    rawList = JSON.parse(response.text || '[]') as Array<Record<string, unknown>>;
  }
  const validPresets = new Set([
    'whoosh',
    'cash_register',
    'pop',
    'ding',
    'shock_hit',
    'crowd_cheer',
    'door_slam',
    'typing',
    'ambient_city',
  ]);

  const items: SfxTrackItem[] = rawList.map((item, idx) => {
    const sceneIdx = Math.max(1, Math.min(segments.length, Number(item.sceneIndex || 1)));
    const seg = segments[sceneIdx - 1];
    const fracPct = Math.max(0, Math.min(95, Number(item.fractionPct || 25)));
    const time = Math.round((seg.start + (seg.duration * fracPct) / 100) * 100) / 100;
    const thirdName =
      fracPct < 33 ? 'الثلث الأول' : fracPct < 66 ? 'الثلث الثاني' : 'الثلث الأخير';
    const presetKey = validPresets.has(String(item.presetKey))
      ? (item.presetKey as SfxTrackItem['presetKey'])
      : 'pop';

    return {
      id: `sfx-ai-${Date.now()}-${idx}`,
      name: String(item.name || 'مؤثر صوتي'),
      sourceType: 'ai',
      presetKey,
      sceneIndex: sceneIdx,
      fractionLabel: `${thirdName} (${Math.round(fracPct)}%)`,
      triggerWord: item.triggerWord ? String(item.triggerWord) : undefined,
      time,
      duration: Math.max(0.3, Math.min(3.0, Number(item.duration || 0.8))),
      gain: 0.35,
    };
  });

  appendLog('success', 'api', `AI distributed ${items.length} SFX cues across timeline`);
  return items;
}
