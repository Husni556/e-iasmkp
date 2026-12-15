/* E-IASMKP © 2026 Husni Syahuri. Hak cipta dilindungi; dilarang menyalin atau menyebarluaskan tanpa izin pembuat. */
/* E-IASMKP — Lampiran II: Formulir Rencana Tindak Lanjut Ketidaksesuaian Audit (PICA).
 * Dibuat di browser (JSZip) dari temuan Kritikal/Mayor/Minor + rencana PICA (Tindak_Lanjut). Tanpa server. Berjalan juga di Node (untuk uji).
 * Satu baris per temuan: No | Deskripsi Ketidaksesuaian | Akar Permasalahan | Tindakan Koreksi | Penanggung Jawab | Batas Waktu Perbaikan.
 *
 * Lampiran2.susun(d) -> { perusahaan, tglAudit, baris[] }     d = { audit, temuan[], pica[], params }
 * Lampiran2.build(JSZip, form) -> Promise<Uint8Array>
 */
(function (root) {
  'use strict';
  var NC = (typeof require === 'function' && typeof module !== 'undefined') ? require('./nc.js') : root.NC;
  var BLN = ['Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni', 'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'];
  var KATURUT = { Kritikal: 1, Mayor: 2, Minor: 3 };
  function ymd(iso) { var m = String(iso || '').match(/^(\d{4})-(\d{2})-(\d{2})/); return m ? { y: +m[1], m: +m[2], d: +m[3] } : null; }
  function tgl(iso) { var o = ymd(iso); return o ? o.d + ' ' + BLN[o.m - 1] + ' ' + o.y : ''; }
  function rentang(a, b) {
    var x = ymd(a), y = ymd(b); if (!x) return ''; if (!y || (x.y === y.y && x.m === y.m && x.d === y.d)) return tgl(a);
    if (x.y === y.y && x.m === y.m) return x.d + ' – ' + y.d + ' ' + BLN[y.m - 1] + ' ' + y.y;
    if (x.y === y.y) return x.d + ' ' + BLN[x.m - 1] + ' – ' + y.d + ' ' + BLN[y.m - 1] + ' ' + y.y;
    return tgl(a) + ' – ' + tgl(b);
  }
  function uniq(a) { var s = {}; return a.filter(function (x) { x = String(x); if (!x || s[x]) return false; s[x] = 1; return true; }); }

  function susun(d) {
    var a = d.audit || {}, P = d.params || {}, pica = d.pica || [];
    var temuan = (d.temuan || []).filter(function (t) { return t.AuditID === a.ID && KATURUT[t.Kategori] && t.Kode; });
    temuan.sort(function (x, y) {
      return NC.urutKode(NC.sub(x.Kode), NC.sub(y.Kode)) || (KATURUT[x.Kategori] - KATURUT[y.Kategori]) || NC.urutKode(x.Kode, y.Kode) ||
        String(x.TglTemuan || x.TS || '').localeCompare(String(y.TglTemuan || y.TS || '')) || String(x.ID).localeCompare(String(y.ID));
    });
    var baris = temuan.map(function (t, i) {
      var ps = pica.filter(function (p) { return p.TemuanID === t.ID; });
      var why = [t.Why1, t.Why2, t.Why3, t.Why4, t.Why5].map(function (w) { return String(w || '').trim(); }).filter(Boolean).join(' → ');
      var akar = String(t.AkarMasalah || '').trim() || why || '-';
      var aksi = []; ps.forEach(function (p) { [p.Koreksi, p.Korektif].forEach(function (x) { x = String(x || '').trim(); if (x) aksi.push(x); }); });
      var pj = uniq(ps.map(function (p) { return String(p.PIC || '').trim(); })); if (!pj.length) pj = uniq([t.PICDitunjuk || t.Departemen || '']);
      var tg = uniq(ps.map(function (p) { return String(p.Target || '').slice(0, 10); }).filter(ymd).sort()); if (!tg.length && ymd(t.Tenggat)) tg = [String(t.Tenggat).slice(0, 10)];
      return { no: i + 1, nc: NC.grup(temuan)[NC.sub(t.Kode) + '|' + t.Kategori] || '', kategori: t.Kategori,
        deskripsi: String(t.Uraian || '').trim() + (t.Lokasi ? ' (Lokasi: ' + t.Lokasi + ')' : ''),
        akar: akar, aksi: aksi, pj: pj, batas: tg.map(tgl) };
    });
    return { perusahaan: P.NAMA_PERUSAHAAN || '', tglAudit: rentang(a.TglMulai, a.TglSelesai), baris: baris };
  }

  /* ---------- OOXML ---------- */
  var W = 14570;   // A4 landscape, margin 2 cm
  function esc(s) { return String(s == null ? '' : s).replace(/[\u0000-\u0008\u000B\u000C\u000E-\u001F]/g, '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;'); }
  function run(t, o) { o = o || {}; var pr = (o.b ? '<w:b/>' : '') + (o.size ? '<w:sz w:val="' + o.size + '"/><w:szCs w:val="' + o.size + '"/>' : ''); return '<w:r>' + (pr ? '<w:rPr>' + pr + '</w:rPr>' : '') + '<w:t xml:space="preserve">' + esc(t) + '</w:t></w:r>'; }
  function para(t, o) { o = o || {}; var pp = (o.keepNext ? '<w:keepNext/>' : '') + '<w:spacing w:before="' + (o.before || 0) + '" w:after="' + (o.after == null ? 60 : o.after) + '"/>' + (o.hang ? '<w:ind w:left="' + o.hang + '" w:hanging="' + o.hang + '"/>' : '') + (o.jc ? '<w:jc w:val="' + o.jc + '"/>' : ''); return '<w:p><w:pPr>' + pp + '</w:pPr>' + run(t, o) + '</w:p>'; }
  function paras(txt, o) { return String(txt == null ? '' : txt).split(/\n/).map(function (l) { return para(l, o); }).join(''); }
  function cell(w, inner, o) {
    o = o || {}; var b = o.noBorder ? '' : '<w:tcBorders><w:top w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:left w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:bottom w:val="single" w:sz="4" w:space="0" w:color="000000"/><w:right w:val="single" w:sz="4" w:space="0" w:color="000000"/></w:tcBorders>';
    return '<w:tc><w:tcPr><w:tcW w:w="' + w + '" w:type="dxa"/>' + b + (o.shade ? '<w:shd w:val="clear" w:color="auto" w:fill="' + o.shade + '"/>' : '') + '<w:tcMar><w:top w:w="40" w:type="dxa"/><w:left w:w="100" w:type="dxa"/><w:bottom w:w="40" w:type="dxa"/><w:right w:w="100" w:type="dxa"/></w:tcMar><w:vAlign w:val="' + (o.va || 'center') + '"/></w:tcPr>' + (inner || para('', { after: 0 })) + '</w:tc>';
  }
  function row(cells, o) { o = o || {}; return '<w:tr><w:trPr>' + (o.cant ? '<w:cantSplit/>' : '') + (o.h ? '<w:trHeight w:val="' + o.h + '" w:hRule="atLeast"/>' : '') + (o.head ? '<w:tblHeader/>' : '') + '</w:trPr>' + cells.join('') + '</w:tr>'; }
  function tbl(widths, rows) { return '<w:tbl><w:tblPr><w:tblW w:w="' + widths.reduce(function (a, b) { return a + b; }, 0) + '" w:type="dxa"/><w:tblLayout w:type="fixed"/></w:tblPr><w:tblGrid>' + widths.map(function (w) { return '<w:gridCol w:w="' + w + '"/>'; }).join('') + '</w:tblGrid>' + rows.join('') + '</w:tbl>'; }
  var gap = function (n) { return para('', { after: n == null ? 120 : n }); };

  function bodyXml(f) {
    var x = para('FORMULIR RENCANA TINDAK LANJUT KETIDAKSESUAIAN AUDIT', { b: 1, jc: 'center', after: 40, size: 24 }) + para('PENERAPAN SISTEM MANAJEMEN KESELAMATAN PERTAMBANGAN', { b: 1, jc: 'center', after: 280, size: 24 });
    var L = 2900, R = 7000, kv = function (k, v) { return row([cell(L, para(k, { b: 1, after: 0 }), { noBorder: 1 }), cell(R, para(v, { after: 0 }))], { h: 440 }); }, sp = row([cell(L, para('', { after: 0 }), { noBorder: 1 }), cell(R, para('', { after: 0 }), { noBorder: 1 })], { h: 120 });
    x += tbl([L, R], [kv('Nama Perusahaan', f.perusahaan), sp, kv('Tanggal Audit', f.tglAudit)]) + gap(200);
    var w = [700, 4000, 3000, 3450, 1750, 1670], h = function (t, i) { return cell(w[i], para(t, { b: 1, jc: 'center', after: 0 }), { shade: 'D9D9D9' }); };
    var rows = [row([h('No', 0), h('Deskripsi Ketidaksesuaian', 1), h('Akar Permasalahan', 2), h('Tindakan Koreksi', 3), h('Penanggung Jawab', 4), h('Batas Waktu Perbaikan', 5)], { head: 1, cant: 1, h: 560 })];
    f.baris.forEach(function (b) {
      var aksi = b.aksi.length ? b.aksi.map(function (s) { return para('- ' + s, { jc: 'both', after: 40, hang: 240 }); }).join('') : para('-', { after: 0 });
      rows.push(row([cell(w[0], para(String(b.no), { jc: 'center', after: 0 }), { va: 'top' }), cell(w[1], paras(b.deskripsi, { jc: 'both', after: 40 }), { va: 'top' }),
        cell(w[2], paras(b.akar, { jc: 'both', after: 40 }), { va: 'top' }), cell(w[3], aksi, { va: 'top' }),
        cell(w[4], paras(b.pj.join('\n') || '-', { after: 40 }), { va: 'top' }), cell(w[5], paras(b.batas.join('\n') || '-', { jc: 'center', after: 40 }), { va: 'top' })], { h: 600 }));
    });
    if (!f.baris.length) rows.push(row([cell(w[0], para('')), cell(w[1], para('Belum ada ketidaksesuaian.')), cell(w[2], para('')), cell(w[3], para('')), cell(w[4], para('')), cell(w[5], para(''))], { h: 480 }));
    return x + tbl(w, rows);
  }

  var NS = 'xmlns:w="http://schemas.openxmlformats.org/wordprocessingml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"';
  function build(JSZip, f) {
    var sect = '<w:sectPr><w:footerReference w:type="default" r:id="rId2"/><w:pgSz w:w="16838" w:h="11906" w:orient="landscape"/><w:pgMar w:top="1134" w:right="1134" w:bottom="1134" w:left="1134" w:header="567" w:footer="567" w:gutter="0"/></w:sectPr>';
    var doc = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:document ' + NS + '><w:body>' + bodyXml(f) + sect + '</w:body></w:document>';
    var fld = function (ins) { return '<w:fldSimple w:instr=" ' + ins + ' "><w:r><w:rPr><w:sz w:val="16"/></w:rPr><w:t>1</w:t></w:r></w:fldSimple>'; };
    var foot = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:ftr ' + NS + '><w:p><w:pPr><w:pBdr><w:top w:val="single" w:sz="4" w:space="4" w:color="999999"/></w:pBdr><w:jc w:val="center"/></w:pPr>' + run('Lampiran II – Formulir Rencana Tindak Lanjut Ketidaksesuaian Audit  ·  Hal. ', { size: 16 }) + fld('PAGE') + run(' dari ', { size: 16 }) + fld('NUMPAGES') + '</w:p></w:ftr>';
    var styles = '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><w:styles ' + NS + '><w:docDefaults><w:rPrDefault><w:rPr><w:rFonts w:ascii="Arial" w:hAnsi="Arial" w:eastAsia="Arial" w:cs="Arial"/><w:sz w:val="20"/><w:szCs w:val="20"/><w:lang w:val="id-ID"/></w:rPr></w:rPrDefault><w:pPrDefault><w:pPr><w:spacing w:after="60"/></w:pPr></w:pPrDefault></w:docDefaults><w:style w:type="paragraph" w:default="1" w:styleId="Normal"><w:name w:val="Normal"/></w:style></w:styles>';
    var z = new JSZip();
    z.file('[Content_Types].xml', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/word/document.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.document.main+xml"/><Override PartName="/word/styles.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.styles+xml"/><Override PartName="/word/footer1.xml" ContentType="application/vnd.openxmlformats-officedocument.wordprocessingml.footer+xml"/></Types>');
    z.file('_rels/.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="word/document.xml"/></Relationships>');
    z.file('word/_rels/document.xml.rels', '<?xml version="1.0" encoding="UTF-8" standalone="yes"?><Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/styles" Target="styles.xml"/><Relationship Id="rId2" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/footer" Target="footer1.xml"/></Relationships>');
    z.file('word/document.xml', doc); z.file('word/styles.xml', styles); z.file('word/footer1.xml', foot);
    return z.generateAsync({ type: 'uint8array', compression: 'DEFLATE' });
  }

  var L2 = { susun: susun, build: build };
  if (typeof module !== 'undefined' && module.exports) module.exports = L2; else root.Lampiran2 = L2;
})(typeof self !== 'undefined' ? self : this);
