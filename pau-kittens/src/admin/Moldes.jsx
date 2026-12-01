import { useEffect, useRef, useState } from 'react';
import { getBaseMods, getModelOrder, listMolds } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { viewerLib } from '../lib/scripts';
import { money } from '../lib/format';
import { toast } from '../lib/toast';
import { Icon } from '../components/Icon';
import { PageError } from '../components/common';
import Upload from '../components/Upload';
import Modal from './Modal';
import { adminLib } from './lib';
import { IMG_MAX_MB } from './imgSpecs';

const refImg = (o, p) => o.photo || `/img/ref/${p.ref}.jpg`;
const Grip = () => <span className="grip" title="Arrastra para ordenar"><Icon name="grip" /></span>;

function BaseModal({ p, o, onClose, reload }) {
  const [photo, setPhoto] = useState(o.photo || ''), [msg, setMsg] = useState({ t: '', bad: false });
  const [name, setName] = useState(o.name || ''), [price, setPrice] = useState(o.price > 0 ? o.price : ''), [info, setInfo] = useState(o.info || ''), [on, setOn] = useState(o.active !== false);
  const { DB, Util } = viewerLib(), bad = t => setMsg({ t, bad: true });

  const onPhoto = async e => {
    const input = e.target, f = input.files[0]; if (!f) return; setMsg({ t: '', bad: false });
    if (!f.type.startsWith('image/')) { bad('Ese archivo no es una imagen.'); input.value = ''; return; }
    if (f.size > IMG_MAX_MB * 1048576) { bad(`Pesa más de ${IMG_MAX_MB} MB.`); input.value = ''; return; }
    try { setPhoto(await Util.fileToDataURL(f, 800, .85)); } catch { bad('No se pudo leer la imagen.'); }
    input.value = '';
  };
  const save = async () => { await DB.saveBaseMod(p.id, { photo, name: name.trim(), price: Number(price) || 0, info: info.trim(), active: on }); toast('Cambios guardados'); onClose(); reload(); };
  const reset = async () => { await DB.saveBaseMod(p.id, { photo: '', name: '', price: 0, info: '', active: true }); toast('Restablecido'); onClose(); reload(); };
  const replace = () => { const pre = { name: name.trim() || p.name, price: price || '', info: info.trim(), refPhoto: photo, replaces: p.id }; onClose(); adminLib().ModelEditor.open(null, reload, pre); };

  return (
    <Modal onClose={onClose}>
      <h2>{p.name} <small className="muted">· modelo integrado</small></h2>
      <label className="f">Imagen de referencia</label>
      <div className="ref-ed"><div className="mold-ph ref-ph"><img src={photo || `/img/ref/${p.ref}.jpg`} alt="" /></div>
        <div className="ref-side"><Upload id="bPhoto" label="Elegir imagen" hint="JPG o PNG" onChange={onPhoto} />
          {photo && <button type="button" className="btn ghost sm" onClick={() => setPhoto('')}>Quitar mi imagen</button>}
          <p className="muted">Es la foto del producto real que ve el cliente junto al 3D («Producto real de referencia»). El modelo 3D no cambia.</p><p className={'ig-warn' + (msg.bad ? ' bad' : '')}>{msg.t}</p></div></div>
      <label className="f" htmlFor="bName">Nombre en la tienda</label><input type="text" id="bName" value={name} onChange={e => setName(e.target.value)} placeholder={p.name} />
      <label className="f" htmlFor="bPrice">Precio base (MXN) <small className="muted">0 = el de la categoría</small></label><input type="number" id="bPrice" min="0" step="0.01" value={price} onChange={e => setPrice(e.target.value)} />
      <label className="f" htmlFor="bInfo">Descripción corta</label><textarea id="bInfo" rows={3} placeholder={p.info} value={info} onChange={e => setInfo(e.target.value)} />
      <label style={{ display: 'flex', gap: '.5rem', alignItems: 'center', margin: '.6rem 0' }}><input type="checkbox" checked={on} onChange={e => setOn(e.target.checked)} /> Visible en la tienda</label>
      <div className="acts" style={{ display: 'flex', gap: '.5rem', flexWrap: 'wrap', justifyContent: 'space-between', marginTop: '.8rem' }}>
        <button type="button" className="btn ghost" onClick={replace}><Icon name="upload" /> Reemplazar con mi modelo 3D (.glb)</button>
        <span><button type="button" className="btn ghost" onClick={reset}>Restablecer</button> <button type="button" className="btn" onClick={save}>Guardar</button></span></div>
    </Modal>
  );
}

