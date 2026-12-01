import { useState } from 'react';
import { deleteProduct, listCategoriesFresh, listProductsFresh, saveCategory, saveProduct } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { money } from '../lib/format';
import { toast } from '../lib/toast';
import { Icon } from '../components/Icon';
import { PageError } from '../components/common';
import { SubModal } from './Categorias';
import ProductForm from './ProductForm';

// Estado de navegación a nivel de módulo (categoría y subcategoría abiertas); sobrevive a remounts del panel
const nav = { cat: null, sub: null }; // cat: null = vista de categorías · id · '__none' = sin categoría | sub: null = ver subcategorías · id · '__none'
const ppl = n => n + (n === 1 ? ' producto' : ' productos');
const vis = n => n + (n === 1 ? ' visible' : ' visibles');

function Card({ id, name, img, list, onOpen }) {
  return (
    <button type="button" className="panel prod-cat" onClick={() => onOpen(id)}>
      <span className="pc-ph">{img ? <img src={img} alt="" /> : <Icon name="tag" />}</span>
      <b>{name}</b><small className="muted">{ppl(list.length)}{list.length ? ' · ' + vis(list.filter(p => p.active).length) : ''}</small>
      <span className="pc-go">Abrir <Icon name="arrow" /></span>
    </button>
  );
}

