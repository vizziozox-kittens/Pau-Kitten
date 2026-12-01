import { ICONS, IC_STR } from '../lib/icons';

export function Icon({ name, className = '' }) {
  return <svg className={`i-svg ${className}`} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true" dangerouslySetInnerHTML={{ __html: ICONS[name] || '' }} />;
}
export const Ico = ({ n }) => <span style={{ display: 'contents' }} dangerouslySetInnerHTML={{ __html: IC_STR[n] }} />;
export const CatPh = () => <img className="cat-ph" src="/img/gato-vacio.png" alt="" aria-hidden="true" draggable="false" />;
