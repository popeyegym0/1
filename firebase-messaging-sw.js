/* ============================================================
   Popeye Gym — Service Worker لإشعارات الويب (Firebase Cloud Messaging)
   بيشتغل والموقع مقفول. الملف لازم يكون في جذر الموقع.
   ============================================================ */
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-app-compat.js');
importScripts('https://www.gstatic.com/firebasejs/10.12.2/firebase-messaging-compat.js');

firebase.initializeApp({
  apiKey: "AIzaSyC9qml4udH3DE1VZHJrORXIT2qr0BJ6RIU",
  authDomain: "popeye-gym-f5dab.firebaseapp.com",
  projectId: "popeye-gym-f5dab",
  storageBucket: "popeye-gym-f5dab.firebasestorage.app",
  messagingSenderId: "460740215657",
  appId: "1:460740215657:web:edabc1ee50b09adbc873f8"
});

var messaging = firebase.messaging();

/* لو الرسالة جاية من غير قسم notification (data only) بنعرضها بنفسنا */
messaging.onBackgroundMessage(function (payload) {
  var d = (payload && payload.data) || {};
  if (!d.title) return;
  self.registration.showNotification(d.title, {
    body: d.body || '',
    icon: 'images/logo.png',
    badge: 'images/logo.png',
    dir: 'rtl',
    lang: 'ar',
    tag: d.tag || undefined,
    data: { url: d.url || 'notifications.html' }
  });
});

self.addEventListener('notificationclick', function (e) {
  e.notification.close();
  var url = (e.notification.data && e.notification.data.url) || 'notifications.html';
  e.waitUntil(
    clients.matchAll({ type: 'window', includeUncontrolled: true }).then(function (list) {
      for (var i = 0; i < list.length; i++) {
        if (list[i].url.indexOf(url) > -1 && 'focus' in list[i]) return list[i].focus();
      }
      if (clients.openWindow) return clients.openWindow(url);
    })
  );
});
