/* E-IASMKP © 2026 Husni Syahuri. Hak cipta dilindungi; dilarang menyalin atau menyebarluaskan tanpa izin pembuat. */
/* E-IASMKP v3.1.0 — Ringkasan Audit: PPT untuk disampaikan kepada auditee.
 * Dibuat sepenuhnya di browser (PptxGenJS, dimuat saat dibutuhkan) dari data audit yang sedang dipilih.
 * Memakai fungsi global app.js: S, curAudit, hitungSkor, persenSub, counts, nomorT, subOf, rootOf, krMap, kriNama, picaFase, daysTo, fmtD, f1, f0, P, esc, isR, toast. */

const RS_WARNA = { navy: '0F2A5A', biru: '1D4ED8', oranye: 'EA580C', abu: '64748B', terang: 'F1F5F9', teks: '0F172A', hijau: '15803D', Kritikal: 'B91C1C', Mayor: 'EA580C', Minor: 'CA8A04', OFI: '2563EB' };
const RS_OPSI = { minor: true, praktik: true, pica: true };

function rsPotong(s, n) { s = String(s || '').replace(/\s+/g, ' ').trim(); return s.length > n ? s.slice(0, n - 1).trimEnd() + '…' : s; }
function rsNamaBerkas(a) { return ('Ringkasan Audit ' + String(a.Nama || 'SMKP').replace(/[^\p{L}\p{N} ._-]/gu, '').replace(/\s+/g, ' ').trim() + '.pptx'); }

/** Kumpulkan semua angka dan daftar yang dibutuhkan slide. Murni data; dipakai juga untuk pratinjau di halaman. */
function rsData(a) {
  const sk = hitungSkor(a.ID), c = counts(a.ID), ps = persenSub(a.ID), km = krMap();
  const ts = S.d.temuan.filter(t => t.AuditID === a.ID);
  const urut = (x, y) => String(nomorT(x)).localeCompare(String(nomorT(y)), 'id', { numeric: true });
  const kat = k => ts.filter(t => t.Kategori === k).sort(urut);
  const pica = ts.filter(t => t.Kategori && t.Kategori !== 'OFI');
  const fase = { rencana: 0, pelaksanaan: 0, review: 0, closed: 0, terlambat: 0 };
  pica.forEach(t => { fase[picaFase(t)]++; if (t.Tenggat && t.Status !== 'Closed' && daysTo(t.Tenggat) < 0) fase.terlambat++; });
  const terdekat = pica.filter(t => t.Status !== 'Closed' && t.Tenggat).sort((x, y) => String(x.Tenggat).localeCompare(String(y.Tenggat))).slice(0, 8);
  const rendah = Object.keys(ps).filter(s => ps[s].terisi > 0).map(s => ({ sub: s, nama: km[s] ? km[s].Nama : '', persen: ps[s].persen })).sort((x, y) => x.persen - y.persen).slice(0, 5).filter(x => x.persen < 100);
  const tim = (S.d.penugasan || []).filter(p => p.AuditID === a.ID).reduce((m, p) => { const k = p.Nama || p.Email; if (!m.some(x => x.nama === k)) m.push({ nama: k, peran: p.Peran || '' }); return m; }, []);
  return {
    a, sk, c, kritikal: kat('Kritikal'), mayor: kat('Mayor'), minor: kat('Minor'), ofi: kat('OFI'), draft: ts.filter(t => !t.Kategori).length,
    praktik: S.d.praktik.filter(x => x.AuditID === a.ID && !x.Nonaktif).sort((x, y) => String(x.Kode).localeCompare(String(y.Kode), 'id', { numeric: true })),
    fase, terdekat, rendah, tim, perusahaan: P('NAMA_PERUSAHAAN') || P('NAMA') || '', final: a.Status === 'Disetujui'
  };
}

/** Muat PptxGenJS hanya saat dibutuhkan (460 KB), tersedia offline lewat cache service worker. */
function rsMuat() {
  if (window.PptxGenJS) return Promise.resolve();
  return new Promise((ok, gagal) => {
    const s = document.createElement('script'); s.src = './js/vendor/pptxgen.bundle.js';
    s.onload = () => (window.PptxGenJS ? ok() : gagal(new Error('Pustaka PPT tidak termuat.')));
    s.onerror = () => gagal(new Error('Pustaka PPT gagal dimuat. Periksa koneksi lalu coba lagi.'));
    document.head.appendChild(s);
  });
}

