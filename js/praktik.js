/* E-IASMKP v2.7.1 — Usulan praktik baik otomatis + pilihan satu OFI per audit.
 * Dasar: sub-elemen yang SEMUA butirnya bernilai maksimum dan tidak punya temuan (Kritikal/Mayor/Minor/Draft).
 * Draf praktik baik diambil dari teks rubrik nilai tertinggi tiap butir -> hanya usulan, auditor mengedit sebelum menyimpan.
 * OFI: hanya satu per audit, dipilih Lead Auditor dari daftar yang sama (Kepdirjen 185 tidak mengatur OFI; ini praktik aplikasi).
 * Memakai fungsi/variabel global app.js (S, curAudit, nmap, unitKr, isNA, subOf, krMap, parseRubrik, P, openModal, save, ...). */

function pbSubPenuh(aid) {
  const nm = nmap(aid), g = {}, ada = {};
  unitKr().forEach(k => { if (isNA(aid, k.Kode)) return; const s = subOf(k.Kode); (g[s] = g[s] || []).push(k); });
  S.d.temuan.forEach(t => { if (t.AuditID === aid && t.Kategori !== 'OFI') ada[subOf(t.Kode)] = 1; });
  return Object.keys(g).filter(s => {
    const L = g[s];
    return !ada[s] && L.length && L.every(k => Number(k.NilaiMaks) > 0 && nm[k.Kode] !== undefined && Number(nm[k.Kode]) >= Number(k.NilaiMaks));
  }).map(s => {
    const ks = g[s].slice().sort((x, y) => x.Urutan - y.Urutan), sk = krMap()[s];
    return { sub: s, nama: sk ? sk.Nama : '', butir: ks, urut: ks[0].Urutan, elemen: ks[0].Elemen };
  }).sort((x, y) => x.urut - y.urut);
}

/** Teks rubrik nilai tertinggi -> kalimat praktik baik (draf). Frasa baku "pemegang IUP, IUPK, … IUJP" diganti nama perusahaan. */
function pbRubrikMaks(k) {
  const o = parseRubrik(k.Rubrik); if (o[String(k.NilaiMaks)]) return o[String(k.NilaiMaks)];
  const ks = Object.keys(o).map(Number).sort((a, b) => b - a); return ks.length ? o[String(ks[0])] : '';
}
function pbDraft(p) {
  const a = curAudit(), pt = P('NAMA_PERUSAHAAN') || P('NAMA') || (a && a.Nama) || 'Perusahaan';
  const bersih = t => String(t || '').replace(/pemegang IUP, IUPK, IUP Operasi Produksi khusus untuk Pengolahan dan\/atau Pemurnian, IPR, atau IUJP/gi, pt)
    .replace(/^\s*Terdapat bukti yang menunjukkan( bahwa)?\s*:?\s*/i, '').replace(/\s+/g, ' ').trim();
  const L = p.butir.map(k => bersih(pbRubrikMaks(k))).filter(Boolean);
  const kepala = pt + ' telah memenuhi seluruh kriteria Sub Elemen ' + p.sub + (p.nama ? ' ' + p.nama : '') + ' dengan nilai maksimum';
  if (!L.length) return kepala + '.';
  return kepala + (L.length === 1 ? ': ' + L[0] : ':\n' + L.map((t, i) => (i + 1) + '. ' + t).join('\n'));
}

