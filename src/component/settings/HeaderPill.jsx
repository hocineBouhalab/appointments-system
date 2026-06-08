import React, { useState, useEffect, useRef } from 'react';

const HeaderPill = ({
  value = false,
  onChange = () => {},
  labels = { on: 'On', off: 'Off' },
  ariaLabel,
  className = ''
}) => {
  const [open, setOpen] = useState(false);
  const rootRef = useRef(null);

  useEffect(() => {
    const onDocClick = (e) => {
      if (!rootRef.current) return;
      if (!rootRef.current.contains(e.target)) setOpen(false);
    };
    document.addEventListener('click', onDocClick);
    return () => document.removeEventListener('click', onDocClick);
  }, []);

  return (
    <div className={`header-pill-root ${className}`} ref={rootRef}>
      <div
        className="header-pill"
        role="button"
        tabIndex={0}
        aria-label={ariaLabel}
        onClick={() => setOpen(prev => !prev)}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') setOpen(prev => !prev); }}
      >
        <div className="pill-text">{value ? labels.on : labels.off}</div>
        <div className="pill-caret">▾</div>
      </div>

      {open && (
        <div className="pill-menu">
          <div className="pill-item" onClick={() => { onChange(true); setOpen(false); }}>
            <div className="check">{value ? '✓' : ''}</div>
            <div>{labels.on}</div>
          </div>
          <div className={`pill-item ${!value ? '' : 'inactive'}`} onClick={() => { onChange(false); setOpen(false); }}>
            <div className="check">{!value ? '✓' : ''}</div>
            <div>{labels.off}</div>
          </div>
        </div>
      )}
    </div>
  );
};

export default HeaderPill;
