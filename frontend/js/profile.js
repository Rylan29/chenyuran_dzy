/* ============================================================
   作者：陈禹燃  学号：24001010325
   建立时间：2026-12-07
   使用模型：DeepSeek-V4.1-Flash
   功能名称：腾讯视频复刻·个人中心脚本
   功能简介：有 token 时请求 /api/user/profile 与 /api/user/favorites，
              展示昵称、打码手机号、追剧 / 收藏数量；无 token 显示未登录态；
              退出登录调用 POST /api/user/logout，失败也会清除本地登录态。
   ============================================================ */

(function (window, document) {
  'use strict';

  var UTIL = window.CYR_UTIL;
  var CYR = window.CYR || {};

  var guestBox = document.getElementById('cyr_guest');
  var memberBox = document.getElementById('cyr_member');
  var vipBox = document.getElementById('cyr_vip');
  var statsBox = document.getElementById('cyr_stats');
  var logoutBtn = document.getElementById('cyr_logout');
  var avatarBox = document.getElementById('cyr_avatar');
  var nicknameEl = document.getElementById('cyr_nickname');
  var phoneEl = document.getElementById('cyr_phone');
  var followEl = document.getElementById('cyr_stat_follow');
  var favEl = document.getElementById('cyr_stat_fav');
  var historyEl = document.getElementById('cyr_stat_history');
  var roleBadge = document.getElementById('cyr_role_badge');
  var adminZone = document.getElementById('cyr_admin_zone');

  var sessionSeq = 0;
  var followCount = 0;
  var favCount = 0;

  /* 数组取长度，对象取键数量，其余按 0 处理 */
  function countValue(value) {
    if (!value) return 0;
    if (Array.isArray(value)) return value.length;
    if (typeof value === 'object') return Object.keys(value).length;
    return Number(value) || 0;
  }

  /* 138****8888 */
  function maskPhone(phone) {
    var text = String(phone || '');
    return text.replace(/^(\d{3})\d{4}(\d{4})$/, '$1****$2');
  }

  /* 昵称首字作为头像占位 */
  function initial(nickname) {
    var text = String(nickname || '').trim();
    return text ? text.charAt(0) : '腾';
  }

  function historyCount() {
    return UTIL ? countValue(UTIL.read('cyr_history', [])) : 0;
  }

  function applyCounts() {
    if (followEl) followEl.textContent = followCount;
    if (favEl) favEl.textContent = favCount;
    if (historyEl) historyEl.textContent = historyCount();
  }

  function paintGuest() {
    followCount = 0;
    favCount = 0;
    if (guestBox) guestBox.hidden = false;
    if (memberBox) memberBox.hidden = true;
    if (vipBox) vipBox.hidden = true;
    if (statsBox) statsBox.hidden = true;
    if (logoutBtn) logoutBtn.hidden = true;
    /* 未登录时管理员标识与专区一律隐藏 */
    if (roleBadge) roleBadge.hidden = true;
    if (adminZone) adminZone.hidden = true;
    applyCounts();
  }

  function paintMember(user) {
    var profile = user || {};
    if (guestBox) guestBox.hidden = true;
    if (memberBox) memberBox.hidden = false;
    if (vipBox) vipBox.hidden = false;
    if (statsBox) statsBox.hidden = false;
    if (logoutBtn) logoutBtn.hidden = false;

    if (nicknameEl) nicknameEl.textContent = profile.nickname || '腾讯视频用户';
    if (phoneEl) phoneEl.textContent = maskPhone(profile.phone);
    if (avatarBox) avatarBox.textContent = initial(profile.nickname);

    /* 角色区分：只有管理员看到标识与后台专区，普通用户看不到 */
    var isAdmin = profile.role === 'admin';
    if (roleBadge) roleBadge.hidden = !isAdmin;
    if (adminZone) adminZone.hidden = !isAdmin;
  }

  function isLoggedIn() {
    return !!(CYR.isLoggedIn && CYR.isLoggedIn());
  }

  /* 拉取用户资料与收藏列表，接口不可用时保留缓存的登录态 */
  function render() {
    var seq = ++sessionSeq;

    if (!isLoggedIn()) {
      paintGuest();
      return;
    }

    var cached = CYR.getUser ? CYR.getUser() : (UTIL ? UTIL.getUser() : null);
    paintMember(cached || {});
    applyCounts();

    if (!CYR.api) return;

    CYR.api('/api/user/profile').then(function (data) {
      if (seq !== sessionSeq) return;
      if (!isLoggedIn()) { paintGuest(); return; }
      paintMember(data);
      followCount = countValue(data && (data.follows !== undefined ? data.follows : data.favorites));
      applyCounts();
    }, function () {
      if (seq !== sessionSeq) return;
      if (!isLoggedIn()) paintGuest();
    });

    CYR.api('/api/user/favorites').then(function (list) {
      if (seq !== sessionSeq) return;
      if (!isLoggedIn()) { paintGuest(); return; }
      favCount = Array.isArray(list) ? list.length : 0;
      applyCounts();
    }, function () {
      if (seq !== sessionSeq) return;
      if (!isLoggedIn()) paintGuest();
    });
  }

  /* 退出登录：失败也清除本地登录态并刷新视图 */
  if (logoutBtn) {
    logoutBtn.addEventListener('click', function () {
      function finish() {
        sessionSeq++;
        if (CYR.clearSession) CYR.clearSession();
        if (UTIL) UTIL.clearUser();
        paintGuest();
        if (CYR.toast) CYR.toast('已退出登录');
        window.scrollTo({ top: 0, behavior: 'smooth' });
      }

      if (!CYR.api) {
        finish();
        return;
      }
      CYR.api('/api/user/logout', { method: 'POST' }).then(finish, finish);
    });
  }

  render();
})(window, document);
