import { Icon } from './Icon';

// Dropzone de archivos: el <input> real queda superpuesto e invisible. El drag & drop lo gestiona un listener global de db.js que dispara el evento change
export default function Upload({ id, label = 'Elegir imagen', hint = 'o arrástrala aquí', accept = 'image/*', multiple, onChange }) {
  return (
    <label className="upload">
      <input type="file" id={id} accept={accept} multiple={multiple} onChange={onChange} />
      <span className="up-ic"><Icon name="camera" /></span>
      <span className="up-tx"><b>{label}</b><small>{hint}</small><span className="up-name" /></span>
    </label>
  );
}
