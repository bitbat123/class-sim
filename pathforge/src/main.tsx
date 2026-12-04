import ReactDOM from 'react-dom/client';
import App from './App';
import './styles.css';

// 注意：不要用 StrictMode。
// StrictMode 会把 useEffect 跑两遍，导致 rAF 主循环被启动两次、游戏速度变 2 倍。
// 生产构建没有这个问题，但为了保证开发/生产行为一致，这里直接关掉。
ReactDOM.createRoot(document.getElementById('root')!).render(<App />);
