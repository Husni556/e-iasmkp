/* Catatan Lapangan (v2.8): dikte suara bawaan browser, pencarian butir, notulen PDF lewat Cetak → Simpan sebagai PDF.
   Catatan disimpan di SERVER (sheet Catatan) dan dibagikan ke seluruh Lead/Auditor audit yang sama. Tetap local-first:
   perubahan langsung tampil dan masuk antrean sinkron yang sama dengan nilai/temuan, jadi bisa dipakai tanpa sinyal.
   Catatan yang sudah dijadikan temuan hilang dari daftar. Tidak memakai layanan AI berbayar. */
const CT_KEY = 'iasmkp_catatan';   // penyimpanan lama (≤ v2.7.x, hanya di perangkat) — dipindah ke server oleh ctMigrasi()

function ctLoad() {
  try { const v = JSON.parse(localStorage.getItem(CT_KEY) || '[]'); return Array.isArray(v) ? v : []; } catch (e) { return []; }
}
const ctNorm = x => ({ id: x.ID, auditId: x.AuditID, waktu: x.Waktu || '', lokasi: x.Lokasi || '', kode: x.Kode || '', teks: x.Teks || '', oleh: x.Oleh || '', olehNama: x.OlehNama || '', diubah: x.Diubah || '' });
function ctOfAudit(aid) { return ((S.d && S.d.catatan) || []).filter(n => n.AuditID === aid && n.Status !== 'Temuan').map(ctNorm).sort((a, b) => (b.waktu || '').localeCompare(a.waktu || '')); }
/* rekaman lengkap untuk server (selalu lengkap agar aman bila dibuat + diubah dalam satu antrean) */
const ctRek = (n, extra) => Object.assign({ ID: n.id, AuditID: n.auditId, Waktu: n.waktu, Lokasi: n.lokasi || '', Kode: n.kode || '', Teks: n.teks, Oleh: n.oleh || '', OlehNama: n.olehNama || '', Diubah: n.diubah || '', Status: '', TemuanID: '' }, extra || {});
const ctMenunggu = id => Q.items.some(i => i.t === 'Catatan' && i.r && i.r.ID === id);
/** Segarkan daftar bila kotak Catatan sedang terbuka (dipanggil setelah data server masuk). */
function ctSegarkan() { const a = curAudit(); if (a && document.getElementById('ctDaftar')) ctRenderDaftar(a.ID); }
function ctWaktu(iso) {
  const d = new Date(iso); if (isNaN(d)) return '-';
  return d.toLocaleString('id-ID', { day: '2-digit', month: 'short', year: 'numeric', hour: '2-digit', minute: '2-digit' });
}

/* ---------- dikte suara (Web Speech API bawaan browser) ---------- */
function ctDikteSupport() { return !!(window.SpeechRecognition || window.webkitSpeechRecognition); }

/* Dikte menyala terus sampai dihentikan manual (atau galat sungguhan). Browser (terutama Android Chrome) mengakhiri sesi
   sendiri saat hening; sesi dinyalakan ulang otomatis dan teks sesi sebelumnya dipertahankan. Mengembalikan { stop() } atau null. */
