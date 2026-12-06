/* E-IASMKP © 2026 Husni Syahuri. Hak cipta dilindungi; dilarang menyalin atau menyebarluaskan tanpa izin pembuat. */
/* =====================================================================
   v3.0.0 — Multi-perusahaan: pilih perusahaan setelah masuk, ganti perusahaan,
   dan menu Perusahaan (khusus pemilik aplikasi / superadmin).
   Satu akun boleh terdaftar di banyak perusahaan; data tiap perusahaan terpisah
   (spreadsheet sendiri di server). Token sesi terikat ke satu perusahaan.
   ===================================================================== */
'use strict';

const coList = () => S.perusahaan || [];
const coNama = () => { const c = coList().find(x => x.id === S.pid); return c ? c.nama : ''; };
const bisaGantiCo = () => coList().length > 1 || !!S.superadmin;
const coPeran = c => c.virtual ? 'Superadmin' : (ROLE_LABEL[c.peran] || c.peran || '');

/** Tombol nama perusahaan di sidebar — hanya muncul bila akun punya lebih dari satu perusahaan (atau superadmin). */
function paintCo() {
  const b = $('#btnCo'); if (!b) return;
  const tampil = !!S.d && bisaGantiCo() && !!coNama();
  b.hidden = !tampil; if (tampil) { $('#coNama').textContent = coNama(); }
}

/** Segarkan daftar perusahaan milik akun (setelah perusahaan dibuat/diubah). */
async function coSegarkan() {
  const r = await api('perusahaanSaya');
  if (r.success) { S.perusahaan = r.data.perusahaan || []; paintCo(); }
  return r.success;
}

/** Masuk (atau pindah) ke satu perusahaan. Menukar token ke token perusahaan itu lalu memuat datanya. */
async function masukCo(id, dariPilih) {
  if (!dariPilih && typeof pendTotal === 'function' && pendTotal()) { toast('Masih ada perubahan atau foto yang belum terkirim. Tunggu sampai tersimpan, lalu coba lagi.', 'warn', 6000); return false; }
  if (!dariPilih && id === S.pid) { closeModal(); return true; }
  const r = await api('pilihPerusahaan', { id: id });
  if (r.code === 'AUTH') { sessionExpired(); return false; }
  if (!r.success) { toast(r.message || 'Gagal membuka perusahaan.', 'err', 5000); return false; }
  closeModal(); clearTimeout(_pollT);
  S.token = r.data.token; TOK.set(S.token); S.user = r.data.user; S.perusahaan = r.data.perusahaan || []; S.superadmin = !!(r.data.user && r.data.user.superadmin);
  S.pid = r.data.aktif; ls.set('iasmkp_pid', S.pid);
  S.d = null; S.audit = null; S.nilai = {}; S.dv = null; S.el = null; S.page = 'dashboard'; ss.del('iasmkp_pg');
  Q.items = ls.get(LK('iasmkp_q')) || []; persistQ(); S.dirty = {};
  BR = {}; fetchBrand();
  $('#view-pilih').hidden = true; $('#boot').hidden = false;
  const ok = await loadData(true); if (!ok && !S.d) showLogin();
  return ok;
}

