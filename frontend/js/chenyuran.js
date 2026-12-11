/* ============================================================
   作者：陈禹燃  学号：24001010325
   建立时间：2026-12-07
   使用模型：DeepSeek-V4.1-Flash
   功能名称：腾讯视频复刻·公共脚本
   功能简介：提供底部 TabBar 高亮、返回按钮、滚动监听、Toast 提示、
             图形验证码、格式化与海报卡片渲染、全站侧边栏抽屉（金币中心 /
             爱玩游戏 / 官方好物 / 更多服务 / 福利中心 / 免流量看视频）等通用能力，
             页面脚本单独放置。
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

  /* ---------------------- 侧边栏（全站共用） ----------------------
     参考腾讯视频左侧抽屉：金币中心 / 爱玩游戏 / 官方好物 / 更多服务 /
     福利中心 / 免流量看视频。结构由脚本统一注入，页面只需放一个
     [data-sidebar-open] 按钮即可唤出。 */
  var CYR_SB_ICON = {
    clock: '<circle cx="12" cy="12" r="8.2"/><path d="M12 7.6V12l3 1.9"/>',
    play: '<rect x="3.6" y="4.8" width="16.8" height="14.4" rx="3"/><path d="M10 9.2l4.8 2.8-4.8 2.8z"/>',
    flame: '<path d="M12 3.6c2.4 3 4.2 4.9 4.2 7.4a4.2 4.2 0 01-8.4 0c0-1.1.4-2.1 1.3-3.3.5 1.2 1.1 1.9 2.1 2.3.6-2 .8-3.5 2.8-6.4z"/><path d="M12 20.4a5.4 5.4 0 005.4-5.4"/>',
    game: '<rect x="3.4" y="7.6" width="17.2" height="9.2" rx="4.4"/><path d="M7.6 12.2h2.4M8.8 11v2.4M15.4 11.6h.1M17.2 13.4h.1"/>',
    goods: '<path d="M5 8h14l-1.2 11H6.2z"/><path d="M9 8a3 3 0 016 0"/>',
    shirt: '<path d="M8.6 4.8L5 6.6l1.3 3 1.7-.8V19h8V8.8l1.7.8L19 6.6l-3.6-1.8z"/>',
    book: '<path d="M7 4.6h10v15l-5-3.4-5 3.4z"/>',
    box: '<path d="M4.6 9.6L12 5.6l7.4 4-7.4 4z"/><path d="M4.6 9.6v5.8l7.4 4 7.4-4V9.6"/>',
    card: '<rect x="4" y="6.6" width="16" height="10.8" rx="2"/><path d="M4 10.2h16"/>',
    popcorn: '<path d="M6.4 9.4h11.2l-1 10.2H7.4z"/><path d="M6.4 9.4c0-2 1.4-3.4 3-3.4s2.6 1.4 2.6 3.4c0-2 1-3.4 2.6-3.4s3 1.4 3 3.4"/>',
    wifi: '<path d="M4.6 10.4a10.4 10.4 0 0114.8 0"/><path d="M8 13.8a6 6 0 018 0"/><path d="M11.2 17.2L12 18l.8-.8"/>',
    gift: '<rect x="4" y="8.6" width="16" height="10.8" rx="1.8"/><path d="M4 12.4h16M12 8.6v10.8"/><path d="M12 8.6c-1.6-3-5-2.4-4.2-.2M12 8.6c1.6-3 5-2.4 4.2-.2"/>',
    coin: '<circle cx="12" cy="12" r="8.4"/><path d="M9.4 8.8h5.2M9.4 11.8h5.2M12 8.8v6.4"/>',
    list: '<path d="M4 7h11M4 12h11M4 17h7"/><path d="M18.5 9.5l2.5 1.9-2.5 1.9z"/>',
    download: '<path d="M12 4v10"/><path d="M8 11l4 4 4-4"/><path d="M5 19h14"/>',
    star: '<path d="M12 4.5l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.6-4.8 2.6.9-5.4L4.2 10.2l5.4-.8z"/>',
    bag: '<path d="M5 8h14v11H5z"/><path d="M9 8a3 3 0 016 0"/><path d="M9 8H5l1.2-3h11.6L19 8h-4"/>',
    ticket: '<path d="M8 5.5h6.5a2.5 2.5 0 010 5H8z"/><path d="M8 10.5h7a2.5 2.5 0 010 5H8z"/><path d="M8 5.5v13"/>',
    order: '<rect x="3.6" y="6.4" width="16.8" height="11.2" rx="2.4"/><path d="M9.6 12h4.8"/>',
    ai: '<path d="M5 6.5h14v9H9.5L5 19z"/><path d="M9 10.5h6"/>',
    smile: '<circle cx="12" cy="12" r="8.2"/><path d="M9 14.2c.9 1.2 1.9 1.8 3 1.8s2.1-.6 3-1.8"/><path d="M9.2 9.6h.1M14.7 9.6h.1"/>',
    chart: '<path d="M5 16.5v-4M9 16.5v-7M13 16.5v-9M17 16.5v-5"/><path d="M3.6 19.4h16.8"/>',
    more: '<rect x="4.4" y="4.4" width="6" height="6" rx="1.4"/><rect x="13.6" y="4.4" width="6" height="6" rx="1.4"/><rect x="4.4" y="13.6" width="6" height="6" rx="1.4"/><rect x="13.6" y="13.6" width="6" height="6" rx="1.4"/>'
  };

  function cyrSbIcon(name) {
    return '<svg viewBox="0 0 24 24" aria-hidden="true">' + (CYR_SB_ICON[name] || '') + '</svg>';
  }

  /* 个人中心等页面复用同一套图标 */
  CYR.entryIcon = cyrSbIcon;

  /* 图标样式与后台 icon_style 字段对应 */
  var CYR_SB_STYLE = { gold: ' is-gold', orange: ' is-orange', gray: ' is-gray' };

  /* 分组标题左侧圆形图标：金币中心沿用「¥」字符，其余走图标表 */
  function cyrSbHeadIcon(group) {
    if (!group.icon) return '';
    var inner = group.icon === 'coin' ? '¥' : cyrSbIcon(group.icon);
    return '<i class="cyr_sb-ico' + (CYR_SB_STYLE[group.iconStyle] || '') + '">' + inner + '</i>';
  }

  /* 签到格：badge 存金币数，title 存日期文案 */
  function cyrSbCoinCell(entry) {
    return '<div class="cyr_sb-coin">' +
      '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="12" cy="12" r="8.4"/>' +
      '<path d="M9.4 8.8h5.2M9.4 11.8h5.2M12 8.8v6.4"/></svg>' +
      '<b>' + CYR.esc(entry.badge) + '</b>' +
      '<span class="' + (entry.highlight ? 'is-active' : '') + '">' + CYR.esc(entry.title) + '</span>' +
      '</div>';
  }

  /* 金币任务行：配置了 link 就走跳转，否则弹提示 */
  function cyrSbTaskRow(entry) {
    var inner = '<i class="cyr_sb-task-ico">' + cyrSbIcon(entry.icon) + '</i>' +
      '<div class="cyr_sb-task-txt"><h3>' + CYR.esc(entry.title) + '</h3>' +
      '<p>' + CYR.esc(entry.subtitle) + '</p></div>';
    var pill = '<button class="cyr_sb-pill" type="button" data-sidebar-toast="' +
      CYR.esc(entry.title + '功能开发中') + '">' + CYR.esc(entry.actionText || '去完成') + '</button>';

    if (entry.link) {
      return '<a class="cyr_sb-task" href="' + CYR.esc(entry.link) + '">' + inner + pill + '</a>';
    }
    return '<div class="cyr_sb-task">' + inner + pill + '</div>';
  }

  /* 服务宫格 / 快捷入口通用：有 link 用 a，无 link 用 button + 提示 */
  function cyrSbEntryTag(entry, className, innerHtml) {
    if (entry.link) {
      return '<a class="' + className + '" href="' + CYR.esc(entry.link) + '">' + innerHtml + '</a>';
    }
    return '<button class="' + className + '" type="button" data-sidebar-toast="' +
      CYR.esc(entry.title + '功能开发中') + '">' + innerHtml + '</button>';
  }

  /* 单个分组按 layout 渲染成卡片 */
  function cyrSbRenderGroup(group) {
    var entries = group.entries || [];
    var layout = group.layout || 'grid';
    var html = '';
    var i = 0;

    if (layout === 'coins') {
      var coins = '';
      var tasks = '';
      for (i = 0; i < entries.length; i++) {
        if (entries[i].badge) {
          coins += cyrSbCoinCell(entries[i]);
        } else {
          tasks += cyrSbTaskRow(entries[i]);
        }
      }
      var more = group.moreText
        ? '<button class="cyr_sb-more" type="button" data-sidebar-toast="' +
          CYR.esc(group.title + '更多玩法开发中') + '">' + CYR.esc(group.moreText) + '</button>'
        : '';
      return '<section class="cyr_sb-card">' +
        '<div class="cyr_sb-head">' + cyrSbHeadIcon(group) +
          '<h2>' + CYR.esc(group.title) + '</h2>' +
          '<svg class="cyr_sb-caret" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 14.5l6-6 6 6"/></svg>' +
        '</div>' +
        '<div class="cyr_sb-coins">' + coins + '</div>' +
        tasks + more +
        '</section>';
    }

    if (layout === 'collapse') {
      return '<section class="cyr_sb-card cyr_sb-collapse">' +
        '<button class="cyr_sb-head is-button" type="button" data-sidebar-toast="' +
          CYR.esc(group.subtitle || (group.title + '专区开发中')) + '">' +
          cyrSbHeadIcon(group) +
          '<h2>' + CYR.esc(group.title) + '</h2>' +
          '<svg class="cyr_sb-caret is-down" viewBox="0 0 24 24" aria-hidden="true"><path d="M6 9.5l6 6 6-6"/></svg>' +
        '</button>' +
        '</section>';
    }

    for (i = 0; i < entries.length; i++) {
      html += cyrSbEntryTag(entries[i], 'cyr_sb-svc',
        cyrSbIcon(entries[i].icon) + '<span>' + CYR.esc(entries[i].title) + '</span>');
    }
    return '<section class="cyr_sb-card">' +
      '<div class="cyr_sb-head">' + cyrSbHeadIcon(group) +
        '<h2>' + CYR.esc(group.title) + '</h2></div>' +
      '<div class="cyr_sb-grid">' + html + '</div>' +
      '</section>';
  }

  /* 接口不可用时的兜底数据，结构与 /api/sidebar 返回一致 */
  var CYR_SIDEBAR_DEFAULT = [
    {
      title: '金币中心', icon: 'coin', iconStyle: 'gold', layout: 'coins', moreText: '查看更多',
      entries: [
        { badge: '3', title: '签到', highlight: true },
        { badge: '3', title: '明天' },
        { badge: '5', title: '第3天' },
        { badge: '5', title: '第4天' },
        { icon: 'clock', title: '预约领金币', subtitle: '明日一键领金币', actionText: '去预约' },
        { icon: 'play', title: '看广告领金币', subtitle: '最高可领10000金币', actionText: '去完成' },
        { icon: 'flame', title: '幸运转盘赢金币', subtitle: '单次最高+1000金币', actionText: '去抽奖' }
      ]
    },
    { title: '爱玩游戏', icon: 'game', iconStyle: 'orange', layout: 'collapse', entries: [] },
    { title: '官方好物', icon: 'goods', iconStyle: 'gray', layout: 'collapse', entries: [] },
    {
      title: '更多服务', layout: 'grid',
      entries: [
        { icon: 'shirt', title: '个性装扮' },
        { icon: 'book', title: '小说频道' },
        { icon: 'box', title: '抽卡抽谷' },
        { icon: 'card', title: '卡牌中心' },
        { icon: 'popcorn', title: '火龙漫剧' }
      ]
    },
    {
      title: '福利中心', layout: 'grid',
      entries: [
        { icon: 'game', title: '爱玩游戏' },
        { icon: 'gift', title: '爱玩小游戏' }
      ]
    },
    {
      title: '免流量看视频', layout: 'grid',
      entries: [
        { icon: 'wifi', title: '宽带送会员' },
        { icon: 'play', title: '领会员月卡' },
        { icon: 'wifi', title: '领20G流量' }
      ]
    }
  ];

  /* 抽屉外壳：结构固定，卡片区域由接口数据渲染 */
  var CYR_SIDEBAR_HTML = '' +
    '<div class="cyr_sb" id="cyr_sidebar">' +
      '<div class="cyr_sb-mask" data-sidebar-close></div>' +
      '<div class="cyr_sb-stage">' +
        '<aside class="cyr_sb-sheet" role="dialog" aria-label="更多服务" aria-hidden="true">' +
          '<div class="cyr_sb-top">' +
            '<span class="cyr_sb-brand">腾讯视频</span>' +
            '<button class="cyr_sb-close" type="button" data-sidebar-close aria-label="关闭侧边栏">' +
              '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M6 6l12 12M18 6L6 18"/></svg>' +
            '</button>' +
          '</div>' +
          '<div class="cyr_sb-body" id="cyr_sb_body"></div>' +
        '</aside>' +
      '</div>' +
    '</div>';

  CYR.initSidebar = function () {
    if (document.getElementById('cyr_sidebar')) return;

    var box = document.createElement('div');
    box.innerHTML = CYR_SIDEBAR_HTML;
    var node = box.firstChild;
    document.body.appendChild(node);

    var sheet = node.querySelector('.cyr_sb-sheet');
    var body = node.querySelector('#cyr_sb_body');

    /* 先渲染内置兜底数据，再请求接口覆盖，保证任何情况下都不空白 */
    function renderGroups(groups) {
      if (!body || !groups || !groups.length) return;
      var html = '';
      for (var i = 0; i < groups.length; i++) {
        html += cyrSbRenderGroup(groups[i]);
      }
      body.innerHTML = html;
    }

    renderGroups(CYR_SIDEBAR_DEFAULT);

    if (window.CYR && typeof CYR.api === 'function') {
      CYR.api('/api/sidebar').then(function (data) {
        var groups = data && data.list ? data.list : [];
        console.log('[侧边栏] 接口数据：', groups);
        renderGroups(groups);
      }).catch(function (err) {
        console.error('[侧边栏] 接口读取失败，使用内置兜底数据：', err);
      });
    }

    function open() {
      node.classList.add('is-open');
      sheet.setAttribute('aria-hidden', 'false');
      document.documentElement.classList.add('cyr_sb-lock');
    }

    function close() {
      node.classList.remove('is-open');
      sheet.setAttribute('aria-hidden', 'true');
      document.documentElement.classList.remove('cyr_sb-lock');
    }

    /* 只允许页面上的侧边栏按钮触发打开，其它点击一律不响应 */
    var triggers = document.querySelectorAll('[data-sidebar-open]');
    for (var i = 0; i < triggers.length; i++) {
      triggers[i].addEventListener('click', function (e) {
        e.preventDefault();
        e.stopPropagation();
        if (node.classList.contains('is-open')) {
          close();
        } else {
          open();
        }
      });
    }

    /* 抽屉内：胶囊按钮提示、关闭按钮收起 */
    node.addEventListener('click', function (e) {
      if (!e.target.closest) return;

      if (e.target.closest('[data-sidebar-close]')) {
        e.preventDefault();
        close();
        return;
      }

      if (e.target.closest('.cyr_sb-sheet')) {
        var tip = e.target.closest('[data-sidebar-toast]');
        if (tip) {
          e.preventDefault();
          if (CYR.toast) CYR.toast(tip.getAttribute('data-sidebar-toast'));
        }
        return;
      }

      /* 点在抽屉之外（遮罩区域）直接收起 */
      close();
    });

    document.addEventListener('keydown', function (e) {
      if (e.key === 'Escape') close();
    });

    /* 浏览器前进 / 后退从缓存恢复页面时，保证抽屉是关闭态 */
    window.addEventListener('pageshow', function (e) {
      if (e.persisted) close();
    });

    close();
  };

  /* ---------------------- 统一初始化 ---------------------- */
  CYR.init = function () {
    CYR.initTabbar();
    CYR.initBack();
    CYR.initScroll();
    CYR.initSidebar();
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
