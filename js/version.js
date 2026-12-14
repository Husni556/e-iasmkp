/* Satu-satunya tempat nomor versi. Dipakai tampilan aplikasi (label "vX.Y.Z") dan sw.js (nama cache). Ubah di sini saja saat rilis. */
const APP_VERSION = '2.9.10';
if (typeof document !== 'undefined') {
  const pasang = () => document.querySelectorAll('[data-ver]').forEach(e => { e.textContent = 'v' + APP_VERSION; });
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', pasang); else pasang();
}
