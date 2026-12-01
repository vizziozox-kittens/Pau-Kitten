// Serverless function de Vercel: catch-all de /api/*
const { handleApi } = require('../server/app');

module.exports = async (req, res) => {
  let pathname;
  try { pathname = decodeURIComponent(new URL(req.url, 'http://localhost').pathname); }
  catch { res.statusCode = 400; return res.end('Solicitud no válida'); }
  return handleApi(req, res, pathname);
};
