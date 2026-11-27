// The LHG one icon set (shared by every LHG app; master copy lives in LHG Journey): a hand-drawn navy line with one soft colour patch, slightly off-centre.
// Never use phone emoji in the app. The line takes the text colour (currentColor), so an icon on a dark panel
// turns white with `text-white`. The patch colour is fixed per icon.
//   <Icon name="camera" />   <Icon name="home" className="w-7 h-7" />   <Icon name="clock" className="w-6 h-6 text-white" patch="fill-gold" />

const P = {
  home: { patch: 'fill-pine-patch', fill: <path d="M7.4 10.6 L13.3 5.6 L19.2 10.8 V20.6 H7.4 Z" />,
    line: 'M4.2 11.1 L12 4.3 L19.9 11.2 M6.1 9.6 V19.4 Q6.1 19.9 6.6 19.9 H17.4 Q17.9 19.9 17.9 19.4 V9.7 M10 19.8 V14.6 H14 V19.8' },
  flag: { patch: 'fill-gold-patch', fill: <path d="M7.4 6 C10 4.9 12 7.4 15 6.3 C17 5.6 18.2 5.7 19.6 6.3 V13.6 C18 13 16.8 13 15 13.7 C12 14.9 10 12.2 7.4 13.3 Z" />,
    line: 'M6 20.5 V4 M6 4.6 C9 3.4 11 6.2 14.2 5 C16 4.3 17.2 4.4 18.6 5 V12.4 C17 11.7 15.8 11.7 14 12.4 C11 13.6 9 10.9 6 12' },
  clock: { patch: 'fill-sky-patch', fill: <circle cx="13.2" cy="13.2" r="7.6" />,
    line: 'M12 3.6 C16.8 3.5 20.4 7.3 20.4 12 C20.5 16.7 16.7 20.4 12 20.4 C7.3 20.5 3.6 16.8 3.6 12.1 C3.5 7.4 7.2 3.7 12 3.6 Z M12 7.4 V12.3 L15.2 14.2' },
  calendar: { patch: 'fill-rose-patch', fill: <path d="M6 8.2 H20.8 V20.8 H6 Z" />,
    line: 'M4.5 6.8 H19.5 V19.6 H4.5 Z M4.5 10.4 H19.4 M8.3 4.2 V8 M15.7 4.2 V8 M8.4 14.2 H10 M13.9 14.2 H15.6 M8.4 17 H10' },
  person: { patch: 'fill-sky-patch', fill: <><circle cx="13.2" cy="9.4" r="4" /><path d="M6.4 21 C7 17.6 9.6 15.6 13.2 15.6 C16.8 15.6 19.4 17.6 20 21 Z" /></>,
    line: 'M12 12.2 C14.2 12.2 15.8 10.5 15.8 8.3 C15.8 6.1 14.1 4.4 12 4.4 C9.8 4.4 8.2 6.1 8.2 8.3 C8.2 10.5 9.9 12.2 12 12.2 Z M5 20 C5.6 16.4 8.4 14.4 12 14.4 C15.7 14.4 18.4 16.4 19 20' },
  check: { patch: 'fill-pine-patch', fill: <circle cx="12.8" cy="12.8" r="9" />,
    line: 'M12 3.4 C16.8 3.3 20.6 7.2 20.6 12 C20.7 16.8 16.8 20.6 12 20.6 C7.2 20.7 3.4 16.8 3.4 12.1 C3.3 7.3 7.2 3.5 12 3.4 Z M7.6 12.3 L10.7 15.3 L16.6 8.8' },
  warning: { patch: 'fill-gold-patch', fill: <path d="M13.2 6 L21 19.8 H5.4 Z" />,
    line: 'M12 4.5 L20.2 19 H3.8 Z M12 10 V13.8 M12 16.6 V16.7' },
  chart: { patch: 'fill-pine-patch', fill: <path d="M7.2 5.2 H19.2 V21 H7.2 Z" />,
    line: 'M5.6 3.8 H17.8 V19.8 H5.6 Z M8.6 15.8 V12.8 M11.7 15.8 V9.6 M14.8 15.8 V11.4' },
  gift: { patch: 'fill-rose-patch', fill: <path d="M5.4 11 H20.6 V21 H5.4 Z" />,
    line: 'M4 9.6 H20 V13 H4 Z M5.3 13 V20 H18.7 V13 M12 9.6 V20 M12 9.4 C10.4 6.2 7.4 5.6 7.4 7.6 C7.4 9.2 10.2 9.4 12 9.4 C13.8 9.4 16.6 9.2 16.6 7.6 C16.6 5.6 13.6 6.2 12 9.4' },
  wallet: { patch: 'fill-gold-patch', fill: <path d="M5.4 9.4 H21 V21 H5.4 Z" />,
    line: 'M3 7a2 2 0 0 1 2-2h12v4 M3 7v11a2 2 0 0 0 2 2h14a1 1 0 0 0 1-1v-9a1 1 0 0 0-1-1H5a2 2 0 0 1-2-2z M16 14 V14.1' },
  lock: { patch: 'fill-sky-patch', fill: <path d="M6.4 12 H20 V21.2 H6.4 Z" />,
    line: 'M5 10.6 H18.6 V19.8 H5 Z M8 10.6 V7.6 C8 5.4 9.8 3.8 11.8 3.8 C13.9 3.8 15.6 5.4 15.6 7.6 V10.6 M11.8 14.2 V16.2' },
  logout: { patch: 'fill-rose-patch', fill: <path d="M5.4 5.4 H13.4 V20.6 H5.4 Z" />,
    line: 'M12 4 H4.2 V19.6 H12 M9.4 11.8 H20 M16.6 8.4 L20 11.8 L16.6 15.2' },
  camera: { patch: 'fill-sky-patch', fill: <path d="M5.4 9.6 H9 L10.4 7.4 H16.4 L17.8 9.6 H21.4 V20 H5.4 Z" />,
    line: 'M4 8.3 H7.6 L9 6 H15 L16.4 8.3 H20 V18.6 H4 Z M12 15.8 A2.9 2.9 0 1 0 12 10 A2.9 2.9 0 1 0 12 15.8 Z' },
  file: { patch: 'fill-sky-patch', fill: <path d="M7.4 5.2 H15.8 L19.6 9 V21 H7.4 Z" />,
    line: 'M5.8 3.8 H14.4 L18.2 7.6 V19.8 H5.8 Z M14.2 3.9 V7.8 H18.1 M8.8 12.4 H15 M8.8 15.6 H13' },
  truck: { patch: 'fill-gold-patch', fill: <path d="M4.4 8 H15.4 V17.2 H4.4 Z" />,
    line: 'M3 6.6 H14.2 V16 H3 Z M14.2 9.6 H18 L21 12.8 V16 H14.2 M7 18.6 A1.7 1.7 0 1 0 7 18.5 Z M17.4 18.6 A1.7 1.7 0 1 0 17.4 18.5 Z' },
  qr: { patch: 'fill-pine-patch', fill: <rect x="6.4" y="6.4" width="14" height="14" rx="2" />,
    line: 'M4 7.5 V4.6 Q4 4 4.6 4 H7.5 M16.5 4 H19.4 Q20 4 20 4.6 V7.5 M20 16.5 V19.4 Q20 20 19.4 20 H16.5 M7.5 20 H4.6 Q4 20 4 19.4 V16.5 M7.5 7.5 H10.5 V10.5 H7.5 Z M13.5 7.5 H16.5 V10.5 H13.5 Z M7.5 13.5 H10.5 V16.5 H7.5 Z M13.5 13.5 H14.8 M16.5 13.5 V14.8 M13.5 16.5 H16.5' },
  diamond: { patch: 'fill-sky-patch', fill: <path d="M8.2 6.2 H18.2 L21.8 10.8 L13.2 21 L4.6 10.8 Z" />,
    line: 'M7 5 H17 L20.6 9.6 L12 19.8 L3.4 9.6 Z M3.6 9.6 H20.4 M9.6 5.1 L12 19.6 L14.4 5.1' },
  cross: { patch: 'fill-rose-patch', fill: <circle cx="12.8" cy="12.8" r="9" />,
    line: 'M12 3.4 C16.8 3.3 20.6 7.2 20.6 12 C20.7 16.8 16.8 20.6 12 20.6 C7.2 20.7 3.4 16.8 3.4 12.1 C3.3 7.3 7.2 3.5 12 3.4 Z M8.8 8.8 L15.2 15.2 M15.2 8.8 L8.8 15.2' },
  plus: { patch: 'fill-pine-patch', fill: <circle cx="12.8" cy="12.8" r="9" />,
    line: 'M12 3.4 C16.8 3.3 20.6 7.2 20.6 12 C20.7 16.8 16.8 20.6 12 20.6 C7.2 20.7 3.4 16.8 3.4 12.1 C3.3 7.3 7.2 3.5 12 3.4 Z M12 7.8 V16.2 M7.8 12 H16.2' },
  box: { patch: 'fill-sky-patch', fill: <path d="M5.6 8.6 L13 5.2 L20.2 8.8 V18.8 L13 21.6 L5.6 18.6 Z" />,
    line: 'M12 3.8 L19.8 7.4 V16.6 L12 20.2 L4.2 16.6 V7.4 Z M4.4 7.5 L12 11.2 L19.6 7.5 M12 11.2 V20' },
  cheque: { patch: 'fill-pine-patch', fill: <path d="M5.4 7.4 H21 V18.2 H5.4 Z" />,
    line: 'M3.8 6 H19.4 V16.8 H3.8 Z M7 10 H13 M7 13.2 H10.4 M14.6 13.4 C15.4 12.2 16.4 12.2 17 13.2' },
};

export function Icon({ name, className = 'w-5 h-5', patch }) {
  const i = P[name];
  if (!i) return null;
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true">
      <g className={patch || i.patch}>{i.fill}</g>
      <path d={i.line} fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

// Plain arrows for rows and back links (no patch).
export function Chevron({ dir = 'right', className = 'w-4 h-4' }) {
  return (
    <svg viewBox="0 0 24 24" className={`shrink-0 ${className}`} aria-hidden="true">
      <path d={dir === 'left' ? 'M15 5 L8 12 L15 19' : 'M9 5 L16 12 L9 19'} fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
