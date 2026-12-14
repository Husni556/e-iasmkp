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
  const kirim = (rec, sig) => { const z = _ksSent[rec.ID]; if (z && z.sig === sig && Date.now() - z.t < 20000) return; _ksSent[rec.ID] = { sig: sig, t: Date.now() }; save('Praktik_Baik', rec); n++; };
  unitKr().slice().sort((x, y) => x.Urutan - y.Urutan).forEach(k => {
    const v = nl[k.Kode]; if (!v) return;                                     // belum ada nilai di perangkat ini: jangan menyimpulkan apa pun
    const c = String(v.c || '').trim(), penuh = !isNA(a.ID, k.Kode) && Number(k.NilaiMaks) > 0 && v.n !== '' && v.n !== null && v.n !== undefined && Number(v.n) >= Number(k.NilaiMaks), ok = penuh && !!c && !ksBelumDiedit(c), e = ex[k.Kode];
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

/* ---------- v3.6.0: Catatan kesesuaian dari usulan rubrik (nilai penuh) ----------
   Saat nilai penuh dan belum ada catatan, checklist menampilkan kotak hijau + tombol "Catatan kesesuaian". Tombol membuka isian berisi USULAN yang disusun dari
   rubrik nilai penuh: kalimat dipecah menjadi butir yang bisa dipilih (butir yang menyebut IUP/IUPK/IPR/PKP2B/KTT diberi tanda "periksa" dan tidak dipilih bawaan
   bila tidak menyebut IUJP), diawali kalimat pembuka dan kerangka isian bertanda [isi: …]. Selama masih ada tanda [isi: …], catatan dianggap "usulan belum diedit":
   tidak masuk Praktik Baik / Lampiran VI. Setelah auditor mengganti semua tanda dengan fakta lapangan, catatan otomatis menjadi kesesuaian (KS-nnn). */
const KS_POLA_IUP = /\b(IUP(?:K)?(?:\s+OP)?|IPR|PKP2B|KTT|Kepala\s+Teknik\s+Tambang)\b/i;
function ksBelumDiedit(c) { return /\[isi:/i.test(String(c || '')); }
function ksRubrikMax(k) {
  const r = parseRubrik(k.Rubrik), mx = Number(k.NilaiMaks) || 0, ks = Object.keys(r).map(Number).filter(n => !isNaN(n)).sort((x, y) => x - y);
  const pakai = ks.filter(n => n <= mx).pop(); return pakai === undefined ? '' : String(r[pakai] || '');
}
/** Pecah teks rubrik menjadi butir kalimat. */
function ksPecah(txt) {
  let t = String(txt || '').replace(/\r/g, '\n').replace(/[ \t]+/g, ' ');
  t = t.replace(/\s*;\s*/g, ';\n').replace(/\.\s+(?=[A-Z0-9(])/g, '.\n').replace(/\s+(?=(?:[a-z]|\d{1,2})[.)]\s+[A-Za-z])/g, '\n').replace(/:\s+(?=(?:[a-z]|\d{1,2})[.)]\s)/g, ':\n');
  const out = [];
  t.split('\n').forEach(s => { s = s.replace(/^\s*(?:[-•*]|(?:[a-z]|\d{1,2})[.)])\s+/, '').replace(/\s+(dan|atau)\s*$/i, '').replace(/[;:]\s*$/, '').trim(); if (s.length >= 8) out.push(s); });
  return out;
}
function ksNormalisasiIujp(s) { return String(s || '').replace(/Pemegang\s+IUP(?:\s*,\s*IUPK)?[^.;:]*?atau\s+IUJP(?:\s*lain)?/gi, 'Perusahaan (IUJP)'); }
function ksButir(k) {
  return ksPecah(ksRubrikMax(k)).map(s => { const n = ksNormalisasiIujp(s), peringatan = KS_POLA_IUP.test(n), iujp = /\bIUJP\b/i.test(s); return { teks: n, peringatan, pilih: !peringatan || iujp }; });
}
/** Susun usulan (b): kalimat pembuka + butir terpilih + kerangka bukti. */
function ksSusun(k, butirTerpilih) {
  const isi = butirTerpilih.map((s, i) => (butirTerpilih.length > 1 ? (i + 1) + '. ' : '') + s.replace(/[.;]\s*$/, '') + '.').join('\n');
  return 'Berdasarkan hasil verifikasi [isi: dokumen / area / personel yang diperiksa, nomor dan tanggal dokumen, revisi] pada [isi: tanggal dan lokasi audit], diketahui bahwa ' + (butirTerpilih.length ? 'ketentuan ' + k.Kode + ' (' + String(k.Nama || '').trim() + ') telah dipenuhi, yaitu:\n' + isi : 'ketentuan ' + k.Kode + ' (' + String(k.Nama || '').trim() + ') telah dipenuhi: [isi: uraikan fakta yang memenuhi].') + '\nBukti objektif: [isi: referensi bukti, foto, atau hasil wawancara].';
}
function ksStatus(k, v) {
  const a = curAudit(); if (!a || !v || isNA(a.ID, k.Kode) || !(Number(k.NilaiMaks) > 0) || v.n === '' || v.n === undefined || v.n === null || Number(v.n) < Number(k.NilaiMaks)) return '';
  const c = String(v.c || '').trim(); return !c ? 'kosong' : (ksBelumDiedit(c) ? 'usulan' : 'ok');
}
function ksHitung(el) {
  const a = curAudit(); if (!a) return { kosong: 0, usulan: 0 }; const nl = nilaiOf(a.ID), r = { kosong: 0, usulan: 0 };
  unitKr().forEach(k => { if (el && String(k.Kode).split('.')[0] !== el) return; const s = ksStatus(k, nl[k.Kode]); if (s === 'kosong') r.kosong++; else if (s === 'usulan') r.usulan++; });
  return r;
}
function ksBoxHtml(k, v, can) {
  const s = ksStatus(k, v); if (!s) return '';
  if (s === 'ok') { const e = (S.d.praktik || []).find(x => x.AuditID === curAudit().ID && x.Kode === k.Kode && !x.Nonaktif && x.Nomor); return '<div class="muted sm" style="margin-top:8px"><span class="ms sm">' + (e ? 'check_circle' : 'sync') + '</span> ' + (e ? 'Catatan kesesuaian tercatat sebagai <b>' + esc(e.Nomor) + '</b> (Praktik baik 5.1.1 dan Lampiran VI).' : 'Catatan ada; KS sedang disinkronkan ke Praktik baik (beberapa detik).') + '</div>'; }
  const btn = can ? ' <button class="btn sm ' + (s === 'kosong' ? 'primary' : 'warn') + '" data-k="' + esc(k.Kode) + '" onclick="ksModal(this.dataset.k)"><span class="ms sm">' + (s === 'kosong' ? 'fact_check' : 'edit_note') + '</span>' + (s === 'kosong' ? 'Catatan kesesuaian' : 'Lengkapi catatan') + '</button>' : '';
  return s === 'kosong'
    ? '<div class="banner ok" style="margin-top:10px"><span class="ms">task_alt</span><div><b class="sm">Nilai penuh · belum ada catatan kesesuaian</b><span class="sm muted" style="display:block">Tuliskan catatan kesesuaian agar butir ini masuk Praktik baik (5.1.1) dan Lampiran VI. Usulan kalimat disusun dari rubrik.</span>' + btn + '</div></div>'
    : '<div class="banner warn" style="margin-top:10px"><span class="ms">edit_note</span><div><b class="sm">Usulan belum diedit</b><span class="sm muted" style="display:block">Masih ada tanda [isi: …]. Ganti dengan fakta lapangan; selama belum, catatan ini belum masuk Praktik baik / Lampiran VI.</span>' + btn + '</div></div>';
}
function ksModal(kode) {
  const a = curAudit(), k = krMap()[kode]; if (!a || !k) return;
  if (!canScore(a.ID, kode)) { toast('Anda tidak dapat mengubah catatan ini (status audit/penugasan).', 'warn'); return; }
  const cur = nilaiOf(a.ID)[kode] || {}, butir = ksButir(k), ada = String(cur.c || '').trim();
  const daftar = butir.length ? butir.map((b, i) => '<label class="flex" style="gap:8px;padding:5px 0;align-items:flex-start"><input type="checkbox" class="ksCk" data-i="' + i + '"' + (b.pilih ? ' checked' : '') + ' style="margin-top:4px"><span class="sm">' + esc(b.teks) + (b.peringatan ? ' <span class="chip maj">periksa: menyebut IUP / IUPK / IPR / KTT</span>' : '') + '</span></label>').join('') : '<div class="muted sm">Rubrik nilai penuh untuk butir ini belum tersedia; isi catatan secara manual.</div>';
  const ov = openModal(mHead('Catatan kesesuaian ' + kode, 'fact_check') + '<div class="m-body"><div class="muted sm"><b>' + esc(k.Nama) + '</b> · nilai ' + (cur.n === undefined ? '-' : cur.n) + ' / ' + k.NilaiMaks + '</div>' +
    '<div class="card flat" style="background:var(--soft);margin-top:10px"><div class="sec-t">Butir rubrik nilai penuh yang dipakai</div><div class="sm muted">Centang butir yang memang berlaku untuk perusahaan ini. TRIWISNNA adalah IUJP; butir bertanda "periksa" memakai istilah IUP/IUPK dan perlu disesuaikan.</div><div id="ksList">' + daftar + '</div>' + (butir.length ? '<button class="btn sm ghost" id="ksUlang" style="margin-top:6px"><span class="ms sm">refresh</span>Susun ulang usulan dari pilihan</button>' : '') + '</div>' +
    '<div class="field" style="margin-top:12px"><label class="label" for="ksT">Catatan kesesuaian <span class="muted">(usulan: edit dengan fakta lapangan)</span></label><textarea class="textarea" id="ksT" rows="10" style="min-height:200px"></textarea><div class="sm muted" style="margin-top:4px">Ganti setiap tanda <b>[isi: …]</b> dengan fakta nyata (nomor dokumen, tanggal, hasil observasi atau wawancara). Selama tanda itu masih ada, catatan belum masuk Praktik baik dan Lampiran VI.</div></div></div>' +
    '<div class="m-foot"><button class="btn ghost" onclick="closeModal()">Batal</button><button class="btn primary" id="ksGo"><span class="ms sm">save</span>Simpan catatan</button></div>');
  const susun = () => { const pilih = $$('.ksCk', ov).filter(c => c.checked).map(c => butir[Number(c.dataset.i)].teks); return ksSusun(k, pilih); };
  $('#ksT', ov).value = ada || susun();
  if ($('#ksUlang', ov)) $('#ksUlang', ov).onclick = async () => { const t = $('#ksT', ov); if (t.value.trim() && !ksBelumDiedit(t.value) && !(await confirmBox('Timpa catatan?', 'Catatan di kotak akan diganti dengan usulan baru dari butir yang dicentang.', 'Susun ulang', 'orange'))) return; t.value = susun(); };
  $('#ksGo', ov).onclick = () => {
    const t = $('#ksT', ov).value.trim(); if (!t) { toast('Catatan masih kosong.', 'err'); return; }
    save('Penilaian', { ID: a.ID + '|' + kode, AuditID: a.ID, Kode: kode, Nilai: cur.n === undefined ? '' : cur.n, Catatan: t, Selesai: cur.s || 0, NA: cur.a ? 1 : 0, AlasanNA: cur.al || '' });
    closeModal(); afterScore(kode); if (typeof pbAutoSyncSoon === 'function') pbAutoSyncSoon();
    toast(ksBelumDiedit(t) ? 'Tersimpan sebagai usulan. Lengkapi tanda [isi: …] agar masuk Praktik baik.' : 'Catatan kesesuaian disimpan.', ksBelumDiedit(t) ? 'warn' : 'ok', 5000);
  };
}

/* ---------- v2.9.10: Usulan OFI oleh auditor di butir bernilai penuh ----------
   OFI = usulan perbaikan, BUKAN temuan: Status Closed, tanpa PICA/tenggat, tidak memengaruhi nilai, langsung masuk Lampiran V laporan (Format A dan B). */
function ofiPenuh(k, v) {
  const a = curAudit(); if (!a || !v || isNA(a.ID, k.Kode) || !(Number(k.NilaiMaks) > 0)) return false;
  return v.n !== '' && v.n !== undefined && v.n !== null && Number(v.n) >= Number(k.NilaiMaks);
}
function ofiBtnHtml(k, v, can) {
  const a = curAudit(); if (!a || !can || !canTemuan() || a.Status === 'Disetujui' || !ofiPenuh(k, v)) return '';
  const n = (S.d.temuan || []).filter(t => t.AuditID === a.ID && t.Kode === k.Kode && t.Kategori === 'OFI').length;
  return '<div class="flex wrap" style="margin-top:8px;align-items:center;gap:8px"><button class="btn sm ghost" data-k="' + esc(k.Kode) + '" onclick="ofiModal(this.dataset.k)"><span class="ms sm">lightbulb</span>Usulkan OFI</button>' +
    '<span class="muted sm">' + (n ? n + ' OFI sudah diusulkan pada butir ini · ' : '') + 'Peluang perbaikan untuk butir bernilai penuh; masuk Lampiran V laporan.</span></div>';
}
function ofiModal(kode) {
  const a = curAudit(), k = krMap()[kode]; if (!a || !k) return;
  const ov = openModal(mHead('Usulkan OFI · ' + kode, 'lightbulb') + '<div class="m-body"><div class="muted sm"><b>' + esc(k.Nama) + '</b></div>' +
    '<div class="banner info" style="margin-top:10px"><span class="ms">info</span><div class="sm">OFI adalah <b>usulan perbaikan</b>, bukan temuan: tidak ada PICA atau tenggat, tidak mengurangi nilai, dan otomatis masuk <b>Lampiran V</b> laporan.</div></div>' +
    '<div class="field" style="margin-top:12px"><label class="label" for="ofU">Rekomendasi dan peluang untuk perbaikan *</label><textarea class="textarea" id="ofU" rows="6" placeholder="Contoh: Disarankan agar … sehingga …"></textarea></div></div>' +
    '<div class="m-foot"><button class="btn ghost" onclick="closeModal()">Batal</button><button class="btn primary" id="ofGo"><span class="ms sm">save</span>Simpan OFI</button></div>');
  $('#ofGo', ov).onclick = () => {
    const u = $('#ofU', ov).value.trim(); if (!u) { toast('Rekomendasi wajib diisi.', 'err'); return; }
    const n = S.d.temuan.filter(t => t.AuditID === a.ID).reduce((m, t) => { const x = /(\d+)$/.exec(String(t.Nomor || '')); return x && +x[1] > m ? +x[1] : m; }, 0) + 1;
    save('Temuan', { ID: uid(), AuditID: a.ID, Nomor: 'HP-' + String(n).padStart(3, '0'), Kode: kode, Uraian: u, Kategori: 'OFI', Status: 'Closed', Oleh: S.user.email, TS: nowIso(), TglTemuan: todayIso() });
    closeModal(); afterScore(kode); touch(); toast('OFI dicatat dan akan masuk Lampiran V.', 'ok', 4000);
  };
}
