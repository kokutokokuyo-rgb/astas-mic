if('serviceWorker' in navigator){ navigator.serviceWorker.register('sw.js').catch(function(){}); }
/* ===== STABILISASI (Tahap A dan B): angka Indonesia, validasi isian, dosis, tampilan jawaban AI =====
   Dimuat paling awal di astas.js agar pembungkus lain (tombol Simpan, suara) memakai fungsi yang sudah diperbaiki.
   sff.html tidak diubah. Rumus kalkulator disalin persis; yang berubah hanya cara membaca isian, validasi, dan tampilan angka. */
(function(){
  var ADG_MAKS = 10, MIN_HARI = 7;

  /* --- format angka Indonesia: ribuan titik, desimal koma --- */
  function fmtId(n, maks, min){
    if(n === null || n === undefined || !isFinite(n)) return '-';
    maks = (maks === undefined) ? 2 : maks; min = (min === undefined) ? maks : min;
    var s = Math.abs(n).toFixed(maks), p = s.split('.'), ip = p[0], dp = p[1] || '';
    while(dp.length > min && dp.charAt(dp.length - 1) === '0') dp = dp.slice(0, -1);
    ip = ip.replace(/\B(?=(\d{3})+(?!\d))/g, '.');
    var nol = !/[1-9]/.test(ip + dp);
    return ((n < 0 && !nol) ? '-' : '') + ip + (dp ? ',' + dp : '');
  }
  /* hasil bulat tampil tanpa ",00"; hasil desimal tampil minimal 2 angka di belakang koma */
  function fmtH(n, maks){
    if(n === null || n === undefined || !isFinite(n)) return '-';
    maks = (maks === undefined) ? 2 : maks;
    return fmtId(n, maks, Number.isInteger(Number(n.toFixed(maks))) ? 0 : 2);
  }
  var n6 = function(x){ return fmtId(x, 6, 0); };

  /* --- baca angka ketikan pengguna: terima koma maupun titik. "1.500" = seribu lima ratus, "1.5" dan "1,5" = satu koma lima --- */
  function numId(v){
    var s = String(v === null || v === undefined ? '' : v).replace(/\s+/g, '');
    if(s === '' || !/^[-+]?[\d.,]+$/.test(s)) return NaN;
    var neg = s.charAt(0) === '-'; s = s.replace(/^[-+]/, '');
    if(!/\d/.test(s)) return NaN;
    var d = s.lastIndexOf('.'), k = s.lastIndexOf(',');
    if(d >= 0 && k >= 0){ s = (k > d) ? s.replace(/\./g, '').replace(',', '.') : s.replace(/,/g, ''); }
    else if(k >= 0){ s = (s.match(/,/g).length > 1) ? s.replace(/,/g, '') : s.replace(',', '.'); }
    else if(d >= 0){
      var parts = s.split('.');
      var ribuan = parts.length > 2 ? parts.slice(1).every(function(x){ return x.length === 3; })
        : (parts[1].length === 3 && parts[0].length >= 1 && parts[0].length <= 3 && parts[0] !== '0');
      if(ribuan) s = parts.join(''); else if(parts.length > 2) return NaN;
    }
    var x = Number(s); if(!isFinite(x)) return NaN;
    return neg ? -x : x;
  }
  window.numId = numId; window.fmtId = fmtId; window.fmtH = fmtH;
  window.__setNum = function(el, v){ el.value = (typeof v === 'number' && isFinite(v) && Math.floor(v) !== v && el.type !== 'number') ? String(v).replace('.', ',') : String(v); };

  /* --- kepanjangan singkatan pada teks bawaan (butir 14) --- */
  try{
    var NAMA = { abw: 'ABW (Average Body Weight)', fcr: 'FCR (Feed Conversion Ratio)', sr: 'SR (Survival Rate)', adg: 'ADG (Average Daily Gain / Pertumbuhan Harian)', sgr: 'SGR (Specific Growth Rate)', hr: 'HR (Hatching Rate)', fr: 'FR (Fertilization Rate)' };
    CALCS.forEach(function(c){
      if(NAMA[c.id]) c.nama = NAMA[c.id];
      if(c.id === 'fcr') c.judul = 'Konversi Pakan (FCR, Feed Conversion Ratio)';
      if(c.id === 'adg') c.judul = 'ADG (Average Daily Gain)';
    });
    Object.keys(DB_PENYAKIT).forEach(function(k){ DB_PENYAKIT[k].forEach(function(d){ if(/\bPK\b/.test(d.s) && d.s.indexOf('PK (') < 0) d.s = d.s.replace(/\bPK\b/, 'PK (kalium permanganat)'); }); });
    [].slice.call(document.querySelectorAll('.it b')).forEach(function(b){ if(b.textContent.trim() === 'Oksigen (DO)') b.textContent = 'Oksigen terlarut (Dissolved Oxygen, DO)'; });
  }catch(e){}

  /* --- isian angka: jadi teks dengan papan angka desimal, agar koma diterima --- */
  function ubahInput(el){
    if(el && el.tagName === 'INPUT' && el.type === 'number'){ el.type = 'text'; el.setAttribute('inputmode', 'decimal'); el.setAttribute('data-num', '1'); el.setAttribute('autocomplete', 'off'); el.removeAttribute('step'); }
  }
  function ubahSemua(root){ (root || document).querySelectorAll('input[type=number]').forEach(ubahInput); }
  ubahSemua();
  try{
    new MutationObserver(function(ms){ ms.forEach(function(m){ m.addedNodes.forEach(function(n){
      if(n.nodeType !== 1) return; if(n.tagName === 'INPUT') ubahInput(n); else ubahSemua(n);
    }); }); }).observe(document.body, { childList: true, subtree: true });
  }catch(e){}
  document.addEventListener('input', function(e){
    var el = e.target;
    if(el && el.getAttribute && el.getAttribute('data-num')){ var v = el.value, n = v.replace(/[^\d.,\-]/g, ''); if(n !== v) el.value = n; }
  }, true);
  var openCalc0 = window.openCalc;
  if(typeof openCalc0 === 'function') window.openCalc = function(){ var r = openCalc0.apply(this, arguments); ubahSemua($('calc-inputs')); return r; };
  var addCuan0 = window.addCuanRow;
  if(typeof addCuan0 === 'function') window.addCuanRow = function(){ var r = addCuan0.apply(this, arguments); ubahSemua($('cuan-extra-container')); return r; };

  /* --- pesan kesalahan isian --- */
  var Q1 = '\u00AB', Q2 = '\u00BB';
  function labelOf(id){ var l = document.querySelector('label[for="' + id + '"]'); return l ? l.textContent.trim() : id; }
  function periksa(v, raw, nm, sp){
    sp = sp || {};
    if(String(raw).trim() === '') return 'Kolom ' + Q1 + nm + Q2 + ' belum diisi.';
    if(isNaN(v)) return 'Kolom ' + Q1 + nm + Q2 + ' harus berupa angka. Boleh memakai koma atau titik, contoh 2,5.';
    if(v < 0) return 'Kolom ' + Q1 + nm + Q2 + ' tidak boleh negatif.';
    if(sp.bagi && v === 0) return 'Kolom ' + Q1 + nm + Q2 + ' tidak boleh 0 karena menjadi pembagi.';
    if(sp.pos && v <= 0) return 'Kolom ' + Q1 + nm + Q2 + ' harus lebih dari 0.';
    if(sp.min !== undefined && v < sp.min) return 'Kolom ' + Q1 + nm + Q2 + ' minimal ' + n6(sp.min) + '.';
    if(sp.max !== undefined && v > sp.max) return 'Kolom ' + Q1 + nm + Q2 + ' maksimal ' + n6(sp.max) + '.';
    return '';
  }
  function galat(m){ showRes('<b>\u26A0\uFE0F Periksa isian</b><span class="sop-text">' + escapeHtml(m) + '</span>', 'red'); $('calc-res').setAttribute('data-err', '1'); }
  function ambil(specs, ids){
    ids.forEach(function(id){ var e = $(id); if(e) e.classList.remove('err'); });
    var out = [];
    for(var i = 0; i < specs.length; i++){
      var el = $(ids[i]); if(!el){ out.push(NaN); continue; }
      var v = numId(el.value), m = periksa(v, el.value, labelOf(ids[i]), specs[i]);
      if(m){ el.classList.add('err'); try{ el.focus(); }catch(e){} galat(m); return null; }
      out.push(v);
    }
    return out;
  }

  /* --- rumus kalkulator (disalin dari sff.html; tidak diubah) --- */
  var SPEC = {
    'abw': [{}, { bagi: 1 }], 'biomassa': [{}, {}], 'pakan-h': [{}, {}], 'fcr': [{}, { bagi: 1 }], 'sr': [{}, { bagi: 1 }],
    'adg': [{}, {}, { bagi: 1 }], 'sgr': [{ pos: 1 }, { pos: 1 }, { pos: 1 }], 'vol': [{}, {}, {}], 'ovaprim': [{}, {}], 'fekun': [{}, {}],
    'hr': [{}, { bagi: 1 }], 'wadah': [{}, {}, { bagi: 1 }], 'fr': [{}, { bagi: 1 }], 'obat': [{}, {}], 'padat-induk': [{}, {}, {}],
    'jantan-stimulan': [{}, {}], 'pakan-induk': [{}, {}], 'pijah-ulang': [{ min: 1, max: 12 }, {}], 'jam-suntik': [{ min: 0, max: 23 }, { min: 0, max: 59 }, {}],
    'prediksi-telur': [{}, {}], 'total-larva': [{}, {}]
  };
  var MERAH = 'color:#b91c1c;font-weight:800';
  function hit(type, a){
    var in1 = a[0], in2 = a[1], in3 = a[2], res = 0, txt = '', w = [];
    switch(type){
      case 'abw': res = in1 / in2;
        txt = '<b>ABW: ' + fmtH(res, 2) + ' Gram/Ekor</b><span class="sop-text">\u2139\uFE0F Berat rata-rata ikan. Gunakan angka ini untuk menentukan ukuran pakan (pellet).</span>'; break;
      case 'biomassa': res = (in1 * in2) / 1000;
        txt = '<b>Total Biomassa: ' + fmtH(res, 2) + ' Kg</b><span class="sop-text">\u2696\uFE0F Berat total ikan di kolam. Penting untuk menghitung dosis obat dan pakan.</span>'; break;
      case 'pakan-h': res = (in1 * in2) / 100;
        txt = '<b>Pakan Harian: ' + fmtH(res, 2) + ' Kg</b><span class="sop-text">\uD83C\uDF74 Berikan pakan secara bertahap (satiation) 2-3 kali sehari.</span>'; break;
      case 'fcr': res = in1 / in2;
        txt = '<b>FCR: ' + fmtH(res, 2) + '</b><span class="sop-text">\uD83D\uDCC9 ' + (res <= 1.2 ? 'Sangat Efisien!' : 'Evaluasi pemberian pakan Anda.') + ' (Semakin rendah semakin bagus).</span>'; break;
      case 'sr': res = (in1 / in2) * 100;
        txt = '<b>Survival Rate: ' + fmtH(res, 2) + '%</b><span class="sop-text">\uD83D\uDC1F Tingkat kelangsungan hidup. Target ideal di atas 80%.</span>';
        if(res > 100) w.push('Hasil lebih dari 100%. Jumlah ikan hidup tidak mungkin melebihi jumlah tebar awal; periksa lagi angkanya.'); break;
      case 'adg': res = (in1 - in2) / in3;
        txt = '<b>Laju Pertumbuhan: ' + fmtH(res, 2) + ' g/hari</b><span class="sop-text">\uD83D\uDCC8 Rata-rata penambahan berat harian selama ' + n6(in3) + ' hari.</span>';
        if(res < 0) w.push('Berat akhir lebih kecil dari berat awal, jadi ikan tidak bertambah berat. Periksa angka yang dimasukkan.');
        else {
          if(res > ADG_MAKS) w.push('Pertumbuhan ' + fmtH(res, 2) + ' g/hari tampak tidak wajar (di atas ' + ADG_MAKS + ' g/hari). Periksa berat dan lama hari.');
          if(in3 < MIN_HARI) w.push('Lama pemeliharaan hanya ' + n6(in3) + ' hari (kurang dari ' + MIN_HARI + ' hari), hasil kurang dapat diandalkan.');
        } break;
      case 'sgr': res = (Math.log(in1) - Math.log(in2)) / in3 * 100;
        txt = '<b>SGR: ' + fmtH(res, 2) + ' %/hari</b><span class="sop-text">\uD83D\uDCC8 Persentase pertambahan bobot per hari selama ' + n6(in3) + ' hari. Semakin tinggi, pertumbuhan semakin cepat.</span>'; break;
      case 'vol': res = in1 * in2 * in3;
        txt = '<b>Volume Air: ' + fmtH(res, 2) + ' m\u00B3 (' + fmtH(res * 1000, 3) + ' Liter)</b><span class="sop-text">\uD83D\uDCA7 Gunakan volume Liter untuk menghitung dosis obat cair yang akurat.</span>'; break;
      case 'ovaprim': res = in1 * in2;
        txt = '<b>Dosis Hormon: ' + fmtH(res, 2) + ' ml</b><span class="sop-text">\uD83D\uDC89 Suntikkan pada bagian punggung (intramuskular) dengan kemiringan 45\u00B0.</span>'; break;
      case 'fekun': res = in1 * in2;
        txt = '<b>Total Fekunditas: ' + fmtH(res, 3) + ' Butir</b><span class="sop-text">\uD83E\uDD5A Estimasi jumlah telur yang ada di dalam perut induk betina.</span>'; break;
      case 'hr': res = (in1 / in2) * 100;
        txt = '<b>Daya Tetas (HR): ' + fmtH(res, 2) + '%</b><span class="sop-text">\uD83D\uDC23 Persentase telur yang berhasil menjadi larva. Pastikan aerasi stabil.</span>';
        if(res > 100) w.push('Hasil lebih dari 100%. Larva hidup tidak mungkin melebihi jumlah telur; periksa lagi angkanya.'); break;
      case 'fr': res = (in1 / in2) * 100;
        txt = '<b>Fertilization Rate: ' + fmtH(res, 2) + '%</b><span class="sop-text">\uD83D\uDD2C Persentase telur yang berhasil dibuahi oleh sperma (warna bening).</span>';
        if(res > 100) w.push('Hasil lebih dari 100%. Telur terbuahi tidak mungkin melebihi total sampel; periksa lagi angkanya.'); break;
      case 'obat': res = (in1 * in2) / 1000;
        txt = '<b>Kebutuhan Obat: ' + fmtH(res, 3) + ' ml/gram</b><span class="sop-text">\uD83D\uDC8A Larutkan obat ke dalam air terlebih dahulu sebelum ditebar merata.</span>'; break;
      case 'wadah': {
        var luasCm2 = in1 * in2, faktorUkuran = Math.max(in3, 1) / 2;
        res = (luasCm2 * 50) / faktorUkuran;
        txt = '<b>Kapasitas Wadah: ' + fmtId(Math.round(res), 0) + ' Ekor Larva</b><span class="sop-text">\uD83D\uDCE6 Dihitung dari luas permukaan (' + n6(luasCm2) + ' cm\u00B2) dan ukuran larva (\u00D8 ' + n6(in3) + 'mm). Jaga ketinggian air larva tetap dangkal (20-30cm).</span>';
        break; }
      case 'packing': {
        var densitas = 0, nI = '';
        switch(parseInt(in2)){
          case 1: densitas = 150; nI = 'Lele'; break;
          case 2: densitas = 100; nI = 'Nila'; break;
          case 3: densitas = 75;  nI = 'Mas'; break;
          case 4: densitas = 50;  nI = 'Gurame'; break;
          case 5: densitas = 100; nI = 'Patin'; break;
          case 6: densitas = 80;  nI = 'Bawal'; break;
          case 7: densitas = 100; nI = 'Mujair'; break;
          default: densitas = 75; nI = 'Ikan';
        }
        res = in1 * densitas;
        txt = '<b>Kapasitas Packing ' + nI + ': ' + fmtH(res, 3) + ' Ekor</b><span class="sop-text">\uD83E\uDDCA SOP: Perbandingan Air:O2 = 1:3. Gunakan es batu untuk menahan suhu.</span>';
        break; }
      case 'padat-induk': res = in1 * in2 * in3;
        txt = '<b>Maksimal Induk: ' + fmtId(res, 0) + ' Ekor</b><span class="sop-text">\uD83C\uDFE0 Luas kolam ' + n6(in1 * in2) + 'm\u00B2. Jangan terlalu padat agar induk tidak stres.</span>'; break;
      case 'jantan-stimulan': res = in1 * (in2 / 100);
        txt = '<b>Butuh Jantan: ' + fmtId(Math.ceil(res), 0) + ' Ekor</b><span class="sop-text">\uD83D\uDC1F Gunakan jantan stimulan untuk memicu hormon alami pada betina.</span>'; break;
      case 'pakan-induk': res = in1 * (in2 / 100);
        txt = '<b>Pakan Harian: ' + fmtH(res, 2) + ' Kg</b><span class="sop-text">\uD83E\uDD69 Gunakan pakan berkualitas dengan protein >30% untuk mematangkan telur.</span>'; break;
      case 'pijah-ulang': {
        var bln = (parseInt(in1) + parseInt(in2)); if(bln > 12) bln -= 12;
        txt = '<b>Siap Pijah Lagi: Bulan ke-' + bln + '</b><span class="sop-text">\uD83D\uDCC5 Berikan waktu istirahat agar kualitas telur kembali maksimal.</span>';
        break; }
      case 'jam-suntik': {
        var tM = (in1 * 60 + in2) - (in3 * 60); if(tM < 0) tM += 1440;
        var jamS = Math.floor(tM / 60), minS = tM % 60;
        txt = '<b>Jam Suntik: Pukul ' + jamS.toString().padStart(2, '0') + ':' + minS.toString().padStart(2, '0') + '</b><span class="sop-text">\uD83D\uDC89 Waktu Laten: ' + n6(in3) + ' jam. Suhu ideal air 27-30\u00B0C.</span>';
        break; }
      case 'prediksi-telur': res = in1 * in2;
        txt = '<b>Estimasi Telur: ' + fmtH(res, 3) + ' Butir</b><span class="sop-text">\uD83E\uDD5A Potensi hasil dari induk betina seberat ' + n6(in1) + ' Kg.</span>'; break;
      case 'total-larva': res = in1 * (in2 / 100);
        txt = '<b>Estimasi Panen: ' + fmtId(Math.round(res), 0) + ' Larva</b><span class="sop-text">\uD83D\uDCC8 Hasil akhir setelah telur menetas (' + n6(in2) + '%). Siapkan wadah pendederan.</span>'; break;
    }
    return { txt: txt, warn: w, res: res };
  }
  window.__hitung = hit;
  function denganPeringatan(r){ return r.txt + r.warn.map(function(x){ return '<span class="sop-text" style="' + MERAH + '">\u26A0\uFE0F ' + escapeHtml(x) + '</span>'; }).join(''); }
  function tampil(r){ var b = $('calc-res'); showRes(denganPeringatan(r)); if(b) b.removeAttribute('data-err'); }

  window.calculateNow = function(){
    var type = currentType; if(!type) return;
    if(type === 'air'){
      var a1 = ambil([{}, { min: 0, max: 14 }, {}], ['in-suhu', 'in-ph', 'in-do']); if(!a1) return;
      var s = a1[0], p = a1[1], d = a1[2], tips = [];
      if(s < 25) tips.push('Suhu Rendah: Kurangi pakan, tambah aerasi.');
      if(s > 32) tips.push('Suhu Tinggi: Tambah sirkulasi air baru.');
      if(p < 6.5) tips.push('pH Asam: Tambahkan kapur dolomit.');
      if(p > 8.5) tips.push('pH Basa: Ganti sebagian air atau tambah molase.');
      if(d < 4) tips.push('DO Rendah (Kritis): Hidupkan aerator / kincir SEGERA!');
      if(tips.length) showRes('<b>\u26A0\uFE0F Saran Tindakan</b><ul>' + tips.map(function(t){ return '<li>' + escapeHtml(t) + '</li>'; }).join('') + '</ul>', 'red');
      else showRes('<b>\u2705 Kondisi Air Aman &amp; Optimal.</b>', 'green');
      $('calc-res').removeAttribute('data-err'); return;
    }
    if(type === 'padat'){
      var ik = $('p-ikan');
      if(!ik.value || ik.selectedIndex === 0){ galat('Pilih jenis ikan terlebih dahulu.'); return; }
      var cap = parseFloat($('p-size').value);
      if(isNaN(cap)){ galat('Pilih ukuran benih terlebih dahulu.'); return; }
      var a2 = ambil([{}], ['p-luas']); if(!a2) return;
      var tot = cap * a2[0];
      showRes('<b>' + fmtH(tot, 3) + ' Ekor</b><span class="sop-text">Kapasitas tebar ideal (' + n6(cap) + ' ekor/m\u00B2 \u00D7 ' + n6(a2[0]) + ' m\u00B2).</span>');
      $('calc-res').removeAttribute('data-err'); return;
    }
    var vals;
    if(type === 'packing'){
      var a3 = ambil([{}], ['in1']); if(!a3) return;
      vals = [a3[0], parseFloat($('in2').value)];
    } else {
      var sp = SPEC[type]; if(!sp) return;
      vals = ambil(sp, ['in1', 'in2', 'in3'].slice(0, sp.length)); if(!vals) return;
    }
    tampil(hit(type, vals));
  };

  /* --- Cuan --- */
  window.hitungCuan = function(){
    var box = $('res-cuan'), H = $('c-harga'), P = $('c-populasi'), B = $('c-bobot'), m = '', bad = null;
    [[H, 'Harga jual per kg'], [P, 'Populasi hidup'], [B, 'Rata-rata berat panen']].forEach(function(x){
      if(m) return; var e = periksa(numId(x[0].value), x[0].value, x[1], { pos: 1 }); if(e){ m = e; bad = x[0]; }
    });
    var cv = [].slice.call(document.querySelectorAll('.c-val'));
    cv.forEach(function(i){
      if(m || String(i.value).trim() === '') return;
      var f = i.closest('.fld'), nm = f ? f.querySelector('label').textContent.trim() : 'Biaya', e = periksa(numId(i.value), i.value, nm, {});
      if(e){ m = e; bad = i; }
    });
    [H, P, B].concat(cv).forEach(function(i){ i.classList.remove('err'); });
    if(m){
      bad.classList.add('err'); try{ bad.focus(); }catch(e){}
      box.className = 'res red'; box.innerHTML = '<b>\u26A0\uFE0F Periksa isian</b><span class="sop-text">' + escapeHtml(m) + '</span>'; box.setAttribute('data-err', '1');
      box.classList.remove('hidden'); box.scrollIntoView({ behavior: 'smooth', block: 'nearest' }); return;
    }
    var harga = numId(H.value), pop = numId(P.value), bbt = numId(B.value), omzet = (pop * bbt / 1000) * harga, biaya = 0;
    cv.forEach(function(i){ biaya += (String(i.value).trim() === '') ? 0 : numId(i.value); });
    var profit = omzet - biaya, margin = omzet > 0 ? (profit / omzet * 100) : 0, rp = function(x){ return 'Rp ' + fmtId(Math.round(x), 0); };
    box.removeAttribute('data-err'); box.className = 'res green';
    box.innerHTML =
      '<div class="kv"><span>Estimasi omzet</span><b style="color:#1e40af">' + rp(omzet) + '</b></div>' +
      '<div class="kv"><span>Total pengeluaran</span><b style="color:#b91c1c">' + rp(biaya) + '</b></div>' +
      '<div class="kv"><span>Hasil panen</span><b>' + fmtH(pop * bbt / 1000, 2) + ' Kg</b></div>' +
      '<div class="prof ' + (profit >= 0 ? 'p' : 'r') + '">' + (profit >= 0 ? 'PROFIT: ' : 'RUGI: ') + rp(Math.abs(profit)) +
      '<div style="font-size:12px;font-weight:700;opacity:.9">Margin ' + fmtH(margin, 2) + '%</div></div>';
    box.classList.remove('hidden'); box.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  };

  /* --- Pakan mandiri: isian dibaca dengan aturan yang sama, rumus asli tetap dipakai --- */
  var pakan0 = window.prosesPakan;
  if(typeof pakan0 === 'function') window.prosesPakan = function(){
    var box = $('res-pakan-mandiri'), T = $('fp-target'), K = $('fp-total-kg'), vt = numId(T.value), vk = numId(K.value);
    var m = periksa(vt, T.value, 'Target protein', { pos: 1, max: 100 }) || periksa(vk, K.value, 'Total produksi', { pos: 1 });
    if(m){ box.innerHTML = '<div class="res red"><b>\u26A0\uFE0F Periksa isian</b><span class="sop-text">' + escapeHtml(m) + '</span></div>'; box.classList.remove('hidden'); return; }
    var st = [T.value, K.value]; T.value = String(vt); K.value = String(vk);
    try{ pakan0.apply(this, arguments); } finally { T.value = st[0]; K.value = st[1]; }
  };

  /* --- rumus mentah (LaTeX) jadi teks biasa --- */
  function cmd(x){
    var par = function(s){ return /^[\w.,\u00B2\u00B3]+$/.test(s) ? s : '(' + s + ')'; };
    x = x.replace(/\\(?:text|mathrm|textbf|mathbf|operatorname)\s*\{([^{}]*)\}/g, '$1');
    for(var i = 0; i < 4; i++) x = x.replace(/\\[dt]?frac\s*\{([^{}]*)\}\s*\{([^{}]*)\}/g, function(m, a, b){ return par(a.trim()) + ' \u00F7 ' + par(b.trim()); });
    return x.replace(/\\(?:left|right)\b/g, '')
      .replace(/\\(?:times|cdot)\b/g, '\u00D7').replace(/\\div\b/g, '\u00F7').replace(/\\approx\b/g, '\u2248').replace(/\\(?:leq|le)\b/g, '\u2264').replace(/\\(?:geq|ge)\b/g, '\u2265')
      .replace(/\\neq\b/g, '\u2260').replace(/\\pm\b/g, '\u00B1').replace(/\\sqrt\s*\{([^{}]*)\}/g, '\u221A($1)').replace(/\\(ln|log)\b/g, '$1').replace(/\\%/g, '%').replace(/\\_/g, '_')
      .replace(/\\[,;:! ]/g, ' ').replace(/\\([{}])/g, '$1');
  }
  function mat(x){
    x = cmd(x);
    x = x.replace(/\^\{?2\}?/g, '\u00B2').replace(/\^\{?3\}?/g, '\u00B3').replace(/\^\{([^{}]*)\}/g, '^($1)').replace(/\^(\w)/g, '^$1')
      .replace(/_\{([^{}]*)\}/g, '$1').replace(/_([A-Za-z0-9])/g, '$1');
    return x.replace(/\{([^{}]*)\}/g, '$1').replace(/\s{2,}/g, ' ').trim();
  }
  function bersihkanRumus(s){
    s = String(s === null || s === undefined ? '' : s);
    if(s.indexOf('$') < 0 && s.indexOf('\\') < 0) return s;
    s = s.replace(/\$\$([\s\S]*?)\$\$/g, function(m, a){ return mat(a); })
         .replace(/\\\[([\s\S]*?)\\\]/g, function(m, a){ return mat(a); })
         .replace(/\\\(([\s\S]*?)\\\)/g, function(m, a){ return mat(a); })
         .replace(/\$([^$\n]{1,200}?)\$/g, function(m, a){ return /[\\^_{}=]/.test(a) ? mat(a) : m; });
    return cmd(s);
  }
  window.bersihkanRumus = bersihkanRumus;

  /* --- jawaban AI: markdown aman (tanpa bintang nyasar) + keterangan perkiraan --- */
  var NOTE = '<div class="ai-note" style="margin-top:10px;padding-top:8px;border-top:1px dashed #cbd5e1;font-size:11.5px;color:#64748b;line-height:1.45;font-weight:500">\u2139\uFE0F Jawaban AI berupa perkiraan, bukan keputusan pasti. Untuk penyakit dan obat, tanyakan kepada penyuluh perikanan atau dokter ikan.</div>';
  function inl(s){
    s = s.replace(/\*\*([^*\n]+?)\*\*/g, '<b>$1</b>').replace(/__([^_\n]+?)__/g, '<b>$1</b>');
    s = s.replace(/(^|[\s(])\*([^\s*][^*\n]*?)\*(?=[\s).,;:!?]|$)/g, '$1<i>$2</i>');
    return s.replace(/\*\*/g, '').replace(/(^|\s)\*(?=\S)/g, '$1');
  }
  function mdAman(raw){
    var t = escapeHtml(bersihkanRumus(String(raw === null || raw === undefined ? '' : raw)));
    return t.split(/\r?\n/).map(function(ln){
      var h = ln.match(/^\s*#{1,6}\s+(.*)$/); if(h) return '<b>' + inl(h[1]) + '</b>';
      var b = ln.match(/^\s*[*\-\u2022]\s+(.*)$/); if(b) return '\u2022 ' + inl(b[1]);
      return inl(ln);
    }).join('<br>');
  }
  window.__mdAman = mdAman;
  window.formatAiText = function(raw){ return mdAman(raw) + NOTE; };
  window.stripForSpeech = function(raw){
    return bersihkanRumus(String(raw || '')).replace(/(^|\n)\s*[-*\u2022]\s+/g, '$1').replace(/\*\*(.*?)\*\*/g, '$1').replace(/[\u2022#*_`]/g, '').replace(/\s*\n+\s*/g, '. ').replace(/\s+/g, ' ').trim();
  };

  /* --- keterangan pada Analisa Penyakit dan materi penyakit di Edukasi --- */
  var CAT = 'font-size:11.5px;color:#64748b;line-height:1.45;font-weight:500;margin-top:10px;padding-top:8px;border-top:1px dashed #cbd5e1';
  var TXT_PENYAKIT = '\u2139\uFE0F Ini panduan umum, bukan diagnosis pasti. Dosis dan penggunaan obat sebaiknya dikonfirmasi ke penyuluh perikanan atau dokter ikan.';
  var pd0 = window.prosesDiagnosa;
  if(typeof pd0 === 'function') window.prosesDiagnosa = function(){
    var r = pd0.apply(this, arguments), box = $('res-diagnosa');
    if(box && !box.classList.contains('hidden') && !box.querySelector('.ai-note')){ var n = document.createElement('div'); n.className = 'ai-note'; n.style.cssText = CAT; n.textContent = TXT_PENYAKIT; box.appendChild(n); }
    return r;
  };
  [].slice.call(document.querySelectorAll('details.ac')).forEach(function(d){
    var sm = d.querySelector('summary'), body = d.querySelector('.body');
    if(sm && body && /penyakit/i.test(sm.textContent) && !body.querySelector('.ai-note')){ var n = document.createElement('div'); n.className = 'ai-note'; n.style.cssText = CAT; n.textContent = TXT_PENYAKIT; body.appendChild(n); }
  });
})();

/* ===== SHIM: menggantikan google.script.run agar app bisa jalan di GitHub Pages ===== */
(function(){
  var EXEC_URL = 'https://script.google.com/macros/s/AKfycbxiywEW0OFsOvtyD_fTs-kB22wZXvBH8aCOkVWcZ7vLiyZsSZmq50rly4wGwc7POYgYUA/exec';
  try{ if(!/^https:\/\/script\.google\.com\/.+\/exec$/.test(EXEC_URL)) EXEC_URL = localStorage.getItem('sff_exec') || ''; }catch(e){}
  if(!/^https:\/\/script\.google\.com\/.+\/exec$/.test(EXEC_URL)){
    EXEC_URL = (prompt('Tempel link aplikasi (berakhiran /exec):') || '').trim();
    try{ localStorage.setItem('sff_exec', EXEC_URL); }catch(e){}
  }
  function mk(ok, fail){
    return new Proxy({}, { get: function(t, name){
      if(name === 'withSuccessHandler') return function(f){ return mk(f, fail); };
      if(name === 'withFailureHandler') return function(f){ return mk(ok, f); };
      return function(){
        var args = Array.prototype.slice.call(arguments), ck = 'sff_c_' + name;
        if(name === 'getBahanBaku'){ try{ var c = localStorage.getItem(ck); if(c && ok) ok(JSON.parse(c)); }catch(e){} }
        var SAFE = { getBahanBaku: 1, getIwakResponse: 1, processIwakAI: 1, ping: 1 };
        var net = function(e){ return /failed to fetch|networkerror|load failed|network request/i.test((e && e.message) || ''); };
        var go = function(n){
          return fetch(EXEC_URL, { method: 'POST', body: JSON.stringify({ fn: name, args: args }) })
            .then(function(r){ return r.json(); })
            .then(function(j){ if(j.error) throw new Error(j.error); if(name === 'getBahanBaku'){ try{ localStorage.setItem(ck, JSON.stringify(j.result)); }catch(e){} } if(ok) ok(j.result); })
            .catch(function(e){
              if(n < 1 && SAFE[name] && net(e)) return new Promise(function(r){ setTimeout(r, 1500); }).then(function(){ return go(n + 1); });
              if(fail) fail({ message: net(e) ? 'Koneksi ke server terputus atau terlalu lama. Coba lagi.' : e.message });
            });
        };
        go(0);
      };
    }});
  }
  window.google = { script: { run: mk(), url: { getLocation: function(cb){ cb({ parameter: {} }); } } } };
})();

/* ===== ASTAS ===== */
(function(){
  var st = document.createElement('style'); st.textContent = `
#astas-fab{background:#9a3412;left:calc(12px + var(--sal));bottom:calc(var(--navh) + var(--sab) + 12px + var(--fab) + 10px);animation-delay:1.5s}
#astas-fab.on{background:#dc2626;animation:astasring 1.2s ease-out infinite}
@keyframes astasring{0%{box-shadow:0 0 0 0 rgba(220,38,38,.6)}100%{box-shadow:0 0 0 18px rgba(220,38,38,0)}}
@media (orientation:landscape){#astas-fab{left:auto;right:calc(var(--fr) + var(--sar));bottom:calc(14px + var(--sab) + 3*(var(--fab) + 10px))}}
#astas-box{position:fixed;z-index:95;top:calc(var(--hh) + 8px);left:12px;right:12px;max-width:520px;margin:0 auto;background:#fff;border:2px solid #9a3412;border-radius:18px;padding:12px;box-shadow:0 10px 30px rgba(15,23,42,.3)}
#astas-msg{font-size:13px;font-weight:700;color:#7c2d12;margin-bottom:8px;max-height:96px;overflow-y:auto}
#astas-row{display:flex;gap:8px}
#astas-row input{flex:1;min-width:0;border:2px solid var(--line);border-radius:12px;padding:10px 12px;font:inherit;font-size:16px;outline:none}
#astas-row button{flex:none;width:44px;border:0;border-radius:12px;color:#fff;font-weight:900;font-size:16px}

#astas-box.native{top:auto;bottom:calc(var(--navh) + var(--sab) + 10px);left:84px;right:84px;max-width:none;padding:8px 12px;border-radius:14px}
#astas-box.native #astas-msg{margin:0;font-size:12.5px}
`; document.head.appendChild(st);
  var d = document.createElement('div'); d.innerHTML = `<button class="fab" id="astas-fab" onclick="astasOpen()" aria-label="ASTAS perintah suara"><span>🎙️</span><span>ASTAS</span></button>

<div id="astas-box" class="hidden">
  <div id="astas-msg">Ucapkan perintah, mis. "buka penyakit lele bintik putih" atau "hitung FCR pakan 50 panen 40".</div>
  <div id="astas-row">
    <input id="astas-in" type="text" placeholder="Ketik perintah..." enterkeyhint="send" onkeydown="if(event.key==='Enter')astasRun(this.value)">
    <button style="background:#9a3412" onclick="astasRun($('astas-in').value)" aria-label="Kirim">➤</button>
    <button style="background:#059669" onclick="astasListen()" aria-label="Bicara">🎙️</button>
    <button style="background:#64748b" onclick="astasClose()" aria-label="Tutup">✕</button>
  </div>
</div>`;
  while(d.firstChild) document.body.appendChild(d.firstChild);
})();

(function(){
  let shell = false, hideT = null;
  const SRN = window.SpeechRecognition || window.webkitSpeechRecognition;
  const NATIVE = window.top === window.self && !!SRN;
  const N = s => (s||'').toLowerCase().replace(/[^a-z0-9,.\s]/g,' ').replace(/\s+/g,' ').trim()
    .replace(/\b([a-z]) ([a-z]) ([a-z])\b/g,'$1$2$3').replace(/\b([a-z]) ([a-z])\b/g,'$1$2');
  const status = t => {
    $('astas-msg').textContent = t;
    if(shell || NATIVE){ $('astas-box').classList.remove('hidden'); $('astas-row').style.display = 'none';
      clearTimeout(hideT); hideT = setTimeout(() => $('astas-box').classList.add('hidden'), 7000); }
  };
  const clean = t => t.replace(/[^\p{L}\p{N}\s.,:%\/()-]/gu,' ').replace(/\s+/g,' ');
  const micMsg = on => {
    const m = {type:'astas-speaking', on:on};
    if(NATIVE){ if(window.__astasPause) window.__astasPause(on); }
    else if(shell){ try{ window.top.postMessage(m,'*'); }catch(e){} }
    else if(micWin && !micWin.closed) micWin.postMessage(m,'*');
  };
  const tell = t => {
    if(pollT && !shell) return; /* mode pairing HP: suara dimatikan agar tidak terdengar mic */
    window.astasSpeak(t);
  };
  const say = t => { status(t); tell(t); };
  /* ===== SUARA TERPADU: satu cara memilih suara dan satu pengaturan tempo/nada untuk semua bagian aplikasi ===== */
  function pickVoice(){
    const vs = speechSynthesis.getVoices().filter(v => /^(id|in)[-_]/i.test(v.lang || ''));
    if(!vs.length) return null;
    let saved = ''; try{ saved = localStorage.getItem('astasVoice') || ''; }catch(e){}
    const mine = vs.find(v => v.name === saved); if(mine) return mine;
    const score = v => (/google/i.test(v.name) ? 4 : 0) + (/natural|neural|online|network/i.test(v.name) || v.localService === false ? 3 : 0) + (/indonesia|bahasa/i.test(v.name) ? 1 : 0) - (/espeak|compact|rhvoice/i.test(v.name) ? 5 : 0);
    return vs.slice().sort((a, b) => score(b) - score(a))[0];
  }
  function pecah(t){
    const parts = clean(String(t)).match(/[^.!?;:]+[.!?;:]*/g) || [clean(String(t))], out = []; let cur = '';
    parts.forEach(p => { if(cur && (cur + p).length > 170){ out.push(cur.trim()); cur = p; } else cur += p; });
    if(cur.trim()) out.push(cur.trim());
    return out;
  }
  const namaBahasa = lang => {
    let k = String(lang || '').toLowerCase().replace('_', '-').split('-')[0]; if(k === 'in') k = 'id';
    const peta = { id: 'Indonesia', en: 'Inggris', ms: 'Melayu', jv: 'Jawa', su: 'Sunda', ar: 'Arab', zh: 'Mandarin', ja: 'Jepang', ko: 'Korea', de: 'Jerman', fr: 'Prancis', es: 'Spanyol', nl: 'Belanda', pt: 'Portugis', ru: 'Rusia', hi: 'Hindi', th: 'Thai' };
    let n = peta[k]; try{ if(!n) n = new Intl.DisplayNames(['id'], { type: 'language' }).of(k); }catch(e){}
    return 'Bahasa ' + (n || (k || 'bawaan perangkat')).replace(/^Bahasa /, '');
  };
  window.astasVoiceName = () => { const v = ('speechSynthesis' in window) ? pickVoice() : null; return v ? namaBahasa(v.lang) : 'bawaan perangkat'; };
  let gen = 0; window.__speaking = false;
  window.astasStop = function(){
    gen++; window.__speaking = false;
    try{ speechSynthesis.cancel(); }catch(e){}
    const btn = document.getElementById('listen-btn'); if(btn) btn.classList.remove('speaking');
    micMsg(false);
  };
  window.astasSpeak = function(text, opt){
    return new Promise(function(res){
      if(!('speechSynthesis' in window) || !text){ res(); return; }
      const my = ++gen, q = pecah(text), v = pickVoice(), btn = document.getElementById('listen-btn'); let done = false, i = 0;
      const fin = () => { if(done) return; done = true; if(my === gen){ window.__speaking = false; micMsg(false); if(btn) btn.classList.remove('speaking'); } res(); };
      try{ speechSynthesis.cancel(); }catch(e){}
      window.__speaking = true; micMsg(true); if(btn && opt && opt.ui) btn.classList.add('speaking');
      const next = () => {
        if(my !== gen || i >= q.length){ fin(); return; }
        const u = new SpeechSynthesisUtterance(q[i++]); u.lang = 'id-ID'; if(v) u.voice = v; u.rate = 1; u.pitch = 1;
        u.onend = next; u.onerror = fin; speechSynthesis.speak(u);
      };
      setTimeout(fin, Math.max(15000, String(text).length * 130));
      next();
    });
  };
  /* Tombol DENGAR: tekan sekali untuk membaca, tekan lagi untuk berhenti */
  (function(){
    const bj = window.bacakanJawaban;
    if(bj) window.bacakanJawaban = function(){ if(window.__speaking){ window.astasStop(); return; } return bj.apply(this, arguments); };
  })();
  window.speak = function(t){ if(t) window.astasSpeak(t, {ui:true}); };
  if('speechSynthesis' in window){ try{ speechSynthesis.getVoices(); }catch(e){} }

  window.__astasSay = say;

  const TAB = [['home',/beranda|halaman utama|\bhome\b/],['hitung',/hitung|kalkulator/],['penyakit',/penyakit|diagnosa|diagnosis|gejala/],
    ['pakan',/pakan|formulasi|racik/],['cuan',/cuan|untung|laba|rugi/],['edukasi',/edukasi|belajar|materi/]];
  const CAL = [['pakan-h',/pakan harian|kebutuhan pakan/],['pakan-induk',/pakan induk/],['abw',/\babw\b|berat rata|berat badan rata|average body|rata rata berat/],['biomassa',/biomassa/],
    ['fcr',/\bfcr\b|konversi pakan/],['sr',/survival|\bsr\b|kelangsungan/],['adg',/\badg\b|pertumbuhan harian/],['sgr',/\bsgr\b|laju pertumbuhan/],
    ['vol',/volume/],['padat-induk',/kapasitas kolam|kolam induk/],['padat',/padat tebar/],['air',/kualitas air/],
    ['ovaprim',/ovaprim|hormon|ovaspec|ovagold/],['fekun',/fekunditas/],['hr',/hatching|daya tetas|penetasan|\bhr\b/],['fr',/fertilization|pembuahan|\bfr\b/],
    ['wadah',/kapasitas wadah/],['obat',/dosis obat/],['packing',/packing/],['jantan-stimulan',/jantan|stimulan/],
    ['pijah-ulang',/pijah kembali|pijah ulang|jadwal pijah/],['jam-suntik',/waktu suntik|jam suntik|laten/],
    ['prediksi-telur',/prediksi telur|estimasi telur/],['total-larva',/total larva|produksi larva|prediksi larva/]];
  const IKAN = [['Lele',/lele/],['Nila',/nila/],['Patin',/patin/],['Bawal',/bawal/],['Gurame',/gurame|gurami/],
    ['Ikan Hias',/hias|cupang|koi/],['Udang',/udang|vaname|windu/]];
  const STOP = new Set(['ikan','pada','yang','dengan','buka','pilih','penyakit','diagnosa','gejala','ciri','lagi','sedang','saya','tampilkan','hasil','cek','tab','lele','nila','patin','bawal','gurame','udang']);

  function runDisease(t, raw){
    go('penyakit');
    let ik = IKAN.find(x => x[1].test(t));
    if(!ik && $('diag-ikan').value) ik = [$('diag-ikan').value, /./];
    if(!ik){ say('Halaman penyakit dibuka. Sebutkan jenis ikannya.'); return; }
    $('diag-ikan').value = ik[0]; updateGejala();
    const list = DB_PENYAKIT[ik[0]];
    const words = t.split(' ').filter(w => w.length > 3 && !STOP.has(w));
    let best = -1, bs = 0;
    list.forEach((it,i) => { const g = N(it.g); const s = words.filter(w => g.includes(w)).length; if(s > bs){ bs = s; best = i; } });
    if(bs > 0){
      $('diag-gejala').value = String(best); prosesDiagnosa();
      say([...$('res-diagnosa').querySelectorAll('p')].map(p => p.textContent).join('. '));
    } else {
      say('Ikan ' + ik[0] + ' dipilih. Sebutkan gejalanya, misalnya: ' + list[0].g);
    }
  }

  const calcOpen = () => $('sec-hitung').classList.contains('on') && $('split').classList.contains('has-detail');
  const lev = (a,b) => { const m=[]; for(let i=0;i<=a.length;i++) m[i]=[i]; for(let j=1;j<=b.length;j++) m[0][j]=j;
    for(let i=1;i<=a.length;i++) for(let j=1;j<=b.length;j++) m[i][j]=Math.min(m[i-1][j]+1,m[i][j-1]+1,m[i-1][j-1]+(a[i-1]===b[j-1]?0:1));
    return m[a.length][b.length]; };
  /* Koreksi salah dengar yang umum (ADG jadi ABG, dll) */
  const FIX = [[/\b(abg|adji|adi ji|ad ge|adi ge|adegan|ade ge)\b/g,'adg'],[/\b(ef si er|efsier|ef se er|efcer)\b/g,'fcr'],
    [/\b(es ge er|esgeer|es je er|sjr)\b/g,'sgr'],[/\b(abe we|abwe|ab we)\b/g,'abw'],[/\b(es er)\b/g,'sr'],[/\b(ha er)\b/g,'hr'],[/\b(iwak|ivak|iwa|ibak|ikan) ?(ai|ay|ei|e i)\b/g,'iwak ai'],[/\b(iwak|ivak|iwa|ibak) (lensa|lenz|lens)\b/g,'iwak lens'],
    [/\b(a be we|abewe|abew|abuwe|abu|ab w)\b/g,'abw'],[/\b(pekunditas|vekunditas|fekonditas|fekundita|fekundias|fekunditaz|fekondias)\b/g,'fekunditas'],
    [/\b(hacing|hatsing|haching|hecing|heching|hating|hatcing)( rate| reit| ret| rete)?\b/g,'hatching rate']];
  const fixT = t => FIX.reduce((x,[r,w]) => x.replace(r,w), t);

  /* Cari rumus dengan kemiripan kata (toleran salah dengar) */
  function fuzzyCalc(t){
    const ws = t.split(' ').filter(w => w.length >= 3);
    let best = null, bs = 0, tie = false;
    CALCS.forEach(c => {
      const nm = N(c.nama).split(' ').filter(w => w.length >= 3 && !/^(dan|rate|body|weight|average)$/.test(w));
      let sc = 0;
      nm.forEach(n => { if(ws.some(w => w === n || (n.length >= 5 && lev(w,n) <= (n.length >= 8 ? 2 : 1)) || (n.length === 3 && w.length === 3 && lev(w,n) <= 1))) sc++; });
      if(sc > bs){ bs = sc; best = c.id; tie = false; } else if(sc === bs && sc > 0) tie = true;
    });
    return (bs >= 1 && !tie) ? best : null;
  }

  function fillCalc(raw){
    let rest = raw;
    const tt = fixT(N(raw));
    const sels = [...document.querySelectorAll('#calc-inputs select')];
    sels.forEach(se => {
      if(se.id === 'p-size'){
        const m = rest.match(/(\d+)\s*(?:sampai|hingga|sd|ke|-)\s*(\d+)/i);
        if(m){ const o = [...se.options].findIndex(op => op.text.replace(/\s/g,'').startsWith(m[1] + '-' + m[2])); if(o >= 0){ se.selectedIndex = o; rest = rest.replace(m[0],' '); } }
        return;
      }
      [...se.options].forEach((op,i) => {
        if(/^--/.test(op.text)) return;
        const nmx = N(op.text.replace(/\(.*\)/,''));
        if(nmx.length > 2 && new RegExp('\\b' + nmx + '\\b').test(tt)){ se.selectedIndex = i; se.dispatchEvent(new Event('change')); }
      });
    });
    const fields = [...document.querySelectorAll('#calc-inputs .fld')]
      .map(f => ({inp: f.querySelector('input[data-num],input[type=number]'), lab: N(f.querySelector('label').textContent)})).filter(f => f.inp);
    const tl = rest.toLowerCase(), re = /\d+(?:\.\d+)?/g, used = new Set(); let m, last = 0;
    while((m = re.exec(tl.replace(/(\d),(\d)/g,'$1.$2')))){
      const seg = N(tl.slice(last, m.index)).split(' '); last = m.index + m[0].length;
      let best = null, bs = 0;
      fields.forEach(f => {
        if(used.has(f)) return;
        const sc = f.lab.split(' ').filter(w => w.length >= 2 && (w.length === 2 ? seg.includes(w) : seg.join(' ').includes(w))).length;
        if(sc > bs){ bs = sc; best = f; }
      });
      if(!best) best = fields.find(f => !used.has(f));
      if(!best) break;
      window.__setNum(best.inp, parseFloat(m[0])); used.add(best);
    }
    const miss = [];
    sels.forEach(se => { if(se.selectedIndex === 0 && /^--/.test(se.options[0].text)) miss.push(se.closest('.fld').querySelector('label').textContent.toLowerCase()); });
    fields.filter(f => f.inp.value === '').forEach(f => miss.push(f.lab));
    if(miss.length){ say('Tercatat. Sebutkan: ' + miss.join(', ') + '.'); return; }
    calculateNow();
    say($('calc-res').textContent);
  }

  function runCalc(id, raw){
    go('hitung'); setGrup('all'); openCalc(id);
    const c = CALCS.find(x => x.id === id);
    if(/\d/.test(raw)){ fillCalc(raw); return; }
    const lab = [...document.querySelectorAll('#calc-inputs label')].map(l => l.textContent).join(', ');
    say(c.nama + ' dibuka. Sebutkan: ' + lab + '.');
  }

  /* Ubah angka berupa kata ("seribu", "dua ribu lima ratus") jadi digit */
  const U = {nol:0,satu:1,dua:2,tiga:3,empat:4,lima:5,enam:6,tujuh:7,delapan:8,sembilan:9};
  const MUL = new Set(['puluh','ratus','ribu','juta','belas']);
  const isNumWord = w => w in U || MUL.has(w) || /^(sepuluh|sebelas|seratus|seribu|sejuta)$/.test(w);
  function angka(text){
    const tk = text.split(/\s+/), out = []; let i = 0;
    while(i < tk.length){
      const w = tk[i].toLowerCase();
      const startDigit = /^\d+$/.test(w) && i + 1 < tk.length && MUL.has(tk[i+1].toLowerCase()) && tk[i+1].toLowerCase() !== 'belas';
      if(!(isNumWord(w) && !MUL.has(w)) && !startDigit){ out.push(tk[i]); i++; continue; }
      let total = 0, cur = 0, u = 0, j = i;
      while(j < tk.length){
        const x = tk[j].toLowerCase();
        if(/^\d+$/.test(x) && j + 1 < tk.length && MUL.has(tk[j+1].toLowerCase())){ cur += parseInt(x,10); u = parseInt(x,10); }
        else if(x in U){ cur += U[x]; u = U[x]; }
        else if(x === 'sepuluh'){ cur += 10; u = 0; }
        else if(x === 'sebelas'){ cur += 11; u = 0; }
        else if(x === 'seratus'){ cur += 100; u = 0; }
        else if(x === 'seribu'){ total += (cur || 0) * 1000 + 1000; cur = 0; u = 0; }
        else if(x === 'sejuta'){ total += 1000000; cur = 0; u = 0; }
        else if(x === 'belas'){ cur += 10; u = 0; }
        else if(x === 'puluh'){ cur = cur - u + (u || 1) * 10; u = 0; }
        else if(x === 'ratus'){ cur = cur - u + (u || 1) * 100; u = 0; }
        else if(x === 'ribu'){ total += (cur || 1) * 1000; cur = 0; u = 0; }
        else if(x === 'juta'){ total = (total + (cur || 1)) * 1000000; cur = 0; u = 0; }
        else break;
        j++;
      }
      out.push(String(total + cur)); i = j;
    }
    return out.join(' ').replace(/(\d+) koma (\d+)/g, '$1.$2').replace(/\d{1,3}(?:\.\d{3})+(?!\d)/g, x => x.replace(/\./g,''));
  }

  /* ===== JARVIS: Pakan, Cuan, Edukasi, Kamera ===== */
  function fillByWords(raw, fields){
    const tl = raw.toLowerCase(), re = /\d+(?:\.\d+)?/g, used = new Set(); let m, last = 0;
    while((m = re.exec(tl))){
      const seg = N(tl.slice(last, m.index)); last = m.index + m[0].length;
      let best = null, bs = 0;
      fields.forEach(f => { if(!f.inp || used.has(f)) return; const sc = f.w.filter(w => seg.includes(w)).length; if(sc > bs){ bs = sc; best = f; } });
      if(!best) best = fields.find(f => f.inp && !used.has(f) && f.inp.value === '');
      if(!best) break;
      window.__setNum(best.inp, parseFloat(m[0])); used.add(best);
    }
  }
  function runCuan(raw, t){
    if(/^(tambah|buka)( kolom| baris)? biaya( operasional)?( lain)?$/.test(t)){ addCuanRow(); say('Kolom biaya lain ditambahkan. Sebutkan nominalnya.'); return; }
    if(/lain|operasional|listrik|tenaga|obat|transport/.test(t) && /\d/.test(raw) && document.querySelectorAll('.c-val').length <= 2) addCuanRow();
    const v = [...document.querySelectorAll('.c-val')], H = $('c-harga'), P = $('c-populasi'), B = $('c-bobot');
    fillByWords(raw, [{inp:H,w:['harga','jual']},{inp:P,w:['populasi','ekor','hidup','jumlah']},{inp:B,w:['bobot','berat','gram']},
      {inp:v[0],w:['pakan']},{inp:v[1],w:['benih','bibit']}].concat(v.slice(2).map(i => ({inp:i,w:['lain','operasional','listrik','tenaga','obat']}))));
    if(H.value && P.value && B.value && (/hitung|cek|untung|laba|rugi|hasil/.test(t) || v.some(i => i.value))){ hitungCuan(); say($('res-cuan').innerText); return; }
    const kurang = [[H,'harga jual'],[P,'populasi'],[B,'bobot panen']].filter(x => !x[0].value).map(x => x[1]);
    say(kurang.length ? 'Tercatat. Sebutkan: ' + kurang.join(', ') + '.' : 'Tercatat. Sebutkan biaya pakan atau benih, lalu ucapkan hitung.');
  }
  function bahanCocok(t){ return DB_BAHAN.filter(b => b.p > 0 && N(b.n.replace(/\(.*\)/,'')).split(' ').filter(w => w.length > 2).every(w => t.includes(w))); }
  function runPakan(raw, t){
    if(/^(tambah|buka)( baris| kolom)?( bahan| bahan baku)$/.test(t)){ tambahBarisBahan(); say('Baris bahan ditambahkan. Sebutkan nama bahannya.'); return; }
    const tambah = [];
    bahanCocok(t).forEach(b => {
      const sels = [...document.querySelectorAll('#bahan-container select')];
      if(sels.some(se => se.options[se.selectedIndex].text.startsWith(b.n))) return;
      let se = sels.find(x => x.value === '0');
      if(!se){ tambahBarisBahan(); const a = document.querySelectorAll('#bahan-container select'); se = a[a.length - 1]; }
      se.selectedIndex = [...se.options].findIndex(o => o.text.startsWith(b.n)); tambah.push(b.n);
    });
    if(/\d/.test(raw)) fillByWords(raw, [{inp:$('fp-target'),w:['protein','target']},{inp:$('fp-total-kg'),w:['total','produksi','kilo','kg','campuran']}]);
    if(/hitung|racik|formulasi|proses/.test(t)){
      const pil = [...document.querySelectorAll('#bahan-container select')].map(se => parseFloat(se.value)).filter(x => x > 0);
      if(!$('fp-target').value || !$('fp-total-kg').value) return say('Sebutkan target protein dan total produksi dulu.');
      if(!pil.some(x => x < 20) || !pil.some(x => x >= 20)) return say('Butuh minimal satu bahan energi dan satu bahan protein.');
      prosesPakan();
      return say([...document.querySelectorAll('#res-pakan-mandiri .rline .t')].map(e => e.innerText.replace(/\s+/g,' ')).join('. ') || 'Selesai.');
    }
    say((tambah.length ? 'Ditambahkan: ' + tambah.join(', ') + '. ' : '') + 'Sebutkan bahan, target protein, dan total produksi, lalu ucapkan hitung.');
  }
  function eduItems(){
    const out = [];
    document.querySelectorAll('#sec-edukasi details.ac').forEach(d => {
      const sec = N(d.querySelector('summary').textContent);
      out.push({d, it:null, title:sec, txt:[...d.querySelectorAll('.it b')].map(b => b.textContent).join(', ')});
      d.querySelectorAll('.it').forEach(it => out.push({d, it, title:N(it.querySelector('b').textContent) + ' ' + sec, txt:it.querySelector('p').textContent}));
    });
    return out;
  }
  function eduFind(t){
    const ws = t.split(' ').filter(w => w.length > 3 && !/^(buka|bacakan|tampilkan|materi|tentang|edukasi)$/.test(w));
    let best = null, bs = 0;
    eduItems().forEach(x => {
      const kt = x.title.split(' ');
      const sc = ws.filter(w => x.title.includes(w) || (w.length > 5 && kt.some(k => lev(k, w) <= 1))).length;
      if(sc > bs || (sc === bs && sc > 0 && x.it && !best.it)){ bs = sc; best = x; }
    });
    return best ? {x:best, score:bs} : null;
  }
  function runEdu(t){
    const f = eduFind(t);
    if(!f){ say('Materi belum ditemukan. Sebut judulnya, misalnya kultur daphnia.'); return; }
    document.querySelectorAll('#sec-edukasi details').forEach(d => { d.open = (d === f.x.d); });
    (f.x.it || f.x.d).scrollIntoView({behavior:'smooth', block:'start'});
    say(f.x.it ? f.x.it.querySelector('b').textContent + '. ' + f.x.txt : 'Berisi: ' + f.x.txt);
  }
  /* Kamera Iwak Lens tanpa sentuhan */
  let camStream = null;
  function lensClose(){ if(camStream) camStream.getTracks().forEach(x => x.stop()); camStream = null; const v = $('astas-cam'); if(v) v.style.display = 'none'; }
  async function lensOpen(){
    if(!(navigator.mediaDevices && navigator.mediaDevices.getUserMedia)){ openLensChooser(); return; }
    try{ camStream = await navigator.mediaDevices.getUserMedia({video:{facingMode:'environment'}}); }catch(e){ say('Kamera belum diizinkan. Buka Iwak Lens lewat tombol.'); return; }
    let v = $('astas-cam');
    if(!v){ v = document.createElement('video'); v.id = 'astas-cam'; v.autoplay = true; v.playsInline = true; v.muted = true;
      v.style.cssText = 'position:fixed;inset:0;width:100%;height:100%;object-fit:cover;z-index:94;background:#000'; v.onclick = lensShot; document.body.appendChild(v); }
    v.srcObject = camStream; v.style.display = 'block'; say('Kamera siap. Ucapkan ambil foto.');
  }
  function lensShot(){
    const v = $('astas-cam'); if(!v || !camStream || !v.videoWidth) return false;
    const c = document.createElement('canvas'), sc = Math.min(1, 1000 / v.videoWidth);
    c.width = v.videoWidth * sc; c.height = v.videoHeight * sc; c.getContext('2d').drawImage(v, 0, 0, c.width, c.height);
    const d = c.toDataURL('image/jpeg', .75); lensClose();
    $('modal-content').innerHTML = '<div style="text-align:center;padding:20px 0"><div class="spin"></div><b style="color:#312e81">Iwak Lens sedang menganalisa...</b></div>';
    $('result-modal').classList.remove('hidden');
    google.script.run.withSuccessHandler(r => { $('modal-content').innerHTML = formatAiText(r.message); lastAiText = r.message; say(r.message); })
      .withFailureHandler(e => { $('modal-content').innerHTML = '<p style="color:#dc2626;font-weight:800">⚠️ ' + escapeHtml(e.message || String(e)) + '</p>'; })
      .processIwakAI(d, 'foto_lks.jpg');
    return true;
  }

  /* ===== TAB CATAT (ASTAS pencatatan, dimuat dari catat.html di halaman yang sama) ===== */
  const CATAT_START = /^(catat|catatan|daftarkan|sampling kolam|mulai batch|pindahkan benih|ingatkan|buat pengingat|laba rugi|kondisi kolam|performa kolam|bagaimana (batch|kondisi)|cek peringatan|kegiatan saya|(buka |tampilkan )?(dashboard|siklus|hitung ikan))/;
  (function(){
    const nav = document.getElementById('nav'), wrap = document.querySelector('#main .wrap');
    if(!nav || !wrap || document.getElementById('sec-catat')) return;
    nav.insertAdjacentHTML('beforeend', '<button data-s="catat" onclick="go(\'catat\')"><span class="ic">📝</span>Catat</button>');
    wrap.insertAdjacentHTML('beforeend', '<section class="sec" id="sec-catat"><iframe id="astas-catat" title="ASTAS Catat" allow="microphone; camera" style="width:100%;border:0;border-radius:16px;background:#eef2f8;height:calc(100dvh - var(--hh) - var(--navh) - var(--sab) - 40px)"></iframe></section>');
    const baseGo = window.go;
    window.go = function(sec){ baseGo(sec); if(sec === 'catat') catatLoad(); if(window.__fabApply) window.__fabApply(sec); };
  })();
  function catatLoad(cb){
    const f = $('astas-catat'); if(!f) return;
    if(f.dataset.ready){ if(cb) cb(f); return; }
    if(cb) f._cb = (f._cb || []).concat(cb);
    if(!f.dataset.loading){
      f.dataset.loading = '1';
      f.onload = () => { f.dataset.ready = '1'; if(window.__temaFrame) setTimeout(window.__temaFrame, 300); setTimeout(() => { (f._cb || []).forEach(c => c(f)); f._cb = []; }, 500); };
      f.src = 'catat.html';
    }
  }
  function catatSend(raw, t){
    go('catat');
    status('Dikirim ke ASTAS Catat: ' + raw);
    catatLoad(f => { try{ f.contentWindow.astasVoice(raw); }catch(e){ status('Halaman Catat belum siap. Coba lagi.'); } });
  }

  /* ===== SIMPAN HASIL HITUNG SFF KE CATATAN ASTAS ===== */
  function catatMsg(k){
    const v = [...document.querySelectorAll('#calc-inputs input')].map(i => window.numId(i.value));
    const id = (typeof currentType !== 'undefined') ? currentType : '', f = n => Math.round(n * 100) / 100;
    if(id === 'abw' && v[1]) return 'Sampling ' + k + ' bobot rata-rata ' + f(v[0] / v[1]) + ' gram';
    if(id === 'adg' || id === 'sgr') return 'Sampling ' + k + ' bobot rata-rata ' + v[0] + ' gram';
    if(id === 'pakan-h') return 'Catat pakan ' + k + ' sebanyak ' + f(v[0] * v[1] / 100) + ' kilogram';
    if(id === 'air') return 'Catat kualitas air ' + k + ': suhu ' + v[0] + ' derajat Celsius, pH ' + v[1] + ', oksigen terlarut ' + v[2] + ' mg/L';
    return '';
  }
  function cuanMsg(k){
    const nn = x => { const y = window.numId(x); return isFinite(y) ? y : 0; }, H = nn($('c-harga').value), P = nn($('c-populasi').value), B = nn($('c-bobot').value), kg = P * B / 1000;
    const v = [...document.querySelectorAll('.c-val')].map(i => nn(i.value) || 0), out = [];
    if(P && B) out.push('Panen ' + k + ' ' + P + ' ekor total ' + (Math.round(kg * 100) / 100) + ' kilogram');
    if(H && kg) out.push('pendapatan ' + Math.round(kg * H) + ' rupiah dari penjualan panen ' + k);
    if(v[0]) out.push('biaya variabel ' + Math.round(v[0]) + ' rupiah untuk pakan ' + k);
    if(v[1]) out.push('biaya variabel ' + Math.round(v[1]) + ' rupiah untuk benih ' + k);
    v.slice(2).forEach(x => { if(x) out.push('biaya variabel ' + Math.round(x) + ' rupiah operasional ' + k); });
    return out.length ? 'Catat sekaligus: ' + out.join('; ') : '';
  }
  function kirimCatatan(k){
    try{ localStorage.setItem('sff_kolam', k); }catch(e){}
    const msg = $('sec-cuan').classList.contains('on') ? cuanMsg(k) : catatMsg(k);
    if(!msg){ status('Hasil ini dihitung otomatis oleh ASTAS dari catatan kolam, jadi yang disimpan adalah data mentahnya (pakan, kematian, sampling, panen).'); return; }
    catatSend(msg, N(msg));
  }
  function tampilPilihKolam(list, k0, fin){
    const m = document.createElement('div'); m.className = 'modal'; m.style.zIndex = '310';
    const tutup = v => { if(m.parentNode) m.parentNode.removeChild(m); fin(v); };
    m.onclick = e => { if(e.target === m) tutup(null); };
    const bt = 'display:flex;justify-content:space-between;align-items:center;width:100%;text-align:left;border:1px solid #e3dfd3;background:#fff;color:#12201f;border-radius:12px;padding:12px 14px;margin-bottom:8px;font:inherit;font-weight:700;font-size:14.5px;cursor:pointer';
    m.innerHTML = '<div class="mbox" style="max-width:420px"><div class="mh"><span>SIMPAN KE KOLAM MANA?</span><button class="ibtn" type="button" aria-label="Tutup">\u2715</button></div><div class="mc" style="background:#fff"></div></div>';
    const body = m.querySelector('.mc'); m.querySelector('.ibtn').onclick = () => tutup(null);
    const info = document.createElement('div'); info.style.cssText = 'font-size:12.5px;color:#5c6b69;margin-bottom:10px'; info.textContent = 'Pilih kolam yang sudah terdaftar agar catatan tidak tercecer dengan nama berbeda.'; body.appendChild(info);
    list.forEach(p => {
      const b = document.createElement('button'); b.type = 'button'; b.style.cssText = bt + (p.nama === k0 ? ';border-color:#0f766e;box-shadow:0 0 0 2px rgba(15,118,110,.25)' : '');
      const a = document.createElement('span'); a.textContent = p.nama; const c = document.createElement('small'); c.style.cssText = 'color:#5c6b69;font-weight:500'; c.textContent = p.spesies || '';
      b.appendChild(a); b.appendChild(c); b.onclick = () => tutup(p.nama); body.appendChild(b);
    });
    const lain = document.createElement('button'); lain.type = 'button'; lain.style.cssText = bt + ';background:#f4f2ec;font-weight:600'; lain.textContent = 'Kolam lain (ketik nama)'; lain.onclick = () => tutup(undefined); body.appendChild(lain);
    document.body.appendChild(m);
  }
  function pilihKolam(k0, done){
    let selesai = false, tm = null;
    const fin = v => { if(selesai) return; selesai = true; clearTimeout(tm); done(v); };
    tm = setTimeout(() => fin(undefined), 7000); // bila daftar kolam tidak tersedia, pakai kotak isian biasa
    catatLoad(f => {
      try{
        f.contentWindow.__run('daftarKolamSaya').then(r => {
          if(selesai) return;
          if(!r || !r.ok || !r.kolam || !r.kolam.length){ fin(undefined); return; }
          clearTimeout(tm); tampilPilihKolam(r.kolam, k0, fin);
        }).catch(() => fin(undefined));
      }catch(e){ fin(undefined); }
    });
  }
  function saveToCatat(hint, byVoice){
    let k = (hint || '').trim();
    if(!k){ try{ k = localStorage.getItem('sff_kolam') || ''; }catch(e){} }
    if(!k && byVoice){ say('Sebutkan nama kolamnya, misalnya: simpan ke catatan kolam 1.'); return; }
    if(!hint && !byVoice){
      pilihKolam(k, v => {
        if(v === null) return;
        if(v === undefined) v = (prompt('Nama kolam untuk catatan (mis. kolam 1):', k) || '').trim();
        if(v) kirimCatatan(v);
      });
      return;
    }
    if(!k) return;
    kirimCatatan(k);
  }
  (function(){
    const bc = window.calculateNow, bh = window.hitungCuan, SAVABLE = ['abw','adg','sgr','pakan-h','air'];
    const mkBtn = box => {
      if(box.querySelector('.astas-save')) return;
      const b = document.createElement('button'); b.type = 'button'; b.className = 'btn sm astas-save'; b.textContent = '💾 Simpan ke catatan ASTAS';
      b.onclick = () => saveToCatat('', false); box.appendChild(b);
    };
    if(bc) window.calculateNow = function(){ bc.apply(this, arguments); const box = $('calc-res'); if(box && !box.classList.contains('hidden') && !box.getAttribute('data-err') && SAVABLE.indexOf(currentType) >= 0) mkBtn(box); };
    if(bh) window.hitungCuan = function(){ bh.apply(this, arguments); const box = $('res-cuan'); if(box && !box.classList.contains('hidden') && !box.getAttribute('data-err')) mkBtn(box); };
  })();

  /* ===== PANDUAN PERINTAH SUARA + NAMA APLIKASI ===== */
  const HELP = [
    ['Pindah menu', ['buka hitung','buka penyakit lele bintik putih','buka pakan','buka cuan','buka edukasi','buka catat']],
    ['Kalkulator', ['buka ABW','buka hatching rate','buka fekunditas','buka FCR','pakan lima puluh panen empat puluh','rumus nomor enam','hitung','kembali']],
    ['Pakan mandiri', ['tambah tepung ikan lokal dan bungkil kedelai','target protein tiga puluh total seratus kilo hitung']],
    ['Cuan', ['harga dua puluh lima ribu populasi lima ribu bobot seratus lima puluh gram','biaya pakan tiga juta hitung']],
    ['Edukasi', ['buka kultur daphnia','buka hama dan penyakit larva']],
    ['Iwak AI dan Iwak Lens', ['buka Iwak AI','tanya cara memijahkan lele','buka Iwak Lens','ambil foto','dari galeri','bacakan jawaban']],
    ['Catat dengan ASTAS', ['catat pakan kolam 1 sebanyak 2 kilogram','daftarkan kolam 1 lele 2000 ekor bobot awal 5 gram','kondisi kolam saya','buka dashboard','laba rugi saya','ya','tidak']],
    ['Penyakit', ['buka penyakit lele bintik putih','tanya Iwak AI lebih detail']],
    ['Simpan hasil hitung', ['simpan','simpan ke catatan kolam 1']],
    ['Cuan dan Pakan', ['tambah biaya','tambah bahan']],
    ['Catat', ['tambah kolam','dashboard 30 hari']],
    ['Pengaturan', ['buka pengaturan','tema samudra','huruf besar','sembunyikan tombol pintas']],
    ['Masukan', ['kirim masukan']]
  ];
  window.astasHelp = function(open){
    let m = document.getElementById('astas-help');
    if(!m){
      m = document.createElement('div'); m.className = 'modal hidden'; m.id = 'astas-help';
      m.onclick = ev => { if(ev.target === m) astasHelp(false); };
      m.innerHTML = '<div class="mbox" style="max-width:560px"><div class="mh"><span>🎙️ PERINTAH SUARA ASTAS</span><button class="ibtn" aria-label="Tutup" onclick="astasHelp(false)">✕</button></div><div class="mc" id="astas-help-body"></div><div class="mf"><button style="background:#4f46e5" onclick="astasHelp(false)">TUTUP</button></div></div>';
      document.body.appendChild(m);
      const body = document.getElementById('astas-help-body');
      const tip = document.createElement('p'); tip.style.cssText = 'margin:0 0 10px;font-size:13px;color:#475569';
      tip.textContent = 'Ketuk salah satu contoh untuk mencobanya. Tombol ASTAS merah berarti standby mendengarkan; ketuk untuk mematikan di tempat bising. Awali kalimat dengan "ASTAS" agar lebih pasti.';
      body.appendChild(tip);
      HELP.forEach(g => {
        const h = document.createElement('div'); h.style.cssText = 'font-weight:800;color:#312e81;margin:12px 0 6px;font-size:13px'; h.textContent = g[0]; body.appendChild(h);
        const w = document.createElement('div'); w.style.cssText = 'display:flex;flex-wrap:wrap;gap:6px';
        g[1].forEach(x => { const b = document.createElement('button'); b.type = 'button'; b.textContent = x;
          b.style.cssText = 'border:1px solid #c7d2fe;background:#eef2ff;color:#312e81;border-radius:999px;padding:6px 12px;font-size:12.5px;font-weight:600;text-align:left';
          b.onclick = () => { astasHelp(false); astasRun(x); }; w.appendChild(b); });
        body.appendChild(w);
      });
    }
    m.classList.toggle('hidden', !open);
  };
  (function(){
    document.title = 'Smart Fish Farmer with ASTAS';
    const h1 = document.querySelector('.brand h1');
    if(h1) h1.innerHTML = 'SMART FISH FARMER<span class="sub">with ASTAS</span>';
    const hb = document.querySelector('.top .ibtn');
    if(hb && !document.getElementById('astas-helpbtn')){
      const b = document.createElement('button'); b.className = 'ibtn'; b.id = 'astas-helpbtn'; b.title = 'Perintah suara'; b.setAttribute('aria-label', 'Perintah suara'); b.textContent = '🎙️'; b.onclick = () => astasHelp(true);
      const w = document.createElement('div'); w.style.cssText = 'display:flex;gap:8px';
      hb.parentNode.insertBefore(w, hb); w.appendChild(b); w.appendChild(hb);
    }
  })();

  const NAV = /^(buka|bukakan|pindah|pindahkan|ganti|ke|kembali|menu|tab|rumus|kalkulator|halaman|tampilkan|pergi|beranda)\b/;

  window.astasRun = function(raw){
    raw = (raw || '').trim(); if(!raw) return;
    raw = angka(raw);
    const woke = /^(hai |hei |hey |halo |oke )?(astas|asta)\b/i.test(raw);
    raw = raw.replace(/^(hai |hei |hey |halo |oke )?(astas|asta)\b[\s,.:]*/i, '');
    if(!raw){ say('Ya, saya mendengarkan.'); return; }
    $('astas-in').value = raw;
    const t = fixT(N(raw));
    if(/^(berhenti|stop|diam|cukup|hentikan)( suara| bicara)?$/.test(t)){ window.astasStop(); return; }
    const fbm = document.getElementById('astas-fb');
    if(fbm && !fbm.classList.contains('hidden')){
      if(/^(kirim|kirim masukan|simpan)$/.test(t)) astasFbSend();
      else if(/^(batal|tutup)/.test(t)){ astasFb(false); say('Masukan dibatalkan.'); }
      else { const ta = document.getElementById('fb-t'); ta.value = (ta.value + ' ' + raw).trim(); status('Ditambahkan ke masukan. Ucapkan "kirim" untuk mengirim, atau "batal".'); }
      return;
    }
    if(/^(kirim masukan|masukan|saran|laporkan masalah)$/.test(t)){ astasFb(true); say('Silakan sebutkan masukanmu, lalu katakan kirim.'); return; }
    const mtema = t.match(/^(?:ganti |pakai |ubah |pilih )?tema (laut|samudra|daun|senja|kontras)/);
    if(mtema){ window.astasTema(mtema[1]); say('Tema ' + mtema[1] + ' dipakai.'); return; }
    if(/^(buka )?(pengaturan|setelan)$/.test(t)){ window.astasSet(true); status('Pengaturan dibuka.'); return; }
    if(/^huruf (besar|normal|biasa|kecil)$/.test(t)){ window.astasBesar(/besar/.test(t)); say(/besar/.test(t) ? 'Huruf besar dipakai.' : 'Huruf normal dipakai.'); return; }
    if(/^(sembunyikan|tutup|matikan|tampilkan|munculkan|nyalakan) tombol( pintas)?$/.test(t)){ window.astasFab(/^(tampilkan|munculkan|nyalakan)/.test(t)); status('Tombol pintas diatur.'); return; }
    if(/^(tambah|daftar|daftarkan|buka|buat)( form| formulir)? kolam( baru)?$/.test(t)){
      go('catat'); status('Membuka formulir kolam...');
      catatLoad(f => { try{ f.contentWindow.formKolam(''); }catch(e){ status('Formulir kolam belum siap. Coba lagi.'); } });
      return;
    }
    if(/^(tentang|info aplikasi)/.test(t)){ astasAbout(true); say('Ini informasi tentang aplikasi.'); return; }
    if(/^(bantuan|panduan suara|perintah suara|cara pakai|apa yang bisa|apa saja yang bisa)/.test(t)){ astasHelp(true); say('Ini daftar perintah suara. Ketuk salah satu contoh untuk mencobanya.'); return; }
    if(camStream && /ambil|jepret|foto|potret|capture/.test(t)){ lensShot(); return; }
    if(camStream && /batal|tutup|kembali/.test(t)){ lensClose(); say('Kamera ditutup.'); return; }
    if(/galeri|upload|unggah/.test(t)){
      openLensChooser();
      const g = document.querySelector('#lens-choice-modal .opt.g'); if(g){ g.style.outline = '4px solid #fbbf24'; setTimeout(() => { g.style.outline = ''; }, 8000); }
      say('Iwak Lens dibuka. Ketuk Upload dari Galeri di layar.'); return;
    }
    if(/ambil foto|kamera|jepret|potret/.test(t)){ try{ closeLensChooser(); }catch(e){} lensOpen(); return; }
    if(/iwak lens|\blens\b|foto|gambar/.test(t)){ openLensChooser(); say('Iwak Lens dibuka. Ucapkan ambil foto untuk kamera, atau ketuk Upload dari Galeri.'); return; }
    if(/dengar|bacakan|baca jawaban/.test(t)){ bacakanJawaban(); return; }
    if(/^(tutup|keluar)/.test(t)){ astasAbout(false); astasHelp(false); lensClose(); tutupModal(); toggleChat(false); astasClose(); return; }
    /* Tab Penyakit: "tanya Iwak AI lebih detail" memakai hasil diagnosa yang sedang tampil, lalu jawabannya dibacakan */
    if($('sec-penyakit').classList.contains('on') && (/\b(detail|rinci|selengkapnya|lengkap|lanjut)\b/.test(t) || /^(tanya|tanyakan)( ke)?( iwak ai)?$/.test(t))){
      const dBox = document.getElementById('res-diagnosa'), tombol = dBox && !dBox.classList.contains('hidden') ? dBox.querySelector('button') : null;
      if(!tombol){ say('Lakukan diagnosa dulu. Sebutkan jenis ikan dan gejalanya.'); return; }
      const sebelum = lastAiText; tombol.click(); status('Menanyakan detail penanganan ke Iwak AI...');
      const iv = setInterval(() => { if(lastAiText !== sebelum){ clearInterval(iv); window.speak(stripForSpeech(lastAiText)); } }, 800);
      setTimeout(() => clearInterval(iv), 90000);
      return;
    }
    if(/^(buka |bukakan |tampilkan )?(iwak ai|chat)$/.test(t)){ toggleChat(true); say('Iwak AI dibuka. Silakan sebutkan pertanyaanmu.'); return; }
    if(document.body.classList.contains('chat-open') && !NAV.test(t) && !/^(tanya|tanyakan)/.test(t)){ quickAsk(raw); return; }
    const tanya = t.match(/^(?:tanya|tanyakan)(?: iwak ai| ke iwak ai)?\s+(.+)/);
    if(tanya){ astasClose(); quickAsk(raw.replace(/^\S+\s*(iwak ai\s*)?/i,'')); return; }

    if(/^(simpan|catat|masukkan)( hasil| ini| itu)?( ke| dalam)? (catatan|astas)/.test(t)){ const mk = t.match(/kolam\s+(\S+(?:\s+\S+)?)/); saveToCatat(mk ? 'kolam ' + mk[1] : '', true); return; }
    const tombolSimpan = [...document.querySelectorAll('.astas-save')].some(b => b.offsetParent !== null);
    if(tombolSimpan && /^(simpan|masukkan|rekam)( hasil| hasilnya| ini| itu| data)?( ke| dalam)?( catatan| astas| catat)?( kolam\s+\S+( \S+)?)?$/.test(t)){
      const mk2 = t.match(/kolam\s+(\S+(?:\s+\S+)?)/); saveToCatat(mk2 ? 'kolam ' + mk2[1] : '', true); return;
    }
    const inCatat = $('sec-catat') && $('sec-catat').classList.contains('on') && !NAV.test(t);
    if(CATAT_START.test(t) || /^(buka |bukakan )?(catat|pencatatan)$/.test(t)){ catatSend(raw, t); return; }
    if(inCatat){
      if(woke || t.split(' ').length >= 3 || /^(ya|iya|tidak|batal|jangan|simpan|oke|setuju|lanjut)\b/.test(t)) catatSend(raw, t);
      else status('Diabaikan (terlalu pendek): "' + raw + '". Awali dengan "ASTAS" bila itu perintah.');
      return;
    }
    const calX = CAL.find(c => c[1].test(t));
    if(calcOpen() && /^(kembali|daftar)/.test(t)){ closeCalc(); say('Kembali ke daftar rumus.'); return; }

    /* FOKUS: selama rumus terbuka, semua ucapan dianggap isian rumus itu, kecuali ada kata perintah pindah */
    const kolomKata = calcOpen() ? [...document.querySelectorAll('#calc-inputs label')].reduce((a, l) => a.concat(N(l.textContent).split(' ')), []).filter(w => w.length >= 3) : [];
    const sebutKolom = kolomKata.some(w => t.includes(w));
    const pindah = NAV.test(t) || (calX && calX[0] !== currentType && !sebutKolom);
    if(calcOpen() && !pindah){
      if(/^(hitung|proses|hasil)\b/.test(t) && !/\d/.test(raw)){ calculateNow(); say($('calc-res').textContent); return; }
      fillCalc(raw); return;
    }
    /* FOKUS: tab penyakit terbuka */
    if($('sec-penyakit').classList.contains('on') && !pindah && !calX){ runDisease(t, raw); return; }
    if(!pindah){
      if($('sec-pakan').classList.contains('on')){ runPakan(raw, t); return; }
      if($('sec-cuan').classList.contains('on')){ runCuan(raw, t); return; }
      if($('sec-edukasi').classList.contains('on')){ runEdu(t); return; }
    }
    if(!calX && bahanCocok(t).length){ go('pakan'); runPakan(raw, t); return; }
    const ef = eduFind(t);
    if(!calX && ef && ef.score >= 2 && NAV.test(t)){ go('edukasi'); runEdu(t); return; }

    if(/penyakit|diagnosa|diagnosis|gejala|sakit/.test(t) || (IKAN.some(x => x[1].test(t)) && /bintik|luka|kumis|insang|mata|sirip|perut|badan|sisik|kutu|jamur/.test(t) && !calX)){ runDisease(t, raw); return; }

    const nm = t.match(/\bnomor (\d+)/);
    if(nm){
      const grp = /benih/.test(t) ? 'benih' : (/besar|pembesaran/.test(t) ? 'besar' : (grupAktif === 'all' ? 'besar' : grupAktif));
      const c = CALCS.filter(x => x.g === grp)[parseInt(nm[1],10) - 1];
      if(c){ runCalc(c.id, raw.replace(/nomor \d+/i,'')); return; }
    }
    if(calX){ runCalc(calX[0], raw); return; }

    const tab = TAB.find(x => x[1].test(t));
    if(tab){ go(tab[0]); say('Membuka ' + tab[0] + '.'); return; }

    const fz = (NAV.test(t) || t.split(' ').length <= 5) ? fuzzyCalc(t) : null;
    if(fz){ runCalc(fz, raw); return; }

    if(NAV.test(t)) say('Belum paham. Coba sebut nama rumusnya, atau "rumus nomor" dan angkanya.');
    else status('Perintah belum dikenali: "' + raw + '"');
  };

  const MIC_URL = 'https://kokutokokuyo-rgb.github.io/astas-mic/cmd.html';
  const MIC_ORIGIN = 'https://kokutokokuyo-rgb.github.io';
  let micWin = null;
  window.astasListen = function(){
    if(shell){ status('Mode HP: mikrofon ada di bar bawah layar.'); return; }
    if(MOBILE){
      startPoll(getCode());
      status('Mode HP. Buka halaman mic (hp.html) di jendela terpisah dan masukkan kode: ' + getCode().toUpperCase() + '. Atau ketuk kolom di bawah, lalu tekan ikon mikrofon di keyboard.');
      return;
    }
    try{ window.speechSynthesis.cancel(); }catch(e){}
    if(micWin && !micWin.closed){ micWin.focus(); status('Jendela mic sudah terbuka. Tekan tombol bicara di sana.'); return; }
    micWin = window.open(MIC_URL, 'astasmic', 'width=420,height=560');
    status(micWin ? '🎙️ Jendela mic dibuka. Izinkan mikrofon, lalu tekan BICARA di sana.' : 'Pop-up diblokir browser. Izinkan pop-up untuk situs ini, atau ketik perintah di bawah.');
  };
  window.astasOpen = function(){ $('astas-box').classList.remove('hidden'); astasListen(); };
  window.astasClose = function(){ if(!shell) stopPoll(); $('astas-box').classList.add('hidden'); $('astas-fab').classList.remove('on'); };

  /* MODE HP / PAIRING: perintah dari halaman hp.html diterima lewat server (polling) */
  const MOBILE = /Android|iPhone|iPad/i.test(navigator.userAgent);
  let pollT = null, busy = false, code = '';
  function getCode(){
    try{ code = localStorage.getItem('astas_code') || ''; }catch(e){}
    if(!/^[a-z0-9]{6}$/.test(code)){ code = Math.random().toString(36).slice(2,8); try{ localStorage.setItem('astas_code', code); }catch(e){} }
    return code;
  }
  function startPoll(sid){
    stopPoll();
    pollT = setInterval(() => {
      if(busy) return; busy = true;
      google.script.run.withSuccessHandler(a => { busy = false; (a || []).forEach(c => astasRun(c)); })
        .withFailureHandler(() => { busy = false; }).astasPoll(sid);
    }, 2000);
  }
  function stopPoll(){ if(pollT){ clearInterval(pollT); pollT = null; } }
  try{ google.script.url.getLocation(loc => {
    const sid = loc.parameter && loc.parameter.sid; if(!sid) return;
    shell = true; $('astas-fab').classList.add('hidden'); startPoll(sid);
  }); }catch(e){}


  /* MODE NATIVE: halaman ini dibuka langsung (bukan iframe), mic langsung di sini */
  if(NATIVE){
    let on = false, paused = false, recN = null;
    $('astas-box').classList.add('native');
    const ui = () => $('astas-fab').classList.toggle('on', on && !paused);
    const startN = () => {
      if(!on || paused) return;
      try{ recN && recN.abort(); }catch(e){}
      recN = new SRN(); recN.lang = 'id-ID'; recN.continuous = true; recN.interimResults = false;
      recN.onresult = e => { for(let i = e.resultIndex; i < e.results.length; i++) if(e.results[i].isFinal) astasRun(e.results[i][0].transcript); };
      recN.onerror = e => { if(e.error === 'not-allowed' || e.error === 'service-not-allowed'){ on = false; ui(); status('Mikrofon belum diizinkan. Izinkan mikrofon untuk situs ini di Chrome.'); } };
      recN.onend = () => { if(on && !paused) setTimeout(startN, 300); };
      try{ recN.start(); }catch(e){}
    };
    window.__astasPause = p => { paused = p; if(p){ try{ recN && recN.abort(); }catch(e){} } else if(on) setTimeout(startN, 500); ui(); };
    window.__astasIsOn = () => on;
    window.astasOpen = window.astasListen = function(){
      on = !on; paused = false; ui();
      if(on){ startN(); status('🎙️ ASTAS standby aktif. Ucapkan perintah.'); try{ navigator.wakeLock && navigator.wakeLock.request('screen'); }catch(e){} }
      else { try{ recN && recN.abort(); }catch(e){} status('ASTAS standby dimatikan.'); }
    };
    window.addEventListener('load', () => setTimeout(() => { if(!on) astasOpen(); }, 800));
  }

  /* Jalur untuk jendela mic eksternal (mis. mic.html): window.opener.postMessage({type:'astas',text:'...'},'*') */
  window.addEventListener('message', e => {
    if(e.origin === MIC_ORIGIN && e.data && e.data.type === 'astas' && e.data.text){ $('astas-box').classList.remove('hidden'); astasRun(String(e.data.text)); }
  });
})();

/* ===== TEMA 2026: tema.css + ikon SVG (menggantikan emoji) ===== */
(function(){
  var lk = document.createElement('link'); lk.rel = 'stylesheet'; lk.href = 'tema.css'; document.head.appendChild(lk);
  var P = {
    home:'<path d="M3 11l9-8 9 8"/><path d="M5 10v10h14V10"/><path d="M10 20v-6h4v6"/>',
    calc:'<path d="M5 20V11M12 20V4M19 20v-6"/><path d="M3 20h18"/>',
    steth:'<path d="M6 3v6a4 4 0 0 0 8 0V3"/><path d="M10 13v1a5 5 0 0 0 10 0v-2"/><circle cx="20" cy="10" r="2"/>',
    bowl:'<path d="M4 11h16a8 8 0 0 1-16 0z"/><path d="M8 7c0-2 2-2 2-4M13 7c0-2 2-2 2-4"/>',
    coin:'<circle cx="12" cy="12" r="9"/><path d="M14.5 9.2a3 3 0 0 0-5 1.6c0 3 5 1.5 5 4.4a3 3 0 0 1-5 1.6M12 6.5v1.8M12 15.7v1.8"/>',
    book:'<path d="M3 5h6a3 3 0 0 1 3 3v12a2 2 0 0 0-2-2H3z"/><path d="M21 5h-6a3 3 0 0 0-3 3v12a2 2 0 0 1 2-2h7z"/>',
    note:'<path d="M4 20h4L19 9l-4-4L4 16z"/><path d="M13 7l4 4"/>',
    mic:'<rect x="9" y="3" width="6" height="11" rx="3"/><path d="M5 11a7 7 0 0 0 14 0M12 18v3"/>',
    spk:'<path d="M4 9v6h4l5 4V5L8 9z"/><path d="M16 9a4 4 0 0 1 0 6M18.5 6.5a8 8 0 0 1 0 11"/>',
    cam:'<path d="M4 8h3l2-3h6l2 3h3v11H4z"/><circle cx="12" cy="13" r="3.5"/>',
    fish:'<path d="M2 12c3-4 7-6 11-5 2 .6 4 2 5 5-1 3-3 4.5-5 5-4 1-8-1-11-5z"/><path d="M18 12l4-4v8z"/><circle cx="8" cy="11" r=".8"/>',
    egg:'<path d="M12 3c3.5 0 6 6 6 10a6 6 0 0 1-12 0c0-4 2.5-10 6-10z"/>'
  };
  var svg = function(n){ return '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">' + (P[n] || '') + '</svg>'; };
  var SEC = {home:'home', hitung:'calc', penyakit:'steth', pakan:'bowl', cuan:'coin', edukasi:'book', catat:'note'};
  document.querySelectorAll('#nav button[data-s]').forEach(function(b){ var ic = b.querySelector('.ic'); if(ic && SEC[b.dataset.s]) ic.innerHTML = svg(SEC[b.dataset.s]); });
  document.querySelectorAll('.tile').forEach(function(t){
    var o = t.getAttribute('onclick') || '', n = /besar/.test(o) ? 'calc' : /benih/.test(o) ? 'egg' : /penyakit/.test(o) ? 'steth' : /pakan/.test(o) ? 'bowl' : /cuan/.test(o) ? 'coin' : /edukasi/.test(o) ? 'book' : '';
    var ti = t.querySelector('.ti'); if(ti && n) ti.innerHTML = svg(n);
  });
  document.querySelectorAll('.sec').forEach(function(sec){ var c = sec.querySelector('.sec-h .chip'), n = SEC[(sec.id || '').replace('sec-','')]; if(c && n) c.innerHTML = svg(n); });
  var logo = document.querySelector('.logo'); if(logo) logo.innerHTML = svg('fish');
  var hb = document.getElementById('astas-helpbtn'); if(hb) hb.innerHTML = svg('mic');
  [['.fab.ai','fish'],['.fab.lens','cam'],['#astas-fab','mic']].forEach(function(x){ var f = document.querySelector(x[0]), sp = f && f.querySelector('span'); if(sp){ sp.className = 'ico'; sp.style.fontSize = ''; sp.innerHTML = svg(x[1]); } });
  var li = document.getElementById('listen-icon');
  if(li){ li.style.display = 'none'; li.insertAdjacentHTML('beforebegin', '<span class="ico">' + svg('spk') + '</span>'); }

  /* --- Footer dipindah ke jendela "Tentang"; emoji di banner diganti ikon; warna bilah browser --- */
  P.info = '<circle cx="12" cy="12" r="9"/><path d="M12 11v5M12 8v.5"/>';
  var small = function(n){ return svg(n).replace('<svg ', '<svg style="width:16px;height:16px;vertical-align:-3px;margin-right:6px" '); };
  var h2 = document.querySelector('.hero h2'); if(h2) h2.innerHTML = h2.innerHTML.replace(/\s*(\uD83D\uDC4B|&#128075;)\s*/, '');
  var hb2 = document.querySelectorAll('.hero-btns .btn-w');
  if(hb2[0]) hb2[0].innerHTML = small('fish') + 'Tanya Iwak AI';
  if(hb2[1]) hb2[1].innerHTML = small('cam') + 'Iwak Lens';
  var tc = document.querySelector('meta[name=theme-color]'); if(tc) tc.setAttribute('content', '#0c3b3d');
  var foot = document.querySelector('.foot'); if(foot) foot.style.display = 'none';
  var ab = document.createElement('div'); ab.className = 'modal hidden'; ab.id = 'astas-about';
  var GLOS = '<details style="margin-top:12px;text-align:left"><summary style="cursor:pointer;font-weight:700;color:#312e81;font-size:13px">Arti singkatan</summary><div style="font-size:12px;line-height:1.75;color:#334155;margin-top:6px">' +
    '<b>ABW</b> Average Body Weight (berat rata-rata ikan)<br><b>ADG</b> Average Daily Gain (pertambahan berat per hari)<br><b>BEP</b> Break Even Point (titik impas)<br><b>CGM</b> Corn Gluten Meal (gluten jagung)<br>' +
    '<b>DO</b> Dissolved Oxygen (oksigen terlarut)<br><b>FCR</b> Feed Conversion Ratio (rasio konversi pakan)<br><b>FR</b> Fertilization Rate (tingkat pembuahan telur)<br><b>HPP</b> Harga Pokok Produksi<br>' +
    '<b>HR</b> Hatching Rate (daya tetas telur)<br><b>MBM</b> Meat and Bone Meal (tepung daging dan tulang)<br><b>PK</b> kalium permanganat<br><b>ppm</b> part per million (bagian per sejuta, sama dengan mg/L)<br>' +
    '<b>ppt</b> part per thousand (bagian per seribu, sama dengan g/L)<br><b>R/C</b> Revenue/Cost (pendapatan dibanding biaya)<br><b>ROI</b> Return on Investment (tingkat pengembalian modal)<br>' +
    '<b>SBM</b> Soybean Meal (bungkil kedelai)<br><b>SGR</b> Specific Growth Rate (laju pertumbuhan spesifik)<br><b>SR</b> Survival Rate (tingkat kelangsungan hidup)</div></details>';
  ab.onclick = function(e){ if(e.target === ab) astasAbout(false); };
  ab.innerHTML = '<div class="mbox" style="max-width:420px"><div class="mh"><span>TENTANG APLIKASI</span><button class="ibtn" aria-label="Tutup" onclick="astasAbout(false)">\u2715</button></div>' +
    '<div class="mc" style="text-align:center"><div style="color:#0f5c5c;display:grid;place-items:center">' + svg('fish').replace('<svg ', '<svg style="width:46px;height:46px" ') + '</div>' +
    '<div style="font-family:Bricolage Grotesque,Inter,sans-serif;font-weight:800;font-size:19px;color:#12201f;margin:8px 0 2px">Smart Fish Farmer</div>' +
    '<div style="font-weight:700;color:#0f766e;margin-bottom:12px">with ASTAS</div>' +
    '<div style="font-size:13px;color:#5c6b69;line-height:1.7">Aplikasi hitung, diagnosa, dan pencatatan budidaya ikan air tawar dengan asisten suara.<br><b style="color:#12201f">Developed by ECOSYSTEM FISHERY\u00AE</b><br>Agribisnis Perikanan Air Tawar \u00B7 SMKN 1 Plosoklaten Kediri<br>Versi 3.0.5 \u00B7 \u00A9 2026</div>' +
    GLOS +
    '<div style="margin-top:12px;font-size:12px;color:#5c6b69;line-height:1.6">Suara yang dipakai: <b id="ab-voice" style="color:#12201f"></b><br><button type="button" style="margin-top:6px;border:1px solid #c7d2fe;background:#eef2ff;color:#312e81;border-radius:999px;padding:6px 14px;font-weight:700;font-size:12px" onclick="astasSpeak(\'Halo, saya ASTAS. Ini contoh suara saya.\',{ui:true})">Uji suara</button></div></div>' +
    '<div class="mf"><button style="background:#0f5c5c" onclick="astasAbout(false);openTutorial()">PANDUAN</button><button style="background:#26373a" onclick="astasAbout(false);astasHelp(true)">SUARA</button><button style="background:#9a3412" onclick="astasAbout(false);astasFb(true)">MASUKAN</button></div></div>';
  document.body.appendChild(ab);
  window.astasAbout = function(open){ if(open){ var av = document.getElementById('ab-voice'); if(av) av.textContent = window.astasVoiceName ? astasVoiceName() : 'bawaan perangkat'; } ab.classList.toggle('hidden', !open); };

  /* --- Masukan pengguna, tur pertama kali, pemanasan server --- */
  var cid = function(){ var c = ''; try{ c = localStorage.getItem('sff_cid') || ''; if(!c){ c = Math.random().toString(36).slice(2, 12); localStorage.setItem('sff_cid', c); } }catch(e){ c = 'x'; } return c; };
  var say2 = function(t){ if(window.__astasSay) window.__astasSay(t); };
  var IN = 'width:100%;padding:10px;border:1px solid #d8d3c4;border-radius:10px;font:inherit;margin-bottom:8px;box-sizing:border-box;background:#fff';
  var fb = document.createElement('div'); fb.className = 'modal hidden'; fb.id = 'astas-fb';
  fb.onclick = function(e){ if(e.target === fb) astasFb(false); };
  fb.innerHTML = '<div class="mbox" style="max-width:460px"><div class="mh"><span>KIRIM MASUKAN</span><button class="ibtn" aria-label="Tutup" onclick="astasFb(false)">\u2715</button></div>' +
    '<div class="mc"><p style="margin:0 0 10px;font-size:13px;color:#5c6b69">Ada yang membingungkan, rusak, atau ingin ditambah? Tulis di sini, atau ucapkan lewat ASTAS lalu katakan "kirim".</p>' +
    '<select id="fb-j" style="' + IN + '"><option>Saran</option><option>Masalah</option><option>Pertanyaan</option></select>' +
    '<input id="fb-n" placeholder="Nama (boleh kosong)" style="' + IN + '">' +
    '<textarea id="fb-t" rows="5" placeholder="Tulis masukanmu..." style="' + IN + ';resize:vertical"></textarea><div id="fb-s" style="font-size:13px;font-weight:600;color:#0f5c5c;min-height:18px"></div></div>' +
    '<div class="mf"><button style="background:#64748b" onclick="astasFb(false)">BATAL</button><button id="fb-send" style="background:#0f5c5c" onclick="astasFbSend()">KIRIM</button></div></div>';
  document.body.appendChild(fb);
  window.astasFb = function(open){
    if(open){ try{ var n = document.getElementById('fb-n'); if(!n.value) n.value = localStorage.getItem('astas_nama') || ''; }catch(e){} document.getElementById('fb-s').textContent = ''; }
    fb.classList.toggle('hidden', !open);
  };
  window.astasFbSend = function(){
    var t = document.getElementById('fb-t').value.trim(), st = document.getElementById('fb-s'), bt = document.getElementById('fb-send');
    if(!t){ st.textContent = 'Tulis masukan dulu.'; return; }
    var tab = ((document.querySelector('#nav button.on') || {}).dataset || {}).s || '';
    bt.disabled = true; st.textContent = 'Mengirim...';
    google.script.run.withSuccessHandler(function(r){ st.textContent = r; document.getElementById('fb-t').value = ''; bt.disabled = false; say2('Terima kasih, masukanmu terkirim.'); setTimeout(function(){ astasFb(false); }, 1600); })
      .withFailureHandler(function(e){ st.textContent = e.message || 'Gagal mengirim. Coba lagi.'; bt.disabled = false; })
      .sendFeedback({ nama: document.getElementById('fb-n').value, jenis: document.getElementById('fb-j').value, pesan: t, tab: tab, cid: cid(), ua: navigator.userAgent });
  };

  var TOUR = [
    ['Selamat datang', 'Satu aplikasi untuk menghitung, mendiagnosa penyakit, dan mencatat kolam. Semuanya bisa lewat suara.'],
    ['Bicara dengan ASTAS', 'Tombol ASTAS berwarna merah berarti sedang mendengarkan. Izinkan mikrofon saat diminta. Di tempat bising, ketuk tombolnya untuk mematikan.'],
    ['Coba sekarang', 'Ketuk satu perintah di bawah untuk melihat hasilnya.']
  ];
  var tour = document.createElement('div'); tour.className = 'modal hidden'; tour.id = 'astas-tour'; tour.style.zIndex = 300;
  tour.innerHTML = '<div class="mbox" style="max-width:420px"><div class="mc" style="text-align:center;padding:26px 22px 8px"><div id="tr-i" style="color:#0f5c5c;display:grid;place-items:center"></div>' +
    '<div id="tr-t" style="font-family:Bricolage Grotesque,Inter,sans-serif;font-weight:800;font-size:20px;color:#12201f;margin:10px 0 6px"></div><div id="tr-x" style="font-size:14px;color:#475569;line-height:1.6"></div>' +
    '<div id="tr-c" style="display:flex;flex-wrap:wrap;gap:8px;justify-content:center;margin-top:14px"></div><div id="tr-d" style="margin-top:16px"></div></div>' +
    '<div class="mf"><button id="tr-s" style="background:#64748b">LEWATI</button><button id="tr-n" style="background:#0f5c5c;flex:2">LANJUT</button></div></div>';
  document.body.appendChild(tour);
  window.astasTour = function(i){
    if(i === false){ tour.classList.add('hidden'); try{ localStorage.setItem('sff_tour', '1'); }catch(e){} return; }
    var last = i === TOUR.length - 1, icons = ['fish', 'mic', 'mic'];
    document.getElementById('tr-i').innerHTML = svg(icons[i]).replace('<svg ', '<svg style="width:44px;height:44px" ');
    document.getElementById('tr-t').textContent = TOUR[i][0]; document.getElementById('tr-x').textContent = TOUR[i][1];
    var c = document.getElementById('tr-c'); c.textContent = '';
    if(last){ ['buka hitung', 'buka penyakit lele bintik putih', 'buka edukasi'].forEach(function(x){
      var b = document.createElement('button'); b.type = 'button'; b.textContent = x; b.style.cssText = 'border:1px solid #c7d2fe;background:#eef2ff;color:#312e81;border-radius:999px;padding:7px 13px;font-size:13px;font-weight:600';
      b.onclick = function(){ astasTour(false); astasRun(x); }; c.appendChild(b); }); }
    document.getElementById('tr-d').innerHTML = TOUR.map(function(_, k){ return '<span style="display:inline-block;height:6px;border-radius:3px;margin:0 3px;background:' + (k === i ? '#0f5c5c' : '#d8d3c4') + ';width:' + (k === i ? 20 : 6) + 'px"></span>'; }).join('');
    document.getElementById('tr-n').textContent = last ? 'MULAI' : 'LANJUT';
    document.getElementById('tr-s').style.display = last ? 'none' : '';
    document.getElementById('tr-n').onclick = function(){ if(last) astasTour(false); else astasTour(i + 1); };
    document.getElementById('tr-s').onclick = function(){ astasTour(false); };
    tour.classList.remove('hidden');
  };
  var seenTour = false; try{ seenTour = !!localStorage.getItem('sff_tour'); }catch(e){}
  if(!seenTour){
    try{ localStorage.setItem('sff_tutorial_seen', '1'); }catch(e){}
    var t0 = setInterval(function(){ if(!document.getElementById('app-loading')){ clearInterval(t0); setTimeout(function(){ astasTour(0); }, 500); } }, 400);
  }
  try{ google.script.run.ping(); }catch(e){}

  /* --- Perapian layar HP + tombol on/off untuk 4 tombol pintas --- */
  var st2 = document.createElement('style');
  st2.textContent = 'body.fab-off .fab{display:none!important}' +
    '.top{gap:8px}.top .brand{min-width:0;flex:1 1 auto;gap:8px}.top .brand>div{min-width:0}.top .brand p{display:none}' +
    '.top .brand h1{font-size:clamp(13px,3.9vw,17px);line-height:1.15;white-space:nowrap;overflow:hidden;text-overflow:ellipsis;letter-spacing:-.01em}' +
    '.top .brand h1 .sub{display:block;font-size:10px;font-weight:600;letter-spacing:.18em;opacity:.8;margin-top:2px;text-transform:uppercase}' +
    '.top>div:last-child{display:flex;flex:none;gap:6px}.top .ibtn{width:clamp(34px,9.4vw,40px);height:clamp(34px,9.4vw,40px)}.top .ibtn svg{width:19px;height:19px}' +
    '#astas-fabbtn{position:relative}#astas-fabbtn.act{background:rgba(255,255,255,.28)}#astas-fabbtn i{position:absolute;top:5px;right:5px;width:8px;height:8px;border-radius:50%;background:#ef4444;display:none}';
  st2.textContent += 'body.huruf-besar #main{zoom:1.15}.fab.ai{background:var(--pri)!important}.fab.dengar{background:var(--pri2)!important}.fab.lens{background:var(--deep)!important}';
  document.head.appendChild(st2);
  var fabOn = true; try{ fabOn = localStorage.getItem('sff_fab') !== 'off'; }catch(e){}
  var fabBtn = document.createElement('button'); fabBtn.className = 'ibtn'; fabBtn.id = 'astas-fabbtn'; fabBtn.type = 'button';
  fabBtn.title = 'Tampilkan atau sembunyikan tombol pintas'; fabBtn.setAttribute('aria-label', 'Tombol pintas');
  P.grid = '<rect x="4" y="4" width="6" height="6" rx="1.5"/><rect x="14" y="4" width="6" height="6" rx="1.5"/><rect x="4" y="14" width="6" height="6" rx="1.5"/><rect x="14" y="14" width="6" height="6" rx="1.5"/>';
  fabBtn.innerHTML = svg('grid') + '<i></i>';
  window.__fabApply = function(){ document.body.classList.toggle('fab-off', !fabOn); fabBtn.classList.toggle('act', fabOn); fabBtn.title = fabOn ? 'Sembunyikan tombol pintas' : 'Tampilkan tombol pintas'; };
  fabBtn.onclick = function(){ fabOn = !fabOn; try{ localStorage.setItem('sff_fab', fabOn ? 'on' : 'off'); }catch(e){} window.__fabApply(); };
  setInterval(function(){ var d = fabBtn.querySelector('i'); try{ d.style.display = (window.__astasIsOn && window.__astasIsOn()) ? 'block' : 'none'; }catch(e){} }, 800);
  var hb4 = document.getElementById('astas-helpbtn');
  if(hb4 && hb4.parentNode) hb4.parentNode.insertBefore(fabBtn, hb4.parentNode.firstChild);
  window.__fabApply('home');

  /* --- Pengaturan terpadu (satu tombol) + pilihan tema --- */
  P.gear = '<circle cx="12" cy="12" r="3"/><path d="M12 2.5v3M12 18.5v3M2.5 12h3M18.5 12h3M5.3 5.3l2.1 2.1M16.6 16.6l2.1 2.1M18.7 5.3l-2.1 2.1M7.4 16.6l-2.1 2.1"/>';
  var TEMA = {
    laut:     { n: 'Laut',     pri: '#0f5c5c', pri2: '#0f766e', soft: '#dff0ec', deep: '#0c3b3d', acc: '#e8a33d' },
    samudra:  { n: 'Samudra',  pri: '#1e4e8c', pri2: '#2563eb', soft: '#e0ebfb', deep: '#0f2a4d', acc: '#f2b134' },
    daun:     { n: 'Daun',     pri: '#2f6b3a', pri2: '#388047', soft: '#e3f1e5', deep: '#173b21', acc: '#e0a82e' },
    senja:    { n: 'Senja',    pri: '#9a4a1a', pri2: '#b25826', soft: '#f8e7da', deep: '#4a2412', acc: '#f0b95b' },
    kontras:  { n: 'Kontras',  pri: '#00403f', pri2: '#005a58', soft: '#d4ebe8', deep: '#000000', acc: '#ffd24a', bg: '#ffffff', line: '#222222', ink: '#000000', muted: '#222222' }
  };
  var DEF = { bg: '#f4f2ec', line: '#e3dfd3', ink: '#12201f', muted: '#5c6b69' };
  var temaNow = 'laut', besar = false;
  try{ temaNow = localStorage.getItem('sff_tema') || 'laut'; besar = localStorage.getItem('sff_besar') === '1'; }catch(e){}
  if(!TEMA[temaNow]) temaNow = 'laut';
  function varsTo(root, kind){
    var t = TEMA[temaNow], st = root.style, bg = t.bg || DEF.bg, line = t.line || DEF.line, ink = t.ink || DEF.ink, mut = t.muted || DEF.muted;
    if(kind === 'sff'){
      st.setProperty('--pri', t.pri); st.setProperty('--pri2', t.pri2); st.setProperty('--prisoft', t.soft); st.setProperty('--deep', t.deep); st.setProperty('--acc', t.acc);
      st.setProperty('--bg', bg); st.setProperty('--line', line); st.setProperty('--ink', ink); st.setProperty('--muted', mut);
    } else {
      st.setProperty('--aqua', t.pri2); st.setProperty('--cyan', t.pri2); st.setProperty('--navy', bg); st.setProperty('--line', line); st.setProperty('--txt', ink); st.setProperty('--mut', mut);
    }
  }
  window.__temaFrame = function(){
    var f = document.getElementById('astas-catat'); if(!f || !f.dataset.ready) return;
    try{
      var d = f.contentDocument; varsTo(d.documentElement, 'frame');
      ['log', 'dash', 'life', 'cnt'].forEach(function(i){ var e = d.getElementById(i); if(e) e.style.zoom = besar ? '1.15' : ''; });
    }catch(e){}
  };
  window.__temaApply = function(){ varsTo(document.documentElement, 'sff'); document.body.classList.toggle('huruf-besar', besar); window.__temaFrame(); };
  window.astasTema = function(n){ if(!TEMA[n]) return false; temaNow = n; try{ localStorage.setItem('sff_tema', n); }catch(e){} window.__temaApply(); refreshSet(); return true; };
  window.astasBesar = function(v){ besar = (v === undefined) ? !besar : !!v; try{ localStorage.setItem('sff_besar', besar ? '1' : '0'); }catch(e){} window.__temaApply(); refreshSet(); };
  window.astasFab = function(v){ if(!!v !== fabOn) fabBtn.onclick(); refreshSet(); };
  window.astasFabToggle = function(){ fabBtn.onclick(); refreshSet(); };

  var sm = document.createElement('div'); sm.className = 'modal hidden'; sm.id = 'astas-set';
  sm.onclick = function(e){ if(e.target === sm) astasSet(false); };
  sm.innerHTML = '<div class="mbox" style="max-width:440px"><div class="mh"><span>PENGATURAN</span><button class="ibtn" aria-label="Tutup" onclick="astasSet(false)">\u2715</button></div><div class="mc" id="st-body" style="padding:6px 16px 16px"></div></div>';
  document.body.appendChild(sm);
  var ROW = 'display:flex;align-items:center;justify-content:space-between;gap:10px;width:100%;padding:13px 2px;border:0;border-bottom:1px solid #e3dfd3;background:none;font:inherit;font-size:14.5px;color:#12201f;text-align:left;cursor:pointer;border-radius:0';
  var sw = function(on){ return '<span style="flex:none;width:44px;height:25px;border-radius:13px;position:relative;background:' + (on ? '#0f766e' : '#cbd5e1') + '"><i style="position:absolute;top:2.5px;left:' + (on ? '21.5px' : '2.5px') + ';width:20px;height:20px;border-radius:50%;background:#fff"></i></span>'; };
  var row = function(judul, sub, aksi, kanan){ return '<button type="button" style="' + ROW + '" onclick="' + aksi + '"><span><b style="display:block;font-weight:600">' + judul + '</b>' + (sub ? '<small style="color:#5c6b69">' + sub + '</small>' : '') + '</span>' + (kanan || '<span style="color:#94a3b8;font-size:18px">\u203A</span>') + '</button>'; };
  function refreshSet(){
    var b = document.getElementById('st-body'); if(!b) return;
    var h = row('Tombol pintas', 'ASTAS, Dengar, Iwak Lens, Iwak AI', 'astasFabToggle()', sw(fabOn)) +
      row('Huruf besar', 'Memudahkan membaca di luar ruangan', 'astasBesar()', sw(besar)) +
      row('Perintah suara', 'Daftar perintah yang bisa diucapkan', 'astasSet(false);astasHelp(true)') +
      row('Panduan penggunaan', '', 'astasSet(false);openTutorial()') +
      row('Kirim masukan', 'Saran atau masalah', 'astasSet(false);astasFb(true)') +
      row('Tentang aplikasi', 'Versi 3.0.5 dan pengembang', 'astasSet(false);astasAbout(true)') +
      '<div style="font-weight:800;color:#312e81;margin:16px 0 10px;font-size:13px;letter-spacing:.06em">TEMA</div><div style="display:flex;flex-wrap:wrap;gap:12px">';
    Object.keys(TEMA).forEach(function(k){
      var t = TEMA[k], on = k === temaNow;
      h += '<button type="button" onclick="astasTema(\'' + k + '\')" style="border:0;background:none;padding:0;text-align:center;font:inherit;width:60px;cursor:pointer"><span style="display:block;width:46px;height:46px;border-radius:14px;margin:0 auto 5px;background:linear-gradient(135deg,' + t.deep + ' 50%,' + t.pri2 + ' 50%);box-shadow:0 0 0 3px ' + (on ? t.pri2 : 'transparent') + ';border:2px solid #fff"></span><small style="color:#12201f;font-weight:' + (on ? 800 : 500) + '">' + t.n + '</small></button>';
    });
    b.innerHTML = h + '</div>';
  }
  window.astasSet = function(open){ if(open) refreshSet(); sm.classList.toggle('hidden', !open); };

  var gb = document.createElement('button'); gb.className = 'ibtn'; gb.id = 'astas-gearbtn'; gb.type = 'button';
  gb.title = 'Pengaturan'; gb.setAttribute('aria-label', 'Pengaturan'); gb.style.position = 'relative';
  gb.innerHTML = svg('gear') + '<i style="position:absolute;top:5px;right:5px;width:8px;height:8px;border-radius:50%;background:#ef4444;display:none"></i>';
  gb.onclick = function(){ astasSet(true); };
  var wr = fabBtn.parentNode;
  if(wr){ [].slice.call(wr.children).forEach(function(c){ c.style.display = 'none'; }); wr.appendChild(gb); }
  setInterval(function(){ var d = gb.querySelector('i'); try{ d.style.display = (window.__astasIsOn && window.__astasIsOn()) ? 'block' : 'none'; }catch(e){} }, 800);
  window.__temaApply();

  var hb3 = document.getElementById('astas-helpbtn');
  if(hb3 && hb3.parentNode){
    var ib = document.createElement('button'); ib.className = 'ibtn'; ib.title = 'Tentang'; ib.setAttribute('aria-label', 'Tentang'); ib.innerHTML = svg('info'); ib.onclick = function(){ astasAbout(true); };
    hb3.parentNode.insertBefore(ib, hb3);
  }
})();
