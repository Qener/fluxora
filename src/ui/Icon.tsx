const PATHS = {
  menu: (
    <>
      <rect x="4" y="4" width={6.5} height={6.5} rx="1.8" />
      <rect x="13.5" y="4" width={6.5} height={6.5} rx="1.8" />
      <rect x="4" y="13.5" width={6.5} height={6.5} rx="1.8" />
      <rect x="13.5" y="13.5" width={6.5} height={6.5} rx="1.8" />
    </>
  ),
  zones: <path d="M4 4h16v16H4zM12 4v16M4 12h16" />,
  gear: (
    <>
      <circle cx="12" cy="12" r="3.2" />
      <path d="M12 3.2v2.6M12 18.2v2.6M3.2 12h2.6M18.2 12h2.6M5.8 5.8l1.8 1.8M16.4 16.4l1.8 1.8M5.8 18.2l1.8-1.8M16.4 7.6l1.8-1.8" />
      <circle cx="12" cy="12" r="6.6" />
    </>
  ),
  fx: (
    <>
      <path d="M12 3l1.9 5.1L19 10l-5.1 1.9L12 17l-1.9-5.1L5 10l5.1-1.9z" />
      <path d="M19 15.5v5M16.5 18h5" />
    </>
  ),
  look: (
    <>
      <path d="M12 3c3.6 4.2 6 7.3 6 10.6a6 6 0 0 1-12 0C6 10.3 8.4 7.2 12 3z" />
      <path d="M9.2 14.2a3 3 0 0 0 2.6 2.7" />
    </>
  ),
  target: (
    <>
      <circle cx="12" cy="12" r="7" />
      <path d="M12 2.5v5M12 16.5v5M2.5 12h5M16.5 12h5" />
    </>
  ),
  heart: <path d="M12 20S4 15.2 4 9.5A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 20 9.5C20 15.2 12 20 12 20z" />,
  hearted: (
    <path d="M12 20S4 15.2 4 9.5A4.3 4.3 0 0 1 12 7.3 4.3 4.3 0 0 1 20 9.5C20 15.2 12 20 12 20z" fill="currentColor" />
  ),
  grow: <path d="M14 4h6v6M20 4l-7 7M10 20H4v-6M4 20l7-7" />,
  shrink: <path d="M20 10h-6V4M14 10l6-6M4 14h6v6M10 14l-6 6" />,
  reset: (
    <>
      <path d="M4.5 12a7.5 7.5 0 1 0 2.3-5.4" />
      <path d="M4.5 4v4.5H9" />
    </>
  ),
  dub: (
    <>
      <circle cx="12" cy="12" r="8" />
      <path d="M12 8.5v7M8.5 12h7" />
    </>
  ),
  trash: <path d="M5 7h14M10 7V4.5h4V7M7 7l1 12.5h8L17 7M10.5 11v5M13.5 11v5" />,
  bt: <path d="M7 7l10 10-5 4.5v-19L17 7 7 17" />,
  ear: (
    <>
      <path d="M4 10v4h4l5 4V6L8 10z" />
      <path d="M16.5 9a4.5 4.5 0 0 1 0 6M19 6.5a8 8 0 0 1 0 11" />
    </>
  ),
  mute: (
    <>
      <path d="M4 10v4h4l5 4V6L8 10z" />
      <path d="M17 10l4 4M21 10l-4 4" />
    </>
  ),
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
  motion: (
    <>
      <rect x="8" y="7" width={8} height={13} rx="4" />
      <path d="M12 11v.1M5 9a9 9 0 0 1 14 0M8 4.5a9 9 0 0 1 8 0" />
    </>
  ),
  hand: (
    <>
      <path d="M8 13V5.5a1.5 1.5 0 0 1 3 0V11M11 10V4a1.5 1.5 0 0 1 3 0v7M14 11V5.5a1.5 1.5 0 0 1 3 0V13" />
      <path d="M17 9.5a1.5 1.5 0 0 1 3 0V15a6.5 6.5 0 0 1-12 3.4L4.4 13a1.6 1.6 0 0 1 2.6-1.8L8 13" />
    </>
  ),
  hide: <path d="M4 9V4h5M20 9V4h-5M4 15v5h5M20 15v5h-5" />,
  stop: <rect x="7" y="7" width={10} height={10} rx="1.5" fill="currentColor" />,
  play: <path d="M8 5l11 7-11 7z" fill="currentColor" />,
  pause: <path d="M8 5v14M16 5v14" strokeWidth="3.5" />,
  close: <path d="M6 6l12 12M18 6L6 18" />,
  down: <path d="M6 9l6 6 6-6" />,
  back: <path d="M15 5l-7 7 7 7" />,
  redo: (
    <>
      <path d="M16 5l4 4-4 4" />
      <path d="M20 9H10a6 6 0 0 0 0 12h3" />
    </>
  ),
  note: (
    <>
      <path d="M9 18V5l11-2v13" />
      <circle cx="6.5" cy="18" r="2.5" />
      <circle cx="17.5" cy="16" r="2.5" />
    </>
  ),
  more: <path d="M5 12h.01M12 12h.01M19 12h.01" strokeWidth="3.2" />,
  plus: <path d="M12 5v14M5 12h14" />,
  swap: (
    <>
      <path d="M4 8h14M14 4l4 4-4 4" />
      <path d="M20 16H6M10 12l-4 4 4 4" />
    </>
  ),
  help: (
    <>
      <circle cx="12" cy="12" r="9" />
      <path d="M9.4 9.4a2.7 2.7 0 1 1 3.9 2.4c-.9.5-1.3 1-1.3 2M12 16.9v.1" />
    </>
  ),
  lock: (
    <>
      <rect x="5" y="11" width={14} height={9} rx="2" />
      <path d="M8 11V8a4 4 0 0 1 8 0v3" />
    </>
  ),
  unlock: (
    <>
      <rect x="5" y="11" width={14} height={9} rx="2" />
      <path d="M8 11V8a4 4 0 0 1 7.6-1.7" />
    </>
  ),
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
