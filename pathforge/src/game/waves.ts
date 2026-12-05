// 15 波配置（写死数组），按关卡难度缩放
import { type WaveDef } from './types';

export const WAVE_COUNT = 15;

/** 每 5 波一个精英波，最后一波 BOSS */
export const WAVES: WaveDef[] = [
  // 1
  { entries: [{ kind: 'grunt', count: 6, interval: 1.2, delay: 0 }] },
  // 2
  { entries: [{ kind: 'grunt', count: 8, interval: 1.0, delay: 0 }] },
  // 3
  {
    entries: [
      { kind: 'grunt', count: 6, interval: 1.1, delay: 0 },
      { kind: 'runner', count: 4, interval: 0.9, delay: 4 },
    ],
  },
  // 4
  { entries: [{ kind: 'runner', count: 10, interval: 0.7, delay: 0 }] },
  // 5（精英）
  {
    elite: true,
    entries: [
      { kind: 'grunt', count: 10, interval: 0.8, delay: 0 },
      { kind: 'tank', count: 3, interval: 2.5, delay: 3 },
    ],
  },
  // 6
  {
    entries: [
      { kind: 'grunt', count: 8, interval: 1.0, delay: 0 },
      { kind: 'flyer', count: 4, interval: 1.5, delay: 5 },
    ],
  },
  // 7
  {
    entries: [
      { kind: 'splitter', count: 6, interval: 1.4, delay: 0 },
      { kind: 'shielded', count: 3, interval: 2.0, delay: 4 },
    ],
  },
  // 8
  {
    entries: [
      { kind: 'runner', count: 12, interval: 0.55, delay: 0 },
      { kind: 'ghost', count: 5, interval: 1.3, delay: 3 },
    ],
  },
  // 9
  {
    entries: [
      { kind: 'tank', count: 5, interval: 2.0, delay: 0 },
      { kind: 'healer', count: 2, interval: 3.0, delay: 4 },
      { kind: 'grunt', count: 10, interval: 0.8, delay: 2 },
    ],
  },
  // 10（精英）
  {
    elite: true,
    entries: [
      { kind: 'splitter', count: 8, interval: 1.2, delay: 0 },
      { kind: 'shielded', count: 4, interval: 2.0, delay: 3 },
      { kind: 'tank', count: 4, interval: 2.2, delay: 6 },
      { kind: 'flyer', count: 4, interval: 1.4, delay: 9 },
    ],
  },
  // 11
  {
    entries: [
      { kind: 'runner', count: 15, interval: 0.5, delay: 0 },
      { kind: 'ghost', count: 6, interval: 1.2, delay: 3 },
      { kind: 'splitter', count: 5, interval: 1.5, delay: 6 },
    ],
  },
  // 12
  {
    entries: [
      { kind: 'tank', count: 6, interval: 1.8, delay: 0 },
      { kind: 'healer', count: 3, interval: 2.8, delay: 3 },
      { kind: 'flyer', count: 8, interval: 1.1, delay: 5 },
    ],
  },
  // 13
  {
    entries: [
      { kind: 'grunt', count: 20, interval: 0.4, delay: 0 },
      { kind: 'shielded', count: 5, interval: 1.8, delay: 4 },
      { kind: 'splitter', count: 6, interval: 1.3, delay: 7 },
    ],
  },
  // 14
  {
    entries: [
      { kind: 'tank', count: 8, interval: 1.5, delay: 0 },
      { kind: 'runner', count: 15, interval: 0.45, delay: 2 },
      { kind: 'ghost', count: 6, interval: 1.2, delay: 5 },
      { kind: 'healer', count: 3, interval: 2.5, delay: 8 },
    ],
  },
  // 15（BOSS）
  {
    boss: true,
    entries: [
      { kind: 'boss', count: 1, interval: 1, delay: 0 },
      { kind: 'shielded', count: 4, interval: 2.0, delay: 4 },
      { kind: 'grunt', count: 10, interval: 1.2, delay: 6 },
      { kind: 'flyer', count: 6, interval: 1.5, delay: 12 },
    ],
  },
];

/** 这一波一共有多少怪（用于判断本波是否出完） */
export function waveTotal(w: WaveDef): number {
  return w.entries.reduce((s, e) => s + e.count, 0);
}

/** 取某关卡的第 n 波（1-based）。关卡波数不足时截断 */
export function waveForLevel(levelWaves: number, wave: number): WaveDef | undefined {
  if (wave < 1) return undefined;
  const idx = Math.round(((wave - 1) / Math.max(1, levelWaves - 1)) * (WAVES.length - 1));
  return WAVES[Math.max(0, Math.min(WAVES.length - 1, idx))];
}
