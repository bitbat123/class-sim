import ReactDOM from 'react-dom/client';
import App from './App';

// 全局样式：重置和滚动条
const style = document.createElement('style');
style.textContent = `
  * { box-sizing: border-box; }
  html, body, #root { margin: 0; padding: 0; min-height: 100vh; }
  body {
    font-family: 'Noto Sans SC', 'Segoe UI', 'PingFang SC', 'Microsoft YaHei', system-ui, sans-serif;
    background: #080f16;
    color: #e6f4ea;
    -webkit-font-smoothing: antialiased;
  }
  ::-webkit-scrollbar { width: 8px; height: 8px; }
  ::-webkit-scrollbar-track { background: transparent; }
  ::-webkit-scrollbar-thumb { background: rgba(148,163,184,0.22); border-radius: 4px; }
  ::-webkit-scrollbar-thumb:hover { background: rgba(148,163,184,0.4); }
  a { color: inherit; }
`;
document.head.appendChild(style);

// 不用 StrictMode：避免 effect 跑两遍
ReactDOM.createRoot(document.getElementById('root')!).render(<App />);

// 移除首屏加载屏：直接删节点，不依赖全局函数，双保险
function removeBoot() {
  const el = document.getElementById('boot');
  if (el && el.parentNode) el.parentNode.removeChild(el);
}
requestAnimationFrame(() => requestAnimationFrame(removeBoot));
setTimeout(removeBoot, 800);
setTimeout(removeBoot, 3000);
