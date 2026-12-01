import { useEffect, useRef, useState } from 'react';
import { deleteOrder, listCategoriesFresh, listMolds, listOrders, listProductsFresh, setOrderStatus } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { viewerLib } from '../lib/scripts';
import { applyModel, productModels } from '../lib/model3d';
import { fmtDate, money } from '../lib/format';
import { toast } from '../lib/toast';
import { Icon } from '../components/Icon';
import { PageError, V3Loading } from '../components/common';
import Modal from './Modal';
import { stCls } from './Resumen';

const STATUSES = ['Pendiente', 'En proceso', 'Enviado', 'Completado', 'Cancelado'];
const save = (href, name) => { const a = document.createElement('a'); a.href = href; a.download = name; document.body.appendChild(a); a.click(); a.remove(); };
const extOf = src => { const m = /^data:image\/(png|jpe?g|webp|gif)/i.exec(src) || /\.(png|jpe?g|webp|gif)(?:$|\?)/i.exec(src); return m ? m[1].toLowerCase().replace('jpeg', 'jpg') : 'jpg'; };

function Thumb({ item, prods, cls = 'od-th', onZoom }) {
  const u = item.image || (item.productId && (prods.find(p => p.id === item.productId) || {}).image) || '';
  return u
    ? <img className={cls} src={u} alt={item.name} title={item.name} onClick={() => onZoom({ name: item.name, src: u })} />
    : <span className={cls + ' od-none'}><Icon name="image" /></span>;
}

function DesignInfo({ design }) {
  const x = viewerLib().Viewer3D.describe(design);
  return (
    <>
      <ul className="od-opts">{x.rows.map((r, k) => <li key={k}><span>{r.label}</span><b>{r.color && <i className="od-sw" style={{ background: r.color }} />}{r.value}</b></li>)}</ul>
      {x.layers.length > 0 && <ul className="od-layers">{x.layers.map((l, k) => <li key={k}>{l}</li>)}</ul>}
    </>
  );
}

