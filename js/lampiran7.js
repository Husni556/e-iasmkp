/* E-IASMKP © 2026 Husni Syahuri. Hak cipta dilindungi; dilarang menyalin atau menyebarluaskan tanpa izin pembuat. */
/* E-IASMKP v2.7.0 — Lampiran VII: Formulir Ketidaksesuaian dan Tindak Lanjut Ketidaksesuaian Audit.
 * Dibuat di browser (JSZip) langsung dari data temuan + PICA; tanpa server dan tanpa batas waktu eksekusi. Berjalan juga di Node (untuk uji).
 * Tata letak mengikuti formulir contoh (2 halaman per temuan, satu formulir per temuan, nomor NC dipakai bersama per sub-elemen).
 *
 * Lampiran7.susun(d)        -> forms[]  (d = { audit, temuan, pica, bukti, kriteria, elemen, users, params })
 * Lampiran7.build(JSZip, forms, opsi) -> Promise<Uint8Array>   (opsi.mulai = nomor halaman awal; kosong = "Hal. x dari N")
 * Lampiran7.kalimatAwal(teks) -> kalimat pertama (untuk "Uraian Masalah")
 */
(function (root) {
  'use strict';
  var NC = (typeof require === 'function' && typeof module !== 'undefined') ? require('./nc.js') : root.NC;
  var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var KATURUT = { Kritikal: 1, Mayor: 2, Minor: 3 };

  /* ---------- util tanggal & teks ---------- */
  function ymd(iso) { var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? { y: +m[1], m: +m[2], d: +m[3] } : null; }
  function tgl(iso) { var o = ymd(iso); return o ? o.d + ' ' + BLN[o.m - 1] + ' ' + o.y : ''; }
  function rentang(a, b) {
    var x = ymd(a), y = ymd(b); if (!x) return ''; if (!y || (x.y === y.y && x.m === y.m && x.d === y.d)) return tgl(a);
    if (x.y === y.y && x.m === y.m) return x.d + ' – ' + y.d + ' ' + BLN[y.m - 1] + ' ' + y.y;
    if (x.y === y.y) return x.d + ' ' + BLN[x.m - 1] + ' – ' + y.d + ' ' + BLN[y.m - 1] + ' ' + y.y;
    return tgl(a) + ' – ' + tgl(b);
  }
  function kalimatAwal(teks) {
    var s = String(teks || '').replace(/\s+/g, ' ').trim(); if (!s) return '';
    var m = /^(.+?[.!?])(\s|$)/.exec(s), k = m ? m[1] : s;
    if (k.length > 260) { k = k.slice(0, 260); var i = k.lastIndexOf(' '); k = (i > 120 ? k.slice(0, i) : k) + '…'; }
    return k;
  }
  function lc(s) { return String(s || '').trim().toLowerCase(); }
  function uniq(a) { return a.filter(function (v, i, r) { return v && r.indexOf(v) === i; }); }

  /* ---------- susun data formulir ---------- */
  function susun(d) {
    var a = d.audit || {}, P = d.params || {}, kr = {}, el = {}, us = {};
    (d.kriteria || []).forEach(function (k) { kr[k.Kode] = k; });
    (d.elemen || []).forEach(function (e) { el[e.Kode] = e; });
    (d.users || []).forEach(function (u) { us[lc(u.Email)] = u; });
    var temuan = (d.temuan || []).filter(function (t) { return t.AuditID === a.ID && KATURUT[t.Kategori] && t.Kode; });
    var ncg = NC.grup(temuan);
    var ncOf = function (t) { return ncg[NC.sub(t.Kode) + '|' + t.Kategori] || ''; };
    temuan.sort(function (x, y) {
      return (KATURUT[x.Kategori] - KATURUT[y.Kategori]) || NC.urutKode(NC.sub(x.Kode), NC.sub(y.Kode)) || NC.urutKode(x.Kode, y.Kode) ||
        String(x.TglTemuan || x.TS || '').localeCompare(String(y.TglTemuan || y.TS || '')) || String(x.ID).localeCompare(String(y.ID));
    });
    var urut = {};
    return temuan.map(function (t) {
      var nc = ncOf(t), ps = (d.pica || []).filter(function (p) { return p.TemuanID === t.ID; }), pid = {}; ps.forEach(function (p) { pid[p.ID] = 1; });
      var bk = (d.bukti || []).filter(function (b) { return b.TemuanID === t.ID; });
      var sub = NC.sub(t.Kode), eKode = String(t.Kode).split('.')[0], butir = kr[t.Kode];
      urut[nc] = (urut[nc] || 0) + 1;
      var u = us[lc(t.Oleh)], tglT = t.TglTemuan || t.TS || '';
      var why = [t.Why1, t.Why2, t.Why3, t.Why4, t.Why5].filter(Boolean).join(' → ');
      var tindakan = [];
      ps.forEach(function (p) { [p.Koreksi, p.Korektif].forEach(function (x) { String(x || '').split(/\n+/).forEach(function (l) { l = l.trim(); if (l) tindakan.push(l); }); }); });
      var done = ps.filter(function (p) { return p.Status === 'Closed' || p.VerifTS; });
      var ver = ps.filter(function (p) { return p.CatatanVerif; }).map(function (p) { return p.CatatanVerif; });
      var lastVer = done.map(function (p) { return p.VerifTS || ''; }).sort().pop() || '';
      return {
        perusahaan: P.NAMA_PERUSAHAAN || '', tglAudit: rentang(a.TglMulai, a.TglSelesai),
        nc: nc, kategori: t.Kategori, nomorTL: String(urut[nc]),
        masalah: kalimatAwal(t.Uraian), lokasi: [t.Lokasi, t.Departemen].filter(Boolean).join(' — '),
        bukti: bk.filter(function (b) { return !b.TindakID && !pid[b.TindakID]; }).map(function (b) { return b.Nama; }),
        elemen: 'Elemen ' + eKode + (el[eKode] ? ' ' + el[eKode].Nama : ''),
        sub: 'Sub Elemen ' + sub + (kr[sub] ? ' ' + kr[sub].Nama : ''),
        butir: t.Kode + (butir && butir.Nama ? ' ' + butir.Nama : ''),
        persyaratan: String(t.Persyaratan || ''),
        deskripsi: String(t.Uraian || ''),
        tenggat: tgl(t.Tenggat),
        auditor: (u && u.Nama) || t.Oleh || '', tglAuditor: tgl(tglT),
        auditi: uniq(ps.map(function (p) { return p.PIC; })).join(', ') || t.PICDitunjuk || t.Departemen || '', tglAuditi: tgl(tglT),
        akar: String(t.AkarMasalah || why || ''),
        tindakan: tindakan,
        buktiTL: bk.filter(function (b) { return b.TindakID && pid[b.TindakID]; }).map(function (b) { return b.Nama; }),
        tglPerbaikan: t.Status === 'Closed' ? tgl(lastVer) : '',
        verifikasi: t.Status === 'Closed' ? ver.join('\n') : ''
      };
    });
  }

  /* ---------- OOXML ---------- */
  var W = 9638; // lebar teks A4, margin 2 cm
  function esc(s) { return String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function run(t, o) {
    o = o || {}; var pr = (o.b ? '<w:b/>' : '') + (o.font ? '<w:rFonts w:ascii="' + o.font + '" w:hAnsi="' + o.font + '" w:eastAsia="' + o.font + '" w:cs="' + o.font + '"/>' : '') + (o.size ? '<w:sz w:val="' + o.size + '"/><w:szCs w:val="' + o.size + '"/>' : '');
    return '<w:r>' + (pr ? '<w:rPr>' + pr + '</w:rPr>' : '') + '<w:t xml:space="preserve">' + esc(t) + '</w:t></w:r>';
  }
  function para(t, o) {
    o = o || {};
    var pp = (o.keepNext ? '<w:keepNext/>' : '') + (o.pb ? '<w:pageBreakBefore/>' : '') + '<w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after == null ? 60 : o.after) + '"/>' + (o.jc ? '<w:jc w:val="' + o.jc + '"/>' : '');
    return '<w:p><w:pPr>' + pp + '</w:pPr>' + (o.xml || run(t, o)) + '</w:p>';
  }
  function paras(txt, o) {   // teks berbaris -> beberapa paragraf; kosong -> satu paragraf kosong
    var L = String(txt == null ? '' : txt).split(/\n/); if (!L.length) L = [''];
    return L.map(function (l) { return para(l, o); }).join('');
  }
  function cell(w, inner, o) {
    o = o || {}; var b = o.noBorder ? '' : '<w:tcBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:left w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:right w:val="single" w:sz="4" w:space="0" w:color="000000"/></w:tcBorders>';
    return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + (o.span ? '<w:gridSpan w:val="' + o.span + '"/>' : '') + (o.vm ? '<w:vMerge' + (o.vm === 'start' ? ' w:val="restart"' : '') + '/>' : '') + b + '<w:tcMar><w:top w:w="40" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tcMar></w:tcPr>' + (inner || para('')) + '</w:tc>';
  }
  function row(cells, o) { o = o || {}; return '<w:tr><w:trPr><w:cantSplit/>' + (o.h ? '<w:trHeight w:val="' + o.h + '" w:hRule="atLeast"/>' : '') + '</w:trPr>' + cells.join('') + '</w:tr>'; }
  function tbl(widths, rows) {
    return '<w:tbl><w:tblPr><w:tblW w:w="' + W + '" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>' + widths.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join('') + '</w:tblGrid>' + rows.join('') + '</w:tbl>';
  }
  var gap = function (n) { return para('', { after: n == null ? 120 : n }); };
  var J = 'both';
  function bullets(arr) { return arr.length ? arr.map(function (x) { return para('• ' + x, { jc: J }); }).join('') : para(''); }

  function formXml(f, first) {
    var x = '';
    x += para('FORMULIR KETIDAKSESUAIAN DAN TINDAK LANJUT KETIDAKSESUAIAN AUDIT', { b: 1, jc: 'center', pb: !first, after: 0, size: 22 });
    x += para('PENERAPAN SISTEM MANAJEMEN KESELAMATAN PERTAMBANGAN', { b: 1, jc: 'center', after: 200, size: 22 });
    // identitas
    var L = 2900, R = W - L, kv = function (k, v) { return row([cell(L, para(k, { b: 1 }), { noBorder: 1 }), cell(R, para(v))], { h: 440 }); }, sp = row([cell(L, para('', { after: 0 }), { noBorder: 1 }), cell(R, para('', { after: 0 }), { noBorder: 1 })], { h: 120 });
    x += tbl([L, R], [kv('Nama Perusahaan', f.perusahaan), sp, kv('Tanggal Audit', f.tglAudit), sp, kv('Nomor Ketidaksesuaian', f.nc)]);
    x += para('Uraian Ketidaksesuaian', { b: 1, before: 120, after: 80, keepNext: true });
    // tabel uraian
    var c1 = 2500, c2 = 4500, c3 = W - c1 - c2;
    var box = function (k) { return para('', { xml: run((f.kategori === k ? '☒' : '☐') + '  ', { font: 'Segoe UI Symbol', size: 24 }) + run(k, { size: 20 }), after: 100 }); };
    var kat = para('Kategori', { after: 100 }) + box('Kritikal') + box('Mayor') + box('Minor');
    var ref = ['SMKP', f.elemen, f.sub].concat(f.butir ? ['Butir ' + f.butir] : []), refL = ['Referensi (Reference)', 'Elemen', 'Sub Elemen'].concat(f.butir ? ['Butir'] : []);
    var rows = [
      row([cell(c1, paras('Uraian Masalah\n(Problem)')), cell(c2, paras(f.masalah, { jc: J })), cell(c3, kat, { vm: 'start' })]),
      row([cell(c1, paras('Area / Lokasi & Departemen\n(Location)')), cell(c2, paras(f.lokasi)), cell(c3, '', { vm: 'cont' })]),
      row([cell(c1, paras('Bukti\n(Objective Evidence)')), cell(c2, f.bukti.length ? bullets(f.bukti) : para('')), cell(c3, '', { vm: 'cont' })]),
      row([cell(c1, paras(refL.join('\n'))), cell(c2, paras(ref.join('\n'))), cell(c3, '', { vm: 'cont' })]),
      row([cell(W, para('Deskripsi :') + paras(f.deskripsi, { jc: J }) + (f.persyaratan ? para('Persyaratan : ' + f.persyaratan, { jc: J, before: 60 }) : ''), { span: 3 })])
    ];
    x += tbl([c1, c2, c3], rows);
    // halaman 2
    x += para('Batas Waktu Perbaikan', { b: 1, pb: true, after: 80, keepNext: true });
    x += tbl([W], [row([cell(W, para(f.tenggat))], { h: 380 })]) + gap();
    var sg = [1500, 1900, 1700, 1500, 1100, W - 7700], sign = function (k, nama, tg) { return row([cell(sg[0], para(k)), cell(sg[1], para(nama)), cell(sg[2], para('Tanda Tangan')), cell(sg[3], para('')), cell(sg[4], para('Tanggal')), cell(sg[5], para(tg))], { h: 520 }); };
    x += tbl(sg, [sign('Nama Auditor', f.auditor, f.tglAuditor), sign('Nama Auditi', f.auditi, f.tglAuditi)]) + gap(160);
    x += para('Tindak Lanjut Audit', { b: 1, after: 80, keepNext: true });
    var box1 = function (judul, isi) { return tbl([W], [row([cell(W, para(judul, { after: 0 }))]), row([cell(W, isi)])]) + gap(); };
    x += box1('Investigasi Akar Permasalahan', paras(f.akar, { jc: J }));
    x += box1('Tindakan Perbaikan', bullets(f.tindakan));
    x += box1('Bukti', f.buktiTL.length ? bullets(f.buktiTL) : para(''));
    var tp = [2300, W - 2300];
    x += tbl(tp, [row([cell(tp[0], para('Tanggal Perbaikan')), cell(tp[1], para(f.tglPerbaikan))], { h: 400 })]) + gap();
    x += tbl(sg, [row([cell(sg[0], para('Nama Auditi')), cell(sg[1], para(f.auditi)), cell(sg[2], para('Tanda Tangan')), cell(sg[3], para('')), cell(sg[4], para('Tanggal')), cell(sg[5], para(''))], { h: 520 })]) + gap(160);
    x += para('Ulasan Tim Auditor', { b: 1, after: 80, keepNext: true });
    var nl = [2900, W - 2900];
    x += tbl(nl, [row([cell(nl[0], para('Nomor Tindak Lanjut', { b: 0 }), { noBorder: 1 }), cell(nl[1], para(f.nomorTL))], { h: 420 })]) + gap(80);
    x += tbl([W], [row([cell(W, para('Verifikasi', { after: 0 }))]), row([cell(W, paras(f.verifikasi, { jc: J }), {})], { h: 700 })]);
    return x;
  }

  var NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  function build(JSZip, forms, opsi) {
    opsi = opsi || {};
    var body = forms.length ? forms.map(function (f, i) { return formXml(f, i === 0); }).join('') : para('Belum ada ketidaksesuaian berkategori Kritikal/Mayor/Minor pada audit ini.');
    var sect = '<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/>' + (opsi.mulai ? '<w:pgNumType w:start="' + (+opsi.mulai | 0) + '"/>' : '') + '</w:sectPr>';
    var doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ' + NS + '><w:body>' + body + sect + '</w:body></w:document>';
    var fld = function (ins) { return '<w:fldSimple w:instr=" ' + ins + ' "><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple>'; };
    var foot = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ' + NS + '><w:p><w:pPr><w:pBdr><w:top w:val="single" w:sz="4" w:space="4" w:color="999999"/></w:pBdr><w:jc w:val="center"/></w:pPr>' +
      run('Lampiran VII – Formulir Ketidaksesuaian dan Tindak Lanjut Ketidaksesuaian Audit  ·  Hal. ', { size: 16 }) + fld('PAGE') + (opsi.mulai ? '' : run(' dari ', { size: 16 }) + fld('NUMPAGES')) + '</w:p></w:ftr>';
    var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ' + NS + '><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="id-ID"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="60" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>';
    var z = new JSZip();
    z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>');
    z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    z.file('word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>');
    z.file('word/document.xml', doc); z.file('word/styles.xml', styles); z.file('word/footer1.xml', foot);
    return z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  }

  var L7 = { susun: susun, build: build, kalimatAwal: kalimatAwal, rentang: rentang };
  if (typeof module !== 'undefined' && module.exports) module.exports = L7; else root.Lampiran7 = L7;
})(typeof self !== 'undefined' ? self : this);