function pbUsulanModal() {
  const a = curAudit(); if (!a) return;
  const daftar = pbSubPenuh(a.ID), lead = isR('LEAD'), sudahPB = {};
  S.d.praktik.filter(x => x.AuditID === a.ID && !x.Nonaktif).forEach(x => { sudahPB[subOf(x.Kode)] = 1; });
  const ofiAda = S.d.temuan.filter(t => t.AuditID === a.ID && t.Kategori === 'OFI');
  const kartu = daftar.map((p, i) => '<div class="card flat" style="background:var(--soft);margin-bottom:8px" data-sub="' + esc(p.sub) + '">' +
    '<label class="flex" style="gap:8px;align-items:flex-start"><input type="checkbox" class="pbCk" data-i="' + i + '"' + (sudahPB[p.sub] ? '' : ' checked') + ' style="margin-top:4px"><span><b>' + esc(p.sub) + '</b> ' + esc(p.nama) +
    (sudahPB[p.sub] ? ' <span class="chip info">sudah ada praktik baik</span>' : '') + '</span></label>' +
    '<textarea class="textarea pbTx" data-i="' + i + '" rows="5" style="margin-top:6px">' + esc(pbDraft(p)) + '</textarea>' +
    (lead ? '<label class="sm" style="display:flex;gap:6px;align-items:center;margin-top:6px"><input type="radio" name="pbOfi" value="' + i + '"' + (ofiAda.length ? ' disabled' : '') + '>Pilih sebagai OFI audit ini</label>' +
      '<div class="pbOfiBox" data-i="' + i + '" hidden style="margin-top:6px"><label class="label">Peluang peningkatan / OFI *</label><textarea class="textarea pbOfiTx" data-i="' + i + '" rows="3" placeholder="Tuliskan peluang peningkatan untuk sub-elemen ini"></textarea></div>' : '') + '</div>').join('');
  const html = mHead('Usulan praktik baik & OFI', 'thumb_up') + '<div class="m-body">' +
    '<div class="muted sm">Sub-elemen yang <b>semua sub-sub elemennya bernilai maksimum</b> dan tidak punya temuan. Teks di bawah hanya <b>draf</b> dari rubrik nilai tertinggi; periksa dan tambahkan fakta spesifik (bukti, tanggal, dokumen) sebelum menyimpan. Hanya yang dicentang yang disimpan.</div>' +
    (lead ? (ofiAda.length ? '<div class="banner mt8" style="margin-top:8px"><span class="ms">info</span><div class="sm">OFI audit ini sudah ada (' + ofiAda.length + '): <b>' + esc(nomorT ? nomorT(ofiAda[0]) : ofiAda[0].Nomor) + '</b>. OFI hanya satu per audit; hapus yang lama bila ingin menggantinya.</div></div>' :
      '<div class="muted sm mt8" style="margin-top:8px">OFI: pilih <b>satu</b> sub-elemen di bawah (opsional). Hanya satu OFI per audit.</div><label class="sm" style="display:flex;gap:6px;align-items:center;margin-top:4px"><input type="radio" name="pbOfi" value="" checked>Tidak membuat OFI</label>') : '') +
    '<div class="mt8" style="margin-top:10px">' + (kartu || '<div class="card flat sm">Belum ada sub-elemen bernilai penuh tanpa temuan. Isi penilaian dahulu atau tidak ada yang memenuhi syarat.</div>') + '</div></div>' +
    '<div class="m-foot"><button class="btn ghost" onclick="closeModal()">Batal</button><button class="btn primary" id="pbSimpan"' + (daftar.length ? '' : ' disabled') + '>Simpan yang dipilih</button></div>';
  const ov = openModal(html);
  $$('input[name="pbOfi"]', ov).forEach(r => r.onchange = () => { $$('.pbOfiBox', ov).forEach(b => { b.hidden = b.dataset.i !== r.value || !r.checked; }); });
  $('#pbSimpan', ov).onclick = () => {
    const pil = $$('.pbCk', ov).filter(c => c.checked).map(c => +c.dataset.i);
    const ofR = $$('input[name="pbOfi"]', ov).find(r => r.checked && r.value !== ''), oi = ofR ? +ofR.value : -1;
    let ofiTeks = '';
    if (oi >= 0) { ofiTeks = ($('.pbOfiTx[data-i="' + oi + '"]', ov).value || '').trim(); if (!ofiTeks) { toast('Isi uraian OFI untuk sub-elemen yang dipilih.', 'err'); return; } }
    for (const i of pil) if (!($('.pbTx[data-i="' + i + '"]', ov).value || '').trim()) { toast('Uraian praktik baik ' + daftar[i].sub + ' kosong.', 'err'); return; }
    if (!pil.length && oi < 0) { toast('Tidak ada yang dipilih.', 'warn'); return; }
    pil.forEach(i => save('Praktik_Baik', { ID: uid(), AuditID: a.ID, Kode: daftar[i].sub, Uraian: $('.pbTx[data-i="' + i + '"]', ov).value.trim(), Oleh: S.user.email, TS: nowIso() }));
    if (oi >= 0) {
      const p = daftar[oi], n = S.d.temuan.filter(t => t.AuditID === a.ID).reduce((m, t) => { const x = /(\d+)$/.exec(String(t.Nomor || '')); return x && +x[1] > m ? +x[1] : m; }, 0) + 1;
      const rec = { ID: uid(), AuditID: a.ID, Nomor: 'HP-' + String(n).padStart(3, '0'), Kode: p.butir[0].Kode, Lokasi: '', Departemen: '', Uraian: ofiTeks, Persyaratan: '', Kategori: '', Status: 'Draft', Oleh: S.user.email, TS: nowIso(), TglTemuan: todayIso() };
      rec.KategoriUsulan = 'OFI'; rec.Kategori = 'OFI'; rec.Status = 'Closed'; // satu rekaman: server menolak "simpan lalu ubah kategori" pada temuan baru dalam satu batch
      save('Temuan', rec);
    }
    closeModal(); touch(); toast(pil.length + ' praktik baik' + (oi >= 0 ? ' + 1 OFI' : '') + ' disimpan.', 'ok');
  };
}