function OrderModal({ o, prods, cats, onZoom, onClose }) {
  const c = o.customer, viewers = useRef([]), canvases = useRef({});
  const [ready, setReady] = useState(false), [noGL, setNoGL] = useState({}), [sel, setSel] = useState({}), [done, setDone] = useState({});
  const fin = (idx, v = true) => setDone(d => ({ ...d, [idx]: v }));
  const prodOf = i => (!i.custom && i.productId ? prods.find(p => p.id === i.productId) : null);
  const catOf = p => (cats.find(k => k.id === p.category) || {}).name;

  useEffect(() => {
    let dead = false;
    (async () => {
      const { Viewer3D } = viewerLib();
      try { await Viewer3D.registerMolds(await listMolds()); } catch { }
      if (dead) return;
      setReady(true);
      o.items.forEach((i, idx) => {
        const cv = canvases.current[idx]; if (!cv) return;
        const rp = prodOf(i), fail = () => { setNoGL(n => ({ ...n, [idx]: true })); fin(idx); };
        try {
          const vw = Viewer3D.create(cv); if (!vw) throw new Error('sin webgl'); viewers.current[idx] = vw;
          if (i.custom && i.design) vw.setDesign(i.design).catch(() => { }).finally(() => fin(idx));
          else if (rp) { const m = productModels(rp, catOf(rp)); vw.setPlain(true); applyModel(vw, m[0], rp, catOf(rp)).then(() => fin(idx), fail); }
        } catch { fail(); }
      });
    })();
    return () => { dead = true; viewers.current.forEach(v => v && v.destroy()); viewers.current = []; };
  }, [o]);

  const note = i => i.note && <><Icon name="edit" /> {i.note}<br /></>;
  const pick = async (idx, k, rp, m) => {
    setSel(v => ({ ...v, [idx]: k })); fin(idx, false);
    try { await applyModel(viewers.current[idx], m[k], rp, catOf(rp)); } catch { toast('No se pudo cargar ese modelo 3D'); }
    fin(idx);
  };
  const plain = (i, idx) => {
    const rp = prodOf(i);
    if (!rp) return i.productId ? <div className="hint"><small className="muted">Este producto ya no está en la tienda, así que no hay más datos que mostrar.</small></div> : null;
    const m = productModels(rp, catOf(rp)), pics = [rp.image, ...(rp.images || [])].filter(Boolean), cat = catOf(rp), feats = rp.features || [];
    return (
      <div className="hint od-3d">
        <div className="od-stage">
          {m.length > 0 && <canvas ref={el => { canvases.current[idx] = el; }} aria-label="Modelo 3D del producto" hidden={!!noGL[idx]} />}
          {m.length > 0 && <V3Loading show={!done[idx] && !noGL[idx]} />}
          {pics[0] && <img className="od-fallback" style={{ objectFit: 'contain', background: '#fff' }} src={pics[0]} alt={i.name} hidden={m.length > 0 && !noGL[idx]} />}
        </div>
        {m.length > 0 && <small className="muted">Arrastra para girar · rueda para acercar · doble clic para volver al frente</small>}
        {m.length > 1 && <div className="acts" style={{ justifyContent: 'center', marginTop: 6 }}>{m.map((x, k) => <button type="button" key={k} className={'btn sm ' + ((sel[idx] || 0) === k ? 'blue' : 'ghost')} onClick={() => pick(idx, k, rp, m)}>{x.name}</button>)}</div>}
        <div className="od-box"><b>Detalles del producto</b>
          <ul className="od-opts">
            <li><span>Producto</span><b>{i.name}</b></li>
            {cat && <li><span>Categoría</span><b>{cat}</b></li>}
            <li><span>Cantidad</span><b>{i.qty}</b></li>
            <li><span>Precio unitario</span><b>{money(i.price)}</b></li>
            <li><span>Subtotal</span><b>{money(i.price * i.qty)}</b></li>
            {m.length > 0 && <li><span>Modelo 3D</span><b>{m.map(x => x.name).join(', ')}</b></li>}
          </ul>
          {rp.desc && <p className="muted" style={{ margin: '8px 0 0', fontSize: '.8rem' }}>{rp.desc}</p>}
          {feats.length > 0 && <ul className="od-layers">{feats.map((f, k) => <li key={k}>{f}</li>)}</ul>}
        </div>
        {pics.length > 0 && <div className="acts" style={{ marginTop: 8 }}>
          <button type="button" className="btn sm blue" onClick={() => save(pics[0], `pedido-${o.number}-producto.${extOf(pics[0])}`)}><Icon name="download" /> Foto del producto</button>
          {pics.slice(1).map((src, k) => <button type="button" key={k} className="btn sm ghost" onClick={() => save(src, `pedido-${o.number}-imagen-${k + 1}.${extOf(src)}`)}><Icon name="download" /> Imagen {k + 1}</button>)}
        </div>}
      </div>
    );
  };
  return (
    <Modal onClose={onClose}>
      <h2>Pedido #{o.number}</h2>
      <p className="muted">{fmtDate(o.date)} · <span className={'st ' + stCls(o.status)}>{o.status}</span></p>
      <p><b>{c.name}</b><br />{c.address}, {c.muni}, {c.dept}<br /><Icon name="phone" /> {c.phone} · <Icon name="mail" /> {c.email}</p>
      <p><b>Pago:</b> {o.payment}{o.paymentInfo ? ` · ${o.paymentInfo.brand} •••• ${o.paymentInfo.last4}` : ''}
        {o.online && (o.paid ? <> · <b>Pagado ✓</b> {fmtDate(o.paidAt)}</> : o.status === 'Cancelado' ? <> · <b>No se pagó</b></> : <> · <b>Por pagar</b> (el cliente aún no completa el pago)</>)}</p>
      {o.paidAfterCancel && <p className="err"><b>⚠ Este pedido se pagó después de cancelarse.</b> Reembólsalo desde tu panel de Stripe.</p>}
      {o.online && o.paid && o.status === 'Cancelado' && !o.paidAfterCancel && <p className="hint">Pedido pagado y cancelado: si corresponde, reembólsalo desde tu panel de Stripe (Pagos → Reembolsar).</p>}
      {o.items.map((i, idx) => (
        <div key={idx}>
          <div className="sum-line od-line"><span className="od-l"><Thumb item={i} prods={prods} onZoom={onZoom} /><span>{i.name} ×{i.qty}</span></span><span>{money(i.price * i.qty)}</span></div>
          {i.custom && i.design ? (
            <div className="hint od-3d">
              {note(i)}
              <div className="od-stage"><canvas ref={el => { canvases.current[idx] = el; }} aria-label="Modelo 3D del pedido" hidden={!!noGL[idx]} /><img className="od-fallback" src={i.image} alt="" hidden={!noGL[idx]} /><V3Loading show={!done[idx] && !noGL[idx]} /></div>
              <small className="muted">Arrastra para girar · rueda para acercar · doble clic para volver al frente</small>
              <div className="od-box"><b>Así lo armó el cliente</b>{ready && <DesignInfo design={i.design} />}</div>
              <div className="acts" style={{ marginTop: 8 }}>
                <button type="button" className="btn sm" onClick={() => viewers.current[idx] && save(viewers.current[idx].decalPNG(), `pedido-${o.number}-diseno.png`)}><Icon name="download" /> Diseño para imprimir (PNG)</button>
                <a className="btn sm blue" download={`pedido-${o.number}-vista.jpg`} href={i.image}><Icon name="download" /> Foto del producto</a>
                {(i.design.imgs || []).map((src, k) => <button type="button" key={k} className="btn sm ghost" onClick={() => save(src, `pedido-${o.number}-imagen-${k + 1}.png`)}><Icon name="download" /> Imagen {k + 1}</button>)}
              </div>
            </div>
          ) : i.custom ? (
            <div className="hint">{note(i)}<img className="od-img" src={i.image} alt="" /><br /><a className="pink" download={`diseno-${o.number}.jpg`} href={i.image}><b><Icon name="download" /> Descargar diseño</b></a></div>
          ) : plain(i, idx)}
        </div>))}
      <div className="sum-line"><span>Envío</span><span>{money(o.shipping)}</span></div>
      <div className="sum-line total"><span>Total</span><span>{money(o.total)}</span></div>
    </Modal>
  );
}