function ctMulaiDikte(onUpdate, onStop) {
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  if (!SR) { onStop('Dikte suara tidak didukung browser ini. Gunakan Chrome, atau tombol mikrofon keyboard HP.'); return null; }
  const PESAN = { 'not-allowed': 'Izin mikrofon ditolak. Aktifkan izin mikrofon untuk situs ini.', 'service-not-allowed': 'Layanan dikte tidak diizinkan di browser ini.', 'network': 'Dikte butuh koneksi internet.', 'audio-capture': 'Mikrofon tidak terbaca.' };
  let rec = null, ingin = true, akum = '', kini = '', adaHasil = false, kosong = 0, timer = null;
  const gabung = () => [akum, kini].filter(Boolean).join(' ');
  const buat = () => {
    rec = new SR();
    rec.lang = 'id-ID'; rec.continuous = true; rec.interimResults = true; rec.maxAlternatives = 1;
    rec.onresult = e => {
      // Android Chrome mengirim hasil kumulatif (tiap potongan memuat potongan sebelumnya) -> gabungkan tanpa dobel
      const segs = [];
      for (let i = 0; i < e.results.length; i++) {
        const t = String(e.results[i][0].transcript || '').trim(); if (!t) continue;
        const prev = segs.length ? segs[segs.length - 1] : '';
        const tl = t.toLowerCase(), pl = prev.toLowerCase();
        if (prev && tl.indexOf(pl) === 0) segs[segs.length - 1] = t;       // kumulatif: ganti dengan yang lebih panjang
        else if (prev && pl.indexOf(tl) === 0) { /* potongan awal yang sudah tercakup: abaikan */ }
        else segs.push(t);
      }
      kini = segs.join(' '); adaHasil = true; kosong = 0;
      onUpdate(gabung(), '');
    };
    rec.onerror = e => {
      if (!ingin) return;
      if (e.error === 'no-speech' || e.error === 'aborted') return;       // sesi berakhir wajar; onend akan menyalakan ulang
      ingin = false; clearTimeout(timer);
      onStop(PESAN[e.error] || ('Dikte berhenti: ' + e.error));
    };
    rec.onend = () => {
      if (!ingin) return;                                                  // dihentikan manual / sudah dilaporkan
      akum = gabung(); kini = '';
      if (!adaHasil) kosong++; adaHasil = false;
      if (kosong >= 4) { ingin = false; onStop('Tidak ada suara terdeteksi. Tekan Dikte suara untuk mulai lagi.'); return; }
      timer = setTimeout(jalan, 250);
    };
  };
  const jalan = () => {
    if (!ingin) return;
    try { buat(); rec.start(); }
    catch (e) { ingin = false; onStop('Dikte tidak bisa dimulai: ' + e.message); }
  };
  try { buat(); rec.start(); } catch (e) { onStop('Dikte tidak bisa dimulai: ' + e.message); return null; }
  return { stop() { ingin = false; clearTimeout(timer); try { rec && rec.stop(); } catch (e) { } } };
}

/* ---------- modal utama ---------- */
let CT_BUTIR = null; // kode butir yang sedang dipilih untuk catatan baru

