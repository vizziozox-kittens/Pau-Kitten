import { getSettings } from '../api/client';
import { useAsync } from '../lib/useAsync';
import { PageError } from '../components/common';

const useSettings = () => useAsync(getSettings, []);
const Mail = ({ mail }) => (mail ? <a className="pink" href={`mailto:${mail}`}>{mail}</a> : <>la sección <a className="pink" href="#/contacto">Contacto</a></>);

export function Terms() {
  const { data: st, error } = useSettings();
  if (error) return <PageError onRetry={() => location.reload()} />;
  if (!st) return null;
  const mail = st.email || '';
  return (
    <>
      <h1>Términos y condiciones</h1>
      <div className="panel terms"><ol>
        <li><b>Información general</b><br />Estos Términos y Condiciones regulan el uso de nuestro sitio web y la compra de nuestros productos. Al realizar una compra, aceptas los presentes términos.</li>
        <li><b>Productos y precios</b><br />Todos nuestros productos son personalizados y pueden tener ligeras variaciones en color y diseño. Los precios están sujetos a cambios sin previo aviso. Los precios se muestran en pesos mexicanos (MXN).</li>
        <li><b>Pedidos y pagos</b><br />Tu pedido queda registrado cuando recibes su número de confirmación; se procesa una vez confirmado el pago (o, en contra entrega, al momento de recibirlo). Podemos cancelar un pedido si el producto ya no está disponible o si no se puede confirmar el pago, y en ese caso te lo informamos.</li>
        <li><b>Productos personalizados y propiedad intelectual</b><br />Al subir imágenes, textos o diseños declaras que son tuyos o que tienes permiso para usarlos. No imprimimos contenido protegido por derechos de autor o marcas de terceros sin autorización, ni contenido ilegal, ofensivo o que infrinja derechos de otras personas. Podemos rechazar un diseño por estos motivos y te avisaremos para que lo cambies o cancelemos el pedido. Las imágenes que subes se usan únicamente para fabricar tu pedido.</li>
        <li><b>Envíos</b><br />Realizamos envíos a toda la República Mexicana. El tiempo de entrega puede variar según la ubicación y el método de envío seleccionado. Al estar fabricados a pedido, los productos personalizados requieren un tiempo de elaboración antes del envío.</li>
        <li><b>Devoluciones y cambios</b><br />Aceptamos devoluciones únicamente en caso de productos defectuosos o dañados. Debes contactarnos dentro de los primeros 3 días después de recibir tu pedido, con fotos del producto. Por tratarse de productos hechos a la medida con tu diseño, no hay devoluciones por cambio de opinión ni por errores en el diseño que tú enviaste.</li>
        <li><b>Cuentas de usuario</b><br />Eres responsable de mantener segura tu contraseña y tu código de recuperación. Avísanos si sospechas que alguien más accedió a tu cuenta.</li>
        <li><b>Privacidad</b><br />Tratamos tus datos como se explica en nuestro <a href="#/privacidad" className="pink"><b>Aviso de privacidad</b></a>.</li>
        <li><b>Cambios a estos términos</b><br />Podemos actualizar estos términos; la versión publicada en esta página es la vigente. Si tienes dudas, escríbenos{mail ? <> a <Mail mail={mail} /></> : ' desde la sección Contacto'}.</li>
      </ol></div>
    </>
  );
}

export function Privacy() {
  const { data: st, error } = useSettings();
  if (error) return <PageError onRetry={() => location.reload()} />;
  if (!st) return null;
  const mail = st.email || '', name = st.storeName || 'Pau & Kittens';
  return (
    <>
      <h1>Aviso de privacidad</h1>
      <div className="panel terms"><ol>
        <li><b>Quién es responsable de tus datos</b><br />{name} es responsable de recabar, usar y proteger tus datos personales. Puedes contactarnos en <Mail mail={mail} />.</li>
        <li><b>Qué datos recabamos</b><br />Nombre, correo electrónico, teléfono y dirección de envío (al comprar, crear una cuenta o escribirnos); el contenido de tu mensaje de contacto; y las imágenes, textos y diseños que subes para personalizar productos. Si pagas con tarjeta, solo guardamos la marca y los últimos 4 dígitos; <b>nunca guardamos</b> el número completo, el vencimiento ni el código de seguridad. Tu contraseña se guarda cifrada (no podemos verla).</li>
        <li><b>Para qué los usamos</b><br />Procesar y entregar tus pedidos, confirmar pagos, enviarte códigos de verificación y avisos sobre tu pedido, atender tus mensajes y mantener segura tu cuenta. No vendemos tus datos ni los usamos para publicidad de terceros.</li>
        <li><b>Con quién los compartimos</b><br />Solo con los servicios necesarios para operar la tienda: hosting y base de datos donde se almacena la información, correo electrónico para enviarte códigos y avisos, y paquetería para entregar tu pedido. Las tipografías se cargan desde Google Fonts, por lo que Google recibe tu dirección IP al visitar el sitio. También podemos compartirlos si una autoridad competente lo exige.</li>
        <li><b>Cookies y almacenamiento del navegador</b><br />Usamos únicamente una cookie de sesión necesaria para mantener tu cuenta iniciada y almacenamiento local para recordar tu carrito, tus favoritos y tu preferencia de modo claro/oscuro. No usamos cookies de publicidad ni de rastreo. Puedes borrarlos desde la configuración de tu navegador.</li>
        <li><b>Tus derechos</b><br />Puedes solicitar en cualquier momento el acceso, la rectificación o la eliminación de tus datos, oponerte a su uso o revocar tu consentimiento, escribiendo a <Mail mail={mail} />. Te responderemos lo antes posible.</li>
        <li><b>Conservación y seguridad</b><br />Guardamos tus datos mientras tengas una cuenta o sea necesario para atender tus pedidos y obligaciones legales. La conexión al sitio está cifrada (HTTPS) y aplicamos medidas técnicas para proteger tu información.</li>
        <li><b>Cambios a este aviso</b><br />Si cambia, publicaremos la nueva versión en esta página.</li>
      </ol></div>
    </>
  );
}
