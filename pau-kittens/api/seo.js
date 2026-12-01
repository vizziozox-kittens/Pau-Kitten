// robots.txt y sitemap.xml (rewrites en vercel.json). Base URL: PUBLIC_URL o, en su defecto, el Host de la petición
module.exports = (req, res) => {
  const proto = req.headers['x-forwarded-proto'] || 'https';
  const base = (process.env.PUBLIC_URL || `${proto}://${req.headers.host}`).replace(/\/+$/, '');
  const file = new URL(req.url, 'http://localhost').searchParams.get('f');
  res.setHeader('Cache-Control', 'public, s-maxage=3600');
  if (file === 'sitemap') {
    res.setHeader('Content-Type', 'application/xml; charset=utf-8');
    return res.end(`<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n  <url><loc>${base}/</loc></url>\n</urlset>\n`);
  }
  res.setHeader('Content-Type', 'text/plain; charset=utf-8');
  res.end(`User-agent: *\nAllow: /\nDisallow: /admin\nDisallow: /api/\n\nSitemap: ${base}/sitemap.xml\n`);
};
