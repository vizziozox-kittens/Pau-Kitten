import { useEffect, useRef } from 'react';

// Range con botones −/+ (auto-repeat con aceleración al mantener). onChange recibe el valor como string, igual que <input type="range">
export function Range({ id, value, min, max, step = 1, onChange, ...rest }) {
  const t1 = useRef(0), t2 = useRef(0), held = useRef(0), cur = useRef(Number(value));
  cur.current = Number(value);
  const stop = () => { clearTimeout(t1.current); clearInterval(t2.current); };
  useEffect(() => stop, []);

  const stepBy = (dir, mult = 1) => {
    const n = Math.min(Number(max), Math.max(Number(min), +(cur.current + dir * Number(step) * mult).toFixed(6)));
    if (n === cur.current) return false;
    cur.current = n; onChange(String(n)); return true;
  };
  const down = dir => e => {
    if (e.button > 0) return;
    e.preventDefault(); stop();
    try { e.currentTarget.setPointerCapture(e.pointerId); } catch { }
    if (!stepBy(dir)) return;
    held.current = 0;
    t1.current = setTimeout(() => { t2.current = setInterval(() => { held.current++; if (!stepBy(dir, held.current > 30 ? 5 : held.current > 14 ? 2 : 1)) stop(); }, 55); }, 380);
  };
  const btn = (dir, label, sign) => (
    <button type="button" className="rs-b" aria-label={label} title={label}
      onPointerDown={down(dir)} onPointerUp={stop} onPointerCancel={stop} onLostPointerCapture={stop}
      onContextMenu={e => e.preventDefault()} onClick={e => { if (e.detail === 0) stepBy(dir); }}>{sign}</button>
  );
  return (
    <span className="rs">
      {btn(-1, 'Menos', '−')}
      <input type="range" id={id} min={min} max={max} step={step} value={value} onChange={e => { cur.current = Number(e.target.value); onChange(e.target.value); }} {...rest} />
      {btn(1, 'Más', '+')}
    </span>
  );
}

export const Slider = ({ id, label, text, ...range }) => (
  <label className="pz-r" htmlFor={id}>{label} <Range id={id} {...range} /><output id={id + 'v'}>{text}</output></label>
);
