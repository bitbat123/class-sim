// 图片上传：压缩成 base64 后插入 Markdown
// 不依赖云存储，避免额外的权限/域名配置
import { useRef, useState } from 'react';
import type { Theme } from '../themes';

/** 压缩限制 */
const MAX_WIDTH = 1400;      // 最长边（宽度）
const MAX_HEIGHT = 1400;
const QUALITY = 0.82;
const HARD_LIMIT = 3 * 1024 * 1024;  // 单张压缩后上限 3MB（base64 后约 4MB）

/**
 * 把图片文件压缩成 dataURL。
 * - 支持 png/jpg/gif/webp
 * - 超过尺寸会等比缩小
 * - 超过字节上限会降质重压
 */
export function compressImage(file: File): Promise<{ dataUrl: string; width: number; height: number; bytes: number }> {
  return new Promise((resolve, reject) => {
    if (!/^image\//i.test(file.type)) {
      reject(new Error('不是图片文件'));
      return;
    }
    // SVG 直接读（不做 canvas 压缩，否则会失去矢量）
    if (/svg/i.test(file.type)) {
      const reader = new FileReader();
      reader.onload = () => {
        const dataUrl = String(reader.result);
        resolve({ dataUrl, width: 0, height: 0, bytes: dataUrl.length });
      };
      reader.onerror = () => reject(new Error('读取失败'));
      reader.readAsDataURL(file);
      return;
    }

    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        let w = img.width;
        let h = img.height;
        const scale = Math.min(1, MAX_WIDTH / w, MAX_HEIGHT / h);
        w = Math.round(w * scale);
        h = Math.round(h * scale);

        const canvas = document.createElement('canvas');
        canvas.width = w;
        canvas.height = h;
        const ctx = canvas.getContext('2d');
        if (!ctx) { reject(new Error('浏览器不支持 canvas')); return; }
        // 白底，避免透明 PNG 转 JPEG 后变黑
        ctx.fillStyle = '#ffffff';
        ctx.fillRect(0, 0, w, h);
        ctx.drawImage(img, 0, 0, w, h);

        // 优先 JPEG（体积小）；带透明的 PNG 保留 PNG
        const keepPng = /png/i.test(file.type);
        let dataUrl = canvas.toDataURL(keepPng ? 'image/png' : 'image/jpeg', QUALITY);

        // 仍然太大就降质
        let q = QUALITY;
        while (dataUrl.length > HARD_LIMIT && q > 0.35) {
          q -= 0.12;
          dataUrl = canvas.toDataURL('image/jpeg', q);
        }
        if (dataUrl.length > HARD_LIMIT) {
          reject(new Error(`图片太大（压缩后 ${(dataUrl.length / 1024 / 1024).toFixed(1)}MB），请裁剪后重试`));
          return;
        }
        resolve({ dataUrl, width: w, height: h, bytes: dataUrl.length });
      };
      img.onerror = () => reject(new Error('图片格式不支持'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('读取失败'));
    reader.readAsDataURL(file);
  });
}

interface Props {
  theme: Theme;
  /** 插入到光标处的 Markdown 文本 */
  onInsert: (markdown: string) => void;
  /** 也支持粘贴 URL */
  compact?: boolean;
}

export default function ImageUploader({ theme, onInsert, compact }: Props) {
  const fileRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [url, setUrl] = useState('');
  const [showUrl, setShowUrl] = useState(false);

  const handleFiles = async (files: FileList | null) => {
    if (!files || !files.length) return;
    setBusy(true);
    const parts: string[] = [];
    for (const f of Array.from(files)) {
      try {
        const r = await compressImage(f);
        // 用 Markdown 图片语法插入，alt 用文件名
        parts.push(`![${f.name.replace(/[\[\]]/g, '')}](${r.dataUrl})`);
      } catch (e: any) {
        parts.push(`<!-- 图片上传失败：${f.name} - ${e?.message || '未知错误'} -->`);
      }
    }
    setBusy(false);
    if (parts.length) onInsert(parts.join('\n\n') + '\n');
  };

  const insertUrl = () => {
    const u = url.trim();
    if (!u) return;
    if (!/^(https?:\/\/|\/|\.{1,2}\/)/i.test(u)) {
      alert('请输入 http(s):// 开头的图片地址，或以 / 开头的站内路径');
      return;
    }
    onInsert(`![](${u})\n`);
    setUrl('');
    setShowUrl(false);
  };

  return (
    <div style={{ position: 'relative', display: 'inline-flex', alignItems: 'center', gap: 6 }}>
      <button
        onClick={() => fileRef.current?.click()}
        disabled={busy}
        title="上传图片（会自动压缩后插入）"
        style={{
          background: 'transparent',
          border: `1px solid ${theme.border}`,
          color: busy ? theme.muted : theme.text,
          borderRadius: 7,
          padding: compact ? '3px 9px' : '5px 12px',
          fontSize: compact ? 11 : 11.5,
          cursor: busy ? 'wait' : 'pointer',
          font: 'inherit',
          whiteSpace: 'nowrap',
        }}
      >{busy ? '压缩中…' : '🖼 图片'}</button>

      <button
        onClick={() => setShowUrl((v) => !v)}
        title="插入图片链接"
        style={{
          background: 'transparent',
          border: `1px solid ${theme.border}`,
          color: theme.muted,
          borderRadius: 7,
          padding: compact ? '3px 9px' : '5px 12px',
          fontSize: compact ? 11 : 11.5,
          cursor: 'pointer',
          font: 'inherit',
          whiteSpace: 'nowrap',
        }}
      >链接</button>

      <input
        ref={fileRef}
        type="file"
        accept="image/png,image/jpeg,image/gif,image/webp,image/svg+xml"
        multiple
        style={{ display: 'none' }}
        onChange={(e) => { handleFiles(e.target.files); e.target.value = ''; }}
      />

      {showUrl && (
        <div style={{
          position: 'absolute', top: 'calc(100% + 6px)', right: 0, zIndex: 90,
          display: 'flex', gap: 6, padding: 8,
          background: theme.panel2, border: `1px solid ${theme.border}`,
          borderRadius: 9, boxShadow: '0 10px 30px rgba(0,0,0,0.5)',
          // 用 min() 保证窄屏也不会溢出，并且靠右展开
          width: 'min(340px, 78vw)',
          maxWidth: 'calc(100vw - 40px)',
        }}>
          <input
            autoFocus
            value={url}
            onChange={(e) => setUrl(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter') insertUrl(); if (e.key === 'Escape') setShowUrl(false); }}
            placeholder="https://… 或 /images/a.png"
            style={{
              flex: 1, background: 'transparent',
              border: `1px solid ${theme.border}`, color: theme.text,
              borderRadius: 6, padding: '5px 9px', fontSize: 11.5,
              font: 'inherit', outline: 'none', minWidth: 0,
            }}
          />
          <button onClick={insertUrl} style={{
            background: theme.accent, border: 0, color: '#04141a',
            borderRadius: 6, padding: '5px 12px', fontSize: 11.5,
            fontWeight: 700, cursor: 'pointer', font: 'inherit',
          }}>插入</button>
        </div>
      )}
    </div>
  );
}
