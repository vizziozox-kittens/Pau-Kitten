import { deleteMessage, listMessages, markMessage } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { fmtDate } from '../lib/format';
import { PageError } from '../components/common';

export default function Mensajes({ reload }) {
  const { data: ms, error } = useAsync(listMessages, []);
  if (error) return <PageError onRetry={() => location.reload()} />;
  if (!ms) return null;
  const mark = async m => { await markMessage(m.id, !m.read); reload(); };
  const del = async m => { if (confirm('¿Eliminar mensaje?')) { await deleteMessage(m.id); reload(); } };
  return (
    <>
      <div className="bar"><h2>Mensajes ({ms.length})</h2></div>
      {ms.length ? ms.map(m => (
        <div className={'msg ' + (m.read ? '' : 'unread')} key={m.id}>
          <header><b>{m.name}</b><small className="muted">{m.email} · {fmtDate(m.date)}</small></header>
          <p style={{ whiteSpace: 'pre-wrap' }}>{m.text}</p>
          <div className="acts"><a className="btn sm" href={`mailto:${m.email}?subject=Pau%20%26%20Kittens`}>Responder</a>
            <button className="btn sm ghost" onClick={() => mark(m)}>{m.read ? 'Marcar sin leer' : 'Marcar leído'}</button>
            <button className="btn sm danger" onClick={() => del(m)}>Eliminar</button></div>
        </div>)) : <div className="panel empty">Sin mensajes por ahora</div>}
    </>
  );
}