function catatanModal(opt) {
  opt = opt || {};
  const a = curAudit();
  if (!a) { toast('Pilih audit dahulu.', 'warn'); return; }
  CT_BUTIR = opt.kode || null;
  const ks = S.d.kriteria.filter(k => k.Unit && k.Aktif).sort((x, y) => x.Urutan - y.Urutan);
  const butirTxt = kode => { const k = krMap()[kode]; return k ? esc(k.Kode) + ' — ' + esc(k.Nama) : ''; };

  const ov = openModal(mHead('Catatan lapangan', 'record_voice_over') +
    '<div class="m-body">' +
    '<div class="banner info"><span class="ms">phone_iphone</span><div><b>Dibagikan ke seluruh tim audit ini</b><span class="sm">Catatan tersimpan otomatis dan tampil di akun Lead/Auditor lain. Tanpa sinyal pun tetap tersimpan di HP dan terkirim saat online. Catatan yang sudah dijadikan temuan hilang dari daftar.</span></div></div>' +
    '<div class="grid g2"><div class="field"><label class="label">Lokasi / area</label><input class="input" id="ctL" list="dlCtL" placeholder="Contoh: Gudang Kontainer II"><datalist id="dlCtL">' + lokasiOptions(a.ID).map(l => '<option value="' + esc(l) + '">').join('') + '</datalist></div>' +
    '<div class="field"><label class="label">Sub-sub elemen terkait</label><input class="input" id="ctCari" placeholder="Ketik kata: APAR, rak, kimia…"><div class="flex wrap" id="ctHasil" style="margin-top:6px;gap:6px"></div><div class="sm" id="ctPilih" style="margin-top:6px">' + (CT_BUTIR ? 'Dipilih: ' + butirTxt(CT_BUTIR) : 'Belum ada sub-sub elemen dipilih (opsional)') + '</div></div></div>' +
    '<div class="field"><label class="label">Catatan</label><textarea class="textarea" id="ctT" rows="5" placeholder="Tulis atau tekan mikrofon lalu bicara…"></textarea>' +
    '<div class="flex wrap" style="margin-top:8px;gap:8px"><button type="button" class="btn ghost sm" id="ctMic"' + (ctDikteSupport() ? '' : ' disabled') + '><span class="ms sm">mic</span><span id="ctMicTxt">Dikte suara</span></button><span class="sm" id="ctStatus"></span></div></div>' +
    '<div class="m-foot" style="justify-content:space-between"><button class="btn ghost" id="ctPdf"><span class="ms">picture_as_pdf</span>Unduh PDF notulen</button><button class="btn primary" id="ctSimpan"><span class="ms">save</span>Simpan catatan</button></div>' +
    '<div id="ctLama"></div>' +
    '<div class="field" style="margin-top:8px"><label class="label">Catatan tersimpan di audit ini</label><div id="ctDaftar"></div></div>' +
    '</div>', { wide: true });

  const hasil = () => {
    const q = $('#ctCari').value.trim().toLowerCase();
    // nama butir dulu, lalu isi rubrik (mis. kata 'APAR' ada di rubrik meski tidak di nama)
    const nama = q ? ks.filter(k => (k.Kode + ' ' + k.Nama).toLowerCase().indexOf(q) > -1) : [];
    const rub = q ? ks.filter(k => nama.indexOf(k) === -1 && String(k.Rubrik || '').toLowerCase().indexOf(q) > -1) : [];
    const cocok = nama.concat(rub).slice(0, 8);
    $('#ctHasil').innerHTML = cocok.map(k => '<button type="button" class="btn sm ghost" style="text-align:left;white-space:normal;width:100%;justify-content:flex-start" data-kode="' + esc(k.Kode) + '"><b>' + esc(k.Kode) + '</b>&nbsp;— ' + esc(k.Nama) + '</button>').join('');
    $$('#ctHasil button', ov).forEach(b => b.onclick = () => {
      pilihButir(b.dataset.kode);
      $('#ctCari').value = ''; $('#ctHasil').innerHTML = ''; $('#ctT').focus();
    });
  };
  const pilihButir = kode => {
    CT_BUTIR = kode || null;
    const k = CT_BUTIR ? krMap()[CT_BUTIR] : null;
    if (!k) { $('#ctPilih').innerHTML = 'Belum ada sub-sub elemen dipilih (opsional)'; return; }
    const rub = parseRubrik(k.Rubrik), ids = Object.keys(rub).sort();
    $('#ctPilih').innerHTML = '<div class="flex" style="gap:6px;align-items:flex-start;justify-content:space-between"><div>Dipilih: <b>' + esc(k.Kode) + '</b> — ' + esc(k.Nama) + '</div><button type="button" class="btn sm ghost" id="ctLepas"><span class="ms sm">close</span>Lepas</button></div>' +
      (ids.length ? '<details class="rub-d" open style="margin-top:6px"><summary><span class="ms sm">rule</span> Rubrik penilaian 0–' + ids[ids.length - 1] + '</summary><div class="rub">' + ids.map(i => '<div class="rub-i"><b>Nilai ' + i + '</b><span>' + esc(rub[i]) + '</span></div>').join('') + '</div></details>' : '');
    $('#ctLepas').onclick = () => pilihButir(null);
  };
  if (CT_BUTIR) pilihButir(CT_BUTIR);
  $('#ctCari').oninput = debounce(hasil, 120);

  /* dikte */
  let rec = null, base = '';
  const setStatus = msg => { $('#ctStatus').textContent = msg || ''; };
  const stopMic = () => {
    if (rec) { try { rec.stop(); } catch (e) { } rec = null; }
    $('#ctMicTxt').textContent = 'Dikte suara'; $('#ctMic').classList.remove('primary'); $('#ctMic').classList.add('ghost');
  };
  $('#ctMic').onclick = () => {
    if (rec) { stopMic(); setStatus('Dikte dihentikan.'); return; }
    const t = $('#ctT'); base = t.value; if (base && !/\s$/.test(base)) base += ' ';
    setStatus('Mendengarkan… bicara dalam Bahasa Indonesia.');
    $('#ctMicTxt').textContent = 'Berhenti'; $('#ctMic').classList.remove('ghost'); $('#ctMic').classList.add('primary');
    rec = ctMulaiDikte((fin, interim) => {
      t.value = base + fin + interim; // base = teks sebelum dikte dimulai; fin = seluruh hasil final sesi ini
    }, pesan => { stopMic(); setStatus(pesan); });
    if (!rec) stopMic();
  };

  let editId = null;
  const keluarEdit = () => { editId = null; $('#ctSimpan').innerHTML = '<span class="ms">save</span>Simpan catatan'; };
  $('#ctSimpan').onclick = () => {
    stopMic();
    const teks = $('#ctT').value.trim(); if (!teks) { toast('Catatan masih kosong.', 'err'); return; }
    const lokasi = $('#ctL').value.trim();
    if (editId) { const n = ctOfAudit(a.ID).find(x => x.id === editId); if (n) save('Catatan', ctRek(Object.assign({}, n, { lokasi, kode: CT_BUTIR || '', teks, diubah: nowIso() }))); }
    else save('Catatan', ctRek({ id: uid(), auditId: a.ID, waktu: nowIso(), lokasi, kode: CT_BUTIR || '', teks, oleh: S.user.email, olehNama: S.user.nama || S.user.email }));
    const wasEdit = !!editId; keluarEdit();
    pilihButir(null); $('#ctT').value = ''; setStatus(wasEdit ? 'Perubahan tersimpan.' : 'Catatan tersimpan.');
    ctRenderDaftar(a.ID);
  };
  ov._ubah = id => {
    const n = ctOfAudit(a.ID).find(x => x.id === id); if (!n) return;
    stopMic(); editId = id;
    $('#ctL').value = n.lokasi || ''; $('#ctT').value = n.teks || ''; pilihButir(n.kode || null);
    $('#ctSimpan').innerHTML = '<span class="ms">save</span>Simpan perubahan';
    setStatus('Mengubah catatan. Tekan "Simpan perubahan".'); $('#ctT').scrollIntoView({ block: 'center' }); $('#ctT').focus();
  };

  $('#ctPdf').onclick = () => ctCetakPdf(a);
  ctRenderDaftar(a.ID);
  ov._stopMic = stopMic;
}

