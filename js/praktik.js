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
  S.d.praktik.filter(x => x.AuditID === a.ID).forEach(x => { sudahPB[subOf(x.Kode)] = 1; });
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

/* ---------- v3.1.0: usulan praktik baik OTOMATIS di halaman Temuan ----------
   Sub-elemen bernilai penuh tanpa temuan langsung muncul sebagai kartu usulan (tanpa membuka menu apa pun). Auditor cukup Terima (draf dapat diedit) atau Abaikan.
   Tidak ada yang disimpan otomatis: draf berasal dari teks rubrik sehingga tetap perlu diperiksa sebelum masuk laporan 5.1.1. */
const pbSkipKey = aid => (typeof LK === 'function' ? LK('iasmkp_pbskip') : 'iasmkp_pbskip') + ':' + aid;
function pbSkipGet(aid) { try { return JSON.parse(localStorage.getItem(pbSkipKey(aid)) || '[]'); } catch (e) { return []; } }
function pbSkipSet(aid, arr) { try { localStorage.setItem(pbSkipKey(aid), JSON.stringify(arr)); } catch (e) { } }
function pbAutoDaftar(a) {
  const sudah = {}, skip = pbSkipGet(a.ID);
  S.d.praktik.filter(x => x.AuditID === a.ID).forEach(x => { sudah[subOf(x.Kode)] = 1; });
  return pbSubPenuh(a.ID).filter(p => !sudah[p.sub] && skip.indexOf(p.sub) < 0);
}
let _pbSig = '';
function pbAutoPaint(force) {
  const box = document.getElementById('pbAuto'), a = curAudit(); if (!box || !a) return;
  const ok = isR('LEAD', 'AUDITOR', 'ADMIN') && a.Status !== 'Disetujui';
  const daftar = ok ? pbAutoDaftar(a) : [], sig = a.ID + '|' + daftar.map(p => p.sub).join(',');
  if (!force && sig === _pbSig && box.dataset.pb === '1') return; _pbSig = sig; box.dataset.pb = '1';
  if (!daftar.length) { box.innerHTML = ''; return; }
  box.innerHTML = '<div class="card mt16" style="margin-top:12px;border-left:4px solid var(--green,#16a34a)"><div class="flex between wrap"><div><div class="sec-t" style="margin:0"><span class="ms sm">auto_awesome</span> Usulan praktik baik otomatis (' + daftar.length + ')</div>' +
    '<div class="muted sm">Sub-elemen dengan semua sub-sub elemen bernilai maksimum dan tanpa temuan. Periksa draf, tambahkan fakta spesifik, lalu Terima.</div></div>' +
    '<div class="flex" style="gap:6px"><button class="btn sm ghost" id="pbSemua"><span class="ms sm">done_all</span>Terima semua</button></div></div><div class="mt8" style="margin-top:10px">' +
    daftar.map((p, i) => '<details class="card flat" style="background:var(--soft);margin-bottom:8px" data-i="' + i + '"><summary class="b" style="cursor:pointer;min-height:36px;display:flex;align-items:center;gap:8px"><span>' + esc(p.sub) + ' ' + esc(p.nama) + '</span><span class="chip ok">Skor penuh</span></summary>' +
      '<textarea class="textarea pbAT" rows="5" style="margin-top:6px">' + esc(pbDraft(p)) + '</textarea><div class="flex" style="gap:6px;margin-top:6px;justify-content:flex-end"><button class="btn sm ghost pbAbaikan" data-i="' + i + '">Abaikan</button><button class="btn sm primary pbTerima" data-i="' + i + '"><span class="ms sm">check</span>Terima</button></div></details>').join('') + '</div></div>';
  const simpan = (p, teks) => save('Praktik_Baik', { ID: uid(), AuditID: a.ID, Kode: p.sub, Uraian: teks, Oleh: S.user.email, TS: nowIso() });
  box.querySelectorAll('.pbTerima').forEach(b => b.onclick = () => {
    const p = daftar[+b.dataset.i], t = b.closest('details').querySelector('.pbAT').value.trim();
    if (!t) { toast('Uraian praktik baik masih kosong.', 'err'); return; }
    simpan(p, t); toast('Praktik baik ' + p.sub + ' disimpan.', 'ok'); touch(); pbAutoPaint(true);
  });
  box.querySelectorAll('.pbAbaikan').forEach(b => b.onclick = () => { const p = daftar[+b.dataset.i]; pbSkipSet(a.ID, pbSkipGet(a.ID).concat(p.sub)); pbAutoPaint(true); });
  const all = box.querySelector('#pbSemua'); if (all) all.onclick = () => {
    const rows = [...box.querySelectorAll('details')].map(d => ({ p: daftar[+d.dataset.i], t: d.querySelector('.pbAT').value.trim() }));
    if (rows.some(r => !r.t)) { toast('Ada uraian yang masih kosong.', 'err'); return; }
    rows.forEach(r => simpan(r.p, r.t)); toast(rows.length + ' praktik baik disimpan.', 'ok'); touch(); pbAutoPaint(true);
  };
}
