/* ============================================================
   Popeye Gym — كارت/إيصال موحّد
   نفس تصميم قسيمة الجايزة، بيستخدمه: نتيجة «احتياج جسمي»،
   «تتبع جسمي»، وإيصال الدفع. أي تعديل هنا بيبان في التلاتة.
   ============================================================ */
(function () {
  'use strict';
  var W = 1080, H = 1500;

  var logoImg = null, logoReady = false;
  function loadLogo() {
    if (logoImg) return;
    logoImg = new Image();
    logoImg.onload = function () { logoReady = true; };
    logoImg.src = 'images/logo.png';
  }

  function rr(g, x, y, w, h, r) {
    g.beginPath();
    g.moveTo(x + r, y);
    g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r);
    g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
  }

  function wrap(g, text, maxW) {
    var words = String(text || '').split(' '), lines = [], cur = '';
    words.forEach(function (w) {
      var t = cur ? cur + ' ' + w : w;
      if (g.measureText(t).width > maxW && cur) { lines.push(cur); cur = w; }
      else cur = t;
    });
    if (cur) lines.push(cur);
    return lines;
  }

  function fmtDate(ms) {
    var d = new Date(Number(ms) || Date.now());
    return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear();
  }
  function fmtTime(ms) {
    var d = new Date(Number(ms) || Date.now());
    return ('0' + d.getHours()).slice(-2) + ':' + ('0' + d.getMinutes()).slice(-2);
  }

  /* o = { badge, headline, label, code, rows:[[k,v],...], member:{name,memberCode}, atMs, note } */
  function card(o) {
    o = o || {};
    loadLogo();
    var c = document.createElement('canvas');
    c.width = W; c.height = H;
    var g = c.getContext('2d');
    g.textAlign = 'center';
    g.direction = 'rtl';

    /* خلفية */
    var bg = g.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, '#16070B'); bg.addColorStop(.55, '#0B0B0E'); bg.addColorStop(1, '#1C0509');
    g.fillStyle = bg; g.fillRect(0, 0, W, H);
    var glow = g.createRadialGradient(W * .5, -H * .1, 60, W * .5, -H * .1, H * .75);
    glow.addColorStop(0, 'rgba(220,20,60,.45)'); glow.addColorStop(1, 'rgba(220,20,60,0)');
    g.fillStyle = glow; g.fillRect(0, 0, W, H);

    /* إطار مزدوج زي القسيمة */
    g.strokeStyle = 'rgba(245,196,94,.32)'; g.lineWidth = 5;
    rr(g, 30, 30, W - 60, H - 60, 54); g.stroke();
    g.strokeStyle = 'rgba(255,255,255,.05)'; g.lineWidth = 2;
    rr(g, 48, 48, W - 96, H - 96, 44); g.stroke();

    /* اللوجو */
    if (logoReady && logoImg.naturalWidth) {
      var S = 190, LX = (W - S) / 2, LY = 96;
      var iw = logoImg.naturalWidth, ih = logoImg.naturalHeight;
      var sc = Math.min(S / iw, S / ih);
      g.drawImage(logoImg, LX + (S - iw * sc) / 2, LY + (S - ih * sc) / 2, iw * sc, ih * sc);
    } else {
      g.fillStyle = '#fff'; g.font = '900 64px Cairo, sans-serif';
      g.fillText('Popeye Gym', W / 2, 210);
    }

    /* شارة */
    var y = 350;
    if (o.badge) {
      g.fillStyle = '#F5C46B'; g.font = '900 32px Cairo, sans-serif';
      g.fillText(o.badge, W / 2, y);
      y += 26;
    }

    /* العنوان الكبير */
    g.font = '900 82px Cairo, sans-serif';
    var lines = wrap(g, o.headline || '', W - 220).slice(0, 3);
    y += 78;
    lines.forEach(function (ln) {
      var pg = g.createLinearGradient(W * .2, 0, W * .8, 0);
      pg.addColorStop(0, '#FFF3D6'); pg.addColorStop(.45, '#FFC46B'); pg.addColorStop(1, '#FF5C7C');
      g.fillStyle = pg;
      g.fillText(ln, W / 2, y);
      y += 96;
    });

    /* جدول الأرقام */
    var rows = o.rows || [];
    if (rows.length) {
      y += 18;
      rows.forEach(function (r) {
        g.textAlign = 'right'; g.fillStyle = '#8B95A8'; g.font = '800 32px Cairo, sans-serif';
        g.fillText(String(r[0]), W - 130, y);
        g.textAlign = 'left'; g.fillStyle = '#FFFFFF'; g.font = '900 34px Cairo, sans-serif';
        g.fillText('\u202A' + String(r[1]) + '\u202C', 130, y);
        g.textAlign = 'center';
        g.strokeStyle = 'rgba(255,255,255,.07)'; g.lineWidth = 2;
        g.beginPath(); g.moveTo(130, y + 20); g.lineTo(W - 130, y + 20); g.stroke();
        y += 62;
      });
    }

    /* خط القسيمة */
    y += 26;
    g.save();
    g.strokeStyle = 'rgba(255,255,255,.10)'; g.lineWidth = 2;
    g.setLineDash([10, 12]);
    g.beginPath(); g.moveTo(W * .18, y); g.lineTo(W * .82, y); g.stroke();
    g.restore();
    y += 58;

    /* الليبل + الكود */
    if (o.label) {
      g.fillStyle = '#8B95A8'; g.font = '900 26px Cairo, sans-serif';
      g.fillText(o.label, W / 2, y);
      y += 56;
    }
    if (o.code) {
      g.fillStyle = '#FFFFFF'; g.font = '900 54px Cairo, sans-serif';
      g.fillText('\u202A' + o.code + '\u202C', W / 2, y);
      y += 54;
    }

    /* العضو + التاريخ */
    if (o.member && o.member.name) {
      g.fillStyle = '#E7EDF7'; g.font = '900 38px Cairo, sans-serif';
      g.fillText(o.member.name, W / 2, y + 40);
      y += 46;
    }
    g.fillStyle = '#6C778D'; g.font = '800 28px Cairo, sans-serif';
    if (o.member && o.member.memberCode) {
      g.fillText('عضوية ' + o.member.memberCode, W / 2, y + 40);
      y += 42;
    }
    g.fillText('\u202A' + fmtDate(o.atMs) + ' · ' + fmtTime(o.atMs) + '\u202C', W / 2, y + 40);

    /* ملاحظة */
    if (o.note) {
      g.fillStyle = 'rgba(255,255,255,.42)'; g.font = '700 24px Cairo, sans-serif';
      wrap(g, o.note, W - 220).slice(0, 2).forEach(function (ln, i) {
        g.fillText(ln, W / 2, H - 190 + i * 34);
      });
    }

    /* الفوتر */
    g.fillStyle = 'rgba(255,255,255,.55)'; g.font = '900 32px Cairo, sans-serif';
    g.fillText('POPEYE GYM', W / 2, H - 120);
    g.fillStyle = 'rgba(255,255,255,.28)'; g.font = '700 24px Cairo, sans-serif';
    g.fillText('فرع الكردي · فرع الجمالية', W / 2, H - 80);
    return c;
  }

  function ready() {
    return new Promise(function (ok) {
      loadLogo();
      var done = function () { ok(); };
      if (document.fonts && document.fonts.load) {
        Promise.all([
          document.fonts.load('900 82px Cairo'),
          document.fonts.load('800 32px Cairo'),
          document.fonts.load('700 24px Cairo')
        ]).then(function () { setTimeout(done, 120); }).catch(done);
      } else setTimeout(done, 200);
    });
  }

  function pngBlob(o) {
    return ready().then(function () {
      return new Promise(function (ok) {
        var c = card(o);
        if (c.toBlob) c.toBlob(function (b) { ok(b); }, 'image/png');
        else ok(null);
      });
    });
  }

  function downloadPng(o, name) {
    return pngBlob(o).then(function (b) {
      if (!b) return false;
      var url = URL.createObjectURL(b);
      var a = document.createElement('a');
      a.href = url; a.download = (name || 'popeye-gym') + '.png';
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 4000);
      return true;
    });
  }

  function loadJsPDF() {
    if (window.jspdf && window.jspdf.jsPDF) return Promise.resolve(window.jspdf.jsPDF);
    return new Promise(function (ok, no) {
      var s = document.createElement('script');
      s.src = 'https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js';
      s.onload = function () { ok(window.jspdf && window.jspdf.jsPDF); };
      s.onerror = no;
      document.head.appendChild(s);
    });
  }

  function downloadPdf(o, name) {
    return ready().then(function () {
      return loadJsPDF().then(function (jsPDF) {
        if (!jsPDF) throw new Error('no jspdf');
        var c = card(o);
        var pdf = new jsPDF({ unit: 'pt', format: 'a4' });
        var pw = pdf.internal.pageSize.getWidth(), ph = pdf.internal.pageSize.getHeight();
        /* الكارت أطول من A4 → نحطه بعرض الصفحة ونوسّطه */
        var imgW = pw, imgH = pw * (c.height / c.width);
        if (imgH > ph) { imgH = ph; imgW = ph * (c.width / c.height); }
        pdf.setFillColor(255, 255, 255); pdf.rect(0, 0, pw, ph, 'F');
        pdf.addImage(c.toDataURL('image/jpeg', 0.92), 'JPEG', (pw - imgW) / 2, (ph - imgH) / 2, imgW, imgH);
        pdf.save((name || 'popeye-gym') + '.pdf');
        return true;
      });
    });
  }

  function share(o, name) {
    return pngBlob(o).then(function (b) {
      if (!b) return false;
      var f = null;
      try { f = new File([b], (name || 'popeye-gym') + '.png', { type: 'image/png' }); } catch (e) {}
      if (f && navigator.canShare && navigator.canShare({ files: [f] })) {
        return navigator.share({ files: [f], title: 'Popeye Gym', text: 'Popeye Gym' }).then(function () { return true; }).catch(function () { return false; });
      }
      return downloadPng(o, name);
    });
  }

  window.GYM_RECEIPT = { card: card, pngBlob: pngBlob, downloadPng: downloadPng, downloadPdf: downloadPdf, share: share, ready: ready };
})();