const CT_FORMAT = 'E-IASMKP-CATATAN';

function ctRenderDaftar(aid) {
  const el = $('#ctDaftar'); if (!el) return;
  const list = ctOfAudit(aid);
  const lm = $('#ctLama'), nl = ctLamaBelumTerkirim(aid).length;
  if (lm) { lm.innerHTML = nl ? '<div class="banner warn"><span class="ms">cloud_off</span><div><b>' + nl + ' catatan lama di perangkat ini belum sampai ke server</b><span class="sm">Catatan aman di perangkat. Pastikan Kode.gs v2.8.0 sudah di-deploy (New version), lalu kirim ulang.</span></div><button type="button" class="btn sm primary" id="ctKirimLama">Kirim sekarang</button></div>' : '';
    if (nl) $('#ctKirimLama').onclick = () => { ctMigrasi(true); toast('Mengirim… daftar diperbarui sebentar lagi.', 'ok'); setTimeout(ctSegarkan, 2500); }; }
  const bar = '<div class="flex wrap" style="gap:6px;margin-bottom:8px;align-items:center">' +
    '<button type="button" class="btn sm ghost" id="ctEks"><span class="ms sm">upload_file</span>Ekspor cadangan</button>' +
    '<button type="button" class="btn sm ghost" id="ctImp"><span class="ms sm">download</span>Impor catatan</button></div>';
  const isi = !list.length ? '<div class="sm">Belum ada catatan.</div>'
    : list.map(n => {
      const k = n.kode ? krMap()[n.kode] : null;
      return '<div class="card" style="padding:10px;margin-bottom:8px">' +
        '<div class="sm">' + esc(ctWaktu(n.waktu)) + (n.olehNama ? ' · ' + esc(n.olehNama) : '') + (n.lokasi ? ' · ' + esc(n.lokasi) : '') + (k ? ' · <b>' + esc(k.Kode) + '</b>' : '') + (ctMenunggu(n.id) ? ' · <span class="chip">menunggu kirim</span>' : '') + '</div>' +
        '<div style="margin:6px 0;white-space:pre-wrap">' + esc(n.teks) + '</div>' +
        '<div class="flex wrap" style="gap:6px"><button class="btn sm warn" data-jadi="' + esc(n.id) + '"><span class="ms sm">warning</span>Buat temuan</button><button class="btn sm ghost" data-ubah="' + esc(n.id) + '"><span class="ms sm">edit</span>Ubah</button><button class="btn sm ghost" data-hapus="' + esc(n.id) + '"><span class="ms sm">delete</span>Hapus</button></div></div>';
    }).join('');
  el.innerHTML = bar + isi;
  $('#ctEks').onclick = () => ctEkspor(aid);
  $('#ctImp').onclick = () => ctImporPilih(aid);
  $$('#ctDaftar [data-ubah]').forEach(b => b.onclick = () => { const o = document.getElementById('ovl'); if (o && o._ubah) o._ubah(b.dataset.ubah); });
  $$('#ctDaftar [data-jadi]').forEach(b => b.onclick = () => ctJadikanTemuan(b.dataset.jadi));
  $$('#ctDaftar [data-hapus]').forEach(b => b.onclick = async () => {
    const ya = await confirmBox('Hapus catatan', 'Catatan ini akan dihapus untuk seluruh tim audit.', 'Hapus', 'crit');
    if (ya) save('Catatan', { ID: b.dataset.hapus, AuditID: aid }, true);
    catatanModal(); // kotak konfirmasi menutup modal catatan; buka lagi
  });
}

