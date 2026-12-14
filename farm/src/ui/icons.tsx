// Original inline SVG icons (no third-party icon sets).
import type { ReactElement } from 'react';

type P = { size?: number; title?: string };
const svg = (size: number, body: ReactElement, title?: string, vb = '0 0 32 32') => (
  <svg width={size} height={size} viewBox={vb} aria-hidden={title ? undefined : true} role={title ? 'img' : undefined}>
    {title && <title>{title}</title>}
    {body}
  </svg>
);

export const CoinIcon = ({ size = 28, title }: P) =>
  svg(size, <g>
    <circle cx="16" cy="17" r="12" fill="#B9861F" />
    <circle cx="16" cy="15.5" r="12" fill="#EAB73D" stroke="#8a6512" strokeWidth="1.4" />
    <circle cx="16" cy="15.5" r="8.5" fill="none" stroke="#FFE08A" strokeWidth="1.4" />
    <path d="M14 10.5v10M18 10.5v10" stroke="#9a7420" strokeWidth="2" strokeLinecap="round" />
    <ellipse cx="11.5" cy="10" rx="3" ry="1.7" fill="#FFF3C4" opacity=".9" />
  </g>, title);

export const CashIcon = ({ size = 28, title }: P) =>
  svg(size, <g>
    <rect x="3" y="8" width="26" height="17" rx="3" fill="#3E8A3A" transform="rotate(-8 16 16)" />
    <rect x="3" y="7" width="26" height="17" rx="3" fill="#6DBE55" stroke="#2c6a28" strokeWidth="1.4" />
    <circle cx="16" cy="15.5" r="5" fill="#C8EDB0" stroke="#2c6a28" strokeWidth="1.2" />
    <path d="M16 12.5c-2 1-2 4 0 6 2-2 2-5 0-6z" fill="#3E8A3A" />
    <circle cx="7.5" cy="11" r="1.3" fill="#C8EDB0" /><circle cx="24.5" cy="20" r="1.3" fill="#C8EDB0" />
  </g>, title);

export const StarIcon = ({ size = 40, title, children }: P & { children?: ReactElement }) => (
  <svg width={size} height={size} viewBox="0 0 40 40" role={title ? 'img' : undefined} aria-hidden={title ? undefined : true}>
    {title && <title>{title}</title>}
    <path d="M20 2.5l5.1 10.6 11.6 1.6-8.5 8.1 2.1 11.5L20 28.8 9.7 34.3l2.1-11.5-8.5-8.1 11.6-1.6z" fill="#F2C543" stroke="#9a6d12" strokeWidth="2" strokeLinejoin="round" />
    <path d="M20 6.5l3.6 7.6 6.8 1" fill="none" stroke="#FFF0B0" strokeWidth="2" strokeLinecap="round" opacity=".8" />
    {children}
  </svg>
);

export const HandIcon = ({ size = 34 }: P) =>
  svg(size, <g stroke="#5a3a1c" strokeWidth="1.5" strokeLinejoin="round">
    <path d="M9 17V9.5a2 2 0 014 0V15V6.5a2 2 0 014 0V15V7.5a2 2 0 014 0V16V10.5a2 2 0 014 0V20c0 5-3.5 8.5-8.5 8.5h-1c-3.5 0-5.5-1.6-7.2-4.2L5.6 19a2 2 0 013.2-2.3z" fill="#F4C9A0" />
    <path d="M10 24.5c3 2 8 2 12 .5" fill="none" stroke="#c98d5c" />
  </g>);

export const PlowIcon = ({ size = 34 }: P) =>
  svg(size, <g strokeLinejoin="round" strokeLinecap="round">
    <path d="M6 27l17-17" stroke="#7B5130" strokeWidth="3.4" />
    <path d="M6 27l17-17" stroke="#A8774A" strokeWidth="1.4" />
    <path d="M19.5 6.5l6 6-3.5 1.6-4-4z" fill="#AAB4BC" stroke="#4b555c" strokeWidth="1.4" />
    <path d="M21 13l4.5 9.5-9-4.5z" fill="#C7D0D6" stroke="#4b555c" strokeWidth="1.4" />
    <path d="M3 29h14" stroke="#754424" strokeWidth="2.4" />
  </g>);

