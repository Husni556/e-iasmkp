/* E-IASMKP © 2026 Husni Syahuri. Hak cipta dilindungi; dilarang menyalin atau menyebarluaskan tanpa izin pembuat. */
/* E-IASMKP v2.7.0 — Nomor ketidaksesuaian NC-KRT/MYR/MNR-nn.
 * Satu nomor per (sub-elemen, kategori); urut per kategori menurut urutan kriteria. DIHITUNG, tidak disimpan.
 * Salinan identik ada di backend (ncGrup_ di Kode.gs) — ubah keduanya bersamaan.
 * NC.grup(temuan)  -> { 'IV.2|Mayor': 'NC-MYR-03' }
 * NC.sub(kode)     -> 'IV.2'
 * NC.urutKode(a,b) -> pembanding kode kriteria (romawi dulu, lalu angka)
 */
(function (root) {
  'use strict';
  var R = { I: 1, II: 2, III: 3, IV: 4, V: 5, VI: 6, VII: 7, VIII: 8, IX: 9, X: 10 };
  var KODE = { Kritikal: 'KRT', Mayor: 'MYR', Minor: 'MNR' };
  function sub(kode) { return String(kode).split('.').slice(0, 2).join('.'); }
  function urutKode(a, b) {
    var pa = String(a).split('.'), pb = String(b).split('.');
    for (var i = 0; i < Math.max(pa.length, pb.length); i++) {
      var x = i === 0 ? (R[pa[0]] || 0) : Number(pa[i] || 0), y = i === 0 ? (R[pb[0]] || 0) : Number(pb[i] || 0);
      if (x !== y) return x - y;
    }
    return 0;
  }
  function grup(temuan) {
    var per = { Kritikal: {}, Mayor: {}, Minor: {} }, out = {};
    (temuan || []).forEach(function (t) { if (KODE[t.Kategori] && t.Kode) per[t.Kategori][sub(t.Kode)] = 1; });
    Object.keys(per).forEach(function (kat) {
      Object.keys(per[kat]).sort(urutKode).forEach(function (s, i) { var n = i + 1; out[s + '|' + kat] = 'NC-' + KODE[kat] + '-' + (n < 10 ? '0' + n : String(n)); });
    });
    return out;
  }
  var NC = { grup: grup, sub: sub, urutKode: urutKode };
  if (typeof module !== 'undefined' && module.exports) module.exports = NC; else root.NC = NC;
})(typeof self !== 'undefined' ? self : this);
