import { useEffect, useState } from 'react';

// Nút ⋯ cho thao tác phụ. Menu định vị fixed để không bị khung cuộn cắt mất.
export default function RowMenu({ items, label }) {
  const [at, setAt] = useState(null);
  useEffect(() => {
    if (!at) return undefined;
    const close = () => setAt(null);
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    const onDown = (e) => { if (!e.target.closest?.('.row-menu')) close(); };
    window.addEventListener('keydown', onKey);
    window.addEventListener('pointerdown', onDown);
    window.addEventListener('resize', close);
    window.addEventListener('scroll', close, true);
    return () => {
      window.removeEventListener('keydown', onKey);
      window.removeEventListener('pointerdown', onDown);
      window.removeEventListener('resize', close);
      window.removeEventListener('scroll', close, true);
    };
  }, [at]);
  const open = (e) => {
    if (at) { setAt(null); return; }
    const box = e.currentTarget.getBoundingClientRect();
    const height = items.length * 36 + 14;
    const top = box.bottom + height > window.innerHeight ? box.top - height - 4 : box.bottom + 4;
    setAt({ top, right: document.documentElement.clientWidth - box.right });
  };
  return (
    <span className="row-menu">
      <button type="button" className="icon-btn" onClick={open} aria-haspopup="menu" aria-expanded={Boolean(at)} aria-label={label} title={label}>⋯</button>
      {at && (
        <span className="popover" role="menu" style={at}>
          {items.map((x) => (
            <button type="button" role="menuitem" key={x.label} className={x.danger ? 'bad' : ''} onClick={() => { setAt(null); x.run(); }}>{x.label}</button>
          ))}
        </span>
      )}
    </span>
  );
}
