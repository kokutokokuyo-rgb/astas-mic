/* catat-plus.js: penyempurnaan ASTAS Catat (dasbor lebih jelas, daftar kolam cepat tanpa AI).
   Dimuat otomatis oleh catat.html setelah ASTAS Catat siap. */
(function(){
  var T = function(tag, cls, txt){ var e = document.createElement(tag); if(cls) e.className = cls; if(txt !== undefined) e.textContent = txt; return e; };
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
  var fh = function(v){ return (v === null || v === undefined || v === '') ? '-' : fmtH(+v, 2); };
  window.__fh = fh;
  var rpf = function(v){ return v == null ? '-' : 'Rp ' + Math.round(v).toLocaleString('id-ID'); };
  var lalu = function(n){ return n == null ? '' : (n === 0 ? 'hari ini' : n + ' hari lalu'); };
  var CARD = 'background:var(--card,#fff);border:1px solid var(--line,#e3dfd3);border-radius:14px;padding:12px;margin-bottom:10px';
  var BTN = 'border:0;border-radius:10px;padding:10px 14px;font:inherit;font-weight:700;cursor:pointer';

  /* ---------- Formulir daftar kolam (langsung ke database, tanpa AI) ---------- */
  function formKolam(nama){
    var ov = T('div'); ov.style.cssText = 'position:fixed;inset:0;z-index:200;background:rgba(18,32,31,.55);display:flex;align-items:flex-end;justify-content:center;padding:12px';
    var box = T('div'); box.style.cssText = 'background:#fff;color:#12201f;border-radius:18px;width:min(460px,100%);padding:18px;max-height:92vh;overflow:auto';
    var IN = 'width:100%;padding:11px;border:1px solid #d8d3c4;border-radius:10px;font:inherit;font-size:16px;margin:4px 0 10px;box-sizing:border-box;background:#fff;color:#12201f';
    var LB = 'font-size:12px;font-weight:700;color:#475569';
    box.innerHTML = '<b style="font-size:17px">Daftarkan kolam</b>' +
      '<p style="margin:4px 0 12px;font-size:13px;color:#5c6b69">Isi sekali. Setelah itu tingkat hidup (SR), pertumbuhan (ADG), dan FCR dihitung otomatis dari catatan.</p>' +
      '<label style="' + LB + '">Nama kolam</label><input id="fk-n" style="' + IN + '" placeholder="mis. Kolam 1">' +
      '<label style="' + LB + '">Jenis ikan</label><input id="fk-s" style="' + IN + '" placeholder="mis. Lele">' +
      '<div style="display:flex;gap:8px"><div style="flex:1"><label style="' + LB + '">Jumlah tebar (ekor)</label><input id="fk-j" type="number" inputmode="numeric" style="' + IN + '"></div>' +
      '<div style="flex:1"><label style="' + LB + '">Bobot awal (gram)</label><input id="fk-b" type="number" inputmode="decimal" style="' + IN + '"></div></div>' +
      '<label style="' + LB + '">Luas kolam (m2, boleh kosong)</label><input id="fk-l" type="number" inputmode="decimal" style="' + IN + '">' +
      '<div id="fk-x" style="font-size:13px;font-weight:600;color:#c2410c;min-height:18px"></div>' +
      '<div style="display:flex;gap:8px;margin-top:6px"><button id="fk-c" type="button" style="' + BTN + ';background:#e2e8f0;color:#334155;flex:1">Batal</button><button id="fk-ok" type="button" style="' + BTN + ';background:var(--aqua,#0f766e);color:#fff;flex:2">Simpan kolam</button></div>';
    ov.appendChild(box); document.body.appendChild(ov);
    var g = function(i){ return box.querySelector('#' + i); };
    g('fk-n').value = nama || '';
    g('fk-c').onclick = function(){ document.body.removeChild(ov); };
    ov.onclick = function(e){ if(e.target === ov) document.body.removeChild(ov); };
    g('fk-ok').onclick = function(){
      var x = g('fk-x'), b = g('fk-ok'); x.textContent = '';
      var d = { kolam: g('fk-n').value.trim(), spesies: g('fk-s').value.trim(), jumlah_tebar: g('fk-j').value, bobot_awal_g: g('fk-b').value, luas_m2: g('fk-l').value };
      if(!d.kolam || !d.spesies || !d.jumlah_tebar || !d.bobot_awal_g){ x.textContent = 'Isi nama, jenis ikan, jumlah tebar, dan bobot awal.'; return; }
      b.disabled = true; b.textContent = 'Menyimpan...';
      run('daftarKolamCepat', d).then(function(r){
        if(r && r.ok){ document.body.removeChild(ov); toast(r.text, 3500); if($('dash').style.display === 'block') loadDash(dashDays); }
        else { x.textContent = (r && r.text) || 'Gagal menyimpan.'; b.disabled = false; b.textContent = 'Simpan kolam'; }
      }).catch(function(e){ x.textContent = e.message || 'Gagal menyimpan.'; b.disabled = false; b.textContent = 'Simpan kolam'; });
    };
  }
  window.formKolam = formKolam;

  /* ---------- Dasbor baru: ringkas, bahasa sederhana ---------- */
  function sec(title, hint){ var s = T('div', 'dsec'); s.appendChild(T('h3', '', title)); if(hint) s.appendChild(T('div', 'dmut', hint)); return s; }
  function stat(label, val, unit){
    var s = T('div'); s.style.cssText = 'flex:1;min-width:0;background:var(--navy,#f4f2ec);border-radius:10px;padding:8px 10px';
    s.appendChild(T('div', 'dmut', label)); var b = T('b', '', val == null ? '-' : fh(val) + (unit || '')); b.style.cssText = 'font-size:18px;display:block'; s.appendChild(b); return s;
  }
  function badge(txt, bg, fg){ var b = T('span', '', txt); b.style.cssText = 'font-size:11.5px;font-weight:700;border-radius:999px;padding:3px 9px;background:' + bg + ';color:' + fg; return b; }

  loadDash = async function(d){
    dashDays = d; var el = $('dash'); el.textContent = 'Memuat data...';
    try{
      var x = await run('getDashboard', d); el.textContent = '';
      if(!x.ok){ el.appendChild(T('div', 'dmut', x.text)); return; }
      var kond = Array.isArray(x.kondisi) ? x.kondisi : [], tak = x.tak_terdaftar || [], f = x.fin && x.fin.ada ? x.fin : null;

      var bar = T('div', 'dbar');
      [7, 30].forEach(function(n){ var b = T('button', n === d ? 'act' : '', n + ' hari'); b.onclick = function(){ loadDash(n); }; bar.appendChild(b); });
      var rf = T('button', '', 'Muat ulang'); rf.onclick = function(){ loadDash(d); }; bar.appendChild(rf);
      var nk = T('button', '', '+ Kolam'); nk.onclick = function(){ formKolam(''); }; bar.appendChild(nk);
      el.appendChild(bar);

      var cards = T('div', 'cards');
      [[(kond.length + tak.length) + ' kolam', 'Kolam Anda', tak.length ? kond.length + ' terdaftar, ' + tak.length + ' belum' : 'semua terdaftar'],
       [fh(x.feedTotal) + ' kg', 'Pakan diberikan', d + ' hari terakhir'],
       [fh(x.mortTotal) + ' ekor', 'Ikan mati', d + ' hari terakhir'],
       [f ? rpf(f.laba_rugi) : '-', f && f.laba_rugi < 0 ? 'Rugi' : 'Laba', f ? 'dari catatan keuangan' : 'belum ada catatan']
      ].forEach(function(c){ var k = T('div', 'card'); k.appendChild(T('b', '', c[0])); k.appendChild(T('span', '', c[1])); k.appendChild(T('small', '', c[2])); cards.appendChild(k); });
      el.appendChild(cards);

      var at = sec('Perlu diperhatikan');
      var any = false;
      if(tak.length){ any = true; var w = T('div', 'alert', tak.length + ' kolam punya catatan tetapi belum didaftarkan (' + tak.map(function(k){ return k.kolam; }).join(', ') + '). Daftarkan agar SR, ADG, dan FCR bisa dihitung.'); at.appendChild(w); }
      (x.perhatian || []).forEach(function(a){ any = true; at.appendChild(T('div', 'alert' + (a.tone === 'info' ? ' inf' : ''), a.txt)); });
      if(!any) at.appendChild(T('div', 'dmut', 'Tidak ada yang perlu diperhatikan saat ini.'));
      el.appendChild(at);

      var ks = sec('Kolam Anda');
      if(!kond.length && !tak.length){
        ks.appendChild(T('div', 'dmut', 'Belum ada kolam. Ketuk "+ Kolam" untuk mendaftarkan kolam pertama, lalu catat pakan, sampling, dan kematian.'));
      }
      kond.forEach(function(k){
        var c = T('div'); c.style.cssText = CARD;
        var h = T('div', 'pch'); h.appendChild(T('b', '', k.kolam)); h.appendChild(T('span', 'dmut', (k.spesies || '') + (k.hari_budidaya != null ? ' - hari ke-' + k.hari_budidaya : ''))); c.appendChild(h);
        var r = T('div'); r.style.cssText = 'display:flex;gap:8px;margin:6px 0';
        r.appendChild(stat('Tingkat hidup (SR)', k.SR_persen, '%')); r.appendChild(stat('Tumbuh per hari (ADG)', k.ADG_g_per_hari, ' g')); r.appendChild(stat('Konversi pakan (FCR)', k.FCR, ''));
        c.appendChild(r);
        var miss = []; if(k.SR_persen == null) miss.push('data tebar'); if(k.ADG_g_per_hari == null) miss.push('sampling bobot'); if(k.FCR == null) miss.push('pakan dan sampling');
        if(miss.length) c.appendChild(T('div', 'dmut', 'Belum bisa dihitung: lengkapi ' + miss.join(', ') + '.'));
        if(k.peringatan_adg){ var pw = T('div', 'alert', k.peringatan_adg); pw.style.marginTop = '8px'; c.appendChild(pw); }
        c.appendChild(T('div', 'dmut', 'Pakan terakhir: ' + (k.pakan_terakhir ? fh(k.pakan_terakhir.jumlah_kg) + ' kg, ' + lalu(k.pakan_terakhir.hari_lalu) : 'belum ada') + '. Sampling terakhir: ' + (k.sampling_terakhir ? fh(k.sampling_terakhir.bobot_g) + ' g, ' + lalu(k.sampling_terakhir.hari_lalu) : 'belum ada') + '. Mati 7 hari: ' + (k.kematian_7_hari || 0) + ' ekor.'));
        ks.appendChild(c);
      });
      tak.forEach(function(k){
        var c = T('div'); c.style.cssText = CARD + ';border-color:#f1c27d;background:#fffaf2';
        var h = T('div', 'pch'); h.appendChild(T('b', '', k.kolam)); h.appendChild(badge('Belum terdaftar', '#fbead6', '#92400e')); c.appendChild(h);
        c.appendChild(T('div', 'dmut', 'Tercatat: pakan ' + fh(k.pakan_kg) + ' kg, mati ' + fh(k.kematian) + ' ekor' + (k.panen_kg ? ', panen ' + fh(k.panen_kg) + ' kg' : '') + (k.sampling ? ', sampling terakhir ' + fh(k.sampling.bobot_g) + ' g (' + lalu(k.sampling.hari_lalu) + ')' : '') + '.'));
        var b = T('button', '', 'Daftarkan kolam ini'); b.style.cssText = BTN + ';background:var(--aqua,#0f766e);color:#fff;margin-top:8px'; b.onclick = function(){ formKolam(k.kolam); }; c.appendChild(b);
        ks.appendChild(c);
      });
      el.appendChild(ks);

      var air = sec('Kualitas air terakhir'), nAir = 0;
      var chipAir = function(nm, a){
        var tone = '#ece8dc', col = '#334155';
        if(Array.isArray(a.penilaian)){ var ss = a.penilaian.map(function(p){ return p.status; }); var ok = ss.every(function(s){ return s === 'dalam rentang'; }); tone = ok ? '#dcefe3' : '#fbead6'; col = ok ? '#14532d' : '#92400e'; }
        var c = T('span', '', nm + ': ' + a.parameter + ' ' + fh(a.nilai) + (a.satuan ? ' ' + a.satuan : '') + ' (' + lalu(a.hari_lalu) + ')'); c.style.cssText = 'display:inline-block;font-size:12.5px;border-radius:999px;padding:4px 10px;margin:0 6px 6px 0;background:' + tone + ';color:' + col; air.appendChild(c); nAir++;
      };
      kond.forEach(function(k){ (k.kualitas_air_terakhir || []).forEach(function(a){ chipAir(k.kolam, a); }); });
      tak.forEach(function(k){ (k.air || []).forEach(function(a){ chipAir(k.kolam, a); }); });
      if(!nAir) air.appendChild(T('div', 'dmut', 'Belum ada catatan kualitas air.'));
      el.appendChild(air);

      if(f) el.appendChild(tbl('Keuangan (' + d + ' hari)', ['Komponen', 'Nilai'], [['Pendapatan', rpf(f.pendapatan)], ['Total biaya', rpf(f.total_biaya)], ['Laba/Rugi', rpf(f.laba_rugi)], ['Perbandingan pendapatan/biaya (R/C)', f.RC_ratio == null ? '-' : fh(f.RC_ratio)], ['Biaya per kg panen', rpf(f.HPP_per_kg)]]));

      var ak = sec('Aktivitas terbaru');
      (x.aktivitas || []).slice(0, 8).forEach(function(a){ var r = T('div', 'krow'); r.textContent = a.t + ' - ' + a.txt; ak.appendChild(r); });
      if(!(x.aktivitas || []).length) ak.appendChild(T('div', 'dmut', 'Belum ada aktivitas.'));
      el.appendChild(ak);

      if(x.feedByDay && x.feedByDay.length) el.appendChild(barChart('Pakan per hari (kg)', x.feedByDay, null));
    }catch(e){ el.textContent = 'Gagal memuat: ' + (e.message || e); }
  };

  /* ---------- Tombol cepat: + Kolam (di menu atas dan di daftar saran) ---------- */
  var nav = $('nav');
  if(nav){ var nb = T('button', '', '+ Kolam'); nb.onclick = function(){ formKolam(''); }; nav.appendChild(nb); }
  var q = $('quick');
  if(q){ var qb = T('button', '', '+ Daftar kolam'); qb.onclick = function(){ formKolam(''); }; q.insertBefore(qb, q.firstChild); }

  /* ---------- Tahap B: rumus mentah jadi teks biasa, keterangan perkiraan pada jawaban AI ---------- */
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

  var stl = document.createElement('style');
  stl.textContent = '.ainote{margin-top:8px;padding-top:6px;border-top:1px dashed var(--line,#e3dfd3);font-size:11px;color:#64748b;line-height:1.4;font-weight:500}';
  document.head.appendChild(stl);
  var NOTE_AI = 'Jawaban AI berupa perkiraan, bukan keputusan pasti. Untuk penyakit dan obat, tanyakan kepada penyuluh perikanan atau dokter ikan.';
  var SINGKAT = /^(Saya akan mencatat|Data berhasil disimpan|Data belum bisa dicatat|Baik|Gagal|Terjadi kesalahan|Permintaan|Koneksi|Layanan AI gagal|AI belum dikonfigurasi)/;
  var SIBUK = /Layanan AI gagal \((?:503|429|500|504)\)|high demand|overloaded|UNAVAILABLE/i;
  var add0 = window.add;
  if(typeof add0 === 'function') window.add = function(t, cls){
    var bot = /^b/.test(cls); if(bot && SIBUK.test(String(t))) t = 'Layanan AI sedang sibuk. Coba kirim ulang dalam beberapa detik.'; if(bot) t = String(t).replace(/(^|[\s(])\*([^\s*][^*\n]*?)\*(?=[\s).,;:!?]|$)/g, '$1$2').replace(/^\s*\*\s+/gm, '\u2022 '); var d = add0(bot ? bersihkanRumus(t) : t, cls);
    try{
      if(bot && d && String(t).length > 140 && !SINGKAT.test(String(t))){ var n = document.createElement('div'); n.className = 'ainote'; n.textContent = NOTE_AI; d.appendChild(n); }
    }catch(e){}
    return d;
  };
  var speak0 = window.speak;
  if(typeof speak0 === 'function') window.speak = function(t){ return speak0(bersihkanRumus(String(t === null || t === undefined ? '' : t))); };

  /* ---------- Tahap C: tulisan "sedang berpikir", cadangan catatan ---------- */
  try{ window.__run = run; }catch(e){}
  var stt = document.createElement('style');
  stt.textContent = '.think{display:flex;align-items:center;gap:8px;font-weight:600;color:var(--aqua,#0f766e)}' +
    '.think i{display:inline-block;width:6px;height:6px;border-radius:50%;background:var(--aqua,#0f766e);margin-left:3px;animation:astasdot 1.2s infinite ease-in-out}' +
    '.think i:nth-child(3){animation-delay:.2s}.think i:nth-child(4){animation-delay:.4s}' +
    '@keyframes astasdot{0%,80%,100%{opacity:.2;transform:translateY(0)}40%{opacity:1;transform:translateY(-3px)}}';
  document.head.appendChild(stt);
  var jmlSibuk = 0, balonSibuk = null;
  document.addEventListener('astas-busy', function(e){
    var d = e.detail || {}; jmlSibuk = Math.max(0, jmlSibuk + (d.on ? 1 : -1));
    var log = document.getElementById('log'); if(!log) return;
    if(jmlSibuk > 0 && !balonSibuk){
      balonSibuk = document.createElement('div'); balonSibuk.className = 'm b think'; balonSibuk.setAttribute('role', 'status');
      balonSibuk.innerHTML = '<span></span><i></i><i></i><i></i>'; balonSibuk.firstChild.textContent = d.text || 'ASTAS sedang berpikir';
      log.appendChild(balonSibuk); log.scrollTop = 1e9;
    } else if(jmlSibuk === 0 && balonSibuk){ if(balonSibuk.parentNode) balonSibuk.parentNode.removeChild(balonSibuk); balonSibuk = null; }
  });

  // ZIP sederhana (tanpa kompresi) agar CSV banyak tabel bisa diunduh sekali klik
  var CRC = (function(){ var t = [], c, n, k; for(n = 0; n < 256; n++){ c = n; for(k = 0; k < 8; k++) c = c & 1 ? 0xEDB88320 ^ (c >>> 1) : c >>> 1; t[n] = c >>> 0; } return t; })();
  function crc32(b){ var c = 0xFFFFFFFF; for(var i = 0; i < b.length; i++) c = CRC[(c ^ b[i]) & 255] ^ (c >>> 8); return (c ^ 0xFFFFFFFF) >>> 0; }
  function buatZip(files){
    var enc = new TextEncoder(), parts = [], central = [], offset = 0, now = new Date();
    var dt = (now.getHours() << 11) | (now.getMinutes() << 5) | (now.getSeconds() >> 1), dd = ((now.getFullYear() - 1980) << 9) | ((now.getMonth() + 1) << 5) | now.getDate();
    var u16 = function(v){ return [v & 255, (v >> 8) & 255]; }, u32 = function(v){ return [v & 255, (v >>> 8) & 255, (v >>> 16) & 255, (v >>> 24) & 255]; };
    files.forEach(function(f){
      var nm = enc.encode(f.nama), data = enc.encode(f.isi), crc = crc32(data);
      var lh = [0x50, 0x4B, 3, 4].concat(u16(20), u16(0x0800), u16(0), u16(dt), u16(dd), u32(crc), u32(data.length), u32(data.length), u16(nm.length), u16(0));
      parts.push(new Uint8Array(lh), nm, data);
      central.push({ nm: nm, crc: crc, len: data.length, off: offset });
      offset += lh.length + nm.length + data.length;
    });
    var cdStart = offset, cdSize = 0;
    central.forEach(function(c){
      var h = [0x50, 0x4B, 1, 2].concat(u16(20), u16(20), u16(0x0800), u16(0), u16(dt), u16(dd), u32(c.crc), u32(c.len), u32(c.len), u16(c.nm.length), u16(0), u16(0), u16(0), u16(0), u32(0), u32(c.off));
      parts.push(new Uint8Array(h), c.nm); cdSize += h.length + c.nm.length;
    });
    parts.push(new Uint8Array([0x50, 0x4B, 5, 6].concat(u16(0), u16(0), u16(central.length), u16(central.length), u32(cdSize), u32(cdStart), u16(0))));
    return new Blob(parts, { type: 'application/zip' });
  }
  function csvTabel(t){
    var q = function(v){ v = String(v === null || v === undefined ? '' : v); return /[;"\n\r]/.test(v) ? '"' + v.replace(/"/g, '""') + '"' : v; };
    return '\uFEFF' + [t.kolom.map(q).join(';')].concat(t.baris.map(function(r){ return r.map(q).join(';'); })).join('\r\n');
  }
  window.__buatZip = buatZip; window.__csvTabel = csvTabel;
  function unduh(nama, blob){
    var a = document.createElement('a'); a.href = URL.createObjectURL(blob); a.download = nama; document.body.appendChild(a); a.click();
    setTimeout(function(){ URL.revokeObjectURL(a.href); if(a.parentNode) a.parentNode.removeChild(a); }, 4000);
  }
  function tglStr(){ var d = new Date(), p = function(n){ return (n < 10 ? '0' : '') + n; }; return d.getFullYear() + p(d.getMonth() + 1) + p(d.getDate()); }
  function dialogCadangan(){
    var ov = T('div'); ov.style.cssText = 'position:fixed;inset:0;z-index:200;background:rgba(18,32,31,.55);display:flex;align-items:flex-end;justify-content:center;padding:12px';
    var box = T('div'); box.style.cssText = 'background:#fff;color:#12201f;border-radius:18px;width:min(460px,100%);padding:18px;max-height:92vh;overflow:auto';
    var B = 'display:block;width:100%;border:0;border-radius:12px;padding:13px;font:inherit;font-weight:700;cursor:pointer;margin-top:10px';
    box.innerHTML = '<b style="font-size:17px">Cadangan catatan</b>' +
      '<p style="margin:6px 0 4px;font-size:13px;color:#5c6b69;line-height:1.5">Mengunduh semua catatan akunmu: kolam, pakan, kematian, sampling, panen, kualitas air, keuangan, dan batch pembenihan. Percakapan dengan ASTAS tidak ikut.</p>' +
      '<button id="cd-j" type="button" style="' + B + ';background:#0f766e;background:var(--aqua,#0f766e);color:#fff">Unduh cadangan (.json)</button>' +
      '<div style="font-size:12px;color:#5c6b69;margin:4px 2px 0">Untuk disimpan sebagai arsip dan dipulihkan nanti.</div>' +
      '<button id="cd-z" type="button" style="' + B + ';background:#e2e8f0;color:#334155">Unduh untuk Excel (.zip berisi CSV)</button>' +
      '<div style="font-size:12px;color:#5c6b69;margin:4px 2px 0">Satu file CSV per tabel. Pemisah kolom titik koma, cocok untuk Excel berbahasa Indonesia.</div>' +
      '<div id="cd-x" style="font-size:13px;font-weight:600;min-height:20px;margin-top:10px"></div>' +
      '<button id="cd-c" type="button" style="' + B + ';background:none;color:#64748b;margin-top:0">Tutup</button>';
    ov.appendChild(box); document.body.appendChild(ov);
    var g = function(i){ return box.querySelector('#' + i); }, x = g('cd-x');
    g('cd-c').onclick = function(){ document.body.removeChild(ov); };
    ov.onclick = function(e){ if(e.target === ov) document.body.removeChild(ov); };
    function ambil(fn){
      x.style.color = '#0f766e'; x.textContent = 'Menyiapkan cadangan... (bisa beberapa detik)';
      g('cd-j').disabled = g('cd-z').disabled = true;
      window.__run('eksporCatatan').then(function(r){
        g('cd-j').disabled = g('cd-z').disabled = false;
        if(!r || !r.ok){ x.style.color = '#c2410c'; x.textContent = (r && r.text) || 'Gagal membuat cadangan.'; return; }
        fn(r); x.style.color = '#0f766e'; x.textContent = 'Selesai. ' + r.total + ' baris catatan diunduh.';
      }).catch(function(e){ g('cd-j').disabled = g('cd-z').disabled = false; x.style.color = '#c2410c'; x.textContent = (e && e.message) || 'Gagal membuat cadangan.'; });
    }
    g('cd-j').onclick = function(){ ambil(function(r){ unduh('cadangan-astas-' + tglStr() + '.json', new Blob([JSON.stringify(r, null, 1)], { type: 'application/json' })); }); };
    g('cd-z').onclick = function(){ ambil(function(r){
      var files = Object.keys(r.tabel).map(function(n){ return { nama: n + '.csv', isi: csvTabel(r.tabel[n]) }; });
      files.push({ nama: 'BACA-SAYA.txt', isi: 'Cadangan catatan ASTAS\r\nDibuat: ' + r.dibuat + '\r\nAkun: ' + r.pengguna + '\r\nJumlah baris: ' + r.total + '\r\nSetiap file .csv adalah satu tabel. Pemisah kolom: titik koma (;).\r\n' });
      unduh('cadangan-astas-' + tglStr() + '.zip', buatZip(files));
    }); };
  }
  var navC = $('nav');
  if(navC){ var cb = T('button', '', '\u2B07 Cadangan'); cb.onclick = dialogCadangan; navC.appendChild(cb); }

  /* ---------- Perintah suara tambahan di ASTAS Catat ---------- */
  var av0 = window.astasVoice;
  window.astasVoice = function(t){
    var s = String(t).toLowerCase();
    if(/(dashboard|dasbor)/.test(s) && /\b30\b/.test(s)){ show('dash'); loadDash(30); return; }
    if(/(dashboard|dasbor)/.test(s) && /\b7\b/.test(s)){ show('dash'); loadDash(7); return; }
    if(/(muat ulang|segarkan|refresh)/.test(s)){ show('dash'); loadDash(dashDays); return; }
    if(/^(tambah|daftar|daftarkan|buka|buat)( form| formulir)? kolam( baru)?$/.test(s)){ formKolam(''); return; }
    return av0 ? av0(t) : undefined;
  };
})();
