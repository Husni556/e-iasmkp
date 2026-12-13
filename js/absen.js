/* E-IASMKP © 2026 Husni Syahuri. Hak cipta dilindungi; dilarang menyalin atau menyebarluaskan tanpa izin pembuat. */
/* Halaman absen mandiri (tanpa login): peserta membuka tautan/QR dari Lead Auditor dan mengisi daftar hadir pertemuan. */
(function () {
  var $ = function (id) { return document.getElementById(id); };
  var kode = (new URLSearchParams(location.search).get('k') || '').toUpperCase().replace(/[^A-Z0-9]/g, '');
  var LS = 'iasmkp_absen_';
  function pesan(t, ok) { var m = $('msg'); m.hidden = false; m.className = 'm ' + (ok ? 'ok' : 'er'); m.textContent = t; }
  function tutup(t) { $('f').hidden = true; pesan(t, false); }
  function tgl(s) { try { var d = new Date(String(s).slice(0, 10) + 'T00:00:00'); return isNaN(d) ? '' : d.toLocaleDateString('id-ID', { day: 'numeric', month: 'long', year: 'numeric' }); } catch (e) { return ''; } }
  try { $('nama').value = localStorage.getItem(LS + 'n') || ''; $('jab').value = localStorage.getItem(LS + 'j') || ''; $('per').value = localStorage.getItem(LS + 'p') || ''; } catch (e) {}
  if (typeof GAS_URL === 'undefined' || /ISI_URL/.test(GAS_URL)) { $('pn').textContent = 'Aplikasi belum dikonfigurasi'; tutup('Alamat server belum diisi.'); return; }
  if (kode.length !== 8) { $('pn').textContent = 'Tautan tidak valid'; tutup('Pindai ulang QR dari Lead Auditor.'); return; }
  fetch(GAS_URL + '?action=absenInfo&k=' + encodeURIComponent(kode)).then(function (r) { return r.json(); }).then(function (r) {
    if (!r.success) { $('pn').textContent = 'Absen ditutup'; tutup(r.message || 'Sesi absen tidak ditemukan.'); return; }
    var d = r.data; $('jn').textContent = 'Daftar hadir · Pertemuan ' + (d.jenis === 'Penutupan' ? 'penutupan' : 'pembukaan') + ' audit';
    $('pn').textContent = d.perusahaan || 'Audit Internal SMKP'; $('an').textContent = [d.audit, tgl(d.tanggal), d.tempat].filter(Boolean).join(' · ');
    if (!$('per').value && d.perusahaan) $('per').placeholder = d.perusahaan;
  }).catch(function () { $('pn').textContent = 'Tidak bisa terhubung'; tutup('Periksa koneksi internet lalu muat ulang halaman.'); });
  $('f').addEventListener('submit', function (e) {
    e.preventDefault(); var n = $('nama').value.trim(); if (n.length < 2) { pesan('Nama wajib diisi.', false); $('nama').focus(); return; }
    var b = $('go'); b.disabled = true; b.textContent = 'Mengirim…';
    fetch(GAS_URL, { method: 'POST', headers: { 'Content-Type': 'text/plain;charset=utf-8' }, body: JSON.stringify({ action: 'absenKirim', token: '', payload: { kode: kode, nama: n, jabatan: $('jab').value.trim(), perusahaan: $('per').value.trim(), web: $('web').value } }) })
      .then(function (r) { return r.json(); }).then(function (r) {
        if (r.success) { try { localStorage.setItem(LS + 'n', n); localStorage.setItem(LS + 'j', $('jab').value.trim()); localStorage.setItem(LS + 'p', $('per').value.trim()); } catch (x) {} $('f').hidden = true; pesan((r.message || 'Kehadiran Anda tercatat.') + ' Anda boleh menutup halaman ini.', true); }
        else { b.disabled = false; b.textContent = 'Saya hadir'; pesan(r.message || 'Gagal mengirim.', false); }
      }).catch(function () { b.disabled = false; b.textContent = 'Saya hadir'; pesan('Gagal terhubung. Coba lagi.', false); });
  });
})();