/** Susun daftar slide (judul + jumlah) tanpa membuat berkas — untuk pratinjau dan untuk menghitung halaman. */
function rsRencanaSlide(d, o) {
  const L = [['Sampul', 1], ['Tentang audit', 1], ['Hasil penilaian SMKP', 1], ['Skor per elemen & area perhatian', 1], ['Rekap temuan', 1]];
  const hal = (n, per) => Math.max(1, Math.ceil(n / per));
  L.push(['Temuan Kritikal & Mayor', hal(d.kritikal.length + d.mayor.length, 5)]);
  if (o.minor && d.minor.length) L.push(['Temuan Minor', hal(d.minor.length, 6)]);
  if (o.praktik) L.push(['Praktik baik & OFI', hal(d.praktik.length + (d.ofi.length ? 1 : 0), 4)]);
  if (o.pica) L.push(['Tindak lanjut (PICA)', 1]);
  L.push(['Langkah berikutnya', 1]);
  return L;
}

async function rsBuat(o) {
  const a = curAudit(); if (!a) return;
  const d = rsData(a); await rsMuat();
  const W = RS_WARNA, pres = new window.PptxGenJS();
  pres.layout = 'LAYOUT_WIDE'; pres.author = 'E-IASMKP'; pres.title = 'Ringkasan Audit SMKP — ' + a.Nama;
  const FONT = 'Calibri', tgl = fmtD(todayIso());
  let no = 0;
  const dasar = (judul, sub) => {
    const s = pres.addSlide(); no++;
    s.background = { color: 'FFFFFF' };
    s.addShape('rect', { x: 0, y: 0, w: 13.33, h: 0.95, fill: { color: W.navy } });
    s.addText(judul, { x: 0.5, y: 0.12, w: 10.8, h: 0.7, fontFace: FONT, fontSize: 26, bold: true, color: 'FFFFFF', valign: 'middle' });
    if (sub) s.addText(sub, { x: 8.2, y: 0.12, w: 4.6, h: 0.7, fontFace: FONT, fontSize: 12, color: 'CBD5E1', align: 'right', valign: 'middle' });
    s.addShape('rect', { x: 0, y: 0.95, w: 13.33, h: 0.06, fill: { color: W.oranye } });
    s.addText((d.perusahaan ? d.perusahaan + ' · ' : '') + a.Nama + ' · ' + tgl + (d.final ? '' : ' · data sementara'), { x: 0.5, y: 7.08, w: 11, h: 0.3, fontFace: FONT, fontSize: 9, color: W.abu });
    s.addText(String(no), { x: 12.2, y: 7.08, w: 0.7, h: 0.3, fontFace: FONT, fontSize: 9, color: W.abu, align: 'right' });
    return s;
  };
  const kartu = (s, x, y, w, h, angka, label, warna) => {
    s.addShape('roundRect', { x, y, w, h, fill: { color: W.terang }, line: { color: 'E2E8F0', width: 1 }, rectRadius: 0.08 });
    s.addShape('rect', { x, y: y + 0.12, w: 0.07, h: h - 0.24, fill: { color: warna || W.biru } });
    s.addText(String(angka), { x: x + 0.2, y: y + 0.08, w: w - 0.3, h: h * 0.55, fontFace: FONT, fontSize: 30, bold: true, color: warna || W.teks, valign: 'middle' });
    s.addText(label, { x: x + 0.2, y: y + h * 0.58, w: w - 0.3, h: h * 0.36, fontFace: FONT, fontSize: 11, color: W.abu, valign: 'top' });
  };
  const hdr = (t) => ({ text: t, options: { bold: true, color: 'FFFFFF', fill: { color: W.navy }, fontFace: FONT, fontSize: 12.5, valign: 'middle' } });
  const sel = (t, ex) => ({ text: String(t), options: Object.assign({ fontFace: FONT, fontSize: 12, color: W.teks, valign: 'top' }, ex || {}) });

  /* 1. Sampul */
  { const s = pres.addSlide(); no++; s.background = { color: W.navy };
    s.addShape('rect', { x: 0, y: 5.2, w: 13.33, h: 0.08, fill: { color: W.oranye } });
    s.addText('RINGKASAN HASIL AUDIT', { x: 0.8, y: 1.2, w: 11.5, h: 0.5, fontFace: FONT, fontSize: 16, bold: true, color: 'FDBA74', charSpacing: 4 });
    s.addText('Audit Internal SMKP Minerba', { x: 0.8, y: 1.8, w: 11.5, h: 0.9, fontFace: FONT, fontSize: 40, bold: true, color: 'FFFFFF' });
    s.addText(a.Nama, { x: 0.8, y: 2.8, w: 11.5, h: 0.8, fontFace: FONT, fontSize: 26, color: 'E2E8F0' });
    s.addText([{ text: d.perusahaan || '', options: { breakLine: true, bold: true } }, { text: 'Kepdirjen Minerba No. 185.K/37.04/DJB/2019', options: {} }], { x: 0.8, y: 5.45, w: 8, h: 0.9, fontFace: FONT, fontSize: 14, color: 'CBD5E1' });
    s.addText('Disampaikan kepada auditee\n' + tgl + (d.final ? '' : '\n(data sementara — audit belum disetujui)'), { x: 8.4, y: 5.45, w: 4.3, h: 1.1, fontFace: FONT, fontSize: 12, color: 'CBD5E1', align: 'right' }); }

  /* 2. Tentang audit */
  { const s = dasar('Tentang audit', a.Jenis ? 'Audit ' + a.Jenis : '');
    const baris = [['Nama audit', a.Nama], ['Perusahaan', d.perusahaan || '-'], ['Periode', (a.TglMulai ? fmtD(a.TglMulai) : '-') + (a.TglSelesai ? ' – ' + fmtD(a.TglSelesai) : '')], ['Lingkup / lokasi', a.LingkupLokasi || (a.JumlahLokasi ? a.JumlahLokasi + ' lokasi' : '-')],
      ['Pertemuan pembukaan', a.TglPembukaan ? fmtD(a.TglPembukaan) : '-'], ['Pertemuan penutupan', a.TglPenutupan ? fmtD(a.TglPenutupan) : '-'], ['Status audit', a.Status || '-']];
    s.addTable(baris.map(r => [sel(r[0], { bold: true, color: W.abu, fontSize: 12 }), sel(r[1], { fontSize: 13 })]), { x: 0.5, y: 1.35, w: 7.2, colW: [2.2, 5], rowH: 0.5, border: { type: 'none' } });
    s.addText('Tim auditor', { x: 8.2, y: 1.3, w: 4.6, h: 0.4, fontFace: FONT, fontSize: 14, bold: true, color: W.navy });
    s.addText(d.tim.length ? d.tim.slice(0, 10).map(t => ({ text: t.nama + (t.peran ? ' — ' + t.peran : ''), options: { bullet: true, breakLine: true } })) : [{ text: 'Belum ada penugasan tercatat.', options: {} }], { x: 8.2, y: 1.75, w: 4.6, h: 4.6, fontFace: FONT, fontSize: 12, color: W.teks, valign: 'top' }); }

  /* 3. Hasil penilaian */
  { const s = dasar('Hasil penilaian SMKP', 'Kepdirjen 185.K/37.04/DJB/2019');
    s.addShape('roundRect', { x: 0.5, y: 1.4, w: 4.2, h: 2.6, fill: { color: W.navy }, rectRadius: 0.1 });
    s.addText('Tingkat pencapaian', { x: 0.7, y: 1.5, w: 3.8, h: 0.4, fontFace: FONT, fontSize: 13, color: 'CBD5E1' });
    s.addText(f1(d.sk.total) + '%', { x: 0.7, y: 1.95, w: 3.8, h: 1.3, fontFace: FONT, fontSize: 64, bold: true, color: 'FFFFFF', valign: 'middle' });
    s.addText('Σ (persentase elemen × bobot)' + (d.final ? '' : ' · sementara'), { x: 0.7, y: 3.3, w: 3.8, h: 0.5, fontFace: FONT, fontSize: 11, color: 'CBD5E1' });
    kartu(s, 0.5, 4.25, 2.0, 1.15, d.sk.terisi + '/' + d.sk.butir, 'sub-sub elemen terisi', W.biru);
    kartu(s, 2.7, 4.25, 2.0, 1.15, d.c.Kritikal + d.c.Mayor + d.c.Minor, 'sub-elemen bertemuan', W.oranye);
    s.addChart(pres.charts.BAR, [{ name: 'Pencapaian (%)', labels: d.sk.per.map(p => 'Elemen ' + p.kode), values: d.sk.per.map(p => Math.round(p.persen * 10) / 10) }],
      { x: 5.0, y: 1.3, w: 7.9, h: 5.6, barDir: 'bar', chartColors: [W.biru], valAxisMaxVal: 100, valAxisMinVal: 0, showValue: true, dataLabelFormatCode: '0.0"%"', dataLabelFontSize: 11, catAxisLabelFontSize: 12, valAxisLabelFontSize: 10, catAxisOrientation: 'maxMin', showTitle: true, title: 'Pencapaian per elemen (%)', titleFontSize: 13, titleColor: W.navy, valGridLine: { color: 'E2E8F0', size: 0.5 } }); }

  /* 4. Skor per elemen + area perhatian */
  { const s = dasar('Skor per elemen & area perhatian');
    const rows = [[hdr('Elemen'), hdr('Bobot'), hdr('Skor'), hdr('Maks'), hdr('%')]].concat(d.sk.per.map(p => [sel(p.kode + '. ' + rsPotong(p.nama, 44)), sel(f0(p.bobot * 100) + '%', { align: 'center' }), sel(f0(p.skor), { align: 'center' }), sel(f0(p.max), { align: 'center' }), sel(f1(p.persen) + '%', { align: 'center', bold: true, color: p.persen < 50 ? W.Kritikal : W.teks })]));
    s.addTable(rows, { x: 0.5, y: 1.3, w: 7.6, colW: [4.2, 0.8, 0.9, 0.9, 0.8], rowH: 0.5, border: { type: 'solid', color: 'E2E8F0', pt: 0.75 } });
    s.addText('Area yang perlu perhatian', { x: 8.5, y: 1.3, w: 4.4, h: 0.4, fontFace: FONT, fontSize: 14, bold: true, color: W.navy });
    s.addText(d.rendah.length ? d.rendah.map(r => ({ text: r.sub + ' ' + rsPotong(r.nama, 46) + ' — ' + f0(r.persen) + '%', options: { bullet: true, breakLine: true } })) : [{ text: 'Seluruh sub-elemen yang dinilai bernilai penuh.', options: {} }],
      { x: 8.5, y: 1.75, w: 4.4, h: 4.7, fontFace: FONT, fontSize: 12, color: W.teks, valign: 'top', paraSpaceAfter: 6 }); }

  /* 5. Rekap temuan */
  { const s = dasar('Rekap temuan', 'Dihitung per sub-elemen');
    [['Kritikal', d.c.Kritikal], ['Mayor', d.c.Mayor], ['Minor', d.c.Minor], ['OFI', d.c.OFI]].forEach((k, i) => kartu(s, 0.5 + i * 3.1, 1.35, 2.9, 1.3, k[1], k[0] === 'OFI' ? 'Peluang peningkatan (OFI)' : 'Temuan ' + k[0], W[k[0]]));
    const dep = {}; S.d.temuan.filter(t => t.AuditID === a.ID && t.Kategori && t.Kategori !== 'OFI').forEach(t => { const k = t.Departemen || '(tanpa departemen)'; dep[k] = dep[k] || { n: 0, c: 0 }; dep[k].n++; if (t.Status === 'Closed') dep[k].c++; });
    const dl = Object.keys(dep).sort((x, y) => dep[y].n - dep[x].n).slice(0, 8);
    s.addText('Temuan per departemen', { x: 0.5, y: 2.95, w: 6, h: 0.4, fontFace: FONT, fontSize: 14, bold: true, color: W.navy });
    s.addTable([[hdr('Departemen'), hdr('Temuan'), hdr('Closed')]].concat(dl.length ? dl.map(k => [sel(rsPotong(k, 40)), sel(dep[k].n, { align: 'center' }), sel(dep[k].c, { align: 'center' })]) : [[sel('Tidak ada temuan.'), sel('-', { align: 'center' }), sel('-', { align: 'center' })]]),
      { x: 0.5, y: 3.4, w: 6.6, colW: [4.2, 1.2, 1.2], rowH: 0.4, border: { type: 'solid', color: 'E2E8F0', pt: 0.75 } });
    if (dl.length) s.addChart(pres.charts.DOUGHNUT, [{ name: 'Temuan', labels: dl.slice(0, 6), values: dl.slice(0, 6).map(k => dep[k].n) }], { x: 7.5, y: 2.9, w: 5.4, h: 4.0, holeSize: 55, showLegend: true, legendPos: 'r', legendFontSize: 10, showPercent: false, showValue: true, dataLabelColor: 'FFFFFF', dataLabelFontSize: 11, chartColors: ['0F2A5A', '1D4ED8', 'EA580C', 'CA8A04', '15803D', '64748B'] });
    if (d.draft) s.addText(d.draft + ' temuan belum ditetapkan kategorinya.', { x: 0.5, y: 6.7, w: 8, h: 0.3, fontFace: FONT, fontSize: 10, italic: true, color: W.abu }); }

  /* 6. Temuan Kritikal & Mayor (dan Minor bila dipilih) */
  const daftarTemuan = (judul, list, per, warna) => {
    if (!list.length) return;
    for (let i = 0; i < list.length; i += per) {
      const s = dasar(judul + (list.length > per ? ' (' + (Math.floor(i / per) + 1) + '/' + Math.ceil(list.length / per) + ')' : ''), list.length + ' temuan');
      const rows = [[hdr('Nomor'), hdr('Sub-sub elemen'), hdr('Departemen'), hdr('Uraian temuan'), hdr('Tenggat')]].concat(list.slice(i, i + per).map(t => [
        sel(nomorT(t), { bold: true, color: warna(t) }), sel(t.Kode + ' ' + rsPotong(kriNama(t.Kode), 46)), sel(rsPotong(t.Departemen || '-', 22)), sel(rsPotong(t.Uraian, per > 5 ? 150 : 190)), sel(t.Tenggat ? fmtD(t.Tenggat) : '-', { align: 'center' })]));
      s.addTable(rows, { x: 0.5, y: 1.3, w: 12.3, colW: [1.5, 3.1, 1.7, 4.8, 1.2], rowH: [0.45].concat(rows.slice(1).map(() => (per > 5 ? 0.85 : 1.0))), border: { type: 'solid', color: 'E2E8F0', pt: 0.75 }, autoPage: false });
    }
  };
  const kritMay = d.kritikal.concat(d.mayor);
  if (kritMay.length) daftarTemuan('Temuan Kritikal & Mayor', kritMay, 5, t => W[t.Kategori] || W.teks);
  else { const s = dasar('Temuan Kritikal & Mayor'); s.addText('Tidak ada temuan Kritikal maupun Mayor pada audit ini.', { x: 0.5, y: 2.6, w: 12.3, h: 1, fontFace: FONT, fontSize: 22, color: W.hijau, align: 'center' }); }
  if (o.minor && d.minor.length) daftarTemuan('Temuan Minor', d.minor, 6, () => W.Minor);

  /* 7. Praktik baik & OFI */
  if (o.praktik) {
    const item = d.praktik.map(p => ({ jenis: 'Praktik baik', judul: (p.Nomor ? p.Nomor + ' · ' : '') + p.Kode + ' ' + rsPotong(kriNama(p.Kode), 55), isi: rsPotong(p.Uraian, 330), warna: W.hijau }))
      .concat(d.ofi.map(t => ({ jenis: 'OFI', judul: t.Kode + ' ' + rsPotong(kriNama(t.Kode), 60), isi: rsPotong(t.Uraian, 330), warna: W.OFI })));
    if (!item.length) { const s = dasar('Praktik baik & OFI'); s.addText('Belum ada praktik baik atau OFI yang dicatat pada audit ini.', { x: 0.5, y: 2.6, w: 12.3, h: 1, fontFace: FONT, fontSize: 20, color: W.abu, align: 'center' }); }
    for (let i = 0; i < item.length; i += 4) {
      const s = dasar('Praktik baik & OFI' + (item.length > 4 ? ' (' + (Math.floor(i / 4) + 1) + '/' + Math.ceil(item.length / 4) + ')' : ''), 'Apresiasi dan peluang peningkatan');
      item.slice(i, i + 4).forEach((it, j) => {
        const x = 0.5 + (j % 2) * 6.25, y = 1.35 + Math.floor(j / 2) * 2.8;
        s.addShape('roundRect', { x, y, w: 6.0, h: 2.6, fill: { color: W.terang }, line: { color: 'E2E8F0', width: 1 }, rectRadius: 0.08 });
        s.addShape('rect', { x, y: y + 0.12, w: 0.07, h: 2.36, fill: { color: it.warna } });
        s.addText(it.jenis.toUpperCase(), { x: x + 0.25, y: y + 0.1, w: 5.5, h: 0.3, fontFace: FONT, fontSize: 10, bold: true, color: it.warna, charSpacing: 2 });
        s.addText(it.judul, { x: x + 0.25, y: y + 0.4, w: 5.55, h: 0.5, fontFace: FONT, fontSize: 13, bold: true, color: W.navy, valign: 'top' });
        s.addText(it.isi, { x: x + 0.25, y: y + 0.95, w: 5.55, h: 1.55, fontFace: FONT, fontSize: 10.5, color: W.teks, valign: 'top' });
      });
    }
  }

  /* 8. Tindak lanjut (PICA) */
  if (o.pica) {
    const s = dasar('Tindak lanjut (PICA)', 'Status perbaikan temuan');
    const F = d.fase, tot = F.rencana + F.pelaksanaan + F.review + F.closed;
    [['Menunggu rencana', F.rencana, W.abu], ['Pelaksanaan', F.pelaksanaan, W.biru], ['Review bukti', F.review, W.Minor], ['Closed', F.closed, W.hijau], ['Lewat tenggat', F.terlambat, W.Kritikal]].forEach((k, i) => kartu(s, 0.5 + i * 2.5, 1.35, 2.35, 1.2, k[1], k[0], k[2]));
    s.addText('Tenggat terdekat' + (tot ? ' (dari ' + tot + ' temuan)' : ''), { x: 0.5, y: 2.8, w: 8, h: 0.4, fontFace: FONT, fontSize: 14, bold: true, color: W.navy });
    s.addTable([[hdr('Nomor'), hdr('Departemen'), hdr('Uraian singkat'), hdr('Tenggat'), hdr('Fase')]].concat(d.terdekat.length ? d.terdekat.map(t => {
      const lewat = daysTo(t.Tenggat) < 0, f = picaFase(t);
      return [sel(nomorT(t), { bold: true }), sel(rsPotong(t.Departemen || '-', 22)), sel(rsPotong(t.Uraian, 100)), sel(fmtD(t.Tenggat), { align: 'center', color: lewat ? W.Kritikal : W.teks, bold: lewat }), sel(f === 'rencana' ? 'Rencana' : f === 'pelaksanaan' ? 'Pelaksanaan' : f === 'review' ? 'Review' : 'Closed', { align: 'center' })];
    }) : [[sel('Tidak ada temuan terbuka dengan tenggat.'), sel(''), sel(''), sel(''), sel('')]]),
    { x: 0.5, y: 3.25, w: 12.3, colW: [1.5, 2.2, 5.2, 1.7, 1.7], rowH: 0.42, border: { type: 'solid', color: 'E2E8F0', pt: 0.75 } });
  }

  /* 9. Langkah berikutnya */
  { const s = dasar('Langkah berikutnya');
    const langkah = [['Susun rencana perbaikan', 'PIC menyusun tindakan koreksi dan pencegahan berulang untuk setiap temuan, menyasar akar masalah.'],
      ['Penuhi tenggat', 'Tenggat perbaikan mengikuti kategori temuan; temuan Kritikal dan Mayor diprioritaskan.'],
      ['Unggah bukti pelaksanaan', 'Ajukan bukti perbaikan (foto/dokumen) melalui aplikasi agar dapat diverifikasi auditor.'],
      ['Verifikasi dan penutupan', 'Lead Auditor memverifikasi bukti; temuan ditutup (Closed) setelah perbaikan terbukti efektif.']];
    langkah.forEach((l, i) => { const y = 1.4 + i * 1.3;
      s.addShape('ellipse', { x: 0.6, y: y + 0.1, w: 0.7, h: 0.7, fill: { color: W.oranye } });
      s.addText(String(i + 1), { x: 0.6, y: y + 0.1, w: 0.7, h: 0.7, fontFace: FONT, fontSize: 22, bold: true, color: 'FFFFFF', align: 'center', valign: 'middle' });
      s.addText(l[0], { x: 1.6, y, w: 10.5, h: 0.45, fontFace: FONT, fontSize: 18, bold: true, color: W.navy });
      s.addText(l[1], { x: 1.6, y: y + 0.45, w: 10.9, h: 0.6, fontFace: FONT, fontSize: 13, color: W.teks, valign: 'top' }); });
    s.addText('Terima kasih atas kerja sama seluruh pihak.', { x: 0.5, y: 6.55, w: 12.3, h: 0.4, fontFace: FONT, fontSize: 14, italic: true, color: W.abu, align: 'center' }); }

  await pres.writeFile({ fileName: rsNamaBerkas(a) });
  return pres;
}

