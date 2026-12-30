/* ============================================================
   Popeye Gym — الإشعارات داخل الموقع (بريد الأعضاء)
   بيشتغل على أي صفحة: بيظهر أيقونة البريد لو العضو مسجّل دخول،
   وبيعدّ الإشعارات اللي لسه مقروءة، وبيولّد تنبيهات التجديد.
   البيانات: notifications/{uid}/items/{id}
   ============================================================ */
(function () {
  'use strict';

  var V = '10.12.2';
  var CFG = window.GYM_FIREBASE_CONFIG || null;
  var HINT = 'gym_notify_hint';       /* آخر uid عرفناه — عشان الأيقونة تظهر فورًا */
  var S = { uid: null, member: null, unread: 0, loaded: false, ready: false };
  var db = null, auth = null;
  var bootP = null, watchOn = false;
  var onState = [];
  var buttons = [];

  function hint() { try { return localStorage.getItem(HINT) || ''; } catch (e) { return ''; } }
  function setHint(v) { try { if (v) localStorage.setItem(HINT, v); else localStorage.removeItem(HINT); } catch (e) {} }

  function load(src) {
    return new Promise(function (res, rej) {
      var s = document.createElement('script');
      s.src = src; s.async = false;
      s.onload = function () { res(); };
      s.onerror = function () { rej(new Error('load fail')); };
      document.head.appendChild(s);
    });
  }

  function boot() {
    if (bootP) return bootP;
    bootP = new Promise(function (resolve) {
      function ready() {
        var app = null;
        try { app = window.firebase.app(); } catch (e1) { app = null; }
        if (!app) {
          try { app = window.firebase.initializeApp(CFG); } catch (e2) { app = null; }
        }
        if (!app) { resolve(null); return; }
        try {
          db = app.firestore();
          auth = app.auth();
        } catch (e3) { resolve(null); return; }
        auth.onAuthStateChanged(function (u) {
          S.uid = u ? u.uid : null;
          S.loaded = true;
          S.ready = true;
          if (!S.uid) {
            S.member = null; S.unread = 0; setHint('');
            paint(); emit(); resolve(S);
            return;
          }
          setHint(S.uid);
          paint();
          db.collection('members').doc(S.uid).get().then(function (d) {
            S.member = d.exists ? d.data() : null;
            paint(); emit(); resolve(S);
            watchUnread();
            ensureRenewal();
          }).catch(function () { paint(); emit(); resolve(S); });
        });
      }
      /* لازم الاتنين مع بعض: Firestore وAuth. لو الصفحة حمّلت واحد بس
         (زي الرئيسية) لازم نكمّل التاني قبل ما نقرا الجلسة، وإلا مفيش auth خالص. */
      function sdkReady() {
        return !!(window.firebase
          && typeof window.firebase.firestore === 'function'
          && typeof window.firebase.auth === 'function');
      }
      function loadMissing() {
        var files = [];
        if (!window.firebase || typeof window.firebase.initializeApp !== 'function') files.push('firebase-app-compat.js');
        if (!window.firebase || typeof window.firebase.firestore !== 'function') files.push('firebase-firestore-compat.js');
        if (!window.firebase || typeof window.firebase.auth !== 'function') files.push('firebase-auth-compat.js');
        return Promise.all(files.map(function (f) {
          return load('https://www.gstatic.com/firebasejs/' + V + '/' + f);
        }));
      }
      if (sdkReady()) { ready(); return; }
      var tries = 0;
      var iv = setInterval(function () {
        tries++;
        if (sdkReady()) { clearInterval(iv); ready(); return; }
        if (tries > 6) {
          clearInterval(iv);
          loadMissing().then(function () {
            if (sdkReady()) ready(); else resolve(null);
          }).catch(function () { resolve(null); });
        }
      }, 250);
    });
    return bootP;
  }


  /* ستايل أيقونة البريد — بيتحط لوحده عشان كل الصفحات تبقى زي بعض */
  var CSS = '' +
    '.gym-mail{position:relative;display:none;align-items:center;justify-content:center;' +
      'width:40px;height:40px;border-radius:50%;background:rgba(255,255,255,.14);color:#fff;' +
      'font-size:.92rem;border:0;cursor:pointer;flex:0 0 auto;padding:0;line-height:1;' +
      'box-shadow:inset 0 0 0 1px rgba(255,255,255,.22);transition:background .2s,transform .2s}' +
    '.gym-mail.on{display:inline-flex}' +
    '.gym-mail:hover{background:rgba(255,255,255,.24);transform:translateY(-1px)}' +
    '.gym-mail.has-new{background:rgba(255,255,255,.2)}' +
    '.gym-mail .gym-mail-badge{position:absolute;top:-5px;left:-5px;min-width:18px;height:18px;' +
      'border-radius:9px;background:#DC143C;color:#fff;font-size:.6rem;font-weight:900;' +
      'display:flex;align-items:center;justify-content:center;padding:0 4px;line-height:1;' +
      'box-shadow:0 0 0 2px rgba(255,255,255,.85);font-family:Cairo,system-ui,sans-serif}' +
    '.gym-mail-fixed{position:fixed;top:12px;left:12px;z-index:70;background:rgba(12,14,20,.5);' +
      '-webkit-backdrop-filter:blur(8px);backdrop-filter:blur(8px);box-shadow:inset 0 0 0 1px rgba(255,255,255,.16)}' +
    '.gym-mail-fixed:hover{background:rgba(12,14,20,.72)}' +
    '.gym-mail-fixed .gym-mail-badge{box-shadow:0 0 0 2px #07080C}' +
    /* المساحة جوه هيدر الرئيسية: الأيقونة جنب البحث من غير ما تزحمه */
    '.gym-mail-slot{display:flex;align-items:center;flex:0 0 auto}' +
    /* ===== البار السفلي العائم ===== */
    '.gym-bar{position:fixed;bottom:calc(14px + env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);' +
      'display:none;align-items:center;gap:4px;padding:7px;border-radius:999px;z-index:90;' +
      'background:rgba(9,10,15,.92);-webkit-backdrop-filter:blur(16px);backdrop-filter:blur(16px);' +
      'box-shadow:0 20px 44px -16px rgba(0,0,0,.85), inset 0 1px 0 rgba(255,255,255,.07)}' +
    '.gym-bar.on{display:flex}' +
    '.gym-bar a{position:relative;width:58px;height:46px;border-radius:999px;display:flex;align-items:center;' +
      'justify-content:center;color:#AEB8C7;font-size:1.05rem;text-decoration:none;transition:color .2s,background .25s,transform .2s}' +
    '.gym-bar a:active{transform:scale(.96)}' +
    '.gym-bar a.active{background:linear-gradient(140deg,#E8153F,#A50E2B);color:#fff;' +
      'box-shadow:0 12px 24px -12px rgba(220,20,60,.95)}' +
    '.gym-bar .gym-mail-badge{position:absolute;top:6px;right:12px;min-width:17px;height:17px;border-radius:9px;' +
      'background:#DC143C;color:#fff;font-size:.58rem;font-weight:900;display:flex;align-items:center;' +
      'justify-content:center;padding:0 4px;line-height:1;box-shadow:0 0 0 2px #0A0B10;font-family:Cairo,system-ui,sans-serif}' +
    '.gym-bar a.active .gym-mail-badge{background:#fff;color:#DC143C;box-shadow:0 0 0 2px #A50E2B}' +
    '.gym-bar-spacer{display:none}' +
    '@media(max-width:700px){.gym-mail{display:none!important}.gym-bar-spacer{display:block;height:84px}' +
      '.has-gym-bar .panel-in{padding-bottom:110px!important}' +
      '.has-gym-bar .wrap{padding-bottom:104px!important}}' +
    '.header-top-right{display:flex!important;align-items:center;gap:.55rem}' +
    '.header-top-right .hdr-search{flex:1 1 auto!important;width:auto!important;min-width:0!important}' +
    '.top-in .gym-mail-slot{margin-left:.15rem}' +
    /* لحد ما نعرف الجلسة: زرار الدخول مخفي (من غير ما يهتز) */
    'html.gym-auth-wait [data-hide-when-in]{visibility:hidden!important}' +
    '@media(max-width:700px){.header-top-right .hdr-search{width:auto!important}';

  function injectCSS() {
    if (document.getElementById('gym-mail-css')) return;
    var st = document.createElement('style');
    st.id = 'gym-mail-css';
    st.textContent = CSS;
    document.head.appendChild(st);
  }

  function emit() { onState.forEach(function (f) { try { f(S); } catch (e) {} }); }

  /* ---------- عدّاد غير المقروء ---------- */
  function watchUnread() {
    if (watchOn || !db || !S.uid) return;
    watchOn = true;
    db.collection('notifications').doc(S.uid).collection('items')
      .where('read', '==', false)
      .onSnapshot(function (snap) {
        S.unread = snap.size;
        paint();
        emit();
      }, function () {
        /* قاعدة البيانات مش سامحة — منخبي الأيقونة ومش بنقفل الصفحة */
        setHint('');
        watchOn = false;
      });
  }

  /* ---------- زر الهيدر ---------- */
  function build(btn) {
    btn.innerHTML = '<i class="fas fa-envelope"></i><span class="gym-mail-badge" hidden>0</span>';
    btn.addEventListener('click', function () { location.href = 'notifications.html'; });
    return btn;
  }

  function mount(slot) {
    var btn = document.createElement('button');
    btn.type = 'button';
    btn.className = 'gym-mail';
    btn.setAttribute('aria-label', 'الإشعارات');
    build(btn);
    if (slot) slot.appendChild(btn); else document.body.appendChild(btn);
    buttons.push(btn);
    paint();
    return btn;
  }

  /* أي زر «تسجيل الدخول» بيتشال خالص وهو مسجّل، ويرجع بعد الخروج.
     القرار بيتم من onAuthStateChanged بس — مفيش تخمين من آخر جلسة معروفة. */
  function paintAuth() {
    if (!S.ready) return;                       /* لحد ما الجلسة تتحسم، الزرار مخفي بالـ CSS */
    document.documentElement.classList.remove('gym-auth-wait');
    var signed = !!S.uid;
    var els = document.querySelectorAll('[data-hide-when-in]');
    for (var i = 0; i < els.length; i++) els[i].style.display = signed ? 'none' : '';
    var outs = document.querySelectorAll('[data-show-when-in]');
    for (var j = 0; j < outs.length; j++) outs[j].style.display = signed ? '' : 'none';
  }

  /* أي جزء من الصفحة بيترسم بعد الجلسة (هيدر، بار، سلايدر) بيتظبط تاني */
  var paintT = null;
  function repaint() {
    if (paintT) return;
    paintT = setTimeout(function () { paintT = null; paintAuth(); }, 60);
  }
  function watchDom() {
    if (!window.MutationObserver || !document.body) return;
    try {
      new MutationObserver(repaint).observe(document.body, { childList: true, subtree: true });
    } catch (e) {}
    window.addEventListener('pageshow', repaint);
    document.addEventListener('visibilitychange', function () { if (!document.hidden) repaint(); });
  }

  function paint() {
    paintAuth();
    /* من غير جلسة مسجّلة: مفيش أيقونة ولا زر إشعارات خالص */
    var show = !!S.uid;
    var bm = document.getElementById('gymBarMail');
    if (bm) bm.style.display = show ? '' : 'none';
    buttons.forEach(function (b) {
      b.classList.toggle('on', show);
      var badge = b.querySelector('.gym-mail-badge');
      if (!badge) return;
      var n = S.unread || 0;
      if (n > 0 && show) {
        badge.hidden = false;
        badge.textContent = n > 9 ? '9+' : String(n);
      } else {
        badge.hidden = true;
      }
      b.classList.toggle('has-new', n > 0 && show);
    });
    if (barBadge) {
      var m = S.unread || 0;
      barBadge.hidden = !(m > 0);
      barBadge.textContent = m > 9 ? '9+' : String(m);
    }
  }

  /* ---------- البار السفلي ---------- */
  var bar = null, barBadge = null;

  function buildBar() {
    if (bar) return;
    var page = (location.pathname.split('/').pop() || 'index.html').toLowerCase();
    bar = document.createElement('nav');
    bar.className = 'gym-bar';
    bar.setAttribute('aria-label', 'تنقل سريع');
    bar.innerHTML =
      '<a href="index.html" data-bar="home" title="الرئيسية"><i class="fas fa-house"></i></a>' +
      '<a href="notifications.html" data-bar="mail" id="gymBarMail" title="الإشعارات"><i class="fas fa-envelope"></i><span class="gym-mail-badge" hidden>0</span></a>' +
      '<a href="account.html" data-bar="me" title="حسابي"><i class="fas fa-user"></i></a>';
    document.body.appendChild(bar);
    var sp = document.createElement('div');
    sp.className = 'gym-bar-spacer';
    document.body.appendChild(sp);
    barBadge = bar.querySelector('.gym-mail-badge');
    var bm0 = document.getElementById('gymBarMail');
    if (bm0 && !S.uid) bm0.style.display = 'none';
    var map = { 'index.html': 'home', '': 'home', 'notifications.html': 'mail', 'account.html': 'me' };
    var active = map[page] || '';
    if (active) {
      var a = bar.querySelector('[data-bar="' + active + '"]');
      if (a) a.classList.add('active');
    }
    bar.classList.add('on');
    document.body.classList.add('has-gym-bar');
  }

  /* ---------- إنشاء إشعار ---------- */
  function put(uid, id, data) {
    if (!db || !uid) return Promise.resolve(false);
    var ref = db.collection('notifications').doc(uid).collection('items').doc(id);
    return ref.get().then(function (d) {
      if (d.exists) return false;
      return ref.set(data).then(function () { return true; });
    }).catch(function () { return false; });
  }

  function push(obj) {
    if (!S.uid) return Promise.resolve(false);
    /* لو اتبعت مفتاح ثابت (زي اللفة) بنستخدمه — عشان مفيش إشعار مكرر لنفس الحدث */
    var id = obj.id ? String(obj.id) : ('n' + Date.now().toString(36) + Math.random().toString(36).slice(2, 7));
    return put(S.uid, id, {
      title: obj.title || 'إشعار',
      body: obj.body || '',
      kind: obj.kind || 'system',
      read: false,
      createdAtMs: Date.now()
    });
  }

  /* ---------- تنبيهات التجديد ----------
     نص المدة: إشعار | آخر 10 أيام: إشعار | آخر 3 أيام: إشعار كل يوم */
  function fmtDate(ms) {
    try {
      var d = new Date(ms);
      return ('0' + d.getDate()).slice(-2) + '/' + ('0' + (d.getMonth() + 1)).slice(-2) + '/' + d.getFullYear();
    } catch (e) { return ''; }
  }

  function ensureRenewal() {
    var m = S.member, uid = S.uid;
    if (!m || !uid) return;
    var end = Number(m.subEndMs) || 0;
    if (!end) return;
    var start = Number(m.subStartMs) || (end - 30 * 86400000);
    var now = Date.now();
    var DAY = 86400000;
    var daysLeft = Math.ceil((end - now) / DAY);
    var stamp = new Date(end).toISOString().slice(0, 10);
    var jobs = [];

    if (now < end) {
      var term = Math.max(DAY, end - start);
      if (now >= start + term / 2) {
        jobs.push(['half-' + stamp, {
          title: 'نص اشتراكك خلص',
          body: 'فاضل نص المدة على آخر الاشتراك (' + fmtDate(end) + '). تقدر تجدّد من صفحة الاشتراك في أي وقت.',
          kind: 'renewal'
        }]);
      }
      if (daysLeft <= 10 && daysLeft > 3) {
        jobs.push(['d10-' + stamp, {
          title: 'فاضل ' + daysLeft + ' يوم على اشتراكك',
          body: 'اشتراكك بينتهي ' + fmtDate(end) + '. جدّد دلوقتي عشان ما تقطعش التمرين.',
          kind: 'renewal'
        }]);
      }
      if (daysLeft <= 3) {
        jobs.push(['d3-' + stamp + '-' + new Date().toISOString().slice(0, 10), {
          title: 'فاضل ' + (daysLeft > 0 ? daysLeft + ' يوم' : 'ساعات') + ' على اشتراكك',
          body: 'اشتراكك بينتهي ' + fmtDate(end) + '. جدّد النهاردة عشان تكمّل من غير انقطاع.',
          kind: 'renewal'
        }]);
      }
    } else {
      jobs.push(['expired-' + stamp, {
        title: 'اشتراكك خلص',
        body: 'اشتراكك كان بينتهي ' + fmtDate(end) + '. جدّد من صفحة الاشتراك وارجع كمّل تمرينك.',
        kind: 'renewal'
      }]);
    }

    var i = 0;
    (function next() {
      if (i >= jobs.length) return;
      var j = jobs[i++];
      put(uid, j[0], {
        title: j[1].title, body: j[1].body, kind: j[1].kind,
        read: false, createdAtMs: Date.now(), auto: true
      }).then(next, next);
    })();
  }

  /* ---------- واجهة برمجية ---------- */
  window.GYM_NOTIFY = {
    boot: boot,
    mount: mount,
    push: push,
    state: function () { return S; },
    onState: function (fn) { onState.push(fn); if (S.loaded) { try { fn(S); } catch (e) {} } },
    fmtDate: fmtDate,
    /* مستخدمة في صفحة الإشعارات */
    list: function () {
      if (!S.uid || !db) return Promise.resolve([]);
      return db.collection('notifications').doc(S.uid).collection('items')
        .limit(80).get().then(function (snap) {
          var out = [];
          snap.forEach(function (d) {
            var v = d.data() || {};
            v.id = d.id;
            out.push(v);
          });
          out.sort(function (a, b) { return (Number(b.createdAtMs) || 0) - (Number(a.createdAtMs) || 0); });
          return out;
        });
    },
    markRead: function (ids) {
      if (!S.uid || !db || !ids || !ids.length) return Promise.resolve(0);
      var col = db.collection('notifications').doc(S.uid).collection('items');
      return Promise.all(ids.map(function (id) {
        return col.doc(id).set({ read: true }, { merge: true }).catch(function () {});
      })).then(function () { return ids.length; });
    }
  };

  /* تشغيل تلقائي: الأيقونة بتتحط في أي عنصر عليه data-gym-notify */
  function auto() {
    document.documentElement.classList.add('gym-auth-wait');
    watchDom();
    /* شبكة أمان: لو Firebase ما حملش خالص، منسيبش الزرار مخفي للأبد */
    setTimeout(function () {
      if (!S.ready) { S.ready = true; paintAuth(); }
    }, 6000);
    if (document.body && document.body.hasAttribute('data-gym-notify-off')) { injectCSS(); buildBar(); boot(); return; }
    injectCSS();
    buildBar();
    var slots = document.querySelectorAll('[data-gym-notify]');
    if (slots.length) {
      for (var i = 0; i < slots.length; i++) mount(slots[i]);
    } else {
      var b = mount(null);
      b.classList.add('gym-mail-fixed');
    }
    boot();
  }

  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', auto);
  else auto();
})();