/* ------------------------- Layar pilih perusahaan ------------------------- */
function pilihUI() {
  $('#view-login').hidden = true; $('#app').hidden = true; $('#boot').hidden = true; closeModal();
  $('#view-pilih').hidden = false; paintPilih();
}
async function paintPilih() {
  const v = $('#view-pilih'), L = coList(), nama = (S.user && S.user.nama) || '';
  v.innerHTML = '<div class="pil"><div class="brandrow" style="color:var(--primary)"><div class="mark logo"><img class="br-logo" src="' + esc((BR && BR.logo) || './logo.png') + '" alt="Logo" width="40" height="40" style="width:100%;height:100%;object-fit:contain;display:block"></div><div><b style="font:700 15px var(--f-head)">E-IASMKP</b><div class="muted sm">Audit SMKP Minerba</div></div></div>' +
    '<div><h1 style="font-size:22px;margin-bottom:4px">Pilih perusahaan</h1><div class="muted">Halo, ' + esc(nama) + '. ' + (L.length ? 'Akun Anda terdaftar di ' + L.length + ' perusahaan.' : 'Belum ada perusahaan.') + '</div></div>' +
    '<div class="co-list" id="pilList">' + L.map(c => '<button type="button" class="co-card" data-id="' + esc(c.id) + '"><span class="ms">domain</span><span class="grow"><b>' + esc(c.nama) + '</b><small>' + esc(coPeran(c)) + '</small></span><span class="ms">chevron_right</span></button>').join('') +
    (L.length ? '' : '<div class="banner info"><span class="ms">info</span><div>' + (S.superadmin ? 'Buat perusahaan pertama di bawah ini.' : 'Akun Anda belum terdaftar di perusahaan mana pun. Hubungi Admin perusahaan Anda atau pemilik aplikasi.') + '</div></div>') + '</div>' +
    (S.superadmin ? '<div class="card" id="pilKelola"></div>' : '') +
    '<div><button type="button" class="btn ghost" id="pilKeluar"><span class="ms sm">logout</span>Keluar</button></div></div>';
  $$('#pilList .co-card', v).forEach(b => b.onclick = async () => { b.disabled = true; const ok = await masukCo(b.dataset.id, true); if (!ok) b.disabled = false; });
  $('#pilKeluar').onclick = () => logout();
  if (S.superadmin) await paintKelola($('#pilKelola'), true);
}

/* --------------------- Ganti perusahaan (dalam aplikasi) --------------------- */
async function gantiCoModal() {
  await coSegarkan();
  const L = coList();
  const ov = openModal(mHead('Ganti perusahaan', 'domain') + '<div class="m-body"><div class="co-list">' + L.map(c => '<button type="button" class="co-card' + (c.id === S.pid ? ' on' : '') + '" data-id="' + esc(c.id) + '"' + (c.id === S.pid ? ' disabled' : '') + '><span class="ms">' + (c.id === S.pid ? 'check_circle' : 'domain') + '</span><span class="grow"><b>' + esc(c.nama) + '</b><small>' + esc(c.id === S.pid ? 'Sedang dibuka · ' : '') + esc(coPeran(c)) + '</small></span></button>').join('') + '</div>' +
    '<div class="hint" style="margin-top:10px">Data tiap perusahaan terpisah. Perubahan yang belum terkirim harus tersimpan dulu sebelum pindah.</div></div><div class="m-foot"><button class="btn ghost" onclick="closeModal()">Tutup</button></div>', { sm: true });
  $$('.co-card', ov).forEach(b => { if (!b.disabled) b.onclick = () => { b.disabled = true; masukCo(b.dataset.id).then(ok => { if (!ok) b.disabled = false; }); }; });
}

