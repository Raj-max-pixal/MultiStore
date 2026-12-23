// Line icons drawn inline (24px grid, stroke follows the text color), so nothing extra to install.
const paths = {
  home: "M3 11l9-8 9 8M5 9.5V21h5v-6h4v6h5V9.5",
  search: "M11 4a7 7 0 100 14 7 7 0 000-14zM16.5 16.5L21 21",
  plus: "M12 5v14M5 12h14",
  heart: "M12 20s-8-4.9-8-11a4.5 4.5 0 018-2.8A4.5 4.5 0 0120 9c0 6.1-8 11-8 11z",
  user: "M12 4a4 4 0 100 8 4 4 0 000-8zM4 21a8 8 0 0116 0",
  bell: "M18 9a6 6 0 10-12 0c0 6-2 8-2 8h16s-2-2-2-8M10 21h4",
  star: "M12 3l2.8 5.7 6.2.9-4.5 4.4 1.1 6.2L12 17.3l-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z",
  check: "M5 12.5l4.5 4.5L19 7.5",
  verified: "M12 2l8 3.500v6c0 5-3.500 8.500-8 10.500-4.500-2-8-5.500-8-10.500v-6zM8.500 12l2.500 2.500 4.500-5",
  close: "M6 6l12 12M18 6L6 18",
  left: "M19 12H5M11 6l-6 6 6 6",
  right: "M5 12h14M13 6l6 6-6 6",
  file: "M6 3h8l4 4v14H6zM14 3v4h4",
  apps: "M8 3h8a1 1 0 011 1v16a1 1 0 01-1 1H8a1 1 0 01-1-1V4a1 1 0 011-1zM11 18h2",
  games: "M7 8h10a5 5 0 014.5 7c-1 3-3.500 3-5.500 0H8c-2 3-4.500 3-5.500 0A5 5 0 017 8zM8 10.500v3M6.500 12h3M16 12h.01",
  websites: "M12 3a9 9 0 100 18 9 9 0 000-18zM3 12h18M12 3c3 3 3 15 0 18M12 3c-3 3-3 15 0 18",
  books: "M12 6C10 4 6 4 3 5v14c3-1 7-1 9 1 2-2 6-2 9-1V5c-3-1-7-1-9 1zM12 6v14",
  videos: "M3 5h18v14H3zM10 9l5 3-5 3z",
  software: "M5 5h14v11H5zM2 19h20",
  "ai-tools": "M7 7h10v10H7zM10 10h4v4h-4zM9 3v4M15 3v4M9 17v4M15 17v4M3 9h4M3 15h4M17 9h4M17 15h4",
  education: "M2 9l10-5 10 5-10 5zM6 11.500V17c3 2.500 9 2.500 12 0v-5.500M22 9v6",
  resources: "M12 3l9 5-9 5-9-5zM3 12.500l9 5 9-5M3 17l9 5 9-5",
  other: "M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h6v6h-6z",
};
export type IconName = keyof typeof paths;

export function Glyph({ name, className = "size-[1.15em]", filled = false }: { name: string; className?: string; filled?: boolean }) {
  return (
    <svg aria-hidden viewBox="0 0 24 24" fill={filled ? "currentColor" : "none"} stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" className={`inline-block shrink-0 align-[-0.2em] ${className}`}>
      <path d={paths[name as IconName] ?? paths.other} />
    </svg>
  );
}
export const Stars = ({ n }: { n: number }) => (
  <span role="img" aria-label={`${n} out of 5 stars`} className="inline-flex gap-0.5">{Array.from({ length: n }, (_, i) => <Glyph key={i} name="star" filled />)}</span>
);
