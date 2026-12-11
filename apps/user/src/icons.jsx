const PATHS = {
  grid: 'M4 4h7v7H4zM13 4h7v7h-7zM4 13h7v7H4zM13 13h7v7h-7z',
  file: 'M7 3h7l5 5v13H7zM14 3v5h5M10 13h6M10 17h6',
  gauge: 'M4 18a8 8 0 1 1 16 0M12 18l4-6',
  swap: 'M4 8h14l-3-3M20 16H6l3 3',
  list: 'M9 6h11M9 12h11M9 18h11M4 6h1M4 12h1M4 18h1',
  building: 'M4 21V4h10v17M14 9h6v12M3 21h18M8 8h2M8 12h2M8 16h2',
  upload: 'M12 16V4M7 9l5-5 5 5M5 20h14',
  tag: 'M3 12V4h8l10 10-8 8zM8 8h.01',
  users: 'M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM2 21a7 7 0 0 1 14 0M17 11a3 3 0 0 0 0-7M18 14a6 6 0 0 1 4 6',
  flow: 'M9 3h6v5H9zM3 16h6v5H3zM15 16h6v5h-6zM12 8v4M6 16v-4h12v4',
  key: 'M14 10a4 4 0 1 0-4 4h1l-7 7h4v-3h3v-3l3-1z',
  logout: 'M10 4H4v16h6M15 8l4 4-4 4M19 12H9',
  wallet: 'M3 7h16v12H3zM3 7l12-3v3M15 13h4',
  lock: 'M6 11h12v10H6zM8 11V7a4 4 0 0 1 8 0v4',
  check: 'M5 12l5 5 9-10',
  panel: 'M3 4h18v16H3zM15 4v16',
};

export function Icon({ name, size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={PATHS[name]} />
    </svg>
  );
}
