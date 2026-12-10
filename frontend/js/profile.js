/* ============================================================
   姓名：陈禹燃 | 学号：24001010325 |
   时间：2026-12-10 | 大模型：DeepSeek-V4.1-Flash
   功能名称：腾讯视频复刻·个人中心逻辑
   功能简介：登录后渲染账号卡（昵称 / 手机号脱敏 / 管理员徽标与专区）、
             拉取 /api/user/profile 与 /api/user/favorites 显示追剧与收藏数；
             观看历史读取 localStorage 中的 cyr_history（详情页写入），
             支持横滑展示与一键清空；退出登录清理 token 并回到未登录态。
   ============================================================ */

(function (window, document) {
  'use strict';

  var CYR = window.CYR || {};

  function $(id) {
    return document.getElementById(id);
  }

  function cyrMaskPhone(phone) {
    var text = String(phone || '');
    if (text.length < 7) return text;
    return text.slice(0, 3) + '****' + text.slice(-4);
  }

  function cyrInitial(nickname) {
    var text = String(nickname || '腾讯视频用户').trim();
    return text ? text.slice(0, 1) : '腾';
  }

  function cyrShowError(err) {
    var message = (err && err.message) || '网络异常，请稍后再试';
    console.error('[个人中心] 请求失败：', err);
    if (CYR.toast) CYR.toast(message);
  }

  document.addEventListener('DOMContentLoaded', function () {
    var guestBox = $('cyr_guest');
    var memberBox = $('cyr_member');
    var nicknameEl = $('cyr_nickname');
    var phoneEl = $('cyr_phone');
    var avatarBox = $('cyr_avatar');
    var roleBadge = $('cyr_role_badge');
    var adminZone = $('cyr_admin_zone');
    var followEl = $('cyr_stat_follow');
    var favEl = $('cyr_stat_fav');
    var historyEl = $('cyr_stat_history');
    var historyList = $('cyr_history_list');
    var historyEmpty = $('cyr_history_empty');
    var historyClear = $('cyr_history_clear');
    var logoutBtn = $('cyr_logout');

    var followCount = 0;
    var favCount = 0;
    var historyCount = 0;
    var remoteHistory = null;   /* 登录后使用后端同步的观看历史 */

    /* ---------------------- 观看历史 ---------------------- */
    function cyrShortEpisodes(text) {
      var value = String(text || '');
      if (!value) return '';
      return value.replace(/更新至\s*/, '').replace(/^全\s*/, '全').slice(0, 8);
    }

    function cyrRenderHistory(list) {
      if (!historyList) return;
      var records = Array.isArray(list)
        ? list
        : (typeof CYR.readHistory === 'function' ? CYR.readHistory() : []);
      historyCount = records.length;

      if (!records.length) {
        historyList.innerHTML = '';
        historyList.hidden = true;
        if (historyEmpty) historyEmpty.hidden = false;
        return;
      }

      historyList.hidden = false;
      if (historyEmpty) historyEmpty.hidden = true;
      historyList.innerHTML = records.map(function (item) {
        var ep = cyrShortEpisodes(item.episodes);
        return '' +
          '<a class="cyr_pf-history-item" href="detail.html?id=' + encodeURIComponent(item.id) + '">' +
            '<div class="cyr_pf-history-thumb">' +
              '<img src="' + CYR.esc(item.poster) + '" alt="' + CYR.esc(item.title) + '" loading="lazy">' +
              (ep ? '<span class="cyr_pf-history-ep">' + CYR.esc(ep) + '</span>' : '') +
            '</div>' +
            '<h3>' + CYR.esc(item.title) + '</h3>' +
          '</a>';
      }).join('');
    }

    /* ---------------------- 数字与角色 ---------------------- */
    function cyrApplyCounts() {
      if (followEl) followEl.textContent = String(followCount);
      if (favEl) favEl.textContent = String(favCount);
      if (historyEl) historyEl.textContent = String(historyCount);
    }

    function cyrPaintGuest() {
      followCount = 0;
      favCount = 0;
      if (guestBox) guestBox.hidden = false;
      if (memberBox) memberBox.hidden = true;
      if (adminZone) adminZone.hidden = true;
      if (roleBadge) roleBadge.hidden = true;
      if (logoutBtn) logoutBtn.hidden = true;
      cyrApplyCounts();
    }

    function cyrPaintMember(user) {
      var profile = user || {};
      if (guestBox) guestBox.hidden = true;
      if (memberBox) memberBox.hidden = false;
      if (logoutBtn) logoutBtn.hidden = false;

      if (nicknameEl) nicknameEl.textContent = profile.nickname || '腾讯网友';
      if (phoneEl) phoneEl.textContent = profile.phone ? cyrMaskPhone(profile.phone) : '';
      if (avatarBox) avatarBox.textContent = cyrInitial(profile.nickname);

      /* 角色区分：仅管理员显示角色徽标与管理员专区 */
      var isAdmin = profile.role === 'admin';
      if (roleBadge) roleBadge.hidden = !isAdmin;
      if (adminZone) adminZone.hidden = !isAdmin;
    }

    /* ---------------------- 数据加载 ---------------------- */
    function cyrLoadRemote() {
      if (!window.CYR || typeof CYR.api !== 'function') return;

      CYR.api('/api/user/profile').then(function (data) {
        console.log('[个人中心] 用户资料：', data);
        followCount = Number(data.follows || 0);
        cyrApplyCounts();
        cyrPaintMember(data);
      }).catch(function (err) {
        if (err && (err.code === 401 || err.status === 401)) {
          console.warn('[个人中心] 登录已过期，已回退到未登录态');
          cyrPaintGuest();
          return;
        }
        cyrShowError(err);
      });

      CYR.api('/api/user/favorites').then(function (list) {
        favCount = Array.isArray(list) ? list.length : 0;
        cyrApplyCounts();
      }).catch(function (err) {
        if (!err || (err.code !== 401 && err.status !== 401)) cyrShowError(err);
      });

      /* 观看历史：登录后与后端实时同步，覆盖本地记录 */
      CYR.api('/api/user/history').then(function (list) {
        console.log('[个人中心] 观看历史：', list);
        remoteHistory = (list || []).map(function (item) {
          return {
            id: item.id,
            title: item.title,
            poster: item.poster,
            episodes: item.episodes,
            episode: item.episode,
            progress: item.progress
          };
        });
        cyrRenderHistory(remoteHistory);
        cyrApplyCounts();
      }).catch(function (err) {
        if (!err || (err.code !== 401 && err.status !== 401)) cyrShowError(err);
      });
    }

    /* ---------------------- 事件 ---------------------- */
    if (historyClear) {
      historyClear.addEventListener('click', function () {
        if (!historyCount) {
          if (CYR.toast) CYR.toast('暂无观看记录');
          return;
        }
        if (!window.confirm('确定清空全部观看历史吗？')) return;

        function cyrClearLocal() {
          if (typeof CYR.clearHistory === 'function') CYR.clearHistory();
        }

        function cyrDone() {
          remoteHistory = [];
          cyrRenderHistory([]);
          cyrApplyCounts();
          if (CYR.toast) CYR.toast('观看历史已清空');
        }

        if (remoteHistory && CYR.api) {
          CYR.api('/api/user/history', { method: 'DELETE' })
            .then(function () {
              cyrClearLocal();
              cyrDone();
            })
            .catch(function (err) {
              cyrShowError(err);
            });
          return;
        }

        cyrClearLocal();
        cyrDone();
      });
    }

    if (logoutBtn) {
      logoutBtn.addEventListener('click', function () {
        if (!window.confirm('确定退出当前账号吗？')) return;
        var done = function () {
          if (CYR.clearSession) CYR.clearSession();
          location.replace('profile.html');
        };
        if (CYR.api) {
          CYR.api('/api/user/logout', { method: 'POST' }).then(done).catch(done);
        } else {
          done();
        }
      });
    }

    /* ---------------------- 初始化 ---------------------- */
    cyrRenderHistory();
    var user = (CYR.getUser && CYR.getUser()) || null;
    var logged = (CYR.isLoggedIn && CYR.isLoggedIn()) || false;

    if (logged && user) {
      cyrPaintMember(user);
      cyrApplyCounts();
      cyrLoadRemote();
    } else {
      cyrPaintGuest();
      var cached = null;
      try {
        cached = JSON.parse(window.localStorage.getItem('cyr_user') || 'null');
      } catch (err) {
        cached = null;
      }
      if (logged && !cached) cyrPaintGuest();
    }
  });
})(window, document);
