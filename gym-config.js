/* ============================================================
   Popeye Gym - إعدادات Firebase (مشروع popeye-gym-f5dab)
   ============================================================ */
window.GYM_FIREBASE_CONFIG = {
  apiKey: "AIzaSyC9qml4udH3DE1VZHJrORXIT2qr0BJ6RIU",
  authDomain: "popeye-gym-f5dab.firebaseapp.com",
  projectId: "popeye-gym-f5dab",
  storageBucket: "popeye-gym-f5dab.firebasestorage.app",
  messagingSenderId: "460740215657",
  appId: "1:460740215657:web:edabc1ee50b09adbc873f8"
};

/* إيميل الأدمن اللي بيدخل بيه اللوحة (نفس الإيميل في قواعد Firestore) */
window.GYM_ADMIN_EMAIL = 'popeygem@gmail.com';

/* ============================================================
   مفاتيح تشغيل/إيقاف — بتتقلب بعد ما قواعد Firebase تنزل
   accounts: تسجيل ودخول الأعضاء | subscribe: صفحة الاشتراك وطلبات الدفع
   ============================================================ */
window.GYM_FLAGS = {
  accounts: false,
  subscribe: false
};