export default function Productos({ reload, goTab }) {
  const { data, error } = useAsync(() => Promise.all([listProductsFresh(), listCategoriesFresh()]), []);
  const [flt, setFlt] = useState(''), [subModal, setSubModal] = useState(null);
  const [form, setForm] = useState(null);
  const openForm = (p, _cs, defCat, defSub) => setForm({ p, defCat, defSub });
  if (error) return <PageError onRetry={() => location.reload()} />;
  if (!data) return null;
  const [ps, cs] = data;
  const go = (cat, sub = null) => { nav.cat = cat; nav.sub = sub; setFlt(''); reload(); };
  const cname = id => (cs.find(c => c.id === id) || {}).name || 'Sin categoría';
  const valid = new Set(cs.map(c => c.id)), orphan = ps.filter(p => !valid.has(p.category));
  if (nav.cat && nav.cat !== '__none' && !valid.has(nav.cat)) nav.cat = null;

  const formModal = form && <ProductForm product={form.p} cats={cs} defCat={form.defCat} defSub={form.defSub} onClose={() => setForm(null)} onSaved={reload} />;
  const toggle = async (p, on) => { await saveProduct({ ...p, active: on }); toast(on ? 'Producto visible' : 'Producto oculto'); };
  const del = async p => { if (confirm(`¿Quitar "${p.name}" de la tienda? Esta acción no se puede deshacer.`)) { await deleteProduct(p.id); toast('Producto eliminado'); reload(); } };

  // Vista 1: categorías (cards)
  if (!nav.cat) {
    const f = flt.trim().toLowerCase(), found = f ? ps.filter(p => p.name.toLowerCase().includes(f)) : null;
    return (
      <>
        <div className="bar"><h2>Productos <small className="muted">· {ps.length} en total</small></h2>
          <input type="text" id="flt" placeholder="Buscar producto..." value={flt} onChange={e => setFlt(e.target.value)} />
          <button className="btn ghost" onClick={() => goTab('categorias')}><Icon name="tag" /> Gestionar categorías</button></div>
        <div id="found">{found && <div className="panel tablewrap"><table><tbody>
          {found.map(p => <tr key={p.id}><td><b>{p.name}</b><br /><small className="muted">{cname(p.category)}</small></td><td>{money(p.price)}</td><td><button className="btn sm blue" onClick={() => openForm(p, cs)}>Editar</button></td></tr>)}
          {!found.length && <tr><td className="empty">Sin resultados.</td></tr>}
        </tbody></table></div>}</div>
        <h3 className="mold-sec">Elige una categoría</h3>
        <div className="prod-cats">
          {cs.map(c => <Card key={c.id} id={c.id} name={c.name} img={c.image} list={ps.filter(p => p.category === c.id)} onOpen={id => go(id)} />)}
          {orphan.length > 0 && <Card id="__none" name="Sin categoría" img="" list={orphan} onOpen={id => go(id)} />}
          {!cs.length && <div className="panel empty">Primero crea una categoría en la pestaña Categorías.</div>}
        </div>
        {formModal}
      </>
    );
  }

  // Vista 2: detalle de categoría
  const cat = cs.find(c => c.id === nav.cat), catList = ps.filter(p => nav.cat === '__none' ? !valid.has(p.category) : p.category === nav.cat);
  const subs = (cat && cat.subs) || [];
  if (nav.sub && nav.sub !== '__none' && !subs.some(x => x.id === nav.sub)) nav.sub = null;
  if (nav.sub === '__none' && !subs.length) nav.sub = null;
  const curSub = nav.sub && nav.sub !== '__none' ? subs.find(x => x.id === nav.sub) : null;
  const saveSubs = async arr => { await saveCategory({ id: cat.id, name: cat.name, emoji: cat.emoji, subs: arr }); reload(); };
  const newSub = () => setSubModal({ sub: null });
  const newSubBtn = cat ? <button className="btn ghost" onClick={newSub}>+ Nueva subcategoría</button> : null;
  const modal = subModal && <SubModal sub={subModal.sub} subs={subs} onClose={() => setSubModal(null)}
    onSave={s => subModal.sub ? saveSubs(subs.map(x => x.id === subModal.sub.id ? { ...x, ...s } : x)) : (nav.sub = null, saveSubs([...subs, s]))} />;

  // 2a: lista de subcategorías (ninguna abierta)
  if (cat && subs.length && !nav.sub) {
    const loose = catList.filter(p => !subs.some(x => x.id === p.sub));
    return (
      <>
        <div className="bar"><div className="crumb"><button className="btn ghost sm" onClick={() => go(null)}>&lsaquo; Categorías</button><h2>{cat.name} <small className="muted">· {ppl(catList.length)}</small></h2></div>{newSubBtn}</div>
        <h3 className="mold-sec">Elige una subcategoría</h3>
        <div className="prod-cats">
          {subs.map(x => { const l = catList.filter(p => p.sub === x.id); return <Card key={x.id} id={x.id} name={x.name} img={x.image || (l.find(p => p.image) || {}).image || ''} list={l} onOpen={id => go(nav.cat, id)} />; })}
          {loose.length > 0 && <Card id="__none" name="Sin subcategoría" img="" list={loose} onOpen={id => go(nav.cat, id)} />}
        </div>
        {modal}{formModal}
      </>
    );
  }

  // 2b: productos de la subcategoría abierta (o de toda la categoría si no tiene)
  const list = nav.sub ? (nav.sub === '__none' ? catList.filter(p => !subs.some(x => x.id === p.sub)) : catList.filter(p => p.sub === nav.sub)) : catList;
  const title = cat ? cat.name : 'Sin categoría', subTitle = curSub ? curSub.name : nav.sub === '__none' ? 'Sin subcategoría' : '';
  const shown = list.filter(p => p.name.toLowerCase().includes(flt.toLowerCase()));
  const delSub = async () => {
    if (confirm(list.length ? `«${curSub.name}» tiene ${ppl(list.length)}; quedarán en ${title} sin subcategoría. ¿Quitarla?` : `¿Quitar «${curSub.name}»?`)) { nav.sub = null; await saveSubs(subs.filter(x => x.id !== curSub.id)); }
  };
  return (
    <>
      <div className="bar"><div className="crumb"><button className="btn ghost sm" onClick={() => (nav.sub ? go(nav.cat) : go(null))}>&lsaquo; {nav.sub ? title : 'Categorías'}</button>
        <h2>{title}{subTitle ? ' › ' + subTitle : ''} <small className="muted">· {ppl(list.length)}</small></h2></div>
        <input type="text" id="flt" placeholder="Filtrar por nombre..." value={flt} onChange={e => setFlt(e.target.value)} />
        {curSub && <><button className="btn ghost sm" onClick={() => setSubModal({ sub: curSub })}>Editar nombre e imagen</button><button className="btn danger sm" onClick={delSub}>Quitar subcategoría</button></>}
        {!nav.sub && newSubBtn}
        <button className="btn" onClick={() => openForm(null, cs, cat ? cat.id : '', curSub ? curSub.id : '')}>+ Nuevo producto</button></div>
      <div className="panel tablewrap"><table>
        <thead><tr><th></th><th>Nombre</th><th>Precio</th><th>Stock</th><th>Visible</th><th>Acciones</th></tr></thead>
        <tbody>
          {shown.map(p => (
            <tr key={p.id}>
              <td><div className="thumb">{p.image ? <img src={p.image} alt="" /> : <Icon name="image" />}</div></td>
              <td><b>{p.name}</b>{p.featured && <> <Icon name="star" /></>}<br /><small className="muted">{p.desc}</small></td>
              <td>{money(p.price)}</td><td className={p.stock <= 3 ? 'low' : ''}>{p.stock}</td>
              <td><label className="sw"><input type="checkbox" defaultChecked={p.active} onChange={e => toggle(p, e.target.checked)} /><i></i></label></td>
              <td><div className="acts"><button className="btn sm blue" onClick={() => openForm(p, cs)}>Editar</button><button className="btn sm danger" onClick={() => del(p)}>Quitar</button></div></td>
            </tr>))}
          {!shown.length && <tr><td colSpan="6" className="empty">{list.length ? 'Sin resultados.' : `Aún no hay productos ${nav.sub ? 'en esta subcategoría' : 'en esta categoría'}. Usa «+ Nuevo producto».`}</td></tr>}
        </tbody></table></div>
      {modal}{formModal}
    </>
  );
}
