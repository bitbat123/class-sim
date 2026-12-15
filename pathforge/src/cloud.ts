// PathForge 联机：调 auth 云函数
// API key 为公开可安全暴露的 publishable key
import cloudbase from '@cloudbase/js-sdk';

const ENV_ID = 'interim-toucan-d4g2tnti4470549e1';
const PUBLISHABLE_KEY = 'eyJhbGciOiJSUzI1NiIsImtpZCI6ImJiZDBjZTU4LWUwNmUtNDRhZC04N2I2LWZlYWU2MjkzZmUwOSJ9.eyJpc3MiOiJodHRwczovL2ludGVyaW0tdG91Y2FuLWQ0ZzJ0bnRpNDQ3MDU0OWUxLmFwLXNoYW5naGFpLnRjYi1hcGkudGVuY2VudGNsb3VkYXBpLmNvbSIsInN1YiI6ImFub24iLCJhdWQiOiJpbnRlcmltLXRvdWNhbi1kNGcydG50aTQ0NzA1NDllMSIsImV4cCI6NDA5ODA3NTU5MiwiaWF0IjoxNzk0MzkyMzkyLCJub25jZSI6ImJKY04zLVN6UVFLTHdGSDNYN3NGQVEiLCJhdF9oYXNoIjoiYkpjTjMtU3pRUUtMd0ZIM1g3c0ZBUSIsIm5hbWUiOiJBbm9ueW1vdXMiLCJzY29wZSI6ImFub255bW91cyIsInByb2plY3RfaWQiOiJpbnRlcmltLXRvdWNhbi1kNGcydG50aTQ0NzA1NDllMSIsIm1ldGEiOnsicGxhdGZvcm0iOiJQdWJsaXNoYWJsZUtleSJ9LCJyb2xlIjoiYW5vbiIsImlzX2Fub255bW91cyI6dHJ1ZSwiYXBwX21ldGFkYXRhIjp7InByb3ZpZGVyIjoiYW5vbnltb3VzIiwicHJvdmlkZXJzIjpbImFub255bW91cyJdfSwidXNlcl9tZXRhZGF0YSI6eyJuYW1lIjoiQW5vbnltb3VzIn0sInVzZXJfdHlwZSI6IiIsImNsaWVudF90eXBlIjoiY2xpZW50X3VzZXIiLCJpc19zeXN0ZW1fYWRtaW4iOmZhbHNlfQ.TTEpUSgY-NO9zDk0yADRFc1BXgTvXR9KbmIhXLAJ-PvQrgvGQMF9IpdYc-flXJRL6VqUKgrpKQO8flZyd5sDJwA5x1h_Hz94mJCr2NwxYzzXKdmmlA4H90JtSkikanfY63pdjRgoDvWGICby4z4d6bMlEurxq8axk1T7MpelcqTYcOhEWPkmT2vV-s77GGihHw16eePpg0w2ip7d8__r3lyXTEQ7AXJ4_M5aMGF6on1_zjnYXip8MUgX1Dc9GXJYooNtSUp6eJtUivCT4zgAZgEkrLAiqrNJG1UapkBeeRL7T3uLivu6rbO9ySGSzm2kAmRETEX8Q0zWHrw3hjbjtg';

const SHARED_USER = 'Temp';
const SHARED_PASSWORD = 'TestTest123';

let app: any = null;
let loginPromise: Promise<void> | null = null;

function getApp() {
  if (!app) {
    app = (cloudbase as any).init({ env: ENV_ID, persistence: 'local', accessKey: PUBLISHABLE_KEY });
  }
  return app;
}

async function ensureSharedLogin(): Promise<void> {
  const a = getApp();
  if (!loginPromise) {
    loginPromise = (async () => {
      const r: any = await a.auth().signInWithPassword({
        username: SHARED_USER,
        password: SHARED_PASSWORD,
      });
      if (r && r.error) throw new Error('共享账号登录失败');
    })().catch((e) => {
      loginPromise = null;
      throw e;
    });
  }
  return (loginPromise ?? Promise.resolve()) as Promise<void>;
}

/** 主站登录态（localStorage 里由主页写入） */
export function currentUser(): string {
  try { return localStorage.getItem('authUser') || ''; } catch { return ''; }
}

let sessionTried = false;
let sessionUser = '';

/**
 * 确保已用主站账号登录到云函数。
let sessionTried = false;
let sessionUser = '';

/** 读主站登录态（与 OJ / 主页共用 same-origin 的 localStorage） */
function readToken(): string {
  try { return localStorage.getItem('authToken') || ''; } catch { return ''; }
}
function readUser(): string {
  try { return localStorage.getItem('authUser') || ''; } catch { return ''; }
}

/**
 * 云函数用「请求体里的 token」判断身份（没有单独的 session 接口）。
 * 所以这里只负责：确保共享账号已登录（调用权限），并把 token 带上。
 */
async function ensureMainSession(): Promise<string> {
  if (sessionTried && sessionUser) return sessionUser;
  await ensureSharedLogin();
  const token = readToken();
  if (!token) { sessionTried = true; return ''; }
  sessionUser = readUser();
  sessionTried = true;
  return sessionUser || 'token';
}

/** 调用云函数（自动带上主站 token） */
export async function callApi(action: string, data: any = {}): Promise<any> {
  const username = await ensureMainSession();
  if (!username) return { ok: false, message: '请先在主页登录后再联机' };
  await ensureSharedLogin();
  const a = getApp();
  const token = readToken();
  const payload: any = { action, ...data };
  if (token && payload.token === undefined) payload.token = token;
  try {
    const res = await a.callFunction({ name: 'auth', data: payload });
    return res?.result || { ok: false, message: '无返回' };
  } catch (e: any) {
    return { ok: false, message: e?.message || '调用失败' };
  }
}

export { readUser as currentUserCached };
