'use strict';
// Ventana flotante de los editores de moldes 3D y del compositor de diapositivas (el resto del panel usa src/admin/Modal.jsx)
function openModal(html, onClose) {
  const bg = document.createElement('div');
  bg.className = 'modal-bg';
  bg.innerHTML = `<div class="modal"><button class="close" title="Cerrar">${Util.ic('close')}</button>${html}</div>`;
  document.body.appendChild(bg);
  const close = () => { if (onClose) { try { onClose(); } catch { } } bg.remove(); };
  bg.addEventListener('mousedown', e => { if (e.target === bg) close(); });
  bg.querySelector('.close').onclick = close;
  return { el: bg.querySelector('.modal'), close };
}
