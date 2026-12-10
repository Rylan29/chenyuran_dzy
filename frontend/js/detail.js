/* ============================================================
   作者：陈禹燃  学号：24001010325
   建立时间：2026-12-07
   使用模型：DeepSeek-V4.1-Flash
   功能名称：腾讯视频复刻·详情页脚本
   功能简介：按 URL 的 id 优先请求 /api/videos/detail，接口不可用时回落到
              window.CYR_DATA；渲染影片信息、简介折叠、选集、相关推荐与
              Tab 切换；登录后追剧走后端接口，未登录用本地 cyr_follows 兜底。
   ============================================================ */

(function (window, document) {
  'use strict';

  var UTIL = window.CYR_UTIL;
  var CYR = window.CYR || {};
  var DATA = window.CYR_DATA || [];

  var params = new URLSearchParams(window.location.search);
  var rawId = parseInt(params.get('id'), 10);
  var hasId = Number.isInteger(rawId) && rawId > 0;

  var $ = function (sel) { return document.querySelector(sel); };
  var esc = CYR.esc || function (s) { return String(s); };

  function fallbackItem() {
    if (hasId) {
      var local = UTIL ? UTIL.getById(rawId) : null;
      if (local) return local;
    }
    return (UTIL ? UTIL.getById(1) : DATA[0]) || null;
  }

  /* ===================== 渲染主体 ===================== */
  function init(item) {
    if (!item) return;

    /* 地址栏里的 id 无效时回到 id=1 */
    if (item.id !== rawId && window.history && window.history.replaceState) {
      window.history.replaceState({ id: item.id }, '', 'detail.html?id=' + item.id);
    }

    document.title = item.title + '|24001010325 陈禹燃';

    /* ---------- 基础信息 ---------- */
    var heroImg = $('#cyr_hero_img');
    var posterImg = $('#cyr_poster_img');
    if (heroImg) {
      heroImg.src = item.poster;
      heroImg.alt = item.title;
    }
    if (posterImg) {
      posterImg.src = item.poster;
      posterImg.alt = item.title + ' 海报';
    }

    var titleEl = $('#cyr_title');
    if (titleEl) titleEl.textContent = item.title;

    var scoreEl = $('#cyr_score');
    if (scoreEl) scoreEl.textContent = CYR.fmtScore ? CYR.fmtScore(item.score) : item.score;

    /* 写入观看历史，个人中心「观看历史」读取展示 */
    if (typeof CYR.pushHistory === 'function') CYR.pushHistory(item);

    /* ---------- 观看历史同步后端（登录后跨设备保留最新进度） ---------- */
    function cyrDefaultEpisode() {
      var text = String(item.episodes || '');
      if (text.indexOf('分钟') !== -1) return '正片';
      if (text.indexOf('期') !== -1) return '第1期';
      return '第01集';
    }

    function cyrSyncHistory(episode, progress) {
      if (!(CYR.isLoggedIn && CYR.isLoggedIn()) || typeof CYR.api !== 'function') return;
      var body = { videoId: Number(item.id), episode: episode || cyrDefaultEpisode() };
      if (typeof progress === 'number') body.progress = progress;
      CYR.api('/api/user/history', { method: 'POST', body: body }).then(function (data) {
        console.log('[详情页] 观看历史已同步：', data);
      }).catch(function (err) {
        console.warn('[详情页] 观看历史同步失败：', err);
      });
    }

    cyrSyncHistory();

    var rankEl = $('#cyr_rank');
    if (rankEl) {
      var rankText = item.rank || '';
      if (Number(item.status) === 0) rankText += (rankText ? ' · ' : '') + '未上架（仅管理员可见）';
      rankEl.textContent = rankText;
    }

    var metaEl = $('#cyr_meta');
    if (metaEl) {
      metaEl.textContent = [item.year, item.region, item.episodes].filter(Boolean).join(' · ');
    }

    /* ---------- 标签 ---------- */
    var tagsBox = $('#cyr_tags');
    if (tagsBox) {
      tagsBox.innerHTML = (item.tags || []).map(function (t) {
        return '<span class="cyr_tag">' + esc(t) + '</span>';
      }).join('');
    }

    /* ---------- 演员 ---------- */
    var castBox = $('#cyr_cast');
    if (castBox) {
      castBox.innerHTML = (item.cast || []).map(function (c) {
        return '<span class="cyr_tag">' + esc(c) + '</span>';
      }).join('');
    }

    /* ---------- 简介折叠 ---------- */
    var introWrap = $('#cyr_intro');
    var introText = $('#cyr_intro_text');
    var introToggle = $('#cyr_intro_toggle');

    if (introText) introText.textContent = item.desc || '';

    function refreshIntroToggle() {
      if (!introWrap || !introText || !introToggle) return;
      /* 折叠状态先收起再测量，判断是否真的超过 3 行 */
      introWrap.classList.remove('is-open');
      introToggle.textContent = '展开全部';
      var overflow = introText.scrollHeight - introText.clientHeight > 2;
      introToggle.hidden = !overflow;
    }
    refreshIntroToggle();
    window.addEventListener('resize', refreshIntroToggle);

    if (introToggle) {
      introToggle.addEventListener('click', function () {
        var open = introWrap.classList.toggle('is-open');
        introToggle.textContent = open ? '收起' : '展开全部';
      });
    }

    /* ---------- 选集九宫格 ---------- */
    var epBox = $('#cyr_episodes');
    var epTip = $('#cyr_ep_tip');
    var episodes = String(item.episodes || '');

    /* 从「更新至 32 集 / 更新至 第9期 / 全 40 集」中提取集数 */
    function parseEpisodeCount(text) {
      if (!text) return 1;
      if (text.indexOf('分钟') !== -1) return 1;      /* 电影只有正片 */
      var m = String(text).match(/\d+/);
      var n = m ? parseInt(m[0], 10) : 1;
      if (!n || n < 1) n = 1;
      return Math.min(n, 30);                         /* 最多 30 集 */
    }

    var epCount = parseEpisodeCount(episodes);
    if (epTip) epTip.textContent = episodes.indexOf('分钟') !== -1 ? '正片' : '共 ' + epCount + ' 集';

    if (epBox) {
      var epHTML = '';
      if (episodes.indexOf('分钟') !== -1) {
        epHTML = '<button class="cyr_ep is-active" type="button" data-ep="1">正片</button>';
      } else {
        for (var i = 1; i <= epCount; i++) {
          epHTML += '<button class="cyr_ep' + (i === 1 ? ' is-active' : '') + '"' +
                    ' type="button" data-ep="' + i + '">' + i + '</button>';
        }
      }
      epBox.innerHTML = epHTML;

      epBox.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('.cyr_ep') : null;
        if (!btn) return;
        var all = epBox.querySelectorAll('.cyr_ep');
        for (var k = 0; k < all.length; k++) all[k].classList.remove('is-active');
        btn.classList.add('is-active');
        var ep = btn.getAttribute('data-ep');
        CYR.toast(ep === '1' && episodes.indexOf('分钟') !== -1 ? '正在播放正片' : '切换到第 ' + ep + ' 集');
        cyrSyncHistory(ep === '1' && episodes.indexOf('分钟') !== -1 ? '正片' : '第' + ep + '集');
      });
    }

    /* ---------- 相关推荐（优先用详情接口返回的同类型推荐） ---------- */
    var relBox = $('#cyr_related');
    if (relBox) {
      var related = (item.related && item.related.length)
        ? item.related
        : (UTIL ? UTIL.related({ id: item.id, type: item.type }, 8) : []);
      relBox.innerHTML = related.map(function (v) {
        return CYR.posterCard(v, 'rel');
      }).join('');
    }

    /* ---------- Tab 切换 ---------- */
    var tabs = document.getElementById('cyr_detail_tabs');
    if (tabs) {
      tabs.addEventListener('click', function (e) {
        var btn = e.target.closest ? e.target.closest('.cyr_tab-item') : null;
        if (!btn) return;

        var name = btn.getAttribute('data-panel');
        var all = tabs.querySelectorAll('.cyr_tab-item');
        for (var k = 0; k < all.length; k++) all[k].classList.remove('is-active');
        btn.classList.add('is-active');

        ['intro', 'episodes', 'related'].forEach(function (key) {
          var panel = document.getElementById('cyr_panel_' + key);
          if (panel) panel.classList.toggle('is-active', key === name);
        });

        /* 选中面板后回到内容区顶部，避免停在页面下方 */
        window.scrollTo({ top: Math.max(0, tabs.offsetTop - 8), behavior: 'smooth' });
      });
    }

    /* ---------- 追剧按钮 ---------- */
    var followBtn = $('#cyr_follow_btn');
    if (followBtn) {
      followBtn.setAttribute('data-follow-id', String(item.id));

      function paintFollow(on) {
        followBtn.classList.toggle('is-followed', on);
        followBtn.textContent = on ? '已追剧' : '+ 追剧';
      }

      function paintLocal() {
        paintFollow(CYR.isLocalFollowed ? CYR.isLocalFollowed(item.id) : false);
      }

      if (CYR.isLoggedIn && CYR.isLoggedIn() && CYR.api) {
        CYR.api('/api/user/favorites').then(function (list) {
          var on = (list || []).some(function (v) {
            return Number(v.id) === Number(item.id);
          });
          paintFollow(on);
        }, function () {
          paintLocal();
        });
      } else {
        paintLocal();
      }

      followBtn.addEventListener('click', function () {
        if (!(CYR.isLoggedIn && CYR.isLoggedIn()) || !CYR.api) {
          var localOn = CYR.toggleLocalFollow ? CYR.toggleLocalFollow(item.id) : false;
          paintFollow(localOn);
          CYR.toast('登录后可同步追剧');
          return;
        }

        if (followBtn.getAttribute('data-busy') === '1') return;
        followBtn.setAttribute('data-busy', '1');

        CYR.api('/api/user/favorites', {
          method: 'POST',
          body: { videoId: Number(item.id) }
        }).then(function (data) {
          var on = !!(data && data.followed);
          paintFollow(on);
          CYR.toast(on ? '已加入追剧列表' : '已取消追剧');
        }, function (err) {
          CYR.toast(err && err.message ? err.message : '操作失败，请稍后重试');
        }).then(function () {
          followBtn.removeAttribute('data-busy');
        });
      });
    }

    /* ---------- 立即播放 ---------- */
    var playBtn = $('#cyr_play_btn');
    if (playBtn) {
      playBtn.addEventListener('click', function () {
        CYR.toast('开始播放《' + item.title + '》');
      });
    }
  }

  /* ===================== 取数据 ===================== */
  /* 优先接口；后端未启动或直接双击 html 时用本地数据兜底 */
  if (hasId && CYR.api) {
    CYR.api('/api/videos/detail?id=' + rawId).then(function (data) {
      init(CYR.normalizeVideo ? CYR.normalizeVideo(data) : data);
    }, function () {
      init(fallbackItem());
    });
  } else {
    init(fallbackItem());
  }
})(window, document);
