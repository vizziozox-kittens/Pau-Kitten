export const IMG_MAX_MB = 5;
export const IMG_SPECS = {
  hero:     { name: 'Banner de inicio',    w: 1600, h: 530,  minW: 1200 },
  product:  { name: 'Foto de producto',    w: 1000, h: 1000, minW: 600 },
  category: { name: 'Imagen de categoría', w: 600,  h: 600,  minW: 300 },
  about:    { name: 'Imagen de Nosotros',  w: 1000, h: 750,  minW: 500 }
};
export const imgSpecTxt = k => `${IMG_SPECS[k].w}×${IMG_SPECS[k].h} px recomendado (mín. ${IMG_SPECS[k].minW} px de ancho) · máx. ${IMG_MAX_MB} MB · JPG o PNG`;
