// Upload directo de .glb a Vercel Blob (solo admin). Expone window.PKBlob.upload para public/js/db.js, que es un script clásico y no puede importar paquetes
import { upload } from '@vercel/blob/client';

window.PKBlob = {
  upload: (pathname, file) => upload(pathname, file, {
    access: 'public',
    handleUploadUrl: '/api/blob/upload',
    contentType: 'model/gltf-binary'
  })
};