/* ---------- ekspor / impor catatan (berkas JSON) ---------- */
function ctUnduh(nama, teks) {
  const url = URL.createObjectURL(new Blob([teks], { type: 'application/json' }));
  const a = document.createElement('a'); a.href = url; a.download = nama; document.body.appendChild(a); a.click();
  setTimeout(() => { a.remove(); URL.revokeObjectURL(url); }, 4000);
}
/* Ekspor = SALIN. Catatan tetap di perangkat ini, hanya diberi tanda "sudah diekspor". */
function ctEkspor(aid) {
  const a = curAudit(); const list = ctOfAudit(aid);
  if (!list.length) { toast('Belum ada catatan untuk diekspor.', 'warn'); return; }
  const ts = nowIso();
  const berkas = {
    format: CT_FORMAT, versi: 1, diekspor: ts, audit: { id: aid, nama: (a && a.Nama) || '' },
    catatan: list.map(n => ({ id: n.id, auditId: n.auditId, waktu: n.waktu, lokasi: n.lokasi || '', kode: n.kode || '', teks: n.teks, jadiTemuan: !!n.jadiTemuan, diubah: n.diubah || '' }))
  };
  const slug = String((a && a.Nama) || 'audit').toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-+|-+$/g, '').slice(0, 40) || 'audit';
  ctUnduh('catatan-lapangan_' + slug + '_' + ts.slice(0, 16).replace(/[-:T]/g, '') + '.json', JSON.stringify(berkas, null, 1));
  toast(list.length + ' catatan diekspor sebagai cadangan (catatan tetap ada di server).', 'ok');
}
function ctImporPilih(aid) {
  const inp = document.createElement('input'); inp.type = 'file'; inp.accept = '.json,application/json';
  inp.onchange = () => { const f = inp.files && inp.files[0]; if (f) ctImporBerkas(f, aid); };
  inp.click();
}
function ctImporBerkas(file, aid) {
  const fr = new FileReader();
  fr.onerror = () => toast('Berkas tidak bisa dibaca.', 'err');
  fr.onload = () => ctImporTeks(String(fr.result || ''), aid);
  fr.readAsText(file);
}
/* Impor hanya MENAMBAH catatan yang ID-nya belum ada; yang sudah ada dilewati. Tidak ada yang dihapus/ditimpa. */
function ctImporTeks(teks, aid) {
  let b; try { b = JSON.parse(teks); } catch (e) { toast('Berkas bukan JSON yang valid.', 'err'); return; }
  if (!b || b.format !== CT_FORMAT || !Array.isArray(b.catatan)) { toast('Berkas ini bukan ekspor catatan lapangan E-IASMKP.', 'err'); return; }
  const ada = {}; ((S.d && S.d.catatan) || []).forEach(n => { ada[n.ID] = 1; });
  const ts = nowIso(); let tambah = 0, lewat = 0, rusak = 0, lain = 0; const baru = [];
  b.catatan.forEach(c => {
    if (!c || typeof c.id !== 'string' || !c.id || typeof c.teks !== 'string' || !c.teks.trim()) { rusak++; return; }
    if (ada[c.id]) { lewat++; return; }
    ada[c.id] = 1;
    const au = String(c.auditId || (b.audit && b.audit.id) || '');
    if (au !== aid) lain++;
    if (c.jadiTemuan) { lewat++; return; }  // sudah jadi temuan → tidak dimunculkan lagi
    if (!auditById(au)) { lain++; return; }
    baru.push({ id: c.id, auditId: au, waktu: c.waktu || ts, lokasi: String(c.lokasi || ''), kode: String(c.kode || ''), teks: c.teks, oleh: S.user.email, olehNama: S.user.nama || S.user.email });
    tambah++;
  });
  baru.forEach(n => save('Catatan', ctRek(n)));
  toast('Impor selesai: ' + tambah + ' ditambah, ' + lewat + ' sudah ada' + (rusak ? ', ' + rusak + ' tidak valid' : '') + (lain ? '. ' + lain + ' catatan dilewati karena auditnya tidak ada / tidak Anda akses' : '') + '.', tambah ? 'ok' : 'warn');
  ctRenderDaftar(aid);
}
function ctJadikanTemuan(id) {
  const n = ctOfAudit((curAudit() || {}).ID).find(x => x.id === id); if (!n) return;
  const ov = document.getElementById('ovl'); if (ov && ov._stopMic) ov._stopMic();
  // catatan dihilangkan setelah temuan benar-benar tersimpan (ctTandaiJadiTemuan dipanggil dari temuanModal)
  window._ctPendingNote = n.id;
  temuanModal({ kode: n.kode || '', lokasi: n.lokasi || '', uraian: n.teks });
}
/* dipanggil dari temuanModal setelah temuan tersimpan: catatan hilang dari daftar semua akun (baris server disimpan sebagai jejak, Status = Temuan) */
function ctTandaiJadiTemuan(temuanId) {
  const id = window._ctPendingNote; if (!id) return;
  window._ctPendingNote = null;
  const n = ((S.d && S.d.catatan) || []).find(x => x.ID === id); if (!n) return;
  save('Catatan', ctRek(ctNorm(n), { Status: 'Temuan', TemuanID: temuanId || '' }));
}