export const SeedIcon = ({ size = 34 }: P) =>
  svg(size, <g strokeLinejoin="round">
    <path d="M8 11c0-3 2-5 8-5s8 2 8 5l2 15c0 2-4 3.5-10 3.5S6 28 6 26z" fill="#D9B676" stroke="#6e4f22" strokeWidth="1.5" />
    <path d="M9.5 10.5c3 1.4 10 1.4 13 0" fill="none" stroke="#6e4f22" strokeWidth="1.5" />
    <circle cx="16" cy="19" r="4.3" fill="#5DA947" stroke="#2c6a28" strokeWidth="1.2" />
    <path d="M16 22v-4.5M16 18c-1.6-1.5-3-1.2-3.2.2M16 18c1.6-1.5 3-1.2 3.2.2" stroke="#E7F7D9" strokeWidth="1.2" fill="none" strokeLinecap="round" />
  </g>);

export const MarketIcon = ({ size = 34 }: P) =>
  svg(size, <g strokeLinejoin="round">
    <path d="M4 12l3-6h18l3 6z" fill="#D9473B" stroke="#7a2019" strokeWidth="1.4" />
    <path d="M10 6l-1.5 6M16 6v6M22 6l1.5 6" stroke="#F7E9D2" strokeWidth="2" />
    <path d="M4 12h24c0 2.2-1.8 3.4-4 3.4s-4-1.2-4-3.4c0 2.2-1.8 3.4-4 3.4s-4-1.2-4-3.4c0 2.2-1.8 3.4-4 3.4S4 14.2 4 12z" fill="#F4E5C4" stroke="#7a2019" strokeWidth="1.3" />
    <path d="M6 16v12h20V16" fill="#C08A55" stroke="#5a3a1c" strokeWidth="1.4" />
    <rect x="13" y="20" width="6" height="8" fill="#7B5130" stroke="#3e2914" strokeWidth="1.2" />
  </g>);

export const MoveIcon = ({ size = 34 }: P) =>
  svg(size, <g fill="#4F86C6" stroke="#1f416a" strokeWidth="1.4" strokeLinejoin="round">
    <path d="M16 3l5 5h-3v6h6v-3l5 5-5 5v-3h-6v6h3l-5 5-5-5h3v-6H8v3l-5-5 5-5v3h6V8h-3z" />
  </g>);

export const SellIcon = ({ size = 34 }: P) =>
  svg(size, <g strokeLinejoin="round">
    <path d="M4 15V5.5A1.5 1.5 0 015.5 4H15l13 13-11 11z" fill="#F2C543" stroke="#8a6512" strokeWidth="1.5" />
    <circle cx="10" cy="10" r="2.3" fill="#fff" stroke="#8a6512" strokeWidth="1.3" />
    <path d="M14.5 20.5l6-6" stroke="#8a6512" strokeWidth="1.8" strokeLinecap="round" />
  </g>);

export const GearIcon = ({ size = 26 }: P) =>
  svg(size, <g>
    <path d="M14 3h4l.8 3.6 2.8 1.2 3.1-2 2.8 2.8-2 3.1 1.2 2.8L30 15v4l-3.6.8-1.2 2.8 2 3.1-2.8 2.8-3.1-2-2.8 1.2L18 31h-4l-.8-3.6-2.8-1.2-3.1 2-2.8-2.8 2-3.1-1.2-2.8L2 19v-4l3.6-.8 1.2-2.8-2-3.1 2.8-2.8 3.1 2 2.8-1.2z" fill="#C9B79A" stroke="#5a4630" strokeWidth="1.5" strokeLinejoin="round" transform="translate(0 -1)" />
    <circle cx="16" cy="16" r="4.6" fill="#F4E5C4" stroke="#5a4630" strokeWidth="1.5" />
  </g>);

