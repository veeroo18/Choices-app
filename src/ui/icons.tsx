const PATHS = {
  close: 'M6 6l12 12M18 6L6 18',
  speak: 'M4 10v4h4l5 4V6L8 10H4zM16.5 9a4.5 4.5 0 0 1 0 6',
  left: 'M19 12H5M11 6l-6 6 6 6',
  right: 'M5 12h14M13 6l6 6-6 6',
  tick: 'M5 12.5l4.5 4.5L19 7.5',
  point: 'M12 4l2.4 5.2 5.6.7-4.1 3.9 1.1 5.6L12 16.6 7 19.4l1.1-5.6L4 9.9l5.6-.7z',
  plus: 'M12 5v14M5 12h14',
  week: 'M8 3c0 6 8 6 8 12v6M16 3c0 6-8 6-8 12v6',
  subjects: 'M7 4h4a3 3 0 0 1 3 3v4a3 3 0 0 1-3 3H7a3 3 0 0 1-3-3V7a3 3 0 0 1 3-3zM15 10a5 5 0 1 1-5 5',
  growth: 'M12 21v-9M12 12c0-5-3.5-7-8-7 0 4.5 3 7 8 7zM12 14.5c0-4 3-6.5 8-6.5 0 4-3 6.5-8 6.5z',
  menu: 'M4 7h16M4 12h16M4 17h16',
  settings: 'M4 7h9M17 7h3M4 17h3M11 17h9M13 7a2 2 0 1 0 4 0 2 2 0 0 0-4 0M7 17a2 2 0 1 0 4 0 2 2 0 0 0-4 0',
};

export function Icon({ name }: { name: keyof typeof PATHS }) {
  return (
    <svg className="icon" aria-hidden="true" viewBox="0 0 24 24">
      <path d={PATHS[name]} />
    </svg>
  );
}