export default function Moldes({ reload }) {
  const { data, error } = useAsync(() => Promise.all([listMolds(), getBaseMods(), getModelOrder()]), []);
  const { Viewer3D, DB } = viewerLib();
  const [items, setItems] = useState(null), [drag, setDrag] = useState(''), [edit, setEdit] = useState(null);
  const itemsR = useRef(null), grid = useRef(null);
  const base = Viewer3D.PRODUCTS;

  useEffect(() => {
    if (!data) return;
    const [ms, bm, order] = data;
    let l = [...base.filter(p => !(bm[p.id] || {}).deleted).map(p => ({ id: p.id, base: p })), ...ms.map(m => ({ id: 'm_' + m.id, mold: m }))];
    l = l.map((x, i) => [x, order.indexOf(x.id) < 0 ? 1e6 + i : order.indexOf(x.id)]).sort((x, y) => x[1] - y[1]).map(x => x[0]);
    itemsR.current = l; setItems(l);
  }, [data]); // eslint-disable-line

  if (error) return <PageError onRetry={() => location.reload()} />;
  if (!data || !items) return null;
  const [ms, bm] = data, { ModelEditor, MoldEditor, ScanEditor } = adminLib(), TY = MoldEditor.TYPES;
  const gone = base.filter(p => (bm[p.id] || {}).deleted);

  const reorder = (arr) => { itemsR.current = arr; setItems(arr); };
  const down = (ev, id) => {
    const card = ev.currentTarget; if (ev.button > 0 || ev.target.closest('button,input,label,select')) return;
    if (ev.pointerType !== 'mouse' && !ev.target.closest('.grip')) return;
    const x0 = ev.clientX, y0 = ev.clientY; let on = false, ghost, dx = 0, dy = 0;
    const move = e => {
      if (!on) {
        if (Math.hypot(e.clientX - x0, e.clientY - y0) < 6) return; on = true;
        const r = card.getBoundingClientRect(); dx = x0 - r.left; dy = y0 - r.top;
        ghost = card.cloneNode(true); ghost.classList.add('drag-ghost'); ghost.style.width = r.width + 'px'; document.body.appendChild(ghost);
        setDrag(id); document.body.classList.add('dragging');
      }
      e.preventDefault(); ghost.style.left = (e.clientX - dx) + 'px'; ghost.style.top = (e.clientY - dy) + 'px';
      const over = [...grid.current.children].find(c => c.dataset.id && c.dataset.id !== id && (() => { const r = c.getBoundingClientRect(); return e.clientX >= r.left && e.clientX <= r.right && e.clientY >= r.top && e.clientY <= r.bottom; })());
      if (over) {
        const arr = itemsR.current, from = arr.findIndex(x => x.id === id), to = arr.findIndex(x => x.id === over.dataset.id);
        if (from >= 0 && to >= 0 && from !== to) { const n = [...arr]; n.splice(to, 0, n.splice(from, 1)[0]); reorder(n); }
      }
    };
    const up = async () => {
      document.removeEventListener('pointermove', move); document.removeEventListener('pointerup', up); document.removeEventListener('pointercancel', up);
      if (!on) return; ghost.remove(); setDrag(''); document.body.classList.remove('dragging');
      await DB.saveModelOrder(itemsR.current.map(x => x.id)); toast('Orden guardado');
    };
    document.addEventListener('pointermove', move, { passive: false }); document.addEventListener('pointerup', up); document.addEventListener('pointercancel', up);
  };

  const baseDel = async p => { if (confirm(`¿Eliminar "${p.name}" de la lista? Podrás restaurarlo al final de esta página.`)) { await DB.saveBaseMod(p.id, { deleted: true }); toast('Modelo eliminado'); reload(); } };
  const baseTg = async (p, on) => { await DB.saveBaseMod(p.id, { active: on }); toast(on ? 'Modelo visible' : 'Modelo oculto'); reload(); };
  const moldEd = m => (m.type === 'glb' ? ModelEditor : m.type === 'vistas' ? ScanEditor : MoldEditor).open(m, reload);
  const moldDel = async m => { if (confirm('¿Eliminar este modelo? Los pedidos ya hechos se conservan.')) { await DB.deleteMold(m.id); toast('Modelo eliminado'); reload(); } };
  const moldTg = async (m, on) => { await DB.saveMold({ ...m, active: on }); toast(on ? 'Molde visible' : 'Molde oculto'); };

  const card = x => {
    const cls = id => 'panel mold-card' + (drag === id ? ' drag-src' : '');
    if (x.base) {
      const p = x.base, o = bm[p.id] || {}, off = o.active === false;
      return (
        <div key={x.id} className={cls(x.id) + (off ? ' off' : '')} data-id={p.id} onPointerDown={e => down(e, x.id)}><Grip />
          <div className="mold-ph"><img src={refImg(o, p)} alt="" draggable={false} /></div>
          <b>{(o.name || '').trim() || p.name}</b><small className="muted">Modelo integrado{o.price > 0 ? ' · ' + money(o.price) : ''}</small>
          <div className="acts"><button className="btn sm blue" onClick={() => setEdit(p)}>Editar</button>
            <label className="sw" title="Visible en la tienda"><input type="checkbox" defaultChecked={!off} onChange={e => baseTg(p, e.target.checked)} /><i></i></label>
            <button className="btn sm danger" onClick={() => baseDel(p)}>Eliminar</button></div></div>
      );
    }
    const m = x.mold;
    return (
      <div key={x.id} className={cls(x.id) + (m.active === false ? ' off' : '')} data-id={'m_' + m.id} onPointerDown={e => down(e, x.id)}><Grip />
        <div className="mold-ph"><img src={m.refPhoto || m.photo} alt="" draggable={false} /></div>
        <b>{m.name}</b>
        <small className="muted">{m.type === 'glb' ? 'Modelo 3D · ' + (m.glb ? Math.round(m.glb.size / 1024) + ' KB' : '') : m.type === 'vistas' ? 'Escaneo · ' + (m.shots || []).length + ' fotos' : (TY[m.type] || { label: m.type }).label.split('(')[0].trim() + ' · ' + (m.cm ? m.cm.w + '×' + m.cm.h + ' cm' : '')}</small>
        <div className="acts"><button className="btn sm blue" onClick={() => moldEd(m)}>Editar</button>
          <label className="sw" title="Visible en la tienda"><input type="checkbox" defaultChecked={m.active !== false} onChange={e => moldTg(m, e.target.checked)} /><i></i></label>
          <button className="btn sm danger" onClick={() => moldDel(m)}>Eliminar</button></div></div>
    );
  };

  return (
    <>
      <div className="bar"><h2>Moldes 3D</h2><div className="acts">
        <button className="btn" onClick={() => ModelEditor.open(null, reload)}><Icon name="upload" /> Subir modelo 3D (.glb)</button></div></div>
      <div className="panel"><p className="muted" style={{ margin: 0 }}>La forma más precisa: <b>modela el producto aparte</b> (Blender u otro programa), expórtalo como <b>.glb</b> y súbelo aquí. Marcas la zona de impresión (o se detecta sola si el material se llama <b>PRINT</b>) y ese es el <b>molde</b> que el cliente decora en <b>Personalizados</b>. Los <b>modelos integrados</b> siguen en la tienda: puedes cambiarles nombre, precio y texto, esconderlos o reemplazarlos por tu propio modelo.</p></div>
      <h3 className="mold-sec">Modelos ({items.length}) <small className="muted">· arrastra una tarjeta para cambiar su posición; así aparecen en Personalizados</small></h3>
      <div className="mold-grid" id="mGrid" ref={grid}>{items.map(card)}{!items.length && <div className="panel empty">No hay modelos. Usa «Subir modelo 3D (.glb)» o restaura los eliminados.</div>}</div>
      {gone.length > 0 && <>
        <h3 className="mold-sec">Modelos integrados eliminados ({gone.length})</h3>
        <div className="mold-gone">{gone.map(p => <span className="chip-gone" key={p.id}>{((bm[p.id] || {}).name || '').trim() || p.name} <button className="btn sm ghost" onClick={async () => { await DB.saveBaseMod(p.id, { deleted: false, active: true }); toast('Modelo restaurado'); reload(); }}>Restaurar</button></span>)}</div></>}
      {edit && <BaseModal p={edit} o={bm[edit.id] || {}} onClose={() => setEdit(null)} reload={reload} />}
    </>
  );
}