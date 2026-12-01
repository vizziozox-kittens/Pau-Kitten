import Layout from './components/Layout';
import { useRoute } from './lib/router';
import Home from './pages/Home';
import Products from './pages/Products';
import Product from './pages/Product';
import Cart from './pages/Cart';
import Contact from './pages/Contact';
import About from './pages/About';
import { Terms, Privacy } from './pages/Legal';
import Personalize from './pages/Personalize';
import Checkout from './pages/Checkout';
import Account from './pages/Account';
import Order from './pages/Order';

const PAGES = {
  inicio: () => <Home />,
  productos: () => <Products />,
  producto: ({ params }) => <Product id={params.get('id')} key={params.get('id')} />,
  carrito: () => <Cart />,
  contacto: () => <Contact />,
  nosotros: () => <About />,
  terminos: () => <Terms />,
  privacidad: () => <Privacy />,
  personalizar: () => <Personalize />,
  checkout: () => <Checkout />,
  cuenta: () => <Account />,
  pedido: () => <Order />
};

export default function App() {
  const route = useRoute();
  const name = PAGES[route.name] ? route.name : 'inicio';
  return <Layout name={name}>{PAGES[name](route)}</Layout>;
}