/* ---------- v3.2.0: Kesesuaian OTOMATIS (praktik baik) ----------
   Setiap sub / sub-sub elemen yang nilainya penuh DAN punya catatan langsung tercatat sebagai Kesesuaian (praktik baik) bernomor KS-nnn.
   - ID tetap: 'KSA-<audit>-<kode>' (aman bila dua perangkat menyinkron bersamaan); nomor KS dibagikan server dan tidak berubah.
   - Isi mengikuti catatan penilaian; bila nilai turun / catatan dikosongkan entri dinonaktifkan (nomor tetap dicadangkan), pulih bila memenuhi lagi.
   - Entri manual (Sumber kosong) tidak pernah diubah / dihapus otomatis. */
const _ksSent = {};
function pbAktif(aid) { return (S.d.praktik || []).filter(x => x.AuditID === aid && !x.Nonaktif); }
function pbAutoSync() {
  const a = curAudit(); if (!a || !S.d || !S.token || !isR('LEAD', 'AUDITOR', 'ADMIN') || a.Status === 'Disetujui') return 0;
  const nl = nilaiOf(a.ID), ex = {}, urut = {}; let n = 0;
  S.d.praktik.filter(x => x.AuditID === a.ID && x.Sumber === 'Otomatis').forEach(x => { ex[x.Kode] = x; });
  const kirim = (rec, sig) => { if (_ksSent[rec.ID] === sig) return; _ksSent[rec.ID] = sig; save('Praktik_Baik', rec); n++; };
  unitKr().slice().sort((x, y) => x.Urutan - y.Urutan).forEach(k => {
    const v = nl[k.Kode]; if (!v) return;                                     // belum ada nilai di perangkat ini: jangan menyimpulkan apa pun
    const c = String(v.c || '').trim(), penuh = !isNA(a.ID, k.Kode) && Number(k.NilaiMaks) > 0 && v.n !== '' && v.n !== null && v.n !== undefined && Number(v.n) >= Number(k.NilaiMaks), ok = penuh && !!c, e = ex[k.Kode];
    if (ok) {
      if (!e) kirim({ ID: 'KSA-' + a.ID + '-' + k.Kode, AuditID: a.ID, Kode: k.Kode, Uraian: c, Sumber: 'Otomatis', Nonaktif: '', Oleh: S.user.email, TS: nowIso() }, 'a|' + c);
      else if (e.Nonaktif || String(e.Uraian || '') !== c) kirim(Object.assign({}, e, { Uraian: c, Nonaktif: '' }), 'a|' + c);
    } else if (e && !e.Nonaktif) kirim(Object.assign({}, e, { Nonaktif: '1' }), 'x');
  });
  // entri lama (manual / hasil usulan) yang belum bernomor: server memberi nomor KS saat disimpan ulang
  S.d.praktik.filter(x => x.AuditID === a.ID && !x.Nomor && !x.Nonaktif && _ksSent[x.ID] === undefined).sort((x, y) => (+(x.Kode === undefined) - +(y.Kode === undefined)) || String(x.Kode).localeCompare(String(y.Kode), 'id', { numeric: true })).forEach(x => kirim(Object.assign({}, x), 'n'));
  if (n) { setTimeout(() => { if (typeof resync === 'function') resync(); }, 3000); }
  return n;
}
let _ksTm = 0;
function pbAutoSyncSoon() { clearTimeout(_ksTm); _ksTm = setTimeout(() => { try { pbAutoSync(); } catch (e) { } }, 1500); }
function pbAutoPaint(force) {
  const box = document.getElementById('pbAuto'), a = curAudit(); if (!box || !a) return;
  pbAutoSyncSoon();
  const L = pbAktif(a.ID).filter(x => x.Sumber === 'Otomatis').length, M = pbAktif(a.ID).length - L;
  box.innerHTML = !L && !M ? '' : '<div class="card mt16" style="margin-top:12px;border-left:4px solid var(--green,#16a34a)"><div class="flex between wrap" style="gap:10px"><div><div class="sec-t" style="margin:0"><span class="ms sm">verified</span> Kesesuaian (praktik baik) — ' + (L + M) + ' tercatat</div>' +
    '<div class="muted sm">' + L + ' otomatis dari catatan sub / sub-sub elemen bernilai penuh' + (M ? ' · ' + M + ' ditambahkan manual' : '') + '. Tidak perlu diterima satu per satu; tampil di laporan 5.1.1 dan Lampiran VI (Formulir Kesesuaian).</div></div>' +
    '<div class="flex" style="gap:6px"><button class="btn sm ghost" type="button" onclick="go(\'laporan\')"><span class="ms sm">open_in_new</span>Lihat di Laporan</button></div></div></div>';
}

