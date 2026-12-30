/* ============================================================
   Popeye Gym — تفعيل إشعارات الويب (Firebase Cloud Messaging)
   بيظهر في صفحة الإشعارات: زرار «فعّل الإشعارات» + حفظ التوكن.
   التوكن بيتحفظ في members/{uid}.pushToken
   ============================================================ */
import { initializeApp, getApps, getApp } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-app.js';
import { getMessaging, getToken, isSupported } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging.js';
import { getFirestore, doc, setDoc } from 'https://www.gstatic.com/firebasejs/10.12.2/firebase-firestore.js';

var VAPID = 'BHC3-zc7wtkhM3H_peiMOXJQuSIi9b95r39_vbr5XbBLd0V6Uop0Y78RGy67Tj1M-oCNEfNJIcgytE6kmcLkRFs';
var CFG = window.GYM_FIREBASE_CONFIG || null;
var CSS_ID = 'gym-push-css';

function css() {
  if (document.getElementById(CSS_ID)) return;
  var s = document.createElement('style');
  s.id = CSS_ID;
  s.textContent =
    '.gp-wrap{display:flex;align-items:center;gap:12px;flex-wrap:wrap;padding:14px 4px 16px;font-family:Cairo,sans-serif;direction:rtl}' +
    '.gp-txt{flex:1 1 220px;min-width:0}' +
    '.gp-txt b{display:block;font-size:15px;font-weight:800;color:#F4F6FA}' +
    '.gp-txt span{display:block;font-size:12.5px;color:#98A1B2;margin-top:2px;line-height:1.7}' +
    '.gp-btn{flex:0 0 auto;background:#DC143C;color:#fff;border:0;border-radius:999px;padding:11px 22px;font-family:Cairo,sans-serif;font-size:14px;font-weight:800;cursor:pointer;box-shadow:0 6px 16px rgba(220,20,60,.28)}' +
    '.gp-btn:active{transform:scale(.97)}' +
    '.gp-btn[disabled]{opacity:.6;box-shadow:none}' +
    '.gp-ok{color:#22C55E;font-weight:800;font-size:13.5px}' +
    '.gp-note{font-size:12px;color:#6B7484;line-height:1.8}';
  document.head.appendChild(s);
}

function app() {
  if (!CFG) return null;
  try { return getApps().length ? getApp() : initializeApp(CFG); } catch (e) { return null; }
}

function isIOS() {
  var ua = navigator.userAgent || '';
  return /iPad|iPhone|iPod/.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
}
function isStandalone() {
  return (window.navigator.standalone === true) ||
    (window.matchMedia && window.matchMedia('(display-mode: standalone)').matches);
}

var S = { el: null, uid: null, state: 'idle', msg: '' };

function paint() {
  if (!S.el) return;
  var box = S.el;
  if (!S.uid) { box.innerHTML = ''; box.hidden = true; return; }
  box.hidden = false;

  if (S.state === 'unsupported') {
    box.innerHTML = '<div class="gp-note">متصفحك مش بيدعم إشعارات الموقع.</div>';
    return;
  }
  if (S.state === 'ios-install') {
    box.innerHTML = '<div class="gp-txt"><b>إشعارات الموبايل</b>' +
      '<span>على الآيفون: اضغط زر المشاركة في سفاري ← «إضافة إلى الشاشة الرئيسية»، ' +
      'وبعدين افتح الموقع من الأيقونة الجديدة وفعّل الإشعارات من هنا.</span></div>';
    return;
  }
  if (S.state === 'on') {
    box.innerHTML = '<div class="gp-txt"><b>إشعارات الموبايل</b>' +
      '<span class="gp-ok">مفعّلة ✓ هتوصلك إشعارات التجديد والجوايز حتى لو الموقع مقفول.</span></div>';
    return;
  }
  if (S.state === 'busy') {
    box.innerHTML = '<div class="gp-txt"><b>إشعارات الموبايل</b>' +
      '<span>بنجهّز الإشعارات...</span></div>';
    return;
  }
  if (S.state === 'denied') {
    box.innerHTML = '<div class="gp-txt"><b>إشعارات الموبايل</b>' +
      '<span>الإشعارات مقفولة من إعدادات المتصفح. افتح إعدادات الموقع في المتصفح واسمح بالإشعارات.</span></div>';
    return;
  }
  box.innerHTML = '<div class="gp-txt"><b>إشعارات الموبايل</b>' +
    '<span>فعّل الإشعارات عشان يوصلك تنبيه التجديد والجايزة حتى لو الموقع مقفول.</span></div>' +
    '<button class="gp-btn" id="gpBtn">فعّل الإشعارات</button>';
  var b = box.querySelector('#gpBtn');
  if (b) b.addEventListener('click', enable);
}

async function saveToken(uid, token) {
  var a = app(); if (!a) return false;
  try {
    var db = getFirestore(a);
    await setDoc(doc(db, 'members', uid), { pushToken: token, pushTokenAt: Date.now() }, { merge: true });
    return true;
  } catch (e) { return false; }
}

/* بترجّع التوكن بعد ما تسجّل الـ service worker وتحفظ التوكن */
async function ensureToken() {
  var ok = await isSupported();
  if (!ok) return null;
  var a = app(); if (!a) return null;
  var reg = await navigator.serviceWorker.register('firebase-messaging-sw.js', { scope: './' });
  var token = await getToken(getMessaging(a), { vapidKey: VAPID, serviceWorkerRegistration: reg });
  if (!token) return null;
  if (S.uid) await saveToken(S.uid, token);
  return token;
}

async function enable() {
  if (S.state === 'busy') return;
  S.state = 'busy'; paint();
  var btn = S.el && S.el.querySelector('#gpBtn');
  if (btn) { btn.disabled = true; btn.textContent = '...'; }

  try {
    var perm = await Notification.requestPermission();
    if (perm !== 'granted') { S.state = 'denied'; paint(); return; }
    var token = await ensureToken();
    S.state = token ? 'on' : 'idle'; paint();
  } catch (e) {
    S.state = 'idle'; paint();
  }
}

/* لو الإذن متاح بالفعل، بنجيب التوكن بهدوء بدل ما نظهر الزرار */
async function silent() {
  try {
    var token = await ensureToken();
    S.state = token ? 'on' : 'idle'; paint();
  } catch (e) { S.state = 'idle'; paint(); }
}

function mount(el) {
  S.el = el;
  css();
  if (!('serviceWorker' in navigator) || !('Notification' in window)) { S.state = 'unsupported'; paint(); return; }
  if (isIOS() && !isStandalone()) { S.state = 'ios-install'; paint(); return; }
  if (Notification.permission === 'granted') { S.state = 'busy'; paint(); silent(); }
  else if (Notification.permission === 'denied') { S.state = 'denied'; paint(); }
  else { S.state = 'idle'; paint(); }

  /* uid من جلسة الدخول الحالية (gym-auth / gym-notify بيستخدموا compat) */
  function withAuth(fb) {
    try {
      fb.auth().onAuthStateChanged(function (u) {
        S.uid = u ? u.uid : null;
        paint();
      });
    } catch (e) {}
  }
  function waitFb() {
    if (window.firebase && window.firebase.auth) { withAuth(window.firebase); return; }
    setTimeout(waitFb, 300);
  }
  waitFb();
}

window.GYM_PUSH = { mount: mount, enable: enable, state: function () { return S; } };

(function auto() {
  function go() {
    var el = document.querySelector('[data-gym-push]');
    if (el) mount(el);
  }
  if (document.readyState === 'loading') document.addEventListener('DOMContentLoaded', go);
  else go();
})();
