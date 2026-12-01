import { listMessages, listOrders, listProductsFresh } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { fmtDate, money } from '../lib/format';
import { Icon } from '../components/Icon';
import { PageError } from '../components/common';

export const stCls = s => String(s).replace(/\s+/g, '-');
const Stat = ({ icon, value, label, tone }) => <div className={'stat ' + (tone || '')}><span className="stat-ic"><Icon name={icon} /></span><div><b>{value}</b><span>{label}</span></div></div>;

export default function Resumen() {
  const { data, error } = useAsync(() => Promise.all([listProductsFresh(), listOrders(), listMessages()]), []);
  if (error) return <PageError onRetry={() => location.reload()} />;
  if (!data) return null;
  const [ps, os, ms] = data;
  const sales = os.filter(o => o.status !== 'Cancelado').reduce((a, o) => a + o.total, 0);
  const low = ps.filter(p => p.stock <= 3).sort((a, b) => a.stock - b.stock);
  const recent = [...os].sort((a, b) => new Date(b.date) - new Date(a.date)).slice(0, 5);
  return (
    <>
      <div className="stats">
        <Stat icon="bag" value={ps.length} label={`Productos (${ps.filter(p => p.active).length} visibles)`} />
        <Stat icon="box" value={os.length} label={`Pedidos totales · ${os.filter(o => o.status === 'Pendiente').length} pendientes`} />
        <Stat icon="cash" value={money(sales)} label="Ventas (sin cancelados)" tone="ok" />
        <Stat icon="mail" value={ms.filter(m => !m.read).length} label="Mensajes sin leer" />
      </div>
      <div className="dash-grid">
        <div className="panel"><h2><Icon name="receipt" /> Pedidos recientes</h2>
          {recent.length ? <table><tbody>{recent.map(o => (
            <tr key={o.id}><td><b>#{o.number}</b></td><td>{o.customer.name}<br /><small className="muted">{fmtDate(o.date)}</small></td>
              <td><span className={'st ' + stCls(o.status)}>{o.status}</span></td><td style={{ textAlign: 'right' }}><b>{money(o.total)}</b></td></tr>))}</tbody></table>
            : <p className="muted">Aún no hay pedidos.</p>}</div>
        <div className="panel"><h2><Icon name="alert" /> Stock bajo (3 o menos)</h2>
          {low.length ? <table><tbody>{low.map(p => <tr key={p.id}><td>{p.name}</td><td className="low" style={{ textAlign: 'right' }}>{p.stock === 0 ? 'Agotado' : p.stock + ' unid.'}</td></tr>)}</tbody></table>
            : <p className="muted">Todo en orden</p>}</div>
      </div>
    </>
  );
}
