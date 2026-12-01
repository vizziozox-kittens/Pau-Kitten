import { useState } from 'react';
import { Icon } from './Icon';

const Svg = ({ children }) => <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{children}</svg>;
export const UserIcon = () => <Svg><circle cx="12" cy="8" r="4" /><path d="M4 21a8 8 0 0 1 16 0" /></Svg>;
export const EyeIcon = () => <Svg><path d="M2 12s3.6-7 10-7 10 7 10 7-3.6 7-10 7S2 12 2 12z" /><circle cx="12" cy="12" r="3" /></Svg>;

export default function Field({ id, label, type = 'text', icon, hint, ...input }) {
  const [shown, setShown] = useState(false), pw = type === 'password';
  return (
    <label className="au-f" htmlFor={id}>
      <span>{label}</span>
      <div className="au-in">
        {typeof icon === 'string' ? <Icon name={icon} /> : icon}
        <input id={id} type={pw && shown ? 'text' : type} {...input} />
        {pw && <button type="button" className={shown ? 'au-eye on' : 'au-eye'} aria-label={shown ? 'Ocultar contraseña' : 'Mostrar contraseña'} onClick={() => setShown(s => !s)}><EyeIcon /></button>}
      </div>
      {hint}
    </label>
  );
}
