// 调云函数：所有 OJ 请求都走 auth 函数
// 关键：必须先以共享账号 Temp 登录一次，否则 SDK 没有调用权限（EXCEED_AUTHORITY）
// SDK 体积约 950KB，放在独立 chunk 里按需加载（带重试），
// 避免它拖慢首屏；同时让浏览器能并行下载其它 chunk。
let cloudbaseMod: any = null;
let cloudbaseLoading: Promise<any> | null = null;

async function loadCloudbase(): Promise<any> {
  if (cloudbaseMod) return cloudbaseMod;
  if (cloudbaseLoading) return cloudbaseLoading;
  cloudbaseLoading = (async () => {
    let lastErr: any = null;
    for (let i = 0; i < 4; i++) {
      try {
        const m: any = await import('@cloudbase/js-sdk');
        cloudbaseMod = m.default || m;
        return cloudbaseMod;
      } catch (e) {
        lastErr = e;
        await new Promise((r) => setTimeout(r, 800 * (i + 1)));
      }
    }
    cloudbaseLoading = null;
    throw lastErr || new Error('SDK 加载失败');
  })();
  return cloudbaseLoading;
}

const ENV_ID = 'interim-toucan-d4g2tnti4470549e1';
const PUBLISHABLE_KEY = 'eyJhbGciOiJSUzI1NiIsImtpZCI6ImJiZDBjZTU4LWUwNmUtNDRhZC04N2I2LWZlYWU2MjkzZmUwOSJ9.eyJpc3MiOiJodHRwczovL2ludGVyaW0tdG91Y2FuLWQ0ZzJ0bnRpNDQ3MDU0OWUxLmFwLXNoYW5naGFpLnRjYi1hcGkudGVuY2VudGNsb3VkYXBpLmNvbSIsInN1YiI6ImFub24iLCJhdWQiOiJpbnRlcmltLXRvdWNhbi1kNGcydG50aTQ0NzA1NDllMSIsImV4cCI6NDA5ODA3NTU5MiwiaWF0IjoxNzk0MzkyMzkyLCJub25jZSI6ImJKY04zLVN6UVFLTHdGSDNYN3NGQVEiLCJhdF9oYXNoIjoiYkpjTjMtU3pRUUtMd0ZIM1g3c0ZBUSIsIm5hbWUiOiJBbm9ueW1vdXMiLCJzY29wZSI6ImFub255bW91cyIsInByb2plY3RfaWQiOiJpbnRlcmltLXRvdWNhbi1kNGcydG50aTQ0NzA1NDllMSIsIm1ldGEiOnsicGxhdGZvcm0iOiJQdWJsaXNoYWJsZUtleSJ9LCJyb2xlIjoiYW5vbiIsImlzX2Fub255bW91cyI6dHJ1ZSwiYXBwX21ldGFkYXRhIjp7InByb3ZpZGVyIjoiYW5vbnltb3VzIiwicHJvdmlkZXJzIjpbImFub255bW91cyJdfSwidXNlcl9tZXRhZGF0YSI6eyJuYW1lIjoiQW5vbnltb3VzIn0sInVzZXJfdHlwZSI6IiIsImNsaWVudF90eXBlIjoiY2xpZW50X3VzZXIiLCJpc19zeXN0ZW1fYWRtaW4iOmZhbHNlfQ.TTEpUSgY-NO9zDk0yADRFc1BXgTvXR9KbmIhXLAJ-PvQrgvGQMF9IpdYc-flXJRL6VqUKgrpKQO8flZyd5sDJwA5x1h_Hz94mJCr2NwxYzzXKdmmlA4H90JtSkikanfY63pdjRgoDvWGICby4z4d6bMlEurxq8axk1T7MpelcqTYcOhEWPkmT2vV-s77GGihHw16eePpg0w2ip7d8__r3lyXTEQ7AXJ4_M5aMGF6on1_zjnYXip8MUgX1Dc9GXJYooNtSUp6eJtUivCT4zgAZgEkrLAiqrNJG1UapkBeeRL7T3uLivu6rbO9ySGSzm2kAmRETEX8Q0zWHrw3hjbjtg';

const SHARED_USER = 'Temp';
const SHARED_PASSWORD = 'TestTest123';

let app: any = null;
let loginPromise: Promise<void> | null = null;

async function getApp() {
  if (!app) {
    const cb = await loadCloudbase();
    app = cb.init({ env: ENV_ID, persistence: 'local', accessKey: PUBLISHABLE_KEY });
  }
  return app;
}

/** 确保以共享账号登录一次 */
async function ensureSharedLogin(): Promise<void> {
  const a = await getApp();
  if (!loginPromise) {
    loginPromise = (async () => {
      const r: any = await a.auth().signInWithPassword({
        username: SHARED_USER,
        password: SHARED_PASSWORD,
      });
      // SDK 3.x：成功时可能返回 { data } 或直接抛错；失败时 r.error 也可能存在
      if (r && r.error) {
        throw new Error('共享账号登录失败：' + (r.error.message || JSON.stringify(r.error)));
      }
    })().catch((e: any) => {
      loginPromise = null;
      throw e;
    });
  }
  return (loginPromise ?? Promise.resolve()) as Promise<void>;
}

export function getToken(): string {
  try { return localStorage.getItem('authToken') || ''; } catch { return ''; }
}
export function saveToken(t: string) {
  try { localStorage.setItem('authToken', t); } catch { /* ignore */ }
}
export function getUser(): string {
  try { return localStorage.getItem('authUser') || ''; } catch { return ''; }
}
export function saveUser(u: string) {
  try { localStorage.setItem('authUser', u); } catch { /* ignore */ }
}
export function clearToken() {
  try { localStorage.removeItem('authToken'); localStorage.removeItem('authUser'); } catch { /* ignore */ }
}

export interface ApiResult {
  ok: boolean;
  message?: string;
  [key: string]: any;
}

function withTimeout<T>(p: Promise<T>, ms: number, tag: string): Promise<T | { __timeout: string }> {
  return Promise.race([
    p,
    new Promise<any>((resolve) => setTimeout(() => resolve({ __timeout: tag }), ms)),
  ]);
}

export async function callOj(action: string, data: Record<string, any> = {}): Promise<ApiResult> {
  try {
    const lr: any = await withTimeout(ensureSharedLogin(), 25000, 'login');
    if (lr && lr.__timeout) return { ok: false, message: '共享账号登录超时' };

    const token = getToken();
    const payload: any = { action, ...data };
    if (token && payload.token === undefined) payload.token = token;

    const a2 = await getApp();
    const res = await withTimeout(a2.callFunction({ name: 'auth', data: payload }), 90000, action);
    if ((res as any).__timeout) return { ok: false, message: '请求超时，请重试' };

    const r = (res as any) && (res as any).result;
    if (!r) return { ok: false, message: '服务器无响应' };
    if (r.token) saveToken(r.token);
    if (r.username) saveUser(r.username);
    return r;
  } catch (e: any) {
    console.error('[callOj] ' + action, e);
    const msg = (e && e.message) ? e.message : String(e);
    return { ok: false, message: '调用失败：' + msg };
  }
}

/** 登录（复用主站账号） */
export async function login(username: string, password: string): Promise<ApiResult> {
  return callOj('login', { username, password });
}

/** 恢复会话 */
export async function restoreSession(): Promise<ApiResult> {
  const token = getToken();
  if (!token) return { ok: false };
  return callOj('session', { token });
}
