import { useEffect, useRef, useState } from 'react';
import { deleteCategory, listCategoriesFresh, listProductsFresh, saveCategory } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { toast } from '../lib/toast';
import { Icon } from '../components/Icon';
import { PageError } from '../components/common';
import Modal from './Modal';
import SizeEditor from './SizeEditor';
import { imgSpecTxt } from './imgSpecs';

function ImageModal({ cat, onApply, onClose }) {
  const ed = useRef(null), [busy, setBusy] = useState(false);
  useEffect(() => { if (cat.image) ed.current.setSrc(cat.image).catch(() => ed.current.say('No se pudo cargar la imagen actual.', 'bad')); }, []); // eslint-disable-line
  const ok = async () => {
    if (!ed.current.hasImage()) { ed.current.say('Elige una imagen.', 'bad'); return; }
    setBusy(true);
    try { await onApply(await ed.current.bake()); onClose(); }
    catch (x) { ed.current.say('No se pudo aplicar: ' + (x.message || 'intenta de nuevo'), 'bad'); setBusy(false); }
  };
  return (
    <Modal onClose={onClose}>
      <h2>Ajustar imagen de "{cat.name}"</h2>
      <SizeEditor ref={ed} S={600} minW={300} />
      <div className="acts" style={{ display: 'flex', gap: '.5rem', justifyContent: 'flex-end', marginTop: '.8rem' }}>
        <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
        <button type="button" className="btn" disabled={busy} onClick={ok}>Aplicar</button>
      </div>
    </Modal>
  );
}

export function SubModal({ sub, subs, onSave, onClose }) {
  const isNew = !sub, ed = useRef(null);
  const [name, setName] = useState(sub ? sub.name : ''), [err, setErr] = useState(''), [busy, setBusy] = useState(false);
  useEffect(() => { if (sub && sub.image) ed.current.setSrc(sub.image).catch(() => ed.current.say('No se pudo cargar la imagen actual.', 'bad')); }, []); // eslint-disable-line
  const go = async () => {
    const n = name.trim(); setErr('');
    if (!n) return setErr('Escribe el nombre de la subcategoría.');
    if (subs.some(x => (!sub || x.id !== sub.id) && x.name.toLowerCase() === n.toLowerCase())) return setErr('Ya existe una subcategoría con ese nombre.');
    if (isNew && !ed.current.hasImage()) return setErr('Elige una imagen para la subcategoría.');
    setBusy(true);
    try {
      const image = ed.current.hasImage() ? await ed.current.bake() : '';
      await onSave({ id: sub ? sub.id : 's' + Math.random().toString(36).slice(2, 8) + Date.now().toString(36).slice(-3), name: n, image });
      onClose();
    } catch (x) { setErr(x.message || 'No se pudo guardar.'); setBusy(false); }
  };
  return (
    <Modal onClose={onClose}>
      <h2>{isNew ? 'Nueva subcategoría' : 'Editar subcategoría'}</h2>
      <label className="f" htmlFor="sbName">Nombre *</label>
      <input type="text" id="sbName" maxLength={60} placeholder="Ej. League of Legends" autoFocus value={name} onChange={e => setName(e.target.value)} onKeyDown={e => { if (e.key === 'Enter') { e.preventDefault(); go(); } }} />
      <label className="f" style={{ marginTop: '.9rem' }}>Imagen {isNew ? '*' : ''}</label>
      <SizeEditor ref={ed} S={600} minW={300} />
      <p className="muted" style={{ margin: '.4rem 0 0', fontSize: '.78rem' }}><b>Imagen de subcategoría:</b> {imgSpecTxt('category')}</p>
      <p className="ig-warn bad" id="sbErr">{err}</p>
      <div className="acts" style={{ display: 'flex', gap: '.5rem', justifyContent: 'flex-end', marginTop: '.8rem' }}>
        <button type="button" className="btn ghost" onClick={onClose}>Cancelar</button>
        <button type="button" className="btn" disabled={busy} onClick={go}>{isNew ? '+ Agregar subcategoría' : 'Guardar cambios'}</button>
      </div>
    </Modal>
  );
}

export default function Categorias({ reload }) {
  const { data, error } = useAsync(() => Promise.all([listCategoriesFresh(), listProductsFresh()]), []);
  const [name, setName] = useState(''), [imgFor, setImgFor] = useState(null), ed = useRef(null);
  if (error) return <PageError onRetry={() => location.reload()} />;
  if (!data) return null;
  const [cs, ps] = data;

  const add = async e => {
    e.preventDefault();
    if (!ed.current.hasImage()) { ed.current.say('Elige una imagen para la categoría.', 'bad'); return; }
    try {
      const image = await ed.current.bake();
      await saveCategory({ name, emoji: '🐾', image });
      toast('Categoría agregada'); reload();
    } catch (x) { ed.current.say(x.message || 'No se pudo guardar la imagen.', 'bad'); }
  };
  const rename = async c => { const n = prompt('Nuevo nombre:', c.name); if (n && n.trim()) { await saveCategory({ id: c.id, name: n, emoji: c.emoji }); reload(); } };
  const del = async c => {
    try { if (confirm('¿Quitar esta categoría?')) { await deleteCategory(c.id); toast('Categoría eliminada'); reload(); } }
    catch (x) { alert(x.message); }
  };

  return (
    <>
      <div className="bar"><h2>Categorías ({cs.length})</h2></div>
      <form id="cf" className="panel bar" style={{ alignItems: 'flex-end' }} onSubmit={add}>
        <div><label className="f" htmlFor="cName">Nombre</label><input type="text" id="cName" required placeholder="Ej. Tazas" value={name} onChange={e => setName(e.target.value)} /></div>
        <div style={{ minWidth: '15rem', flex: '1 1 20rem' }}><label className="f">Imagen *</label>
          <div id="cComp"><SizeEditor ref={ed} S={600} minW={300} /></div>
          <p className="muted" style={{ margin: '.4rem 0 0', fontSize: '.78rem' }}><b>Imagen de categoría:</b> {imgSpecTxt('category')}</p></div>
        <button className="btn">+ Agregar categoría</button>
      </form>
      <div className="panel tablewrap" style={{ marginTop: 12 }}><table><tbody>
        {cs.map(c => (
          <tr key={c.id}>
            <td><div className="thumb">{c.image ? <img src={c.image} alt="" /> : <Icon name="tag" />}</div></td>
            <td><b>{c.name}</b></td>
            <td>{ps.filter(p => p.category === c.id).length} producto(s)</td>
            <td><div className="acts"><button className="btn sm blue" onClick={() => rename(c)}>Renombrar</button>
              <button className="btn sm ghost" onClick={() => setImgFor(c)}>Imagen</button>
              <button className="btn sm danger" onClick={() => del(c)}>Quitar</button></div></td>
          </tr>))}
        {!cs.length && <tr><td className="empty">Sin categorías</td></tr>}
      </tbody></table></div>
      {imgFor && <ImageModal cat={imgFor} onClose={() => setImgFor(null)}
        onApply={async u => { await saveCategory({ id: imgFor.id, name: imgFor.name, emoji: imgFor.emoji, image: u }); toast('Imagen actualizada'); reload(); }} />}
    </>
  );
}
