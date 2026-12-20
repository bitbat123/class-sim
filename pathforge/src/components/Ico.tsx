// 统一的矢量图标：全部内联 SVG，替代 Emoji
import type { CSSProperties } from 'react';
import type { CellType, TowerKind } from '../game/types';

type Name =
  | 'wall' | 'swamp' | 'portal' | 'conveyor' | 'spike' | 'node'
  | 'arrow' | 'cannon' | 'frost' | 'poison' | 'laser' | 'chain' | 'missile' | 'aura' | 'lava' | 'glacier'
  | 'hammer' | 'play' | 'pause' | 'speed' | 'map' | 'gold' | 'heart' | 'wave' | 'skull' | 'book' | 'gear';

const TERRAIN_KEY: Record<string, Name> = {
  Wall: 'wall', Swamp: 'swamp', Portal: 'portal', Conveyor: 'conveyor',
  Spike: 'spike', Node: 'node',
};

export function terrainIcon(cell: CellType): Name {
  return TERRAIN_KEY[cell] ?? 'node';
}

export function towerIcon(kind: TowerKind): Name {
  return kind as Name;
}

export default function Ico({
  name, size = 16, color = 'currentColor', style,
}: { name: Name; size?: number; color?: string; style?: CSSProperties }) {
  const s = { width: size, height: size, display: 'block', ...style } as CSSProperties;
  const p = { fill: 'none', stroke: color, strokeWidth: 1.7, strokeLinecap: 'round' as const, strokeLinejoin: 'round' as const };

  switch (name) {
    case 'wall':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <rect x="3" y="5" width="18" height="14" rx="2" {...p} />
          <path d="M3 10h18M3 14h18M9 5v5M15 10v4M9 14v5" {...p} />
        </svg>
      );
    case 'swamp':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <path d="M3 15c3-2 6-2 9 0s6 2 9 0" {...p} />
          <path d="M3 19c3-2 6-2 9 0s6 2 9 0" {...p} />
          <circle cx="9" cy="8" r="1.6" fill={color} stroke="none" />
          <circle cx="15" cy="6" r="1.2" fill={color} stroke="none" />
        </svg>
      );
    case 'portal':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <ellipse cx="12" cy="12" rx="4" ry="8" {...p} />
          <path d="M8 12a4 8 0 0 0 8 0" {...p} opacity="0.6" />
          <ellipse cx="12" cy="12" rx="8" ry="4" {...p} opacity="0.6" />
        </svg>
      );
    case 'conveyor':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <rect x="3" y="9" width="18" height="6" rx="3" {...p} />
          <path d="M8 12h2M14 12h2" {...p} />
          <path d="M6 6l2 2-2 2M18 14l-2 2 2 2" {...p} opacity="0.7" />
        </svg>
      );
    case 'spike':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <path d="M3 19l4-11 4 11 3-8 3 8 4-11" {...p} />
          <path d="M3 19h18" {...p} />
        </svg>
      );
    case 'node':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <path d="M12 3l7 9-7 9-7-9z" {...p} />
          <path d="M12 8v8" {...p} opacity="0.6" />
        </svg>
      );
    case 'arrow':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <path d="M6 20V9l6-5 6 5v11" {...p} />
          <path d="M9 20v-6h6v6" {...p} />
          <path d="M12 3V1" {...p} />
        </svg>
      );
    case 'cannon':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <circle cx="11" cy="14" r="5" {...p} />
          <path d="M15 11l6-3" {...p} />
          <circle cx="6" cy="19" r="2" {...p} />
        </svg>
      );
    case 'frost':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <path d="M12 2v20M4 7l16 10M20 7L4 17" {...p} />
        </svg>
      );
    case 'poison':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <path d="M9 3h6M10 3v4l-3 4v8a2 2 0 0 0 2 2h6a2 2 0 0 0 2-2v-8l-3-4V3" {...p} />
          <path d="M7 15c2-1 4-1 6 0s4 1 5 0" {...p} opacity="0.7" />
        </svg>
      );
    case 'laser':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <path d="M12 2l8 8-8 8-8-8z" {...p} />
          <path d="M12 22v-4" {...p} />
        </svg>
      );
    case 'chain':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <path d="M13 2L4 14h6l-1 8 9-12h-6z" {...p} />
        </svg>
      );
    case 'missile':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <path d="M12 2c3 4 4 8 4 12h-8c0-4 1-8 4-12z" {...p} />
          <path d="M9 14l-3 5h12l-3-5" {...p} />
          <path d="M12 19v3" {...p} />
        </svg>
      );
    case 'aura':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <path d="M6 18a6 6 0 0 1 12 0z" {...p} />
          <path d="M12 18v2M12 3v2" {...p} />
          <circle cx="12" cy="12" r="1.4" fill={color} stroke="none" />
        </svg>
      );
    case 'lava':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <path d="M4 20h16l-4-9-4 5-2-7z" {...p} />
          <path d="M9 20l2-4" {...p} opacity="0.6" />
        </svg>
      );
    case 'glacier':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <path d="M6 20l3-14 4 9 3-5 2 10z" {...p} />
          <path d="M3 20h18" {...p} />
        </svg>
      );
    case 'hammer':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <path d="M14 4l6 6-3 3-6-6z" {...p} />
          <path d="M11 7L3 15l3 3 8-8" {...p} />
        </svg>
      );
    case 'play':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <path d="M7 4l13 8-13 8z" fill={color} stroke="none" />
        </svg>
      );
    case 'pause':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <rect x="6" y="4" width="4" height="16" rx="1" fill={color} stroke="none" />
          <rect x="14" y="4" width="4" height="16" rx="1" fill={color} stroke="none" />
        </svg>
      );
    case 'speed':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <path d="M4 18a8 8 0 1 1 16 0" {...p} />
          <path d="M12 18l4-6" {...p} />
        </svg>
      );
    case 'map':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <path d="M3 6l6-3 6 3 6-3v15l-6 3-6-3-6 3z" {...p} />
          <path d="M9 3v15M15 6v15" {...p} opacity="0.6" />
        </svg>
      );
    case 'gold':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <circle cx="12" cy="12" r="8" {...p} />
          <path d="M12 7v10M9 9.5h4.5a2 2 0 0 1 0 4H9" {...p} />
        </svg>
      );
    case 'heart':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <path d="M12 20s-7-4.5-7-9.5A4 4 0 0 1 12 7a4 4 0 0 1 7 3.5C19 15.5 12 20 12 20z" {...p} />
        </svg>
      );
    case 'wave':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <path d="M3 9c3-3 6 3 9 0s6 3 9 0" {...p} />
          <path d="M3 15c3-3 6 3 9 0s6 3 9 0" {...p} opacity="0.65" />
        </svg>
      );
    case 'skull':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <path d="M5 11a7 7 0 1 1 14 0v4l-2 2v3H7v-3l-2-2z" {...p} />
          <circle cx="9.5" cy="11" r="1.5" fill={color} stroke="none" />
          <circle cx="14.5" cy="11" r="1.5" fill={color} stroke="none" />
        </svg>
      );
    case 'book':
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <path d="M4 5a2 2 0 0 1 2-2h13v18H6a2 2 0 0 1-2-2z" {...p} />
          <path d="M8 3v18" {...p} opacity="0.6" />
        </svg>
      );
    case 'gear':
    default:
      return (
        <svg viewBox="0 0 24 24" style={s}>
          <circle cx="12" cy="12" r="3" {...p} />
          <path d="M12 2v3M12 19v3M2 12h3M19 12h3M5 5l2 2M17 17l2 2M19 5l-2 2M7 17l-2 2" {...p} />
        </svg>
      );
  }
}
