import { useRef, useState } from 'react';
import { exportAll, getSettingsFresh, importAll, saveSettings } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { viewerLib } from '../lib/scripts';
import { toast } from '../lib/toast';
import { Icon } from '../components/Icon';
import { PageError } from '../components/common';
import SlideComposer from './SlideComposer';
import './ajustes.css';

const TABS = [['tienda', 'truck', 'Tienda y envíos'], ['contacto', 'phone', 'Contacto y redes'], ['pagos', 'card', 'Pagos'], ['apariencia', 'image', 'Inicio y Nosotros'], ['cuenta', 'lock', 'Cuenta y respaldo']];
const SLIDE_DEFAULTS = [
  { title: 'Expresa lo que te hace', highlight: 'único', description: 'Personaliza tus productos favoritos y haz que cada detalle cuente contigo.', image: '' },
  { title: 'Diseña algo', highlight: 'especial', description: 'Convierte tus ideas favoritas en productos únicos.', image: '' },
  { title: 'Hecho con', highlight: 'amor', description: 'Detalles bonitos para ti y tus michis.', image: '' }
];
const HEX = /^#[0-9a-f]{6}$/i;
const COLS = [['titleColor', 'Color de las letras', '#3a8fe6'], ['highlightColor', 'Color de las letras', '#ff5fa2'], ['descColor', 'Color de las letras', '#2b3a67']];

const Fld = ({ id, label, type = 'text', value, onChange, ...rest }) => <div><label className="f" htmlFor={id}>{label}</label><input type={type} id={id} value={value ?? ''} onChange={e => onChange(e.target.value)} {...rest} /></div>;
const Sec = ({ icon, title, sub, children }) => <section className="panel set-sec"><div className="set-h"><span className="set-ic">{icon}</span><div><h2>{title}</h2><p className="muted">{sub}</p></div></div>{children}</section>;
const Pm = ({ on, onToggle, icon, name, desc, children }) => (
  <div className={'pm ' + (on ? 'on' : '')}>
    <div className="pm-h"><span className="pm-ic"><Icon name={icon} /></span><div className="pm-t"><b>{name}</b><small>{desc}</small></div>
      <label className="sw" title="Activar / desactivar"><input type="checkbox" checked={on} onChange={e => onToggle(e.target.checked)} /><i></i></label></div>
    <div className="pm-b">{children}</div>
  </div>
);
const ColRow = ({ value, def, onChange }) => (
  <div className="hs-col"><input type="color" value={HEX.test(value || '') ? value : def} title="Color de las letras" onChange={e => onChange(e.target.value)} />
    <span className="muted">{HEX.test(value || '') ? 'Color personalizado' : 'Color original'}</span>
    <button type="button" className="btn sm ghost" onClick={() => onChange('')}>Color original</button></div>
);