/* ---------- migrasi: catatan lama di perangkat (≤ v2.7.x) → server ----------
   Salinan lokal DIHAPUS HANYA setelah server benar-benar menyimpannya (muncul di data server). Bila server menolak /
   belum diperbarui / offline, catatan tetap aman di perangkat dan dicoba lagi (otomatis saat dibuka, atau tombol "Kirim sekarang"). */
const CT_KEY_CAD = 'iasmkp_catatan_cadangan_v27';
function ctLamaSemua() {
  const m = {}; [CT_KEY, CT_KEY_CAD].forEach(k => { try { (JSON.parse(localStorage.getItem(k) || '[]') || []).forEach(n => { if (n && n.id && !m[n.id]) m[n.id] = n; }); } catch (e) { } });
  return Object.keys(m).map(k => m[k]);
}
/** Catatan lama yang belum ada di server (dan belum jadi temuan) untuk audit tertentu. */
function ctLamaBelumTerkirim(aid) {
  const ada = {}; ((S.d && S.d.catatan) || []).forEach(n => { ada[n.ID] = 1; });
  return ctLamaSemua().filter(n => String(n.teks || '').trim() && !n.jadiTemuan && !ada[n.id] && (!aid || n.auditId === aid) && auditById(n.auditId) && !ctMenunggu(n.id));
}
function ctMigrasi(paksa) {
  if (!S.d || !S.user || !isR('LEAD', 'AUDITOR')) return 0;
  const ada = {}; (S.d.catatan || []).forEach(n => { ada[n.ID] = 1; });
  // 1) salinan lokal yang sudah ada di server / sudah jadi temuan boleh dibuang dari perangkat
  let lokal = []; try { lokal = JSON.parse(localStorage.getItem(CT_KEY) || '[]') || []; } catch (e) { }
  const sisa = lokal.filter(n => n && n.id && !ada[n.id] && !n.jadiTemuan);
  // 2) kirim yang belum ada di server (sekali per sesi kecuali dipaksa)
  const kirim = ctLamaBelumTerkirim();
  if (!paksa && window._ctMigrasiSesi) { /* sudah dicoba sesi ini */ } else {
    window._ctMigrasiSesi = true;
    kirim.forEach(n => save('Catatan', ctRek({ id: n.id, auditId: n.auditId, waktu: n.waktu || nowIso(), lokasi: n.lokasi || '', kode: n.kode || '', teks: n.teks, oleh: S.user.email, olehNama: S.user.nama || S.user.email, diubah: n.diubah || '' })));
    if (kirim.length) toast(kirim.length + ' catatan lama di perangkat ini dikirim ke server.', 'ok', 6000);
  }
  try { if (sisa.length) { localStorage.setItem(CT_KEY, JSON.stringify(sisa)); localStorage.setItem(CT_KEY_CAD, JSON.stringify(lokal.filter(n => n && n.id))); } else { localStorage.removeItem(CT_KEY); } } catch (e) { }
  return kirim.length;
}

