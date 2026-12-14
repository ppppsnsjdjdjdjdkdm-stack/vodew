export type ThemeId = 'midnight' | 'forest' | 'daylight';

export type LanguageId = 'ar' | 'en';

export type WorkflowStep = 1 | 2 | 3 | 4 | 5 | 6;

export type TranscriptFormat = 'srt' | 'vtt' | 'json' | 'numbered' | 'plain';

export interface ScriptIdea {
  id: string;
  title: string;
  hook: string;
  angle: string;
  estimatedSeconds: number;
}

export interface WordTimestamp {
  word: string;
  start: number;
  end: number;
}

export interface SceneFractions {
  firstThird: [number, number];
  secondThird: [number, number];
  finalThird: [number, number];
}

export interface TimedSegment {
  index: number;
  text: string;
  start: number;
  end: number;
  duration: number;
  wordCount: number;
  charCount: number;
  words: WordTimestamp[];
  fractions: SceneFractions;
}

export interface TimingAnalysis {
  format: TranscriptFormat;
  audioDuration: number;
  totalWords: number;
  totalChars: number;
  wordsPerSecond: number;
  charsPerSecond: number;
  driftCorrectedSec: number;
  segments: TimedSegment[];
}

export interface SceneElementSpec {
  id: string;
  type: 'character' | 'prop' | 'sign' | 'callout' | 'particles' | 'split_panel';
  label: string;
  xPct: number;
  yPct: number;
  wPct: number;
  hPct: number;
  enterAtFraction: number;
  expression?: string;
  color?: string;
}

export type CameraMotion =
  | 'static'
  | 'zoom_in'
  | 'zoom_out'
  | 'pan_left'
  | 'pan_right'
  | 'split_3way';

export type EnvironmentType =
  | 'city_street'
  | 'office'
  | 'bedroom'
  | 'mall'
  | 'grocery'
  | 'bank_phone'
  | 'split_stage';

export type CharacterMood = 'happy' | 'shocked' | 'sad' | 'smug' | 'determined';

export interface ScenePlan {
  index: number;
  title: string;
  narration: string;
  highlightedKeywords: string[];
  start: number;
  end: number;
  cameraMotion: CameraMotion;
  environment: EnvironmentType;
  hudLabel: string;
  hudCounter?: string;
  characterName?: string;
  characterAge?: string;
  characterMood: CharacterMood;
  calloutText?: string;
  shopSigns: string[];
  particles: 'none' | 'money' | 'sparkles' | 'confetti';
  visualPrompt: string;
  safeZoneMarginPct: number;
  elements: SceneElementSpec[];
  renderEngine: 'hyperframes' | 'manim';
  generatedCode: string;
  qaStatus: 'pending' | 'passed' | 'adjusted' | 'warning';
  qaNotes?: string;
  renderedVideoUrl?: string;
}

export type SfxPresetKey =
  | 'whoosh'
  | 'cash_register'
  | 'pop'
  | 'ding'
  | 'shock_hit'
  | 'crowd_cheer'
  | 'door_slam'
  | 'typing'
  | 'ambient_city';

export interface SfxTrackItem {
  id: string;
  name: string;
  sourceType: 'builtin' | 'uploaded' | 'ai';
  presetKey?: SfxPresetKey;
  fileUrl?: string;
  sceneIndex: number;
  fractionLabel: string;
  triggerWord?: string;
  time: number;
  duration: number;
  gain: number;
}

export interface CustomSfxAsset {
  id: string;
  name: string;
  fileUrl: string;
  duration: number;
}

export interface AudioProtectionConfig {
  masterSfxLevel: number;
  maxCeilingPct: number;
  autoDucking: boolean;
  duckingReductionPct: number;
}

export interface AudioAssetInfo {
  fileName: string;
  fileUrl: string;
  duration: number;
  sampleRate?: number;
  channels?: number;
  cleanedWithAutoEditor: boolean;
  waveformPeaks: number[];
}

export interface ProjectData {
  id: string;
  name: string;
  isDemo?: boolean;
  currentStep: WorkflowStep;
  completedSteps: WorkflowStep[];
  statusLabel: string;
  videoReady: boolean;
  updatedAt: string;
  thumbnailType: EnvironmentType;
  ideaTopic: string;
  scriptRaw: string;
  scriptClean: string;
  audio?: AudioAssetInfo;
  transcriptRaw: string;
  timingAnalysis?: TimingAnalysis;
  scenes: ScenePlan[];
  sfxItems: SfxTrackItem[];
  customSfxLibrary: CustomSfxAsset[];
  audioProtection: AudioProtectionConfig;
  exportedVideoUrl?: string;
  exportResolution: '1920x1080' | '1280x720';
  exportFps: 30 | 60;
}

export interface ToolCheckResult {
  id: string;
  name: string;
  installed: boolean;
  boundPermanently: boolean;
  candidateCount: number;
  canAutoInstall: boolean;
  version: string;
  path: string;
  installCmd: string;
  description: string;
}

export interface LogEntry {
  id: string;
  timestamp: string;
  level: 'info' | 'success' | 'warn' | 'error';
  category: 'api' | 'ffmpeg' | 'auto-editor' | 'manim' | 'hyperframes' | 'vision' | 'updater' | 'system';
  message: string;
  command?: string;
}

export interface StudioSettings {
  language: LanguageId;
  aiProvider: 'gemini' | 'openai_compatible';
  openaiBaseUrl: string;
  openaiModel: string;
  openaiKeyConfigured: boolean;
  githubRepo: string;
  githubBranch: string;
  exportResolution: '1920x1080' | '1280x720';
  exportFps: 30 | 60;
  toolPaths: {
    node: string;
    python: string;
    ffmpeg: string;
    ffprobe: string;
    autoEditor: string;
    manim: string;
    hyperframes: string;
  };
  boundToolVersions: Record<string, string>;
  geminiConfigured: boolean;
  activeTextModel: string;
  activeVisionModel: string;
}

export interface DeltaUpdateInfo {
  currentVersion: string;
  latestVersion: string;
  hasUpdate: boolean;
  repo: string;
  branch: string;
  changedFiles: Array<{
    path: string;
    status: 'modified' | 'added';
    sizeKb: number;
  }>;
  changelog: string[];
  checkedAt: string;
}
