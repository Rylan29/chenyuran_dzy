/* ============================================================
   作者：陈禹燃  学号：24001010325
   建立时间：2026-12-07
   使用模型：DeepSeek-V4.1-Flash
   功能名称：腾讯视频复刻·首页脚本
   功能简介：优先调用 /api/videos/list 渲染轮播与双列海报，接口不可用时
              回落到 window.CYR_DATA；处理频道切换、自动轮播、拖拽切换，
              以及登录后接口同步 / 未登录本地 localStorage 的追剧按钮。
   ============================================================ */

(function (window, document) {
  'use strict';

  var DATA = window.CYR_DATA || [];
  var CYR = window.CYR || {};

  var slidesBox = document.getElementById('cyr_hero_slides');
  var dotsBox = document.getElementById('cyr_hero_dots');
  var grid = document.getElementById('cyr_grid');

  /* ===================== 1. 轮播 Banner ===================== */
  function buildHero(list) {
    if (!slidesBox || !dotsBox) return;

    var heroData = list.slice(0, 3);
    if (!heroData.length) return;

    var slideHTML = '';
    var dotHTML = '';
    heroData.forEach(function (item, i) {
      slideHTML +=
        '<div class="cyr_hero-slide' + (i === 0 ? ' is-active' : '') + '"' +
             ' data-slide="' + i + '"' +
             ' data-id="' + item.id + '"' +
             ' style="background-image:url(\'' + item.hero + '\')">' +
          '<span class="cyr_badge-exclusive">全网独播</span>' +
          '<a class="cyr_hero-caption" href="detail.html?id=' + item.id + '">' +
            '<h1>' + CYR.esc(item.title) + '</h1>' +
            '<p>' + CYR.esc(item.rank) + '</p>' +
          '</a>' +
        '</div>';
      dotHTML += '<i class="' + (i === 0 ? 'is-active' : '') + '" data-dot="' + i + '"></i>';
    });

    slidesBox.innerHTML = slideHTML;
    dotsBox.innerHTML = dotHTML;

    var slides = [].slice.call(slidesBox.querySelectorAll('.cyr_hero-slide'));
    var dots = [].slice.call(dotsBox.querySelectorAll('i'));
    var current = 0;
    var timer = null;

    var showSlide = function (index) {
      if (!slides.length) return;
      current = (index + slides.length) % slides.length;
      slides.forEach(function (el, i) {
        el.classList.toggle('is-active', i === current);
      });
      dots.forEach(function (el, i) {
        el.classList.toggle('is-active', i === current);
      });
    };

    var stopAuto = function () {
      if (timer) { window.clearInterval(timer); timer = null; }
    };
    var startAuto = function () {
      stopAuto();
      timer = window.setInterval(function () {
        showSlide(current + 1);
      }, 4000);
    };

    dots.forEach(function (dot, i) {
      dot.addEventListener('click', function () {
        showSlide(i);
        startAuto();
      });
    });

    /* ---- 拖拽切换（pointer 同时覆盖触摸与鼠标） ---- */
    var hero = document.getElementById('cyr_hero');
    if (hero) {
      var startX = 0;
      var startY = 0;
      var dragging = false;
      var moved = false;

      hero.addEventListener('pointerdown', function (e) {
        if (e.pointerType === 'mouse' && e.button !== 0) return;
        dragging = true;
        moved = false;
        startX = e.clientX;
        startY = e.clientY;
        stopAuto();
      });

      document.addEventListener('pointerup', function (e) {
        if (!dragging) return;
        dragging = false;
        var dx = e.clientX - startX;
        var dy = e.clientY - startY;
        if (Math.abs(dx) > 10 || Math.abs(dy) > 10) moved = true;
        if (Math.abs(dx) > 40 && Math.abs(dx) > Math.abs(dy)) {
          showSlide(current + (dx < 0 ? 1 : -1));
        }
        startAuto();
      });

      hero.addEventListener('pointercancel', function () {
        dragging = false;
        startAuto();
      });

      /* 整张 Banner 可点：拖拽结束后的那次 click 不跳转，说明文字链接交给浏览器默认行为 */
      hero.addEventListener('click', function (e) {
        if (moved) { moved = false; return; }
        if (e.target.closest('.cyr_hero-caption')) return;
        var slide = e.target.closest('.cyr_hero-slide');
        var id = slide && slide.getAttribute('data-id');
        if (id) window.location.href = 'detail.html?id=' + id;
      });
    }

    /* 页面切到后台时暂停，回来再恢复，省电也避免跳帧 */
    document.addEventListener('visibilitychange', function () {
      if (document.hidden) { stopAuto(); } else { startAuto(); }
    });

    startAuto();
  }

  /* ===================== 2. 双列海报网格 ===================== */
  function buildGrid(list) {
    if (!grid) return;
    grid.innerHTML = '';
    list.slice(0, 6).forEach(function (item, i) {
      var wrap = document.createElement('div');
      wrap.innerHTML = CYR.posterCard(item, 'grid');
      var card = wrap.firstChild;
      /* 逐张错峰入场 */
      card.style.animationDelay = (i * 40) + 'ms';
      grid.appendChild(card);
    });
  }

  function normalize(item) {
    return CYR.normalizeVideo ? CYR.normalizeVideo(item) : item;
  }

  function render(list) {
    var safe = (list && list.length) ? list : DATA.slice(0, 6);
    buildHero(safe);
    buildGrid(safe);
  }

  /* ===================== 3. 横向频道切换 ===================== */
  var channel = document.getElementById('cyr_channel');
  if (channel) {
    channel.addEventListener('click', function (e) {
      var item = e.target.closest ? e.target.closest('.cyr_channel-item') : null;
      if (!item || item.classList.contains('cyr_channel-more')) return;

      var items = channel.querySelectorAll('.cyr_channel-item');
      for (var i = 0; i < items.length; i++) items[i].classList.remove('is-active');
      item.classList.add('is-active');

      /* 选中的频道平滑滚到导航中间 */
      var offset = item.offsetLeft - channel.offsetLeft;
      channel.scrollTo({
        left: offset - (channel.clientWidth - item.offsetWidth) / 2,
        behavior: 'smooth'
      });

      var name = item.getAttribute('data-channel');
      if (name && name !== '首页') {
        CYR.toast('已切换到「' + name + '」');
      }
    });
  }

  /* ===================== 4. 追剧按钮 ===================== */
  var followBtns = document.querySelectorAll('[data-follow-id]');

  function paintFollow(btn, on) {
    if (!btn) return;
    btn.classList.toggle('is-followed', on);
    btn.textContent = on
      ? (btn.getAttribute('data-label-on') || '已追')
      : (btn.getAttribute('data-label') || '+ 追');
  }

  function paintLocalFollows() {
    for (var i = 0; i < followBtns.length; i++) {
      var id = followBtns[i].getAttribute('data-follow-id');
      paintFollow(followBtns[i], CYR.isLocalFollowed ? CYR.isLocalFollowed(id) : false);
    }
  }

  function syncFollows() {
    if (!(CYR.isLoggedIn && CYR.isLoggedIn()) || !CYR.api) {
      paintLocalFollows();
      return;
    }
    /* 登录后以后端收藏列表为准 */
    CYR.api('/api/user/favorites').then(function (list) {
      var map = {};
      (list || []).forEach(function (v) { map[v.id] = true; });
      for (var i = 0; i < followBtns.length; i++) {
        var id = followBtns[i].getAttribute('data-follow-id');
        paintFollow(followBtns[i], !!map[id]);
      }
    }, function () {
      /* 读取失败时保留本地状态，不打扰用户 */
      paintLocalFollows();
    });
  }

  for (var i = 0; i < followBtns.length; i++) {
    followBtns[i].addEventListener('click', function () {
      var btn = this;
      var id = btn.getAttribute('data-follow-id');

      if (!(CYR.isLoggedIn && CYR.isLoggedIn()) || !CYR.api) {
        var localOn = CYR.toggleLocalFollow ? CYR.toggleLocalFollow(id) : false;
        paintFollow(btn, localOn);
        CYR.toast('登录后可同步追剧');
        return;
      }

      if (btn.getAttribute('data-busy') === '1') return;
      btn.setAttribute('data-busy', '1');

      CYR.api('/api/user/favorites', {
        method: 'POST',
        body: { videoId: Number(id) }
      }).then(function (data) {
        var on = !!(data && data.followed);
        paintFollow(btn, on);
        CYR.toast(on ? '已加入追剧' : '已取消追剧');
      }, function (err) {
        CYR.toast(err && err.message ? err.message : '操作失败，请稍后重试');
      }).then(function () {
        btn.removeAttribute('data-busy');
      });
    });
  }

  /* ===================== 5. 关闭推荐条目 ===================== */
  var closeBtns = document.querySelectorAll('.cyr_close-x');
  for (var j = 0; j < closeBtns.length; j++) {
    closeBtns[j].addEventListener('click', function () {
      var row = this.closest ? this.closest('.cyr_row') : null;
      if (row) {
        row.classList.add('is-hidden');
        CYR.toast('已减少此类推荐');
      }
    });
  }

  /* ===================== 6. 播放器点击 ===================== */
  var player = document.getElementById('cyr_player');
  if (player) {
    player.addEventListener('click', function () {
      CYR.toast('正在为你继续播放');
    });
  }

  /* ===================== 7. 取数据并渲染 ===================== */
  /* 先用接口数据；失败时静默回落到本地 12 条数据的前 6 条 */
  if (CYR.api) {
    CYR.api('/api/videos/list?page=1&size=6').then(function (data) {
      var list = (data && data.list ? data.list : []).map(normalize);
      render(list);
    }, function () {
      render(DATA.slice(0, 6));
    });
  } else {
    render(DATA.slice(0, 6));
  }

  syncFollows();
})(window, document);
