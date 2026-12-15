const PATHS = {
  loop: (
    <>
      <path d="M17 2l4 4-4 4" />
      <path d="M3 11V9a3 3 0 0 1 3-3h15" />
      <path d="M7 22l-4-4 4-4" />
      <path d="M21 13v2a3 3 0 0 1-3 3H3" />
    </>
  ),
  rec: <circle cx="12" cy="12" r="6" fill="currentColor" />,
  studio: (
    <>
      <path d="M3 6h11M3 12h18M3 18h8" />
      <path d="M17 4v4M8 10v4M14 16v4" />
    </>
  ),
  auto: <path d="M2 12c2.5-7 5-7 7 0s4.5 7 7 0 4-5 6-2" />,
  tune: (
    <>
      <path d="M5 4v6M5 14v6M12 4v2M12 10v10M19 4v10M19 18v2" />
      <circle cx="5" cy="12" r="2" />
      <circle cx="12" cy="8" r="2" />
      <circle cx="19" cy="16" r="2" />
    </>
  ),
  hide: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  stop: <rect x="7" y="7" width={10} height={10} rx="1.5" fill="currentColor" />,
  play: <path d="M8 5l11 7-11 7z" fill="currentColor" />,
  pause: <path d="M8 5v14M16 5v14" strokeWidth="3.5" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  down: <path d="M6 9l6 6 6-6" />,
  back: <path d="M15 5l-7 7 7 7" />,
  undo: (
    <>
      <path d="M8 5L4 9l4 4" />
      <path d="M4 9h10a6 6 0 0 1 0 12h-3" />
    </>
  )
};
export type IconName = keyof typeof PATHS;

export function Icon({ name }: { name: IconName }) {
  return (
    <span className="ic">
      <svg viewBox="0 0 24 24" aria-hidden="true">
        {PATHS[name]}
      </svg>
    </span>
  );
}

interface IconButtonProps {
  icon: IconName;
  label: string;
  onClick: () => void;
  className?: string;
  disabled?: boolean;
}
export function IconButton({ icon, label, onClick, className = 'del', disabled }: IconButtonProps) {
  return (
    <button type="button" className={className} aria-label={label} title={label} onClick={onClick} disabled={disabled}>
      <Icon name={icon} />
    </button>
  );
}
