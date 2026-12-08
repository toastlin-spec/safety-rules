/* ============================================================
   加密版啟動程式：輸入公司提供的密碼 → 在手機上解密守則內容 → 啟動 App
   密碼不會上傳；解鎖後的金鑰只存在本機，之後開啟（含離線）不必再輸入。
   ============================================================ */
(function () {
  'use strict';
  var ENC = window.SAFETY_ENC;
  if (!ENC || window.SAFETY_DATA) return; // 未加密版本，不需要解鎖

  var STORE = 'sh-unlock-v1';
  var view = document.getElementById('view');

  function b64ToBytes(s) { var bin = atob(s), u = new Uint8Array(bin.length); for (var i = 0; i < bin.length; i++) u[i] = bin.charCodeAt(i); return u; }
  function bytesToB64(u) { var s = ''; for (var i = 0; i < u.length; i++) s += String.fromCharCode(u[i]); return btoa(s); }

  function deriveKey(password) {
    var enc = new TextEncoder().encode(password.normalize('NFKC'));
    return crypto.subtle.importKey('raw', enc, 'PBKDF2', false, ['deriveBits']).then(function (base) {
      return crypto.subtle.deriveBits({ name: 'PBKDF2', hash: 'SHA-256', salt: b64ToBytes(ENC.salt), iterations: ENC.iter }, base, 256);
    }).then(function (bits) { return new Uint8Array(bits); });
  }
  function decrypt(raw) {
    return crypto.subtle.importKey('raw', raw, 'AES-GCM', false, ['decrypt']).then(function (key) {
      return crypto.subtle.decrypt({ name: 'AES-GCM', iv: b64ToBytes(ENC.iv) }, key, b64ToBytes(ENC.ct));
    }).then(function (buf) { return JSON.parse(new TextDecoder().decode(buf)); });
  }
  function start(payload) {
    window.SAFETY_DATA = payload.data;
    window.SAFETY_IMG = payload.img || {};
    document.body.classList.remove('locked');
    window.__startSafetyApp();
  }

  function showLock(message) {
    document.body.classList.add('locked');
    var supported = window.crypto && crypto.subtle && window.TextEncoder;
    view.innerHTML =
      '<section class="lock">' +
      '<img class="lock-logo" src="icons/icon-192.png" alt="" width="84" height="84">' +
      '<h1>安全衛生工作守則</h1>' +
      '<p class="lock-sub">員工專用・請輸入公司提供的密碼</p>' +
      (supported ?
        '<form class="lock-form" autocomplete="off">' +
        '<label class="sr-only" for="pw">密碼</label>' +
        '<div class="lock-field"><input id="pw" name="pw" type="password" required autocapitalize="none" autocorrect="off" spellcheck="false" enterkeyhint="go" placeholder="輸入密碼">' +
        '<button type="button" class="lock-eye" aria-label="顯示密碼" aria-pressed="false">顯示</button></div>' +
        '<p class="lock-msg" role="alert">' + (message || '') + '</p>' +
        '<button class="btn block lock-go" type="submit">解鎖</button></form>' +
        '<p class="lock-note">只需輸入一次，之後沒有網路也能開啟。<br>忘記密碼請洽單位主管或安衛人員。</p>'
        : '<p class="lock-msg">這個瀏覽器無法解鎖，請改用手機內建的 Safari（iPhone）或 Chrome（Android）開啟。</p>') +
      '</section>';
    if (!supported) return;
    var form = view.querySelector('form'), input = view.querySelector('#pw'), msg = view.querySelector('.lock-msg'), go = view.querySelector('.lock-go'), eye = view.querySelector('.lock-eye');
    eye.addEventListener('click', function () {
      var show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      eye.textContent = show ? '隱藏' : '顯示';
      eye.setAttribute('aria-pressed', String(show));
      input.focus();
    });
    form.addEventListener('submit', function (e) {
      e.preventDefault();
      var pw = input.value.trim();
      if (!pw) return;
      go.disabled = true; go.textContent = '解鎖中…'; msg.textContent = '';
      var raw;
      deriveKey(pw).then(function (k) { raw = k; return decrypt(k); }).then(function (payload) {
        try { localStorage.setItem(STORE, JSON.stringify({ salt: ENC.salt, k: bytesToB64(raw) })); } catch (err) {}
        start(payload);
      }).catch(function () {
        go.disabled = false; go.textContent = '解鎖';
        msg.textContent = '密碼不正確，請再試一次。';
        input.select();
        if (navigator.vibrate) navigator.vibrate([30, 40, 30]);
      });
    });
    setTimeout(function () { input.focus(); }, 50);
  }

  // 已解鎖過：直接用本機保存的金鑰解密
  var saved = null;
  try { saved = JSON.parse(localStorage.getItem(STORE) || 'null'); } catch (e) {}
  if (saved && saved.k && window.crypto && crypto.subtle) {
    if (saved.salt !== ENC.salt) {
      localStorage.removeItem(STORE);
      showLock('守則已更新密碼，請重新輸入。');
      return;
    }
    document.body.classList.add('locked');
    view.innerHTML = '<p class="lock-wait">載入中…</p>';
    decrypt(b64ToBytes(saved.k)).then(start).catch(function () {
      localStorage.removeItem(STORE);
      showLock('請重新輸入密碼。');
    });
  } else {
    showLock();
  }
})();
