/* ============================================================
   Popeye Gym — أدوات الحساب (تشفير الباسورد ومفاتيح الأعضاء)
   بيستخدمها موقع الحساب ولوحة الإدارة، عشان الاتنين يحسبوا نفس الحاجة.
   ============================================================ */
(function () {
  'use strict';

  var K = [
    0x428a2f98,0x71374491,0xb5c0fbcf,0xe9b5dba5,0x3956c25b,0x59f111f1,0x923f82a4,0xab1c5ed5,
    0xd807aa98,0x12835b01,0x243185be,0x550c7dc3,0x72be5d74,0x80deb1fe,0x9bdc06a7,0xc19bf174,
    0xe49b69c1,0xefbe4786,0x0fc19dc6,0x240ca1cc,0x2de92c6f,0x4a7484aa,0x5cb0a9dc,0x76f988da,
    0x983e5152,0xa831c66d,0xb00327c8,0xbf597fc7,0xc6e00bf3,0xd5a79147,0x06ca6351,0x14292967,
    0x27b70a85,0x2e1b2138,0x4d2c6dfc,0x53380d13,0x650a7354,0x766a0abb,0x81c2c92e,0x92722c85,
    0xa2bfe8a1,0xa81a664b,0xc24b8b70,0xc76c51a3,0xd192e819,0xd6990624,0xf40e3585,0x106aa070,
    0x19a4c116,0x1e376c08,0x2748774c,0x34b0bcb5,0x391c0cb3,0x4ed8aa4a,0x5b9cca4f,0x682e6ff3,
    0x748f82ee,0x78a5636f,0x84c87814,0x8cc70208,0x90befffa,0xa4506ceb,0xbef9a3f7,0xc67178f2
  ];

  function utf8(s) {
    try { return unescape(encodeURIComponent(s)); } catch (e) { return s; }
  }

  function sha256(msg) {
    var s = utf8(String(msg));
    var H = [0x6a09e667,0xbb67ae85,0x3c6ef372,0xa54ff53a,0x510e527f,0x9b05688c,0x1f83d9ab,0x5be0cd19];
    var bytes = [];
    for (var i = 0; i < s.length; i++) bytes.push(s.charCodeAt(i) & 0xff);
    var bitLen = bytes.length * 8;
    bytes.push(0x80);
    while (bytes.length % 64 !== 56) bytes.push(0);
    for (var b = 7; b >= 0; b--) bytes.push((bitLen / Math.pow(2, b * 8)) & 0xff);

    var w = new Array(64);
    for (var off = 0; off < bytes.length; off += 64) {
      for (var t = 0; t < 16; t++) {
        w[t] = (bytes[off + t * 4] << 24) | (bytes[off + t * 4 + 1] << 16) | (bytes[off + t * 4 + 2] << 8) | bytes[off + t * 4 + 3];
      }
      for (t = 16; t < 64; t++) {
        var s0 = (rr(w[t - 15], 7) ^ rr(w[t - 15], 18) ^ (w[t - 15] >>> 3));
        var s1 = (rr(w[t - 2], 17) ^ rr(w[t - 2], 19) ^ (w[t - 2] >>> 10));
        w[t] = (w[t - 16] + s0 + w[t - 7] + s1) | 0;
      }
      var a = H[0], bb = H[1], c = H[2], d = H[3], e = H[4], f = H[5], g = H[6], h = H[7];
      for (t = 0; t < 64; t++) {
        var S1 = (rr(e, 6) ^ rr(e, 11) ^ rr(e, 25));
        var ch = (e & f) ^ (~e & g);
        var t1 = (h + S1 + ch + K[t] + w[t]) | 0;
        var S0 = (rr(a, 2) ^ rr(a, 13) ^ rr(a, 22));
        var maj = (a & bb) ^ (a & c) ^ (bb & c);
        var t2 = (S0 + maj) | 0;
        h = g; g = f; f = e; e = (d + t1) | 0; d = c; c = bb; bb = a; a = (t1 + t2) | 0;
      }
      H[0] = (H[0] + a) | 0; H[1] = (H[1] + bb) | 0; H[2] = (H[2] + c) | 0; H[3] = (H[3] + d) | 0;
      H[4] = (H[4] + e) | 0; H[5] = (H[5] + f) | 0; H[6] = (H[6] + g) | 0; H[7] = (H[7] + h) | 0;
    }
    var out = '';
    for (var i2 = 0; i2 < 8; i2++) out += ('00000000' + (H[i2] >>> 0).toString(16)).slice(-8);
    return out;
  }
  function rr(x, n) { return (x >>> n) | (x << (32 - n)); }

  function digits(v) { return String(v || '').replace(/[^\d]/g, ''); }
  function rnd(n) {
    var out = '', chars = 'abcdef0123456789';
    if (window.crypto && window.crypto.getRandomValues) {
      var arr = new Uint8Array(n);
      window.crypto.getRandomValues(arr);
      for (var i = 0; i < n; i++) out += chars[arr[i] % 16];
      return out;
    }
    for (var j = 0; j < n; j++) out += chars[Math.floor(Math.random() * 16)];
    return out;
  }

  var ROUNDS = 1500;

  window.GYM_AUTH = {
    digits: digits,
    sha256: sha256,
    /* إيميل الدخول الداخلي: الباسورد بيتحفظ في Firebase Auth، مش في قاعدة البيانات */
    memberEmail: function (phone) { return 'm' + digits(phone) + '@members.popeye-gym.app'; },
    /* مفتاح مستند العضو (قديم — سايبينه للتوافق) */
    phoneKey: function (phone) { return sha256('popeye-gym:' + digits(phone)).slice(0, 32); },
    newSalt: function () { return rnd(24); },
    newToken: function () { return rnd(40); },
    hashPass: function (pass, salt) {
      var h = salt + ':' + String(pass);
      for (var i = 0; i < ROUNDS; i++) h = sha256(h);
      return h;
    }
  };
})();
