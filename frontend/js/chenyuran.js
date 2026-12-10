/* ============================================================
   作者：陈禹燃  学号：24001010325
   建立时间：2026-12-07
   使用模型：DeepSeek-V4.1-Flash
   功能名称：腾讯视频复刻·公共脚本
   功能简介：提供底部 TabBar 高亮、返回按钮、滚动监听、Toast 提示、
             图形验证码、格式化与海报卡片渲染等通用能力，页面脚本单独放置。
   ============================================================ */

(function (window, document) {
  'use strict';

  var CYR = window.CYR || {};

  /* ---------------------- 格式化 ---------------------- */
  /* HTML 转义，防止数据里的特殊字符破坏结构 */
  CYR.esc = function (str) {
    return String(str === null || str === undefined ? '' : str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  };

  /* 评分保留一位小数 */
  CYR.fmtScore = function (n) {
    var num = Number(n);
    return isNaN(num) ? '暂无' : num.toFixed(1);
  };

  /* 年份 · 地区 · 集数 */
  CYR.fmtMeta = function (item) {
    if (!item) return '';
    return [item.year, item.region, item.episodes]
      .filter(function (v) { return v !== undefined && v !== null && v !== ''; })
      .join(' · ');
  };

  /* ---------------------- Toast 提示 ---------------------- */
  var toastTimer = null;
  CYR.toast = function (message, duration) {
    var el = document.querySelector('.cyr_toast');
    if (!el) {
      el = document.createElement('div');
      el.className = 'cyr_toast';
      el.setAttribute('role', 'status');
      document.body.appendChild(el);
    }
    el.textContent = message;
    /* 强制重排，保证连续调用时动画能重新触发 */
    void el.offsetWidth;
    el.classList.add('is-show');

    if (toastTimer) window.clearTimeout(toastTimer);
    toastTimer = window.setTimeout(function () {
      el.classList.remove('is-show');
    }, duration || 1600);
  };

  /* ---------------------- TabBar 高亮 ---------------------- */
  /* 依据 <body data-page="home|list|detail"> 高亮对应项 */
  CYR.initTabbar = function () {
    var page = document.body.getAttribute('data-page') || 'home';
    var items = document.querySelectorAll('.cyr_tabbar-item[data-tab]');
    if (!items.length) return;

    for (var i = 0; i < items.length; i++) {
      var key = items[i].getAttribute('data-tab');
      var on = (key === page) ||
        (page === 'detail' && key === 'home') ||
        (page === 'profile' && key === 'user');
      items[i].classList.toggle('is-active', on);
    }
  };

  /* ---------------------- 返回按钮 ---------------------- */
  CYR.initBack = function () {
    var btns = document.querySelectorAll('[data-back]');
    for (var i = 0; i < btns.length; i++) {
      btns[i].addEventListener('click', function () {
        /* 有历史记录就回退，否则回首页兜底 */
        if (window.history.length > 1) {
          window.history.back();
        } else {
          window.location.href = 'index.html';
        }
      });
    }
  };

  /* ---------------------- 滚动监听 ---------------------- */
  /* 顶栏加阴影 + 返回顶部按钮显隐 */
  CYR.initScroll = function () {
    var topbar = document.querySelector('.cyr_topbar');
    var backtop = document.querySelector('.cyr_backtop');
    var ticking = false;

    if (backtop) {
      backtop.addEventListener('click', function () {
        window.scrollTo({ top: 0, behavior: 'smooth' });
      });
    }

    function update() {
      var y = window.pageYOffset || document.documentElement.scrollTop || 0;
      if (topbar) topbar.classList.toggle('is-scrolled', y > 8);
      if (backtop) backtop.classList.toggle('is-show', y > 420);
      ticking = false;
    }

    window.addEventListener('scroll', function () {
      if (!ticking) {
        ticking = true;
        window.requestAnimationFrame(update);
      }
    }, { passive: true });

    update();
  };

  /* ---------------------- 海报卡片渲染 ---------------------- */
  /* variant: 'grid'（双列首页） | 'list'（三列列表页） | 'rel'（横滑推荐） */
  CYR.posterCard = function (item, variant) {
    if (!item) return '';
    var url = 'detail.html?id=' + encodeURIComponent(item.id);
    var score = CYR.fmtScore(item.score);
    /* 未上架内容只有管理员能拿到，这里加角标方便管理员识别 */
    var draft = Number(item.status) === 0 ? '<span class="cyr_draft-tag">未上架</span>' : '';

    if (variant === 'list') {
      return '' +
        '<a class="cyr_list-item" href="' + url + '">' +
          '<div class="cyr_poster">' +
            draft +
            '<img src="' + CYR.esc(item.poster) + '" alt="' + CYR.esc(item.title) + '" loading="lazy">' +
            '<span class="cyr_score-tag">' + score + '</span>' +
          '</div>' +
          '<h3>' + CYR.esc(item.title) + '</h3>' +
          '<p>' + CYR.esc(item.type) + ' · ' + CYR.esc(item.episodes) + '</p>' +
        '</a>';
    }

    if (variant === 'rel') {
      return '' +
        '<a class="cyr_rel" href="' + url + '">' +
          '<div class="cyr_rel-poster">' +
            draft +
            '<img src="' + CYR.esc(item.poster) + '" alt="' + CYR.esc(item.title) + '" loading="lazy">' +
          '</div>' +
          '<h3>' + CYR.esc(item.title) + '</h3>' +
          '<p>' + CYR.esc(item.type) + ' · ' + score + '分</p>' +
        '</a>';
    }

    /* 首页双列 */
    return '' +
      '<a class="cyr_card" href="' + url + '">' +
        '<div class="cyr_card-img">' +
          draft +
          '<img src="' + CYR.esc(item.poster) + '" alt="' + CYR.esc(item.title) + '" loading="lazy">' +
          '<span class="cyr_card-more">⋯</span>' +
        '</div>' +
        '<h3>' + CYR.esc(item.title) + '</h3>' +
        '<p class="cyr_card-meta is-orange">' +
          CYR.esc(item.rank) +
          '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M9 5l7 7-7 7"/></svg>' +
        '</p>' +
      '</a>';
  };

  /* ---------------------- 追剧按钮同步 ---------------------- */
  /* 把页面里带 data-follow-id 的按钮按本地 cyr_follows 状态刷新；
     已登录时交给页面脚本依据接口收藏列表渲染，避免本地状态覆盖后端状态 */
  CYR.syncFollowButtons = function () {
    if (CYR.isLoggedIn && CYR.isLoggedIn() && CYR.api) return;
    var util = window.CYR_UTIL;
    var btns = document.querySelectorAll('[data-follow-id]');
    for (var i = 0; i < btns.length; i++) {
      var id = btns[i].getAttribute('data-follow-id');
      var on = CYR.isLocalFollowed
        ? CYR.isLocalFollowed(id)
        : (util ? util.isFollowed(id) : false);
      btns[i].classList.toggle('is-followed', on);
      btns[i].classList.toggle('cyr_followed', on);
      btns[i].textContent = on
        ? (btns[i].getAttribute('data-label-on') || '已追')
        : (btns[i].getAttribute('data-label') || '+ 追');
    }
  };

  /* ---------------------- 通用轻提示按钮 ---------------------- */
  /* 带 data-toast 属性的元素点击后弹出文案 */
  CYR.initToastButtons = function () {
    var nodes = document.querySelectorAll('[data-toast]');
    for (var i = 0; i < nodes.length; i++) {
      nodes[i].addEventListener('click', function (e) {
        e.preventDefault();
        CYR.toast(this.getAttribute('data-toast'));
      });
    }
  };

  /* ---------------------- 图形验证码 ---------------------- */
  /* 用 canvas 绘制 4 位随机字符，点击重绘；check 不区分大小写 */
  CYR.captcha = function (canvas) {
    if (!canvas || !canvas.getContext) return null;
    var ctx = canvas.getContext('2d');
    var chars = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
    var colors = ['#ff9a3c', '#ffd23f', '#7cc7ff', '#8ef0b0'];
    var code = '';

    function rand(min, max) {
      return Math.floor(Math.random() * (max - min + 1)) + min;
    }

    function draw() {
      var w = canvas.width;
      var h = canvas.height;
      var i;

      code = '';
      for (i = 0; i < 4; i++) {
        code += chars.charAt(rand(0, chars.length - 1));
      }

      ctx.clearRect(0, 0, w, h);
      ctx.fillStyle = '#26262b';
      ctx.fillRect(0, 0, w, h);

      /* 干扰线 */
      for (i = 0; i < 5; i++) {
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(255, 255, 255, ' + (0.06 + Math.random() * 0.1) + ')';
        ctx.lineWidth = 2;
        ctx.moveTo(rand(0, w), rand(0, h));
        ctx.lineTo(rand(0, w), rand(0, h));
        ctx.stroke();
      }

      /* 噪点 */
      for (i = 0; i < 28; i++) {
        ctx.fillStyle = 'rgba(255, 255, 255, ' + (0.08 + Math.random() * 0.16) + ')';
        ctx.fillRect(rand(0, w), rand(0, h), 2, 2);
      }

      /* 字符 */
      for (i = 0; i < 4; i++) {
        ctx.save();
        ctx.translate(w / 8 + i * (w / 4), h / 2);
        ctx.rotate(rand(-12, 12) * Math.PI / 180);
        ctx.font = 'bold ' + Math.floor(h * 0.52) + 'px "PingFang SC", Arial, sans-serif';
        ctx.fillStyle = colors[i % colors.length];
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(code.charAt(i), 0, 0);
        ctx.restore();
      }
    }

    canvas.addEventListener('click', draw);
    draw();

    return {
      refresh: draw,
      /* 仅用于前端演示校验 */
      check: function (input) {
        return String(input || '').trim().toUpperCase() === code;
      }
    };
  };

  /* ---------------------- 统一初始化 ---------------------- */
  CYR.init = function () {
    CYR.initTabbar();
    CYR.initBack();
    CYR.initScroll();
    CYR.initToastButtons();
    CYR.syncFollowButtons();
  };

  /* ---------------------- 观看历史（本地存储） ---------------------- */
  var CYR_HISTORY_KEY = 'cyr_history';
  var CYR_HISTORY_MAX = 18;

  CYR.readHistory = function () {
    try {
      var raw = window.localStorage.getItem(CYR_HISTORY_KEY);
      var list = raw ? JSON.parse(raw) : [];
      return Array.isArray(list) ? list : [];
    } catch (err) {
      return [];
    }
  };

  CYR.pushHistory = function (item) {
    if (!item || !item.id) return;
    var id = String(item.id);
    var list = CYR.readHistory().filter(function (record) {
      return String(record.id) !== id;
    });
    list.unshift({
      id: item.id,
      title: item.title || '',
      poster: item.poster || '',
      episodes: item.episodes || '',
      type: item.type || '',
      time: Date.now()
    });
    try {
      window.localStorage.setItem(CYR_HISTORY_KEY, JSON.stringify(list.slice(0, CYR_HISTORY_MAX)));
    } catch (err) {
      /* 隐私模式下写入失败忽略 */
    }
  };

  CYR.clearHistory = function () {
    try {
      window.localStorage.removeItem(CYR_HISTORY_KEY);
    } catch (err) {
      /* 忽略写入异常 */
    }
  };

  window.CYR = CYR;

  /* 页面脚本在前、本文件在后加载时，DOMContentLoaded 仍能兜底 */
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', CYR.init);
  } else {
    CYR.init();
  }
})(window, document);