export default function Pedidos({ reload }) {
  const { data, error } = useAsync(() => Promise.all([listOrders(), listProductsFresh(), listCategoriesFresh()]), []);
  const [filter, setFilter] = useState(''), [view, setView] = useState(null), [zoom, setZoom] = useState(null);
  if (error) return <PageError onRetry={() => location.reload()} />;
  if (!data) return null;
  const [os, prods, cats] = data;
  const cnt = s => os.filter(o => o.status === s).length;

  const change = async (o, status) => { await setOrderStatus(o.id, status); toast('Estado actualizado'); reload(); };
  const del = async o => { if (confirm('¿Eliminar este pedido? (No devuelve el stock)')) { await deleteOrder(o.id); reload(); } };

  return (
    <>
      <div className="bar"><h2>Pedidos ({os.length})</h2></div>
      <div className="st-chips" id="stChips">
        <button type="button" className={'st-chip' + (!filter ? ' on' : '')} onClick={() => setFilter('')}><b>Todos</b> {os.length}</button>
        {STATUSES.map(s => <button type="button" key={s} className={`st-chip ${stCls(s)}` + (filter === s ? ' on' : '')} onClick={() => setFilter(s)}><i></i>{s} <b>{cnt(s)}</b></button>)}
      </div>
      <div className="panel tablewrap"><table>
        <thead><tr><th>#</th><th>Fecha</th><th>Cliente</th><th>Productos</th><th>Pago</th><th>Total</th><th>Estado</th><th></th></tr></thead>
        <tbody>
          {os.map(o => (
            <tr key={o.id} className={stCls(o.status) + (filter && o.status !== filter ? ' st-hide' : '')}>
              <td><b>#{o.number}</b></td><td>{fmtDate(o.date)}</td>
              <td>{o.customer.name}<br /><small className="muted">{o.customer.phone}</small></td>
              <td><div className="o-thumbs">{o.items.slice(0, 3).map((i, k) => <Thumb key={k} item={i} prods={prods} cls="o-th" onZoom={setZoom} />)}{o.items.length > 3 && <span className="o-more">+{o.items.length - 3}</span>}</div></td>
              <td><small>{o.payment}</small>{o.online && (o.paid ? <><br /><span className="st Completado">Pagado ✓</span></> : o.status === 'Cancelado' ? null : <><br /><span className="st Pendiente">Por pagar</span></>)}</td>
              <td><b>{money(o.total)}</b></td>
              <td><select className={'st-sel ' + stCls(o.status)} style={{ width: 'auto', padding: 6 }} value={o.status} onChange={e => change(o, e.target.value)}>{STATUSES.map(s => <option key={s}>{s}</option>)}</select></td>
              <td><div className="acts"><button className="btn sm blue" onClick={() => setView(o)}>Ver</button><button className="btn sm danger" onClick={() => del(o)}><Icon name="trash" /></button></div></td>
            </tr>))}
          {!os.length && <tr><td colSpan="8" className="empty">Aún no hay pedidos.</td></tr>}
        </tbody></table></div>
      {view && <OrderModal o={view} prods={prods} cats={cats} onZoom={setZoom} onClose={() => setView(null)} />}
      {zoom && <Modal onClose={() => setZoom(null)}><h2>{zoom.name}</h2><img className="od-big" src={zoom.src} alt="" /></Modal>}
    </>
  );
}