/* ---------------------------- halaman menu ---------------------------- */
function rRingkasan() {
  const el = $('#page-ringkasan'), a = curAudit();
  let h = '<div class="ph"><div><div class="crumb">SMKP Minerba / <b>Ringkasan</b></div><h1>Ringkasan Audit untuk Auditee</h1><p>' + (a ? esc(a.Nama) : 'Belum ada audit') + '</p></div></div>';
  if (!a) { el.innerHTML = h + emptyBox('slideshow', 'Belum ada audit', 'Pilih atau buat audit terlebih dahulu.'); return; }
  const d = rsData(a), plan = () => rsRencanaSlide(d, RS_OPSI);
  const ck = (id, t, sub, on) => '<label class="flex" style="gap:10px;align-items:flex-start;padding:6px 0"><input type="checkbox" id="' + id + '"' + (on ? ' checked' : '') + ' style="margin-top:4px"><span>' + t + '<span class="muted sm" style="display:block">' + sub + '</span></span></label>';
  h += (d.final ? '' : '<div class="banner warn"><span class="ms">info</span><div><b>Audit belum disetujui</b><span class="sm">Angka pada PPT masih sementara dan akan ditandai "data sementara" pada tiap slide.</span></div></div>') +
    '<div class="grid g2" style="margin-top:12px"><div class="card"><div class="sec-t">Isi ringkasan</div>' +
    '<div class="sm muted" style="margin-bottom:6px">Slide inti selalu disertakan: sampul, tentang audit, hasil & skor per elemen, rekap temuan, temuan Kritikal/Mayor, dan langkah berikutnya.</div>' +
    ck('rsMinor', 'Sertakan temuan Minor', d.minor.length + ' temuan Minor', RS_OPSI.minor) + ck('rsPraktik', 'Sertakan praktik baik & OFI', d.praktik.length + ' praktik baik, ' + d.ofi.length + ' OFI', RS_OPSI.praktik) + ck('rsPica', 'Sertakan status tindak lanjut (PICA)', 'Status perbaikan dan tenggat terdekat', RS_OPSI.pica) +
    '<div class="mt16" style="margin-top:14px"><button class="btn primary" id="rsGo"><span class="ms">slideshow</span>Buat PPT</button><span class="muted sm" id="rsSt" style="margin-left:10px"></span></div></div>' +
    '<div class="card"><div class="sec-t">Pratinjau isi</div><div class="flex wrap" style="gap:8px;margin-bottom:10px"><span class="chip info">Pencapaian ' + f1(d.sk.total) + '%</span><span class="chip crit">Kritikal ' + d.c.Kritikal + '</span><span class="chip maj">Mayor ' + d.c.Mayor + '</span><span class="chip min">Minor ' + d.c.Minor + '</span><span class="chip ok">OFI ' + d.c.OFI + '</span></div>' +
    '<ol class="sm" id="rsPlan" style="margin:0 0 0 18px;padding:0"></ol><div class="muted sm" style="margin-top:8px" id="rsTot"></div></div></div>';
  el.innerHTML = h;
  const paintPlan = () => { RS_OPSI.minor = $('#rsMinor').checked; RS_OPSI.praktik = $('#rsPraktik').checked; RS_OPSI.pica = $('#rsPica').checked; const p = plan(); $('#rsPlan').innerHTML = p.map(x => '<li>' + esc(x[0]) + (x[1] > 1 ? ' <span class="muted">(' + x[1] + ' slide)</span>' : '') + '</li>').join(''); $('#rsTot').textContent = 'Perkiraan ' + p.reduce((m, x) => m + x[1], 0) + ' slide.'; };
  ['#rsMinor', '#rsPraktik', '#rsPica'].forEach(i => $(i).onchange = paintPlan); paintPlan();
  $('#rsGo').onclick = async () => {
    const b = $('#rsGo'); b.disabled = true; $('#rsSt').textContent = 'Menyusun PPT…';
    try { paintPlan(); await rsBuat(RS_OPSI); $('#rsSt').textContent = 'PPT selesai dibuat dan diunduh.'; toast('Ringkasan audit diunduh.', 'ok'); }
    catch (e) { console.error(e); $('#rsSt').textContent = ''; toast('Gagal membuat PPT: ' + e.message, 'err'); }
    finally { b.disabled = false; }
  };
}
