import { createPortal } from 'react-dom';
import { Icon } from '../components/Icon';

export default function Modal({ onClose, children }) {
  return createPortal(
    <div className="modal-bg" onMouseDown={e => { if (e.target === e.currentTarget) onClose(); }}>
      <div className="modal"><button className="close" title="Cerrar" onClick={onClose}><Icon name="close" /></button>{children}</div>
    </div>, document.body);
}