/* ---------- notulen PDF: dicetak lewat dialog browser (Simpan sebagai PDF) ---------- */
function ctCetakPdf(a) {
  const list = ctOfAudit(a.ID);
  if (!list.length) { toast('Belum ada catatan untuk dicetak.', 'warn'); return; }
  // kelompokkan per butir; catatan tanpa butir di kelompok terakhir
  const kel = {};
  list.slice().sort((x, y) => (x.waktu || '').localeCompare(y.waktu || '')).forEach(n => { const key = n.kode || '-'; (kel[key] = kel[key] || []).push(n); });
  const kunci = Object.keys(kel).sort((x, y) => { if (x === '-') return 1; if (y === '-') return -1; const kx = krMap()[x], ky = krMap()[y]; return ((kx && kx.Urutan) || 0) - ((ky && ky.Urutan) || 0); });
  const bagian = kunci.map(key => {
    const k = key !== '-' ? krMap()[key] : null;
    const judul = k ? esc(k.Kode) + ' — ' + esc(k.Nama) : 'Tanpa sub-sub elemen terkait';
    return '<h2>' + judul + '</h2>' + kel[key].map(n => '<div class="it"><div class="meta">' + esc(ctWaktu(n.waktu)) + (n.olehNama ? ' · ' + esc(n.olehNama) : '') + (n.lokasi ? ' · ' + esc(n.lokasi) : '') + '</div><div>' + esc(n.teks).replace(/\n/g, '<br>') + '</div></div>').join('');
  }).join('');
  const html = '<!doctype html><html lang="id"><head><meta charset="utf-8"><title>Notulen Catatan Lapangan</title><style>' +
    'body{font-family:Arial,sans-serif;font-size:12pt;color:#000;margin:24px}h1{font-size:16pt;margin:0 0 4px}.sub{font-size:10pt;color:#444;margin-bottom:16px}' +
    'h2{font-size:12pt;margin:18px 0 6px;border-bottom:1px solid #999;padding-bottom:3px}.it{margin:0 0 10px 0;padding-left:8px;border-left:3px solid #bbb}.meta{font-size:9pt;color:#555;margin-bottom:2px}' +
    '@page{size:A4;margin:18mm}</style></head><body>' +
    '<h1>Notulen Catatan Lapangan</h1><div class="sub">' + esc(a.Nama || '') + ' · dicetak ' + esc(ctWaktu(nowIso())) + ' · ' + list.length + ' catatan</div>' +
    bagian + '</body></html>';
  const fr = document.createElement('iframe');
  fr.style.cssText = 'position:fixed;right:0;bottom:0;width:0;height:0;border:0;visibility:hidden';
  document.body.appendChild(fr);
  fr.onload = () => { try { fr.contentWindow.focus(); fr.contentWindow.print(); } catch (e) { toast('Cetak gagal: ' + e.message, 'err'); } setTimeout(() => fr.remove(), 4000); };
  fr.srcdoc = html;
}