export const PlusIcon = ({ size = 22 }: P) => svg(size, <path d="M16 6v20M6 16h20" stroke="#4a3320" strokeWidth="4" strokeLinecap="round" />);
export const MinusIcon = ({ size = 22 }: P) => svg(size, <path d="M6 16h20" stroke="#4a3320" strokeWidth="4" strokeLinecap="round" />);
export const FitIcon = ({ size = 22 }: P) =>
  svg(size, <path d="M5 12V5h7M20 5h7v7M27 20v7h-7M12 27H5v-7" fill="none" stroke="#4a3320" strokeWidth="3.4" strokeLinecap="round" strokeLinejoin="round" />);
export const HomeIcon = ({ size = 28 }: P) =>
  svg(size, <g strokeLinejoin="round">
    <path d="M4 16L16 5l12 11" fill="none" stroke="#7a2019" strokeWidth="3" strokeLinecap="round" />
    <path d="M7.5 14.5V27h17V14.5L16 7z" fill="#F4E5C4" stroke="#5a3a1c" strokeWidth="1.5" />
    <rect x="13.5" y="19" width="5" height="8" fill="#7B5130" />
  </g>);
export const CloseIcon = ({ size = 20 }: P) => svg(size, <path d="M8 8l16 16M24 8L8 24" stroke="#fff" strokeWidth="4" strokeLinecap="round" />);
export const LockIcon = ({ size = 16 }: P) =>
  svg(size, <g><rect x="7" y="14" width="18" height="14" rx="2.5" fill="#8a7a66" stroke="#3e3328" strokeWidth="1.6" /><path d="M11 14v-3.5a5 5 0 0110 0V14" fill="none" stroke="#3e3328" strokeWidth="2.4" /></g>);
export const BoxIcon = ({ size = 34 }: P) =>
  svg(size, <g strokeLinejoin="round">
    <path d="M4 10l12-5 12 5-12 5z" fill="#E2B36E" stroke="#6b4628" strokeWidth="1.4" />
    <path d="M4 10v13l12 5V15z" fill="#C9955A" stroke="#6b4628" strokeWidth="1.4" />
    <path d="M28 10v13l-12 5V15z" fill="#A87842" stroke="#6b4628" strokeWidth="1.4" />
    <path d="M10 7.5l12 5v4" fill="none" stroke="#F4E5C4" strokeWidth="2" />
  </g>);
export const TurnIcon = ({ size = 22 }: P) =>
  svg(size, <g fill="none" stroke="#4a3320" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M25 16a9 9 0 11-3-6.7" /><path d="M23 4v6h-6" />
  </g>);
export const FuelIcon = ({ size = 26 }: P) =>
  svg(size, <g strokeLinejoin="round">
    <path d="M8 7h11l4 4v16a2 2 0 01-2 2H8a2 2 0 01-2-2V9a2 2 0 012-2z" fill="#D9473B" stroke="#7a2019" strokeWidth="1.5" />
    <path d="M10 4h6v3h-6z" fill="#4a4440" stroke="#222" strokeWidth="1.2" />
    <path d="M10.5 14h8M10.5 18h8M10.5 22h8" stroke="#F7E9D2" strokeWidth="1.8" strokeLinecap="round" />
    <path d="M23 11l3-3v8" fill="none" stroke="#4a4440" strokeWidth="2" strokeLinecap="round" />
  </g>);
