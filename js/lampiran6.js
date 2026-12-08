/* E-IASMKP © 2026 Husni Syahuri. Hak cipta dilindungi; dilarang menyalin atau menyebarluaskan tanpa izin pembuat. */
/* E-IASMKP — Lampiran VI: Formulir Kesesuaian Audit Penerapan SMKP.
 * Dibuat di browser (JSZip) dari sub-sub elemen yang bernilai penuh. Tanpa server. Berjalan juga di Node (untuk uji).
 * Isi "Keterangan" diambil berurutan: (1) catatan sub-sub elemen, (2) praktik baik yang sudah disimpan, (3) draf dari rubrik nilai tertinggi.
 *
 * Lampiran6.susun(d, opsi) -> { perusahaan, tglAudit, auditor, auditi, tglTtd, butir[] }
 *   d = { audit, unit[], nilai{kode:{n,c,a}}, elemen[], praktik[], params, auditor, fallback(kode) }
 *   opsi.hanyaCatatan = true -> lewati butir yang tidak punya catatan/praktik baik
 * Lampiran6.build(JSZip, form) -> Promise<Uint8Array>
 */
(function (root) {
  'use strict';
  var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  function ymd(iso) { var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? { y: +m[1], m: +m[2], d: +m[3] } : null; }
  function tgl(iso) { var o = ymd(iso); return o ? o.d + ' ' + BLN[o.m - 1] + ' ' + o.y : ''; }
  function rentang(a, b) {
    var x = ymd(a), y = ymd(b); if (!x) return ''; if (!y || (x.y === y.y && x.m === y.m && x.d === y.d)) return tgl(a);
    if (x.y === y.y && x.m === y.m) return x.d + ' – ' + y.d + ' ' + BLN[y.m - 1] + ' ' + y.y;
    if (x.y === y.y) return x.d + ' ' + BLN[x.m - 1] + ' – ' + y.d + ' ' + BLN[y.m - 1] + ' ' + y.y;
    return tgl(a) + ' – ' + tgl(b);
  }
  function subOf(k) { var p = String(k).split('.'); return p.length > 2 ? p.slice(0, 2).join('.') : String(k); }
  function urutKode(a, b) {
    var x = String(a).split('.'), y = String(b).split('.');
    for (var i = 0; i < Math.max(x.length, y.length); i++) { var p = x[i], q = y[i]; if (p === undefined) return -1; if (q === undefined) return 1; var n = +p, m = +q; if (!isNaN(n) && !isNaN(m)) { if (n !== m) return n - m; } else if (p !== q) return p < q ? -1 : 1; }
    return 0;
  }

  function susun(d, opsi) {
    opsi = opsi || {};
    var a = d.audit || {}, P = d.params || {}, el = {}, nl = d.nilai || {}, pb = {};
    (d.elemen || []).forEach(function (e) { el[e.Kode] = e; });
    (d.praktik || []).forEach(function (p) { if (p.AuditID === a.ID && p.Kode) (pb[p.Kode] = pb[p.Kode] || []).push(String(p.Uraian || '').trim()); });
    var out = [];
    (d.unit || []).slice().sort(function (x, y) { return (x.Urutan - y.Urutan) || urutKode(x.Kode, y.Kode); }).forEach(function (k) {
      var v = nl[k.Kode]; if (!v || v.a) return;                                   // belum dinilai / N/A
      if (!(Number(k.NilaiMaks) > 0) || v.n === '' || v.n === null || v.n === undefined || Number(v.n) < Number(k.NilaiMaks)) return;   // bukan nilai penuh
      var cat = String(v.c || '').trim(), sumber = 'catatan', teks = cat;
      if (!teks) { var p = (pb[k.Kode] || pb[subOf(k.Kode)] || []).filter(Boolean); if (p.length) { teks = p.join('\n'); sumber = 'praktik'; } }
      if (!teks) { teks = String((d.fallback && d.fallback(k.Kode)) || '').trim(); sumber = 'rubrik'; }
      if (opsi.hanyaCatatan && sumber === 'rubrik') return;
      if (!teks) return;
      var e = el[k.Elemen], lvl = k.Level === 'sub' ? 'Sub Elemen ' : 'Sub Sub Elemen ';
      out.push({ kode: k.Kode, elemen: 'Elemen ' + k.Elemen + (e && e.Nama ? ' ' + e.Nama : ''), sub: lvl + k.Kode + (k.Nama ? ' ' + k.Nama : ''), ket: teks, sumber: sumber });
    });
    return { perusahaan: P.NAMA_PERUSAHAAN || '', tglAudit: rentang(a.TglMulai, a.TglSelesai), auditor: d.auditor || '', auditi: d.auditi || P.PJO_NAMA || '', tglTtd: tgl(a.TglSelesai), butir: out,
      ringkas: { catatan: out.filter(function (x) { return x.sumber === 'catatan'; }).length, praktik: out.filter(function (x) { return x.sumber === 'praktik'; }).length, rubrik: out.filter(function (x) { return x.sumber === 'rubrik'; }).length } };
  }

  /* ---------- OOXML ---------- */
  var W = 9638;
  function esc(s) { return String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function run(t, o) { o = o || {}; var pr = (o.b ? '<w:b/>' : '') + (o.size ? '<w:sz w:val="' + o.size + '"/><w:szCs w:val="' + o.size + '"/>' : ''); return '<w:r>' + (pr ? '<w:rPr>' + pr + '</w:rPr>' : '') + '<w:t xml:space="preserve">' + esc(t) + '</w:t></w:r>'; }
  function para(t, o) { o = o || {}; var pp = (o.keepNext ? '<w:keepNext/>' : '') + '<w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after == null ? 60 : o.after) + '"/>' + (o.jc ? '<w:jc w:val="' + o.jc + '"/>' : ''); return '<w:p><w:pPr>' + pp + '</w:pPr>' + run(t, o) + '</w:p>'; }
  function paras(txt, o) { var L = String(txt == null ? '' : txt).split(/\n/); return L.map(function (l) { return para(l, o); }).join(''); }
  function cell(w, inner, o) {
    o = o || {}; var b = o.noBorder ? '' : '<w:tcBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:left w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:right w:val="single" w:sz="4" w:space="0" w:color="000000"/></w:tcBorders>';
    return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + (o.span ? '<w:gridSpan w:val="' + o.span + '"/>' : '') + b + '<w:tcMar><w:top w:w="40" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tcMar></w:tcPr>' + (inner || para('')) + '</w:tc>';
  }
  function row(cells, o) { o = o || {}; return '<w:tr><w:trPr>' + (o.cant ? '<w:cantSplit/>' : '') + (o.h ? '<w:trHeight w:val="' + o.h + '" w:hRule="atLeast"/>' : '') + '</w:trPr>' + cells.join('') + '</w:tr>'; }
  function tbl(widths, rows) { return '<w:tbl><w:tblPr><w:tblW w:w="' + W + '" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>' + widths.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join('') + '</w:tblGrid>' + rows.join('') + '</w:tbl>'; }
  var gap = function (n) { return para('', { after: n == null ? 120 : n }); };

  function bodyXml(f) {
    var x = para('FORMULIR KESESUAIAN AUDIT', { b: 1, jc: 'center', after: 0, size: 24 }) + para('PENERAPAN SISTEM MANAJEMEN KESELAMATAN PERTAMBANGAN', { b: 1, jc: 'center', after: 240, size: 24 });
    var L = 2900, R = W - L, kv = function (k, v) { return row([cell(L, para(k, { b: 1 }), { noBorder: 1 }), cell(R, para(v))], { h: 440 }); }, sp = row([cell(L, para('', { after: 0 }), { noBorder: 1 }), cell(R, para('', { after: 0 }), { noBorder: 1 })], { h: 120 });
    x += tbl([L, R], [kv('Nama Perusahaan', f.perusahaan), sp, kv('Tanggal Audit', f.tglAudit)]);
    x += para('Uraian Kesesuaian', { b: 1, before: 200, after: 100, keepNext: true });
    var c1 = 2000, c2 = W - c1;
    if (!f.butir.length) x += para('Belum ada sub-sub elemen bernilai penuh pada audit ini.');
    f.butir.forEach(function (b) {
      x += tbl([c1, c2], [
        row([cell(c1, para('Elemen', { b: 1 })), cell(c2, para(b.elemen))], { cant: 1 }),
        row([cell(c1, para(b.sub.indexOf('Sub Elemen') === 0 ? 'Sub Elemen' : 'Sub Sub Elemen', { b: 1 })), cell(c2, para(b.sub.replace(/^Sub (Sub )?Elemen /, '')))], { cant: 1 }),
        row([cell(c1, para('Keterangan', { b: 1 })), cell(c2, paras(b.ket, { jc: 'both' }))])
      ]) + gap(140);
    });
    var h = Math.floor(W / 2), sig = function (judul, nama) {
      return cell(h, para(judul, { b: 1, jc: 'center' }) + para('Tanda Tangan', { jc: 'center', before: 60, after: 700 }) + para(nama || '………………………', { jc: 'center', b: 1 }) + para('Tanggal: ' + (f.tglTtd || '………………'), { jc: 'center' }));
    };
    x += para('', { after: 200, keepNext: true }) + tbl([h, W - h], [row([sig('Auditor', f.auditor), cell(W - h, para('Auditi', { b: 1, jc: 'center' }) + para('Tanda Tangan', { jc: 'center', before: 60, after: 700 }) + para(f.auditi || '………………………', { jc: 'center', b: 1 }) + para('Tanggal: ' + (f.tglTtd || '………………'), { jc: 'center'}))], { cant: 1 })]);
    return x;
  }

  var NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  function build(JSZip, f) {
    var sect = '<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="11906" w:h="16838"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>';
    var doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ' + NS + '><w:body>' + bodyXml(f) + sect + '</w:body></w:document>';
    var fld = function (ins) { return '<w:fldSimple w:instr=" ' + ins + ' "><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple>'; };
    var foot = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ' + NS + '><w:p><w:pPr><w:pBdr><w:top w:val="single" w:sz="4" w:space="4" w:color="999999"/></w:pBdr><w:jc w:val="center"/></w:pPr>' + run('Lampiran VI – Formulir Kesesuaian Audit  ·  Hal. ', { size: 16 }) + fld('PAGE') + run(' dari ', { size: 16 }) + fld('NUMPAGES') + '</w:p></w:ftr>';
    var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ' + NS + '><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="id-ID"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="60" w:line="264" w:lineRule="auto"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/><w:qFormat/></w:style></w:styles>';
    var z = new JSZip();
    z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>');
    z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    z.file('word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>');
    z.file('word/document.xml', doc); z.file('word/styles.xml', styles); z.file('word/footer1.xml', foot);
    return z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  }

  var L6 = { susun: susun, build: build };
  if (typeof module !== 'undefined' && module.exports) module.exports = L6; else root.Lampiran6 = L6;
})(typeof self !== 'undefined' ? self : this);
