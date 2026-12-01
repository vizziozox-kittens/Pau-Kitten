export const prepImage = file => new Promise((res, rej) => {
  const u = URL.createObjectURL(file), im = new Image();
  im.onerror = () => { URL.revokeObjectURL(u); rej(new Error('img')); };
  im.onload = () => {
    try {
      let max = 760, url = '';
      for (let t = 0; t < 3; t++) {
        const k = Math.min(1, max / Math.max(im.width, im.height)), c = document.createElement('canvas');
        c.width = Math.max(1, Math.round(im.width * k)); c.height = Math.max(1, Math.round(im.height * k));
        const x = c.getContext('2d'); x.drawImage(im, 0, 0, c.width, c.height);
        const d = x.getImageData(0, 0, c.width, c.height).data; let alpha = false;
        for (let i = 3; i < d.length; i += 4) if (d[i] < 250) { alpha = true; break; }
        url = alpha ? c.toDataURL('image/png') : c.toDataURL('image/jpeg', .85);
        if (url.length < 650000) break; max *= .7;
      }
      URL.revokeObjectURL(u); res(url);
    } catch (err) { URL.revokeObjectURL(u); rej(err); }
  };
  im.src = u;
});
