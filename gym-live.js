/* ============================================================
   Popeye Gym - تحميل الأسعار والمواعيد من قاعدة البيانات
   يقرأ من Firestore ويحدّث الصفحة، ولو النت قطع أو الداتا
   مش متظبطة بيسيب اللي مكتوب في الصفحة زي ما هو.
   ============================================================ */
(function () {
  var GYM = window.GYM = window.GYM || {};
  var CFG = window.GYM_FIREBASE_CONFIG || null;

  /* أسعار احتياطية (نفس الموجود في الموقع) عشان لوحة الدفع تشتغل قبل أي داتا */
  var DEFAULT_PRICES = {
    kurdy:    { men: { day: 40, month: 400, twoMonths: 700, threeMonth3d: 1000 }, women: { day: 40, month: 300, twoMonths: 500, threeMonth3d: 700 } },
    elgmalia: { men: { day: 40, month: 400, twoMonths: 700, threeMonth3d: 1000 }, women: { day: 40, month: 300, twoMonths: 500, sixMonth: 400, sixTwoMonths: 700, threeMonth3d: 700 } }
  };

  GYM.branches = {};
  GYM.settings = null;
  GYM.products = [];
  GYM.decor = {};
  GYM.ready = false;
  var listeners = [];

  GYM.onData = function (fn) {
    listeners.push(fn);
    if (GYM.ready) { try { fn(GYM); } catch (e) { console.warn(e); } }
  };
  var prodListeners = [];
  GYM.onProducts = function (fn) {
    prodListeners.push(fn);
    if (GYM.products.length) { try { fn(GYM); } catch (e) { console.warn(e); } }
  };
  function emitProducts() {
    prodListeners.forEach(function (f) { try { f(GYM); } catch (e) { console.warn(e); } });
  }

  function emit() {
    listeners.forEach(function (f) { try { f(GYM); } catch (e) { console.warn(e); } });
  }
  /* إظهار/إخفاء صورة الهيدر (صور وزينة الصفحات) */
  var decorStash = [];
  GYM.applyDecor = function (page) {
    var d = GYM.decor || {};
    var cfg = d[page];
    if (cfg === undefined) return;
    var mode = 'show', url = '';
    if (cfg === false) mode = 'hide';
    else if (cfg === true) mode = 'show';
    else if (cfg && typeof cfg === 'object') { mode = cfg.mode || 'show'; url = cfg.url || ''; }

    /* ثلج الهيدر يتبع نفس مفتاح الصورة */
    var snow = document.querySelectorAll('.snow-stream');
    for (var si = 0; si < snow.length; si++) snow[si].style.display = (mode === 'show') ? '' : 'none';

    function findEls() {
      var list = Array.prototype.slice.call(document.querySelectorAll('[data-gym-decor]'));
      if (!list.length) list = Array.prototype.slice.call(document.querySelectorAll('img[src*="t.jpg"]')).slice(0, 1);
      return list;
    }
    var els = findEls();

    if (mode === 'remove') {
      els.forEach(function (el) {
        var wrap = el.closest ? el.closest('.ac-img-wrap') : null;
        var node = wrap || el;
        if (!node.parentNode) return;
        decorStash.push({ html: node.outerHTML, parent: node.parentNode, next: node.nextSibling });
        node.parentNode.removeChild(node);
      });
      return;
    }

    if (!els.length && decorStash.length) {
      var back = decorStash;
      decorStash = [];
      back.forEach(function (s) {
        if (!s.parent || !s.parent.isConnected) return;
        var tmp = document.createElement('div');
        tmp.innerHTML = s.html;
        var node = tmp.firstElementChild;
        if (!node) return;
        if (s.next && s.next.parentNode === s.parent) s.parent.insertBefore(node, s.next);
        else s.parent.appendChild(node);
      });
      els = findEls();
    }

    els.forEach(function (el) {
      var wrap = el.closest ? el.closest('.ac-img-wrap') : null;
      if (!el.getAttribute('data-gym-orig')) el.setAttribute('data-gym-orig', el.getAttribute('src') || '');
      el.style.display = (mode === 'hide') ? 'none' : '';
      if (wrap) wrap.style.display = (mode === 'hide') ? 'none' : '';
      var want = url || el.getAttribute('data-gym-orig');
      if (want && el.getAttribute('src') !== want) el.setAttribute('src', want);
    });
  };

  function esc(s) {
    return String(s == null ? '' : s).replace(/[&<>"]/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c];
    });
  }
  GYM.esc = esc;

  /* 14:00 -> 2:00 مساءً */
  GYM.fmtTime = function (t) {
    if (!t || typeof t !== 'string' || t.indexOf(':') < 0) return t || '';
    var p = t.split(':'), h = parseInt(p[0], 10), m = (p[1] || '00').slice(0, 2);
    if (isNaN(h)) return t;
    var suffix = 'صباحاً';
    if (h === 12) suffix = 'ظهراً';
    else if (h > 12) suffix = 'مساءً';
    var h12 = h % 12; if (h12 === 0) h12 = 12;
    return h12 + ':' + m + ' ' + suffix;
  };

  /* بناء باقات صفحة الدفع من الأسعار */
  GYM.buildPackages = function (branchId) {
    var b = GYM.branches[branchId] || {};
    var dflt = DEFAULT_PRICES[branchId] || DEFAULT_PRICES.kurdy || {};
    var pr = b.prices || dflt;
    function withDef(d, v) {
      var o = {}, k; d = d || {}; v = v || {};
      for (k in d) o[k] = d[k];
      for (k in v) { if (v[k] != null && v[k] !== '') o[k] = v[k]; }
      return o;
    }
    var men = withDef(dflt.men, pr.men), women = withDef(dflt.women, pr.women);
    var pre = branchId === 'elgmalia' ? 'g' : 'k';
    var out = [], n = 1;
    function add(name, num) {
      if (num === '' || num == null || isNaN(Number(num))) return;
      out.push({ id: pre + (n++), name: name, price: Number(num) + ' جنيه', num: Number(num) });
    }
    var six = (women.sixMonth != null && women.sixMonth !== '');
    add('يومي رجال/نساء', men.day != null ? men.day : women.day);
    add('شهر رجال', men.month);
    add('شهرين رجال', men.twoMonths);
    add('شهر نساء' + (six ? ' (3 أيام/أسبوع)' : ''), women.month);
    add('شهرين نساء' + (six ? ' (3 أيام/أسبوع)' : ''), women.twoMonths);
    if (six) {
      add('شهر نساء (6 أيام/أسبوع)', women.sixMonth);
      add('شهرين نساء (6 أيام/أسبوع)', women.sixTwoMonths);
    }
    add('3 شهور رجال (3 أيام/أسبوع)', men.threeMonth3d);
    add('3 شهور نساء (3 أيام/أسبوع)', women.threeMonth3d);
    return out;
  };

  function getPath(obj, path) {
    var parts = path.split('.'), cur = obj;
    for (var i = 0; i < parts.length; i++) {
      if (cur == null) return null;
      cur = cur[parts[i]];
    }
    return cur;
  }

  /* ---- الصفحات: أسعار + مواعيد الفرع ---- */
  GYM.applyBranch = function (branchId) {
    var b = GYM.branches[branchId];
    if (!b) return false;

    document.querySelectorAll('[data-gym-price]').forEach(function (el) {
      var v = getPath(b.prices || {}, el.getAttribute('data-gym-price'));
      if (v != null && v !== '') el.innerHTML = esc(v) + ' <span>جنيه</span>';
    });

    var grid = document.querySelector('[data-gym-schedule]');
    if (grid && b.hours) {
      var m = b.hours.men || {}, w = b.hours.women || {};
      var menTime = m.text ? m.text : (m.from && m.to ? GYM.fmtTime(m.from) + ' - ' + GYM.fmtTime(m.to) : '');
      var html = '<div class="schedule-card"><h3><i class="fas fa-male"></i>مواعيد الرجال</h3>';
      if (menTime) html += '<div class="schedule-time">' + esc(menTime) + '</div>';
      if (m.daysText) html += '<div class="schedule-days"><span class="day-badge">' + esc(m.daysText) + '</span></div>';
      if (m.note) html += '<p class="schedule-note" style="margin-top:15px;color:var(--text-gray);">' + esc(m.note) + '</p>';
      if (m.friday) html += '<p class="schedule-note" style="margin-top:10px;font-weight:600;">الجمعة: ' + esc(m.friday) + '</p>';
      html += '</div>';

      html += '<div class="schedule-card"><h3><i class="fas fa-female"></i>مواعيد النساء</h3>';
      (w.slots || []).forEach(function (s) {
        var t = s.text ? s.text : (s.from && s.to ? GYM.fmtTime(s.from) + ' - ' + GYM.fmtTime(s.to) : '');
        if (t) html += '<div class="schedule-time">' + esc(t) + '</div>';
        if (s.days && s.days.length) {
          html += '<div class="schedule-days">' + s.days.map(function (d) {
            return '<span class="day-badge">' + esc(d) + '</span>';
          }).join('') + '</div>';
        }
      });
      if (w.note) html += '<p class="schedule-note" style="margin-top:12px;">' + esc(w.note) + '</p>';
      html += '</div>';
      grid.innerHTML = html;
    }

    document.querySelectorAll('[data-gym-note]').forEach(function (el) {
      var key = el.getAttribute('data-gym-note');
      var v = key === 'weekNote' ? b.weekNote : b.note;
      if (!v) return;
      var span = el.querySelector('span');
      if (span) span.textContent = v; else el.textContent = v;
    });
    GYM.applyBranchLocation(branchId);
    return true;
  };

  /* ---- لوكيشن الفرع (عنوان + خريطة) ---- */
  GYM.applyBranchLocation = function (branchId) {
    var b = GYM.branches[branchId];
    var loc = (b && b.location) || {};
    var card = document.querySelector('[data-gym-loc]');
    if (!card) return;
    var addr = card.querySelector('[data-gym-addr]');
    var frame = card.querySelector('[data-gym-map]');
    var hasMap = !!(loc.mapUrl || '').trim();
    var hasAddr = !!(loc.address || '').trim();
    if (!hasMap && !hasAddr) { card.hidden = true; return; }
    card.hidden = false;
    if (addr) addr.textContent = hasAddr ? loc.address : '';
    if (frame) {
      if (hasMap) { frame.src = loc.mapUrl; frame.hidden = false; }
      else { frame.hidden = true; }
    }
  };

  /* ---- صفحة الدفع: أرقام التحويل ---- */
  GYM.paymentWa = function () {
    var p = (GYM.settings && GYM.settings.payment) || {};
    var w = p.wa || p.wallet || '01065278069';
    return String(w).replace(/\D/g, '').replace(/^0/, '20');
  };
  GYM.applyKashPayment = function () {
    var p = (GYM.settings && GYM.settings.payment) || {};
    var wallet = p.wallet || '01065278069';
    var bank = p.bank || '2130333000037498';
    var name = p.name || 'خالد محمد احمد احمد';
    document.querySelectorAll('.method-btn').forEach(function (btn) {
      var oc = btn.getAttribute('onclick') || '';
      var m = oc.match(/selectMethod\('([^']+)'/);
      if (!m) return;
      var method = m[1];
      btn.setAttribute('onclick', "selectMethod('" + method + "', '" + (method === 'bank' ? bank : wallet) + "')");
    });
    var dn = document.getElementById('display-number');
    if (dn) dn.textContent = wallet;
    var bi = document.getElementById('bank-info');
    if (bi) bi.textContent = '👤 الاسم: ' + name;
  };

  /* ---- التحميل ---- */
  function loadScript(src) {
    return new Promise(function (ok, no) {
      var s = document.createElement('script');
      s.src = src; s.onload = ok; s.onerror = no;
      document.head.appendChild(s);
    });
  }

  function cacheGet() {
    try { return JSON.parse(localStorage.getItem('gymCache') || 'null'); } catch (e) { return null; }
  }
  function cacheSet() {
    try {
      localStorage.setItem('gymCache', JSON.stringify({ branches: GYM.branches, settings: GYM.settings, products: GYM.products, decor: GYM.decor }));
    } catch (e) {}
  }

  var cached = cacheGet();
  if (cached) {
    if (cached.branches) GYM.branches = cached.branches;
    if (cached.settings) GYM.settings = cached.settings;
    if (cached.products) GYM.products = cached.products;
    if (cached.decor) GYM.decor = cached.decor;
    GYM.ready = true;
  }
  if (GYM.ready) setTimeout(emit, 0);

  if (!CFG || !CFG.projectId) return;

  var V = '10.12.2';
  Promise.all([
    loadScript('https://www.gstatic.com/firebasejs/' + V + '/firebase-app-compat.js'),
    loadScript('https://www.gstatic.com/firebasejs/' + V + '/firebase-firestore-compat.js')
  ]).then(function () {
    var app = firebase.initializeApp(CFG, 'popeye');
    var db = app.firestore();
    try { db.settings({ experimentalAutoDetectLongPolling: true, merge: true }); } catch (e) {}
    db.collection('branches').onSnapshot(function (sn) {
      sn.docs.forEach(function (d) { GYM.branches[d.id] = d.data(); });
      cacheSet(); emit();
    }, function (e) { console.warn('gym data: branches', e && e.code); });
    db.collection('settings').doc('decor').onSnapshot(function (d) {
      GYM.decor = d.exists ? (d.data() || {}) : {};
      cacheSet(); emit();
    }, function (e) { console.warn('gym data: decor', e && e.code); });
    db.collection('settings').doc('main').onSnapshot(function (d) {
      if (d.exists) { GYM.settings = d.data(); }
      cacheSet(); emit();
    }, function (e) { console.warn('gym data: settings', e && e.code); });
    db.collection('products').onSnapshot(function (sn) {
      GYM.products = sn.docs.map(function (d) {
        var o = d.data() || {};
        if (!o.id) o.id = d.id;
        return o;
      });
      cacheSet(); emitProducts();
    }, function (e) { console.warn('gym data: products', e && e.code); });
  }).catch(function (e) { console.warn('gym data: sdk', e); });
})();
