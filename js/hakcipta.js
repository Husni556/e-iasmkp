/* E-IASMKP — pernyataan hak cipta. Ubah teks di sini saja; tampil di layar login, sidebar, dan dialog "Tentang". */
(function () {
  var HC = {
    nama: 'E-IASMKP',
    tahun: '2026',
    pemegang: 'Husni Syahuri',
    kalimat: 'Dikembangkan sebagai alat bantu internal audit SMKP. Dilarang menyalin atau menyebarluaskan tanpa izin pembuat.'
  };
  var baris = HC.nama + ' © ' + HC.tahun + ' ' + HC.pemegang + '.';
  var penuh = baris + ' ' + HC.kalimat;
  function esc(s) { return String(s).replace(/[&<>"]/g, function (c) { return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]; }); }

  function tentang() {
    if (document.getElementById('hcDlg')) return;
    var o = document.createElement('div'); o.id = 'hcDlg'; o.className = 'hc-ovl'; o.setAttribute('role', 'dialog'); o.setAttribute('aria-modal', 'true');
    o.innerHTML = '<div class="hc-box"><h3>Tentang ' + esc(HC.nama) + '</h3>' +
      '<p class="hc-ver"><span data-ver></span></p>' +
      '<p><b>' + esc(baris) + '</b></p><p>' + esc(HC.kalimat) + '</p>' +
      '<p class="hc-sm">Hak cipta atas perangkat lunak ini ada pada pembuatnya. Untuk izin penggunaan, penyalinan, atau kerja sama, hubungi pembuat.</p>' +
      '<button type="button" class="btn primary" id="hcTutup">Tutup</button></div>';
    document.body.appendChild(o);
    try { if (typeof APP_VERSION !== 'undefined') o.querySelector('[data-ver]').textContent = 'Versi v' + APP_VERSION; } catch (e) { }
    function tutup() { o.remove(); document.removeEventListener('keydown', esk); }
    function esk(e) { if (e.key === 'Escape') tutup(); }
    o.addEventListener('click', function (e) { if (e.target === o) tutup(); });
    o.querySelector('#hcTutup').onclick = tutup; document.addEventListener('keydown', esk); o.querySelector('#hcTutup').focus();
  }

  function pasang() {
    var lc = document.querySelector('#view-login .login-card');
    if (lc && !lc.querySelector('.hc-foot')) {
      var f = document.createElement('div'); f.className = 'hc-foot'; f.innerHTML = '<span>' + esc(penuh) + '</span>'; lc.appendChild(f);
    }
    var sb = document.getElementById('sidebar');
    if (sb && !sb.querySelector('.sb-copy')) {
      var b = document.createElement('button'); b.type = 'button'; b.className = 'sb-copy'; b.title = 'Tentang aplikasi dan hak cipta';
      b.textContent = '© ' + HC.tahun + ' ' + HC.pemegang; b.onclick = tentang; sb.appendChild(b);
    }
  }
  pasang();
  window.hakCipta = { tentang: tentang, teks: penuh };
  try { console.info('%c' + baris, 'font-weight:bold', HC.kalimat); } catch (e) { }
})();
