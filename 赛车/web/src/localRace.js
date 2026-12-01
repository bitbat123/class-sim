// 浏览器端本地对战：我和基准程序跑同一条赛道。
import { createRace, stepRace, runFrame, snapshot, raceDialect, MAX_TICKS } from '@shared/game.js';
import { BASELINES } from '@shared/baselines.js';

const { checkCode, parse, Interpreter } = raceDialect;

export const SPEED_MS = 24;   // 回放每帧间隔（越小越快）

export function runLocalRace(mySrc, oppSrc, seed = 7) {
  const errs = checkCode(mySrc);
  if (errs.length) return { frames: [], result: 'invalid', ticks: 0, error: errs[0].message };

  const race = createRace(seed);
  const mine = new Interpreter(parse(mySrc));
  const theirs = new Interpreter(parse(BASELINES[oppSrc].src));
  const frames = [{ type: 'start', snapshot: snapshot(race) }];

  let guard = 0;
  while (!race.over && guard++ < MAX_TICKS + 10) {
    const a = runFrame(race, 0, mine);
    const b = runFrame(race, 1, theirs);
    stepRace(race);
    // 每 2 帧录一帧，回放不至于太长
    if (race.tick % 2 === 0 || race.over) frames.push({
      type: 'tick',
      snapshot: snapshot(race),
      console: { player1: a.console || [], player2: b.console || [] },
    });
  }
  const result = race.result === 'draw' ? 'draw' : (race.result === 'car1' ? 'me' : 'opponent');
  return { frames, result, ticks: race.tick, error: null };
}

/**
 * 双方代码直接对跑（联机用）。
 * @param {string} car1Src 先出场的一方代码（对应 car1）
 * @param {string} car2Src 对手代码
 * @param {number} seed 赛道种子（双方必须一致）
 * @param {'car1'|'car2'} mySeat 我在哪一方
 */
export function runVersusRace(car1Src, car2Src, seed = 7, mySeat = 'car1') {
  const e1 = checkCode(car1Src);
  if (e1.length) return { frames: [], result: 'invalid', ticks: 0, error: `玩家1 代码：${e1[0].message}` };
  const e2 = checkCode(car2Src);
  if (e2.length) return { frames: [], result: 'invalid', ticks: 0, error: `玩家2 代码：${e2[0].message}` };

  const race = createRace(seed);
  const p1 = new Interpreter(parse(car1Src));
  const p2 = new Interpreter(parse(car2Src));
  const frames = [{ type: 'start', snapshot: snapshot(race) }];

  let guard = 0;
  while (!race.over && guard++ < MAX_TICKS + 10) {
    const a = runFrame(race, 0, p1);
    const b = runFrame(race, 1, p2);
    stepRace(race);
    if (race.tick % 2 === 0 || race.over) frames.push({
      type: 'tick',
      snapshot: snapshot(race),
      console: { player1: a.console || [], player2: b.console || [] },
    });
  }
  const result = race.result === 'draw' ? 'draw'
    : (race.result === mySeat ? 'me' : 'opponent');
  return { frames, result, ticks: race.tick, error: null };
}