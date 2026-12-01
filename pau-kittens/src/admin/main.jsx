import { createRoot } from 'react-dom/client';
import App from './Admin';

// Sin <StrictMode>: en desarrollo React ejecuta cada efecto dos veces y viewer3d.js libera el contexto WebGL en destroy();
// al remontar sobre el mismo <canvas>, getContext devuelve el contexto ya liberado y el visor falla.
createRoot(document.getElementById('root')).render(<App />);