/* ---------- dikte suara di form Temuan (v3.1.0) ----------
   Tombol mikrofon ditempel di bawah kolom teks temuan (uraian, persyaratan, akar masalah). Memakai mesin ctMulaiDikte yang sama dengan Catatan. */
const DIKTE_SEL = '#nwU, #nwP, #pcK, #pcC, textarea[data-f="Uraian"], textarea[data-f="Persyaratan"], textarea[data-f="AkarMasalah"]';
function dikteTempel(root) {
  if (!root || !ctDikteSupport()) return;
  root.querySelectorAll(DIKTE_SEL).forEach(t => {
    if (t.dataset.dikte || t.disabled || t.readOnly) return; t.dataset.dikte = '1';
    // v2.9.12: ikon mikrofon di pojok kanan atas kolom (hemat ruang); status hanya muncul sebagai satu baris kecil saat ada pesan.
    const wrap = document.createElement('div'); wrap.className = 'dk-wrap'; t.parentNode.insertBefore(wrap, t); wrap.appendChild(t); t.classList.add('dk-ta');
    const bar = document.createElement('div'); bar.className = 'dk-st';
    wrap.insertAdjacentHTML('beforeend', '<button type="button" class="dk-mic" title="Dikte suara" aria-label="Dikte suara"><span class="ms">mic</span></button>');
    wrap.insertAdjacentElement('afterend', bar);
    bar.innerHTML = '<span class="muted sm dk-s" aria-live="polite"></span>';
    const b = wrap.querySelector('.dk-mic'), st = bar.querySelector('.dk-s'), tt = { set textContent(v) { b.setAttribute('aria-label', v); b.title = v; } };
    const ikon = (rec) => { b.classList.toggle('rec', !!rec); b.querySelector('.ms').textContent = rec ? 'stop' : 'mic'; bar.classList.toggle('on', !!st.textContent); };
    let rec = null, base = '';
    const selesai = (pesan) => {
      if (rec) { try { rec.stop(); } catch (e) { } rec = null; }
      tt.textContent = 'Dikte suara'; st.textContent = pesan || ''; ikon(false);
      t.dispatchEvent(new Event('change', { bubbles: true }));   // memicu penyimpanan (tField) pada kolom detail temuan
    };
    b.onclick = () => {
      if (rec) { selesai('Dikte dihentikan.'); return; }
      base = t.value; if (base && !/\s$/.test(base)) base += ' ';
      st.textContent = 'Mendengarkan… bicara dalam Bahasa Indonesia.'; tt.textContent = 'Berhenti'; ikon(true);
      rec = ctMulaiDikte((fin, interim) => { t.value = base + fin + interim; }, pesan => selesai(pesan));
      if (!rec) { tt.textContent = 'Dikte suara'; ikon(false); }
    };
  });
}
