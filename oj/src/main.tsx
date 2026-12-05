import ReactDOM from 'react-dom/client';
import App from './App';

// 不用 StrictMode：避免 effect 跑两遍
ReactDOM.createRoot(document.getElementById('root')!).render(<App />);