/* ----------------------- Menu Perusahaan (superadmin) ----------------------- */
function rPerusahaan() {
  const el = $('#page-perusahaan');
  el.innerHTML = '<div class="ph"><div><div class="crumb">Pemilik aplikasi</div><h1>Perusahaan</h1><p>Tambah perusahaan baru, tunjuk Admin, atau nonaktifkan. Setiap perusahaan punya database, folder, dan pengguna sendiri.</p></div></div><div class="card" id="coKelola"></div>';
  paintKelola($('#coKelola'), false);
}
async function paintKelola(el, akun) {
  if (!el) return;
  el.innerHTML = '<div class="muted"><span class="spin" style="width:16px;height:16px;border-width:2px"></span> Memuat daftar perusahaan…</div>';
  const r = await api('perusahaanList');
  if (r.code === 'AUTH') { sessionExpired(); return; }
  if (!r.success) { el.innerHTML = '<div class="banner crit"><span class="ms">error</span><div>' + esc(r.message || 'Gagal memuat.') + '</div></div>'; return; }
  const L = r.data.perusahaan || [];
  const segar = async () => { await coSegarkan(); if (akun) { paintPilih(); } else paintKelola(el, false); };
  el.innerHTML = '<div class="flex between wrap" style="margin-bottom:10px"><div class="sec-t" style="margin:0">Kelola perusahaan</div><button type="button" class="btn primary sm" id="coBaru"><span class="ms sm">add</span>Tambah perusahaan</button></div>' +
    (L.length ? '<div class="rowlist">' + L.map(c => '<div class="co-row" data-id="' + esc(c.ID) + '"><div class="grow" style="min-width:0"><b>' + esc(c.Nama) + '</b> <span class="chip ' + (c.Status === 'Aktif' ? 'ok' : 'min') + '">' + esc(c.Status) + '</span>' +
      '<div class="muted sm">kode ' + esc(c.Kode) + ' · ' + c.anggota + ' pengguna · Admin: ' + (c.admin.length ? c.admin.map(a => esc(a.Email)).join(', ') : '<i>belum ada</i>') + '</div></div>' +
      '<div class="flex wrap" style="gap:6px">' + (c.Status === 'Aktif' ? '<button type="button" class="btn sm primary" data-a="masuk">' + (c.ID === S.pid ? 'Dibuka' : 'Buka') + '</button>' : '') + '<button type="button" class="btn sm ghost" data-a="ubah">Ubah</button><button type="button" class="btn sm ghost" data-a="admin">Admin</button>' +
      (c.url ? '<a class="btn sm ghost" href="' + esc(c.url) + '" target="_blank" rel="noopener">Database</a>' : '') + '</div></div>').join('') + '</div>' : '<div class="muted">Belum ada perusahaan.</div>');
  $('#coBaru', el).onclick = () => coBaruModal(segar);
  $$('.co-row', el).forEach(row => {
    const c = L.find(x => x.ID === row.dataset.id);
    $$('button[data-a]', row).forEach(b => b.onclick = () => {
      if (b.dataset.a === 'masuk') { if (c.ID === S.pid) { go('dashboard'); return; } b.disabled = true; masukCo(c.ID, akun).then(ok => { if (!ok) b.disabled = false; }); }
      else if (b.dataset.a === 'ubah') coUbahModal(c, segar); else coAdminModal(c, segar);
    });
  });
}
/** Kata sandi sementara hanya tampil sekali — beri tombol salin. */
function coSandiModal(judul, email, sandi) {
  const ov = openModal(mHead(judul, 'key') + '<div class="m-body">' + (sandi ?
    '<div class="banner"><span class="ms">info</span><div>Catat sekarang, kata sandi ini tidak ditampilkan lagi. Pengguna diminta menggantinya saat masuk pertama.</div></div><div class="field" style="margin-top:10px"><label class="label">Email</label><input class="input" readonly value="' + esc(email) + '"></div><div class="field"><label class="label">Kata sandi sementara</label><div class="flex"><input class="input" id="coPw" readonly value="' + esc(sandi) + '"><button type="button" class="btn ghost" id="coCopy">Salin</button></div></div>'
    : '<div class="banner info"><span class="ms">info</span><div><b>' + esc(email) + '</b> sudah punya akun, jadi memakai kata sandi yang sama. Tidak ada kata sandi baru.</div></div>') + '</div><div class="m-foot"><button class="btn primary" onclick="closeModal()">Selesai</button></div>', { sm: true, sticky: true });
  if (sandi) $('#coCopy', ov).onclick = async () => { try { await navigator.clipboard.writeText(sandi); toast('Disalin.', 'ok'); } catch (e) { const i = $('#coPw', ov); i.select(); toast('Tekan Ctrl+C untuk menyalin.', 'info'); } };
}
function coBaruModal(done) {
  const ov = openModal(mHead('Tambah perusahaan', 'domain_add') + '<div class="m-body">' +
    '<div class="field"><label class="label">Nama perusahaan *</label><input class="input" id="cbN" placeholder="PT Contoh Jaya" maxlength="120"></div>' +
    '<div class="field"><label class="label">Email Admin perusahaan *</label><input class="input" id="cbE" type="email" inputmode="email" placeholder="admin@contoh.com"></div>' +
    '<div class="field"><label class="label">Nama Admin</label><input class="input" id="cbA" placeholder="Nama lengkap"></div>' +
    '<div class="hint">Dibuat otomatis: folder Drive, spreadsheet database, 7 elemen + butir kriteria SMKP, dan akun Admin. Proses sekitar setengah menit.</div></div>' +
    '<div class="m-foot"><button class="btn ghost" onclick="closeModal()">Batal</button><button class="btn primary" id="cbGo">Buat perusahaan</button></div>', { sticky: true });
  $('#cbGo', ov).onclick = async () => {
    const Nama = $('#cbN').value.trim(), AdminEmail = $('#cbE').value.trim(), AdminNama = $('#cbA').value.trim();
    if (!Nama) { toast('Nama perusahaan wajib diisi.', 'err'); return; }
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(AdminEmail)) { toast('Email Admin tidak valid.', 'err'); return; }
    const b = $('#cbGo', ov); b.disabled = true; b.innerHTML = '<span class="spin" style="width:16px;height:16px;border-width:2px"></span> Menyiapkan database…';
    const r = await api('perusahaanBuat', { Nama: Nama, AdminEmail: AdminEmail, AdminNama: AdminNama });
    if (r.code === 'AUTH') { sessionExpired(); return; }
    if (!r.success) { b.disabled = false; b.textContent = 'Buat perusahaan'; toast(r.message || 'Gagal membuat perusahaan.', 'err', 6000); return; }
    closeModal(); coSandiModal('Perusahaan dibuat: ' + r.data.nama, AdminEmail, r.data.passwordSementara); if (done) done();
  };
}
function coUbahModal(c, done) {
  const ov = openModal(mHead('Ubah perusahaan', 'edit') + '<div class="m-body"><div class="field"><label class="label">Nama perusahaan *</label><input class="input" id="cuN" maxlength="120" value="' + esc(c.Nama) + '"></div>' +
    '<div class="field"><label class="label">Status</label><select class="select" id="cuS"><option' + (c.Status === 'Aktif' ? ' selected' : '') + '>Aktif</option><option' + (c.Status !== 'Aktif' ? ' selected' : '') + '>Nonaktif</option></select><div class="hint">Perusahaan nonaktif tidak bisa dimasuki siapa pun. Data tetap tersimpan dan bisa diaktifkan lagi.</div></div></div>' +
    '<div class="m-foot"><button class="btn ghost" onclick="closeModal()">Batal</button><button class="btn primary" id="cuGo">Simpan</button></div>');
  $('#cuGo', ov).onclick = async () => {
    const Nama = $('#cuN').value.trim(); if (!Nama) { toast('Nama wajib diisi.', 'err'); return; }
    if (c.ID === S.pid && $('#cuS').value !== 'Aktif') { toast('Perusahaan yang sedang dibuka tidak bisa dinonaktifkan. Pindah dulu ke perusahaan lain.', 'warn', 5000); return; }
    const r = await api('perusahaanUbah', { ID: c.ID, Nama: Nama, Status: $('#cuS').value });
    if (!r.success) { toast(r.message || 'Gagal menyimpan.', 'err', 5000); return; }
    closeModal(); toast('Perusahaan diperbarui.', 'ok'); if (done) done();
  };
}
function coAdminModal(c, done) {
  const ov = openModal(mHead('Admin ' + c.Nama, 'admin_panel_settings') + '<div class="m-body"><div class="muted sm" style="margin-bottom:8px">Admin saat ini: ' + (c.admin.length ? c.admin.map(a => esc(a.Nama + ' <' + a.Email + '>')).join(', ') : 'belum ada') + '</div>' +
    '<div class="field"><label class="label">Email Admin *</label><input class="input" id="caE" type="email" inputmode="email" placeholder="admin@contoh.com"></div><div class="field"><label class="label">Nama</label><input class="input" id="caN"></div>' +
    '<div class="hint">Akun yang sudah ada langsung dijadikan Admin di perusahaan ini dan tetap memakai kata sandinya.</div></div>' +
    '<div class="m-foot"><button class="btn ghost" onclick="closeModal()">Batal</button><button class="btn primary" id="caGo">Tambah / jadikan Admin</button></div>');
  $('#caGo', ov).onclick = async () => {
    const Email = $('#caE').value.trim(); if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(Email)) { toast('Email tidak valid.', 'err'); return; }
    const r = await api('perusahaanAdmin', { ID: c.ID, Email: Email, Nama: $('#caN').value.trim() });
    if (!r.success) { toast(r.message || 'Gagal.', 'err', 5000); return; }
    closeModal(); coSandiModal('Admin ditambahkan', r.data.email, r.data.passwordSementara); if (done) done();
  };
}
