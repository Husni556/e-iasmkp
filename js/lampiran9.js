/* E-IASMKP © 2026 Husni Syahuri. Hak cipta dilindungi; dilarang menyalin atau menyebarluaskan tanpa izin pembuat. */
/* E-IASMKP — Lampiran IX: Formulir Rekomendasi dan Peluang untuk Perbaikan (OFI).
 * Dibuat di browser (JSZip) dari temuan berkategori OFI. Tanpa server. Berjalan juga di Node (untuk uji).
 * Satu formulir (halaman) per auditor pengusul; tiap OFI satu kotak (Elemen, Sub Elemen, Rekomendasi) dan di bawahnya baris tanda tangan auditor.
 *
 * Lampiran9.susun(d) -> { perusahaan, tglAudit, tglTtd, forms:[{auditor, items:[{elemen, sub, uraian}]}], jumlah }
 *   d = { audit, temuan[], kriteria[], elemen[], users[], penugasan[], params, auditor }
 * Lampiran9.build(JSZip, form) -> Promise<Uint8Array>
 */
(function (root) {
  'use strict';
  var NC = (typeof require === 'function' && typeof module !== 'undefined') ? require('./nc.js') : root.NC;
  var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function ymd(iso) { var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? { y: +m[1], m: +m[2], d: +m[3] } : null; }
  function tgl(iso) { var o = ymd(iso); return o ? o.d + ' ' + BLN[o.m - 1] + ' ' + o.y : ''; }
  function rentang(a, b) {
    var x = ymd(a), y = ymd(b); if (!x) return ''; if (!y || (x.y === y.y && x.m === y.m && x.d === y.d)) return tgl(a);
    if (x.y === y.y && x.m === y.m) return x.d + ' – ' + y.d + ' ' + BLN[y.m - 1] + ' ' + y.y;
    if (x.y === y.y) return x.d + ' ' + BLN[x.m - 1] + ' – ' + y.d + ' ' + BLN[y.m - 1] + ' ' + y.y;
    return tgl(a) + ' – ' + tgl(b);
  }

  function lc(s) { return String(s || '').trim().toLowerCase(); }
  function susun(d) {
    var a = d.audit || {}, P = d.params || {}, kr = {}, el = {}, us = {};
    (d.kriteria || []).forEach(function (k) { kr[k.Kode] = k; });
    (d.elemen || []).forEach(function (e) { el[e.Kode] = e; });
    (d.users || []).forEach(function (u) { us[lc(u.Email)] = u; });
    var temuan = (d.temuan || []).filter(function (t) { return t.AuditID === a.ID && t.Kategori === 'OFI' && String(t.Uraian || '').trim(); });
    temuan.sort(function (x, y) { return NC.urutKode(x.Kode || '', y.Kode || '') || String(x.TglTemuan || x.TS || '').localeCompare(String(y.TglTemuan || y.TS || '')) || String(x.ID).localeCompare(String(y.ID)); });
    var grp = {}, order = [];
    temuan.forEach(function (t) {
      var key = lc(t.Oleh) || '-';
      if (!grp[key]) { grp[key] = { auditor: (us[key] && us[key].Nama) || d.auditor || '', items: [] }; order.push(key); }
      var kode = String(t.Kode || ''), e = kode.split('.')[0], sub = kode ? NC.sub(kode) : '', ks = kr[sub];
      grp[key].items.push({
        elemen: kode ? 'Elemen ' + e + (el[e] ? ' ' + el[e].Nama : '') : '',
        sub: kode ? 'Sub Elemen ' + sub + (ks && ks.Nama ? ' ' + ks.Nama : '') : '',
        uraian: String(t.Uraian || '').trim() });
    });
    var forms = order.sort(function (x, y) { return String(grp[x].auditor).localeCompare(String(grp[y].auditor), 'id'); }).map(function (k) { return grp[k]; });
    return { perusahaan: P.NAMA_PERUSAHAAN || '', tglAudit: rentang(a.TglMulai, a.TglSelesai), tglTtd: tgl(a.TglSelesai), forms: forms, jumlah: temuan.length };
  }

  /* ---------- OOXML ---------- */
  var W = 9638;
  function esc(s) { return String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function run(t, o) { o = o || {}; var pr = (o.b ? '<w:b/>' : '') + (o.size ? '<w:sz w:val="' + o.size + '"/><w:szCs w:val="' + o.size + '"/>' : ''); return '<w:r>' + (pr ? '<w:rPr>' + pr + '</w:rPr>' : '') + '<w:t xml:space="preserve">' + esc(t) + '</w:t></w:r>'; }
  function para(t, o) { o = o || {}; var pp = (o.keepNext ? '<w:keepNext/>' : '') + '<w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after == null ? 60 : o.after) + '"/>' + (o.jc ? '<w:jc w:val="' + o.jc + '"/>' : ''); return '<w:p><w:pPr>' + pp + '</w:pPr>' + run(t, o) + '</w:p>'; }
  function paras(txt, o) { return String(txt == null ? '' : txt).split(/\n/).map(function (l) { return para(l, o); }).join(''); }
  function cell(w, inner, o) {
    o = o || {}; var b = o.noBorder ? '' : '<w:tcBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:left w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:right w:val="single" w:sz="4" w:space="0" w:color="000000"/></w:tcBorders>';
    return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + b + '<w:tcMar><w:top w:w="40" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tcMar><w:vAlign w:val="' + (o.va || 'center') + '"/></w:tcPr>' + (inner || para('', { after: 0 })) + '</w:tc>';
  }
  function row(cells, o) { o = o || {}; return '<w:tr><w:trPr>' + (o.cant ? '<w:cantSplit/>' : '') + (o.h ? '<w:trHeight w:val="' + o.h + '" w:hRule="atLeast"/>' : '') + (o.head ? '<w:tblHeader/>' : '') + '</w:trPr>' + cells.join('') + '</w:tr>'; }
  function tbl(widths, rows) { return '<w:tbl><w:tblPr><w:tblW w:w="' + widths.reduce(function (a, b) { return a + b; }, 0) + '" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>' + widths.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join('') + '</w:tblGrid>' + rows.join('') + '</w:tbl>'; }
  var gap = function (n) { return para('', { after: n == null ? 120 : n }); };

  function bodyXml(f) {
    var x = '', L = 2900, R = W - L;
    var kv = function (k, v) { return row([cell(L, para(k, { b: 1, after: 0 }), { noBorder: 1 }), cell(R, para(v, { after: 0 }))], { h: 440 }); }, sp = row([cell(L, para('', { after: 0 }), { noBorder: 1 }), cell(R, para('', { after: 0 }), { noBorder: 1 })], { h: 120 });
    var kop = para('FORMULIR REKOMENDASI DAN PELUANG UNTUK PERBAIKAN', { b: 1, jc: 'center', after: 0, size: 24 }) + para('PENERAPAN SISTEM MANAJEMEN KESELAMATAN PERTAMBANGAN *)', { b: 1, jc: 'center', after: 280, size: 24 }) +
      tbl([L, R], [kv('Nama Perusahaan Auditi', f.perusahaan), sp, kv('Tanggal Audit', f.tglAudit)]) + gap(160) + para('Uraian Rekomendasi dan Peluang untuk Perbaikan', { b: 1, after: 120, keepNext: 1 });
    var forms = f.forms.length ? f.forms : [{ auditor: '', items: [] }];
    forms.forEach(function (fm, i) {
      if (i > 0) x += '<w:p><w:r><w:br w:type="page"/></w:r></w:p>';
      x += kop;
      var A = 1900, B = W - A;
      fm.items.forEach(function (it) {
        x += tbl([A, B], [
          row([cell(A, para('Elemen', { b: 1, after: 0 })), cell(B, para(it.elemen, { after: 0 }))], { cant: 1, h: 380 }),
          row([cell(A, para('Sub Elemen', { b: 1, after: 0 })), cell(B, para(it.sub, { after: 0 }))], { cant: 1, h: 380 }),
          row([cell(W, para('Rekomendasi dan Peluang untuk Perbaikan', { b: 1, jc: 'center', after: 0 }))].map(function (c) { return c.replace('<w:tcW w:w="' + W + '" w:type="dxa"/>', '<w:tcW w:w="' + W + '" w:type="dxa"/><w:gridSpan w:val="2"/>'); }), { cant: 1, h: 380 }),
          row([cell(W, paras(it.uraian, { jc: 'both', after: 40 }), { va: 'top' }).replace('<w:tcW w:w="' + W + '" w:type="dxa"/>', '<w:tcW w:w="' + W + '" w:type="dxa"/><w:gridSpan w:val="2"/>')], { h: 1400 })
        ]) + gap(140);
      });
      if (!fm.items.length) x += para('Belum ada OFI.', { after: 200 });
      var sw = [2050, 2200, 1500, 1250, 1000, 1638];
      x += gap(120) + tbl(sw, [row([cell(sw[0], para('Nama Auditor', { after: 0 })), cell(sw[1], para(fm.auditor, { b: 1, after: 0 })), cell(sw[2], para('Tanda Tangan', { after: 0 })), cell(sw[3], para('', { after: 0 })), cell(sw[4], para('Tanggal', { after: 0 })), cell(sw[5], para(f.tglTtd, { after: 0 }))], { h: 800, cant: 1 })]);
      x += para('*) tidak wajib diisi oleh setiap Auditor', { before: 120, after: 0, size: 16 });
    });
    return x;
  }

  var NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  function build(JSZip, f) {
    var sect = '<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>';
    var doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ' + NS + '><w:body>' + bodyXml(f) + sect + '</w:body></w:document>';
    var fld = function (ins) { return '<w:fldSimple w:instr=" ' + ins + ' "><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple>'; };
    var foot = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ' + NS + '><w:p><w:pPr><w:pBdr><w:top w:val="single" w:sz="4" w:space="4" w:color="999999"/></w:pBdr><w:jc w:val="center"/></w:pPr>' + run('Lampiran IX – Formulir Rekomendasi dan Peluang untuk Perbaikan (OFI)  ·  Hal. ', { size: 16 }) + fld('PAGE') + run(' dari ', { size: 16 }) + fld('NUMPAGES') + '</w:p></w:ftr>';
    var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ' + NS + '><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="id-ID"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="60" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>';
    var z = new JSZip();
    z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>');
    z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    z.file('word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>');
    z.file('word/document.xml', doc); z.file('word/styles.xml', styles); z.file('word/footer1.xml', foot);
    return z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  }

  var L9 = { susun: susun, build: build };
  if (typeof module !== 'undefined' && module.exports) module.exports = L9; else root.Lampiran9 = L9;
})(typeof self !== 'undefined' ? self : this);