export const RIBBON_COLORS = ['#F2C94C', '#F4F2EC', '#D9473B', '#3E7BC8'] as const;
export const RibbonIcon = ({ size = 28, tier = 4 }: P & { tier?: number }) => {
  const c = tier > 0 ? RIBBON_COLORS[tier - 1]! : '#cfc6b3';
  return svg(size, <g strokeLinejoin="round" opacity={tier > 0 ? 1 : 0.55}>
    <path d="M11 17l-4 12 4.5-2.5L14 30l3-11zM21 17l4 12-4.5-2.5L18 30l-3-11z" fill={c} stroke="#5a4630" strokeWidth="1.2" />
    <circle cx="16" cy="12" r="9" fill={c} stroke="#5a4630" strokeWidth="1.5" />
    <circle cx="16" cy="12" r="5.6" fill="none" stroke="#5a4630" strokeWidth="1" strokeDasharray="2 1.4" />
  </g>);
};
export const MiniStar = ({ size = 14, on = true }: P & { on?: boolean }) =>
  svg(size, <path d="M16 3l3.9 8.3 9.1 1.1-6.7 6.2 1.8 9-8.1-4.6-8.1 4.6 1.8-9L3 12.4l9.1-1.1z" fill={on ? '#FFC93C' : '#e2d6bf'} stroke={on ? '#9a6b10' : '#b9a682'} strokeWidth="2" strokeLinejoin="round" />);
export const TractorIcon = ({ size = 34 }: P) =>
  svg(size, <g strokeLinejoin="round">
    <path d="M6 20V12h7l2-5h7v13z" fill="#C8362C" stroke="#5a1d17" strokeWidth="1.4" />
    <path d="M15 8h6v5h-6z" fill="#9EC8DC" stroke="#2a3c48" strokeWidth="1.1" />
    <circle cx="10" cy="23" r="5.5" fill="#2b2724" /><circle cx="10" cy="23" r="2.6" fill="#E8C23A" />
    <circle cx="24" cy="24.5" r="4" fill="#2b2724" /><circle cx="24" cy="24.5" r="1.8" fill="#E8C23A" />
  </g>);
export const BagIcon = ({ size = 28 }: P) =>
  svg(size, <>
    <path d="M8 12h16l2 15a2 2 0 0 1-2 2H8a2 2 0 0 1-2-2z" fill="#C89B5A" stroke="#5e4127" strokeWidth="2" strokeLinejoin="round" />
    <path d="M11 12V9a5 5 0 0 1 10 0v3" fill="none" stroke="#5e4127" strokeWidth="2.4" strokeLinecap="round" />
    <circle cx="16" cy="20" r="3" fill="#F2C94C" stroke="#7a5a10" strokeWidth="1.2" />
  </>);
export const BarnIcon = ({ size = 34 }: P) =>
  svg(size, <g strokeLinejoin="round">
    <path d="M4 14l12-9 12 9v14H4z" fill="#C8463A" stroke="#6a1f19" strokeWidth="1.5" />
    <path d="M11 28v-9h10v9" fill="#F4EEE2" stroke="#6a1f19" strokeWidth="1.4" />
    <path d="M11 19l10 9M21 19l-10 9" stroke="#6a1f19" strokeWidth="1.3" />
    <path d="M13 12h6" stroke="#F4EEE2" strokeWidth="2.2" strokeLinecap="round" />
  </g>);
export const UndoIcon = ({ size = 22 }: P) =>
  svg(size, <g fill="none" stroke="#4a3320" strokeWidth="3.2" strokeLinecap="round" strokeLinejoin="round">
    <path d="M9 12h11a7 7 0 010 14h-6" /><path d="M13 6l-6 6 6 6" />
  </g>);
export const NeedleIcon = ({ size = 22 }: P) =>
  svg(size, <g strokeLinecap="round">
    <path d="M7 26L25 6" stroke="#6f7680" strokeWidth="3.2" />
    <path d="M7 26L25 6" stroke="#d9dde2" strokeWidth="1.4" />
    <ellipse cx="23.5" cy="7.8" rx="1.2" ry="2.6" transform="rotate(42 23.5 7.8)" fill="none" stroke="#3e444b" strokeWidth="1.3" />
  </g>);
