// 浏览器端本地对战：我和基准程序下一局五子棋，并生成回放帧。
import { createGame, runTurn, snapshot, goDialect } from '@shared/game.js';
import { BASELINES } from '@shared/baselines.js';

const { checkCode, parse, Interpreter } = goDialect;

export const SPEED_MS = 220;

export function runLocalGame(mySrc, oppSrc, myColor = 'black') {
  const errs = checkCode(mySrc);
  if (errs.length) return { frames: [], result: 'invalid', moves: 0, error: errs[0].message };

  const g = createGame();
  const mine = new Interpreter(parse(mySrc));
  const theirs = new Interpreter(parse(BASELINES[oppSrc].src));
  const interpreters = myColor === 'black'
    ? { black: mine, white: theirs }
    : { black: theirs, white: mine };

  const frames = [{ type: 'start', snapshot: snapshot(g) }];
  let guard = 0;
  while (!g.over && guard++ < 240) {
    const colorBefore = g.current;   // 必须在 runTurn 之前取，落子后会换手
    const r = runTurn(g, interpreters);
    frames.push({
      type: 'move',
      snapshot: snapshot(g),
      error: r.error,
      console: colorBefore === 1
        ? { player1: r.console || [], player2: [] }
        : { player1: [], player2: r.console || [] },
    });
  }
  const me = myColor;               // 'black' | 'white'
  const result = g.result === 'draw' ? 'draw' : (g.result === me ? 'me' : 'opponent');
  return { frames, result, moves: g.turn, error: null };
}

export { goDialect, BASELINES };

/**
 * 双方代码直接对弈（联机用）。
 * @param {string} blackSrc 执黑方代码
 * @param {string} whiteSrc 执白方代码
 * @param {'black'|'white'} myColor 我在哪一方（用于把结果换算成「我赢/我输」）
 */
export function runVersusGame(blackSrc, whiteSrc, myColor = 'black') {
  const be = checkCode(blackSrc);
  if (be.length) return { frames: [], result: 'invalid', moves: 0, error: `黑方代码：${be[0].message}` };
  const we = checkCode(whiteSrc);
  if (we.length) return { frames: [], result: 'invalid', moves: 0, error: `白方代码：${we[0].message}` };

  const g = createGame();
  const interpreters = {
    black: new Interpreter(parse(blackSrc)),
    white: new Interpreter(parse(whiteSrc)),
  };

  const frames = [{ type: 'start', snapshot: snapshot(g) }];
  let guard = 0;
  while (!g.over && guard++ < 240) {
    const colorBefore = g.current;
    const r = runTurn(g, interpreters);
    frames.push({
      type: 'move',
      snapshot: snapshot(g),
      error: r.error,
      console: colorBefore === 1
        ? { player1: r.console || [], player2: [] }
        : { player1: [], player2: r.console || [] },
    });
  }
  const result = g.result === 'draw' ? 'draw' : (g.result === myColor ? 'me' : 'opponent');
  return { frames, result, moves: g.turn, error: null };
}