/* Pindahkan temuan tanpa kategori (draf) yang sebenarnya kesesuaian ke daftar Kesesuaian, lalu hapus dari Temuan. */
function pbPindahModal() {
  const a = curAudit(); if (!a) return;
  const L = S.d.temuan.filter(t => t.AuditID === a.ID && !t.Kategori).sort((x, y) => String(x.Nomor).localeCompare(String(y.Nomor), 'id', { numeric: true }));
  if (!L.length) { toast('Tidak ada temuan tanpa kategori.', 'warn'); return; }
  const ov = openModal(mHead('Pindahkan ke Kesesuaian', 'verified') + '<div class="m-body"><div class="banner" style="margin-bottom:10px"><span class="ms">info</span><div><b>' + L.length + ' temuan belum berkategori</b><span class="sm">Centang yang BUKAN ketidaksesuaian (isinya fakta kesesuaian). Yang dicentang dipindah ke Kesesuaian bernomor KS dan <b>dihapus dari daftar Temuan</b>. Yang tidak dicentang tetap sebagai temuan menunggu kategori.</span></div></div>' +
    L.map((t, i) => '<label class="card flat" style="background:var(--soft);margin-bottom:6px;display:flex;gap:10px;align-items:flex-start;cursor:pointer"><input type="checkbox" class="pvCk" data-i="' + i + '" checked style="margin-top:4px"><div><div class="b">' + esc(t.Nomor) + ' · ' + esc(t.Kode) + '</div><div class="sm muted">' + esc(rsPotongSafe(t.Uraian, 220)) + '</div></div></label>').join('') + '</div>' +
    '<div class="m-foot"><button class="btn ghost" onclick="closeModal()">Batal</button><button class="btn primary" id="pvGo"><span class="ms sm">drive_file_move</span>Pindahkan yang dicentang</button></div>');
  $('#pvGo', ov).onclick = () => {
    const pil = $$('.pvCk', ov).filter(c => c.checked).map(c => L[+c.dataset.i]); if (!pil.length) { toast('Tidak ada yang dicentang.', 'warn'); return; }
    pil.forEach(t => { save('Praktik_Baik', { ID: uid(), AuditID: a.ID, Kode: t.Kode, Uraian: String(t.Uraian || '').trim(), Lokasi: t.Lokasi || '', Sumber: '', Nonaktif: '', Oleh: t.Oleh || S.user.email, TS: nowIso() }); save('Temuan', { ID: t.ID, AuditID: a.ID }, true); });
    closeModal(); touch(); toast(pil.length + ' temuan dipindahkan ke Kesesuaian.', 'ok', 5000); setTimeout(() => { if (typeof resync === 'function') resync(); }, 2500);
  };
}
function rsPotongSafe(t, n) { t = String(t || ''); return t.length > n ? t.slice(0, n - 1) + '…' : t; }