function Form({ s, reload }) {
  const Socials = window.Socials, DB = viewerLib().DB, b = s.bank || {};
  const [tab, setTabS] = useState(() => { try { const k = sessionStorage.getItem('pk_set_tab'); return TABS.some(t => t[0] === k) ? k : 'tienda'; } catch { return 'tienda'; } });
  const setTab = k => { setTabS(k); try { sessionStorage.setItem('pk_set_tab', k); } catch { } };
  const [f, setF] = useState({
    ship: s.shipping, free: s.freeFrom, custom: s.customBase, sticker: s.stickerPrice > 0 ? s.stickerPrice : 5, mail: s.email, wa: s.whatsapp, h1: s.hours1, h2: s.hours2,
    bankName: b.name || '', holder: b.holder || '', clabe: b.clabe || '', paypal: s.paypalUser || '', user: s.adminUser || '', pass: ''
  });
  const set = k => v => setF(p => ({ ...p, [k]: v }));
  const [payOn, setPayOn] = useState({ ...(s.payOn || {}) }), [socs, setSocs] = useState(() => Socials.clean(s.socials).map(r => ({ ...r })));
  const [slides, setSlides] = useState(() => (Array.isArray(s.homeSlides) && s.homeSlides.length ? s.homeSlides : SLIDE_DEFAULTS).slice(0, 3).map(window.fixSlide).map(sl => ({
    title: sl.title || '', highlight: sl.highlight || '', description: sl.description || '', titleColor: sl.titleColor || '', highlightColor: sl.highlightColor || '', descColor: sl.descColor || '' })));
  const setSlide = (i, patch) => setSlides(a => a.map((x, k) => (k === i ? { ...x, ...patch } : x)));
  // Los compositores mutan estos objetos in situ; se leen al guardar
  const AB = useRef(['Top', 'Bottom'].map(k => ({ image: s['about' + k + 'Image'] || '', fit: s['about' + k + 'Fit'], layers: (s['about' + k + 'Layers'] || []).map(l => ({ ...l })) }))).current;
  const HS = useRef([0, 1, 2].map(i => { const sl = (Array.isArray(s.homeSlides) ? s.homeSlides[i] : null) || {}; return { image: sl.image || '', fit: sl.fit, layers: (sl.layers || []).map(l => ({ ...l })) }; })).current;
  const [busy, setBusy] = useState(false), [migTxt, setMigTxt] = useState('');
  const canMigrate = DB.legacy.has();

  const save = async e => {
    e.preventDefault();
    if (!Object.values(payOn).some(Boolean) && ['transfer', 'card', 'paypal', 'cod'].every(k => payOn[k] === false)) { setTab('pagos'); alert('Deja activo al menos un método de pago.'); return; }
    const on = { transfer: true, card: true, paypal: true, cod: true, ...payOn };
    if (!Object.values(on).some(Boolean)) { setTab('pagos'); alert('Deja activo al menos un método de pago.'); return; }
    const clabe = f.clabe.replace(/\D/g, '');
    if (clabe && clabe.length !== 16) { setTab('pagos'); alert('El número de tarjeta debe tener 16 dígitos.'); return; }
    const ppUser = f.paypal.trim().replace(/\/+$/, '').split('/').pop().replace(/[^\w.-]/g, '');
    setBusy(true);
    try {
      await saveSettings({
        socials: Socials.clean(socs), payOn: on, paypalUser: ppUser, bank: { name: f.bankName.trim(), clabe, holder: f.holder.trim() },
        shipping: Number(f.ship) || 0, freeFrom: Number(f.free) || 0, customBase: Number(f.custom) || 0, stickerPrice: Number(f.sticker) > 0 ? Number(f.sticker) : 5,
        email: f.mail, whatsapp: f.wa, hours1: f.h1, hours2: f.h2, adminUser: f.user.trim() || 'admin', adminPass: f.pass,
        aboutTopImage: AB[0].image, aboutTopFit: AB[0].fit, aboutTopLayers: AB[0].layers,
        aboutBottomImage: AB[1].image, aboutBottomFit: AB[1].fit, aboutBottomLayers: AB[1].layers,
        homeSlides: [0, 1, 2].map(i => ({
          image: HS[i].image, fit: HS[i].fit, layers: HS[i].layers,
          title: slides[i].title.trim(), highlight: slides[i].highlight.trim(), description: slides[i].description.trim(),
          titleColor: HEX.test(slides[i].titleColor) ? slides[i].titleColor : '', highlightColor: HEX.test(slides[i].highlightColor) ? slides[i].highlightColor : '', descColor: HEX.test(slides[i].descColor) ? slides[i].descColor : ''
        }))
      });
      setF(p => ({ ...p, paypal: ppUser, clabe })); setSocs(a => Socials.clean(a)); toast('Ajustes guardados');
    } catch (x) { alert(x.message || 'No se pudieron guardar los ajustes.'); }
    setBusy(false);
  };

  const download = async () => {
    const a = document.createElement('a');
    try { a.href = URL.createObjectURL(new Blob([JSON.stringify(await exportAll())], { type: 'application/json' })); }
    catch (x) { return alert(x.message || 'No se pudo crear la copia de seguridad. Inténtalo de nuevo en un momento.'); }
    a.download = 'copia-de-seguridad-tienda-' + new Date().toISOString().slice(0, 10) + '.json'; a.click();
    toast('Copia descargada. Guárdala en un lugar seguro.');
  };
  const restore = async e => {
    const input = e.target, file = input.files[0]; if (!file) return;
    if (!confirm('Vas a restaurar una copia de seguridad.\n\nLa tienda quedará como estaba cuando se hizo esa copia: se borrarán los productos, pedidos, clientes y modelos que hayas agregado después.\n\n¿Quieres continuar?')) { input.value = ''; return; }
    let obj; try { obj = JSON.parse(await file.text()); } catch { input.value = ''; return alert('Ese archivo no es una copia de seguridad de la tienda. Elige el archivo que descargaste con «Descargar copia de seguridad».'); }
    try { await importAll(obj); toast('Copia restaurada. Tu tienda está como estaba en esa copia.'); reload(); }
    catch (x) { alert('No se pudo restaurar la copia: ' + (x.message || 'inténtalo de nuevo') + '\n\nTu tienda no cambió si apareció un error antes de terminar.'); }
    input.value = '';
  };
  const migrate = async () => {
    if (!confirm('Se pasarán al servidor los productos, categorías, pedidos, clientes y modelos 3D que este navegador tenía guardados.\n\nSe reemplazará lo que haya ahora en la tienda. ¿Quieres continuar?')) return;
    setMigTxt('Pasando tus datos… (puede tardar un poco, no cierres esta página)');
    try { const r = await DB.legacy.run(); toast('Listo: tus datos ya están en el servidor (' + r.models + ' modelos 3D)'); reload(); }
    catch (x) { alert('No se pudieron pasar los datos: ' + (x.message || 'error') + '\n\nInténtalo de nuevo.'); setMigTxt(''); }
  };

  const NETS = Socials.NETS, upd = (i, patch) => setSocs(a => a.map((r, k) => (k === i ? { ...r, ...patch } : r)));
  const move = (i, d) => setSocs(a => { const n = [...a]; n.splice(i + d, 0, n.splice(i, 1)[0]); return n; });
  const Net = ({ type }) => <span className="soc-b" style={{ background: NETS[type].color }} dangerouslySetInnerHTML={{ __html: NETS[type].icon }} />;

  const pane = k => ({ className: 'set-pane', hidden: tab !== k });
  return (
    <form id="sf" onSubmit={save}>
      <div className="set-tabs" role="tablist">
        {TABS.map(([k, ic, l]) => <button key={k} type="button" role="tab" className={'set-tab' + (tab === k ? ' on' : '')} aria-selected={tab === k} onClick={() => setTab(k)}><span className="ni"><Icon name={ic} /></span>{l}</button>)}
      </div>

      <div {...pane('tienda')}>
        <Sec icon={<Icon name="truck" />} title="Tienda y envíos" sub="Costos y precios base">
          <div className="row2"><Fld id="sShip" label="Costo de envío (MXN)" type="number" value={f.ship} onChange={set('ship')} /><Fld id="sFree" label="Envío gratis desde (MXN)" type="number" value={f.free} onChange={set('free')} placeholder="0 = nunca" /></div>
          <Fld id="sCustom" label="Precio base de diseños personalizados (MXN)" type="number" value={f.custom} onChange={set('custom')} />
          <Fld id="sSticker" label="Precio por sticker en hojas personalizadas (MXN) · cada imagen o texto = 1 sticker" type="number" value={f.sticker} onChange={set('sticker')} />
        </Sec>
      </div>

      <div {...pane('contacto')}>
        <Sec icon={<Icon name="phone" />} title="Contacto y horarios" sub="Lo que ven tus clientes">
          <div className="row2"><Fld id="sMail" label="Correo" type="email" value={f.mail} onChange={set('mail')} /><Fld id="sWa" label="WhatsApp" value={f.wa} onChange={set('wa')} /></div>
          <div className="row2"><Fld id="sH1" label="Horario 1" value={f.h1} onChange={set('h1')} /><Fld id="sH2" label="Horario 2" value={f.h2} onChange={set('h2')} /></div>
        </Sec>
        <Sec icon={<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round"><circle cx="6" cy="12" r="2.6" /><circle cx="18" cy="6" r="2.6" /><circle cx="18" cy="18" r="2.6" /><path d="m8.3 10.8 7.4-3.6M8.3 13.2l7.4 3.6" /></svg>}
          title="Redes sociales" sub="Aparecen en el menú lateral, en Nosotros y en la página de contacto">
          <div className="soc-ed">
            <div id="socList">
              {socs.length ? socs.map((r, i) => (
                <div className="soc-r" key={i}>
                  <Net type={r.type} />
                  <select value={r.type} onChange={e => upd(i, { type: e.target.value })}>{Socials.ORDER.map(k => <option key={k} value={k}>{NETS[k].name}</option>)}</select>
                  <input value={r.url} onChange={e => upd(i, { url: e.target.value })} placeholder={NETS[r.type].ph} autoComplete="off" autoFocus={i === socs.length - 1 && !r.url} />
                  <span className="soc-act"><button type="button" title="Subir" disabled={!i} onClick={() => move(i, -1)}>↑</button><button type="button" title="Bajar" disabled={i >= socs.length - 1} onClick={() => move(i, 1)}>↓</button>
                    <button type="button" className="del" title="Quitar" onClick={() => setSocs(a => a.filter((_, k) => k !== i))}>✕</button></span>
                </div>)) : <div className="soc-empty">Aún no agregas ninguna. Elige una abajo.</div>}
            </div>
            <div><label className="f">Agregar red</label>
              <div className="soc-add" id="socAdd">{Socials.ORDER.map(k => <button type="button" key={k} style={{ '--c': NETS[k].color }} onClick={() => setSocs(a => [...a, { type: k, url: '' }])}><Net type={k} />{NETS[k].name}</button>)}</div></div>
          </div>
        </Sec>
      </div>

      <div {...pane('pagos')}>
        <Sec icon={<Icon name="card" />} title="Métodos de pago" sub="Activa los que quieras ofrecer en el checkout (debe quedar al menos uno)">
          <div className="pm-grid">
            <Pm on={payOn.transfer !== false} onToggle={v => setPayOn(p => ({ ...p, transfer: v }))} icon="bank" name="Transferencia SPEI" desc="El cliente transfiere y te envía el comprobante">
              <div className="row2"><Fld id="sBankName" label="Banco" value={f.bankName} onChange={set('bankName')} placeholder="Ej. BBVA" /><Fld id="sHolder" label="Titular" value={f.holder} onChange={set('holder')} placeholder="Nombre completo" /></div>
              <Fld id="sClabe" label="Número de tarjeta (16 dígitos)" value={f.clabe} onChange={set('clabe')} placeholder="0000000000000000" inputMode="numeric" maxLength={16} />
            </Pm>
            <Pm on={payOn.card !== false} onToggle={v => setPayOn(p => ({ ...p, card: v }))} icon="card" name="Tarjeta de crédito / débito" desc="El cliente captura su tarjeta en el checkout">
              <span className="chip-st warn">Sin pasarela de cobro conectada</span>
              <p className="muted" style={{ margin: '8px 0 0' }}>El formulario valida la tarjeta y guarda solo la <b>marca y los últimos 4 dígitos</b> en cada pedido. Para cobrar automáticamente hay que conectar una pasarela (Stripe, Mercado Pago, Conekta…).</p>
            </Pm>
            <Pm on={payOn.paypal !== false} onToggle={v => setPayOn(p => ({ ...p, paypal: v }))} icon="paypal" name="PayPal" desc="Botón de pago con el monto exacto en MXN">
              <Fld id="sPaypal" label="Tu usuario o enlace de PayPal.me" value={f.paypal} onChange={set('paypal')} placeholder="pawkittens o paypal.me/pawkittens" />
              <p className="muted" style={{ margin: '8px 0 0' }}>Al terminar el pedido, el cliente ve un botón que abre PayPal con el total. Si lo dejas vacío, se le avisa que le enviarás el enlace.</p>
            </Pm>
            <Pm on={payOn.cod !== false} onToggle={v => setPayOn(p => ({ ...p, cod: v }))} icon="cash" name="Pago contra entrega" desc="El cliente paga en efectivo al recibir"><p className="muted" style={{ margin: 0 }}>No necesita configuración.</p></Pm>
          </div>
        </Sec>
      </div>

      <div {...pane('apariencia')}>
        <Sec icon={<Icon name="heart" />} title="Página Nosotros" sub={'Cambia las 2 imágenes de gato: la de arriba (junto a "Nuestra historia") y la de abajo (junto al "Gracias").'}>
          <div className="row2">
            {['Imagen de arriba', 'Imagen de abajo'].map((t, i) => (
              <div className="panel home-slide-editor" key={t}><h3>{t}</h3>
                <SlideComposer state={AB[i]} opt={{ aspect: '4 / 3', maxW: i ? '22rem' : '30rem', contain: true, zone: false, defFit: { x: 50, y: 50, z: 1 }, sizeTxt: '1000 × 750 px', emptyTxt: 'Sube tu imagen o agrega varias', bgLabel: 'Imagen principal', rmLabel: 'Quitar imagen', bgName: 'Imagen principal', minW: 500, bgMax: 1000, recTxt: '1000×750' }} /></div>))}
          </div>
        </Sec>
        <Sec icon={<Icon name="image" />} title="Carrusel de inicio" sub="Sube hasta 3 imágenes (cambian solas cada 5 segundos en la tienda) y edita el texto de la portada.">
          <p className="muted">Las imágenes se guardan en el servidor. Usa imágenes ligeras para que la tienda cargue rápido.</p>
          <div className="home-slides-admin">
            {slides.map((sl, i) => (
              <div className="panel home-slide-editor" key={i}><h3>Diapositiva {i + 1}</h3>
                <div className="hs-grid"><div className="hs-comp"><SlideComposer state={HS[i]} /></div>
                  <div className="hs-fields">
                    <label className="f" htmlFor={'homeTitle' + i}>Texto principal</label><input id={'homeTitle' + i} value={sl.title} onChange={e => setSlide(i, { title: e.target.value })} placeholder="Expresa lo que te hace" />
                    <ColRow value={sl.titleColor} def={COLS[0][2]} onChange={v => setSlide(i, { titleColor: v })} />
                    <label className="f" htmlFor={'homeHighlight' + i}>Palabra destacada</label><input id={'homeHighlight' + i} value={sl.highlight} onChange={e => setSlide(i, { highlight: e.target.value })} placeholder="único" />
                    <ColRow value={sl.highlightColor} def={COLS[1][2]} onChange={v => setSlide(i, { highlightColor: v })} />
                    <label className="f" htmlFor={'homeDescription' + i}>Descripción</label><textarea id={'homeDescription' + i} rows={3} value={sl.description} onChange={e => setSlide(i, { description: e.target.value })} />
                    <ColRow value={sl.descColor} def={COLS[2][2]} onChange={v => setSlide(i, { descColor: v })} />
                    <div className="hs-prev" aria-label="Vista previa del texto">
                      <h4 style={HEX.test(sl.titleColor) ? { color: sl.titleColor } : undefined}>{sl.title || 'Texto principal'}{sl.highlight && <> <em style={HEX.test(sl.highlightColor) ? { color: sl.highlightColor } : undefined}>{sl.highlight}</em></>}</h4>
                      <p style={HEX.test(sl.descColor) ? { color: sl.descColor } : undefined}>{sl.description}</p></div>
                  </div></div>
              </div>))}
          </div>
        </Sec>
      </div>

      <div {...pane('cuenta')}>
        <div className="set-cols">
          <Sec icon={<Icon name="lock" />} title="Acceso al panel de administración" sub="Es el usuario y la contraseña con los que entras a esta página para administrar tu tienda. Solo tú debes conocerlos.">
            <div className="row2"><Fld id="sUser" label="Tu usuario" value={f.user} onChange={set('user')} /><Fld id="sPass" label="Contraseña nueva" type="password" value={f.pass} onChange={set('pass')} placeholder="Vacía = no cambiarla" /></div>
            <p className="muted" style={{ margin: '10px 0 0' }}>Si escribes una contraseña nueva, debe tener mínimo 8 letras o números. Pulsa «Guardar cambios» (abajo) para aplicarla.</p>
          </Sec>
          <section className="panel set-sec"><div className="set-h"><span className="set-ic"><Icon name="save" /></span><div><h2>Copia de seguridad de tu tienda</h2><p className="muted">Una copia de seguridad es un archivo que guarda <b>todo lo de tu tienda</b>: productos, fotos, modelos 3D, pedidos y clientes. Si algún día se borra algo por error o falla el servidor, con ese archivo puedes recuperar todo.</p></div></div>
            <div style={{ display: 'grid', gap: 16, marginTop: 6 }}>
              <div><button type="button" className="btn blue" id="exp" onClick={download}><Icon name="download" /> Descargar copia de seguridad</button>
                <p className="muted" style={{ margin: '8px 0 0' }}>Se descarga un archivo a tu computadora. No necesitas abrirlo: solo <b>guárdalo en un lugar seguro</b> (por ejemplo, tu computadora o tu Google Drive). Te recomendamos hacerlo cada semana y antes de hacer cambios grandes.</p></div>
              <div><label className="btn ghost" style={{ cursor: 'pointer' }}><Icon name="upload" /> Restaurar una copia de seguridad<input type="file" id="imp" accept=".json" hidden onChange={restore} /></label>
                <p className="muted" style={{ margin: '8px 0 0' }}>Elige un archivo que hayas descargado antes con el botón de arriba. <b>Cuidado:</b> la tienda quedará exactamente como estaba cuando hiciste esa copia, y se borrará lo que hayas agregado después.</p></div>
              {canMigrate && <div><button type="button" className="btn" id="mig" disabled={!!migTxt} onClick={migrate}>{migTxt || 'Traer los productos que tenía guardados en este navegador'}</button>
                <p className="muted" style={{ margin: '8px 0 0' }}>Antes la tienda guardaba todo dentro de este navegador. Este botón pasa esos productos, pedidos y modelos 3D al servidor, para que todos los vean.</p></div>}
            </div>
            <p className="muted" style={{ margin: '14px 0 0' }}>🔒 Estas copias incluyen los datos de tus clientes (nombres, correos, direcciones). No las compartas con nadie.</p></section>
        </div>
      </div>

      <div className="savebar"><span className="muted">Los cambios se aplican a la tienda al guardar.</span><button className="btn" disabled={busy}><Icon name="save" /> Guardar cambios</button></div>
    </form>
  );
}

export default function Ajustes({ reload }) {
  const { data: s, error } = useAsync(getSettingsFresh, []);
  if (error) return <PageError onRetry={() => location.reload()} />;
  if (!s) return null;
  return <Form s={s} reload={reload} />;
}
