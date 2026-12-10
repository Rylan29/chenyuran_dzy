/* ============================================================
   作者：陈禹燃  学号：24001010325
   建立时间：2026-12-07
   使用模型：DeepSeek-V4.1-Flash
   功能名称：腾讯视频复刻·搜索页脚本
   功能简介：搜索历史（localStorage 默认 7 条、可一键清空）、两组可刷新的
              搜索发现词、分类 Tab 与三列推荐海报（默认前 10 部）；搜索时
              优先调用 /api/videos/search，失败时按标题 / 类型 / 简介 / 标签
              过滤本地数据，空结果引导去问AI，清空关键词后回到推荐态。
   ============================================================ */

(function (window, document) {
  'use strict';

  var DATA = window.CYR_DATA || [];
  var UTIL = window.CYR_UTIL;
  var CYR = window.CYR || {};

  var HISTORY_KEY = 'cyr_search_history';
  var MAX_HISTORY = 10;
  var REC_LIMIT = 10;

  var DEFAULT_HISTORY = [
    '当我飞奔向你', '悬案', '百花杀', '入青云', '你好1983', '庆余年2', '与风行'
  ];

  var DISCOVER_GROUPS = [
    [
      { word: '当我飞奔向你', badge: '荐' },
      { word: '赖伟明' },
      { word: '剥茧·白夜剧场' },
      { word: '十五年等待候鸟' },
      { word: '奔跑吧兄弟', badge: '热' },
      { word: '周翊然' },
      { word: '何与' },
      { word: '唐宫奇案之青雾风鸣' }
    ],
    [
      { word: '美人余', badge: '热' },
      { word: '庆余年2', badge: '荐' },
      { word: '斗破苍穹年番' },
      { word: '三体' },
      { word: '现在就出发4', badge: '热' },
      { word: '给阿嬷的情书' },
      { word: '熊出没·伴我熊芯' },
      { word: '风生水起' }
    ]
  ];

  var input = document.getElementById('cyr_kw');
  var searchBtn = document.getElementById('cyr_search_btn');
  var micBtn = document.getElementById('cyr_mic');
  var discover = document.getElementById('cyr_discover');
  var historyBox = document.getElementById('cyr_history');
  var historyClear = document.getElementById('cyr_history_clear');
  var discoverBox = document.getElementById('cyr_discover_tags');
  var discoverRefresh = document.getElementById('cyr_discover_refresh');
  var tabsBox = document.getElementById('cyr_tabs');
  var subLabel = document.getElementById('cyr_sub');
  var gridBox = document.getElementById('cyr_grid');
  var emptyBox = document.getElementById('cyr_empty');

  var state = {
    mode: 'rec',        /* rec：推荐态；search：搜索结果态 */
    type: '全部',
    keyword: '',
    videos: [],
    searchAll: [],
    discoverIndex: 0,
    seq: 0
  };

  var esc = CYR.esc || function (s) { return String(s); };

  /* ---------------------- 搜索历史 ---------------------- */
  function cyrReadHistory() {
    var raw = null;
    try {
      raw = window.localStorage.getItem(HISTORY_KEY);
    } catch (err) {
      raw = null;
    }

    /* 从未记录过：写入 7 条默认历史 */
    if (raw === null || raw === undefined) {
      cyrWriteHistory(DEFAULT_HISTORY);
      return DEFAULT_HISTORY.slice();
    }

    try {
      var list = JSON.parse(raw);
      if (!Array.isArray(list)) return [];
      return list.filter(function (v) {
        return typeof v === 'string' && v.trim();
      }).slice(0, MAX_HISTORY);
    } catch (err) {
      return [];
    }
  }

  function cyrWriteHistory(list) {
    var value = list.slice(0, MAX_HISTORY);
    if (UTIL && UTIL.write) {
      UTIL.write(HISTORY_KEY, value);
      return;
    }
    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(value));
    } catch (err) {
      /* 隐私模式等异常静默失败 */
    }
  }

  function cyrPushHistory(keyword) {
    var text = String(keyword || '').trim();
    if (!text) return;
    var list = cyrReadHistory().filter(function (v) {
      return v !== text;
    });
    list.unshift(text);
    cyrWriteHistory(list);
  }

  function cyrRenderHistory() {
    if (!historyBox) return;
    var list = cyrReadHistory();

    if (!list.length) {
      historyBox.innerHTML = '<span class="cyr_s-chip-empty">暂无搜索历史</span>';
      if (historyClear) historyClear.hidden = true;
      return;
    }

    if (historyClear) historyClear.hidden = false;
    historyBox.innerHTML = list.map(function (word) {
      return '<button class="cyr_s-chip" type="button" data-kw="' + esc(word) + '">' +
        esc(word) + '</button>';
    }).join('');
  }

  /* ---------------------- 搜索发现 ---------------------- */
  function cyrRenderDiscover() {
    if (!discoverBox) return;
    var group = DISCOVER_GROUPS[state.discoverIndex] || [];

    discoverBox.innerHTML = group.map(function (item) {
      var badge = item.badge
        ? '<span class="cyr_s-chip-badge">' + esc(item.badge) + '</span>'
        : '';
      return '<button class="cyr_s-chip" type="button" data-kw="' + esc(item.word) + '">' +
        esc(item.word) + badge + '</button>';
    }).join('');

    /* 重新触发换一批的轻微动画 */
    discoverBox.classList.remove('cyr_s-chips-discover');
    void discoverBox.offsetWidth;
    discoverBox.classList.add('cyr_s-chips-discover');
  }

  /* ---------------------- 数据与渲染 ---------------------- */
  function cyrNormalize(item) {
    return CYR.normalizeVideo ? CYR.normalizeVideo(item) : item;
  }

  function cyrJoin(value) {
    if (Array.isArray(value)) return value.join(' ');
    if (typeof value === 'string') {
      try {
        var list = JSON.parse(value);
        return Array.isArray(list) ? list.join(' ') : value;
      } catch (err) {
        return value;
      }
    }
    return '';
  }

  function cyrLocalSearch(keyword) {
    var kw = String(keyword || '').trim().toLowerCase();
    if (!kw) return [];
    var source = state.videos.length ? state.videos : DATA;
    return source.filter(function (item) {
      var hay = [
        item.title,
        item.type,
        item.desc,
        item.description,
        cyrJoin(item.cast),
        cyrJoin(item.tags)
      ].join(' ').toLowerCase();
      return hay.indexOf(kw) !== -1;
    });
  }

  function cyrTags(item) {
    var tags = item && item.tags;
    if (Array.isArray(tags)) return tags;
    if (typeof tags === 'string') {
      try {
        var list = JSON.parse(tags);
        return Array.isArray(list) ? list : [tags];
      } catch (err) {
        return [tags];
      }
    }
    return [];
  }

  /* 角标规则：独播 > 动漫/少儿 VIP > id 为 3 的倍数 HDR > 其余 SVIP */
  function cyrBadge(item) {
    var tags = cyrTags(item);
    if (tags.indexOf('独播') !== -1) return { text: '独播', cls: 'cyr_s-tag-dubo' };
    if (item.type === '动漫' || item.type === '少儿') return { text: 'VIP', cls: 'cyr_s-tag-gold' };
    if (parseInt(item.id, 10) % 3 === 0) return { text: 'HDR', cls: 'cyr_s-tag-hdr' };
    return { text: 'SVIP', cls: 'cyr_s-tag-gold' };
  }

  function cyrCleanEpisodes(value) {
    return String(value || '').replace(/\s+/g, '');
  }

  function cyrCard(item) {
    var badge = cyrBadge(item);
    var meta = [item.type, cyrCleanEpisodes(item.episodes)].filter(Boolean).join('·');
    return '' +
      '<a class="cyr_s-card" href="detail.html?id=' + encodeURIComponent(item.id) + '">' +
        '<div class="cyr_s-poster">' +
          '<img src="' + esc(item.poster) + '" alt="' + esc(item.title) + '" loading="lazy">' +
          '<span class="cyr_s-tag ' + badge.cls + '">' + badge.text + '</span>' +
        '</div>' +
        '<h3 class="cyr_s-card-title">' + esc(item.title) + '</h3>' +
        '<p class="cyr_s-card-meta">' + esc(meta) + '</p>' +
      '</a>';
  }

  function cyrRenderGrid(list) {
    if (!gridBox) return;
    gridBox.innerHTML = list.map(cyrCard).join('');
    gridBox.hidden = list.length === 0;
  }

  function cyrSetSub(text) {
    if (subLabel) subLabel.textContent = text;
  }

  function cyrShowEmpty(show) {
    if (emptyBox) emptyBox.hidden = !show;
  }

  function cyrSyncTabs() {
    if (!tabsBox) return;
    var tabs = tabsBox.querySelectorAll('.cyr_s-tab');
    for (var i = 0; i < tabs.length; i++) {
      var on = tabs[i].getAttribute('data-type') === state.type;
      tabs[i].classList.toggle('cyr_s-tab-active', on);
      tabs[i].setAttribute('aria-selected', on ? 'true' : 'false');
    }
  }

  function cyrFilterByType(list) {
    if (state.type === '全部') return list.slice();
    return list.filter(function (item) {
      return item.type === state.type;
    });
  }

  /* 推荐态：按分类过滤后最多展示 10 部 */
  function cyrRenderRecommend() {
    state.mode = 'rec';
    state.keyword = '';
    if (discover) discover.hidden = false;

    var list = cyrFilterByType(state.videos).slice(0, REC_LIMIT);
    cyrRenderGrid(list);
    cyrShowEmpty(false);
    cyrSetSub('为你推荐·' + list.length + ' 部');
  }

  /* 搜索结果态 */
  function cyrRenderSearch() {
    state.mode = 'search';
    if (discover) discover.hidden = true;

    var list = cyrFilterByType(state.searchAll);
    cyrRenderGrid(list);
    cyrSetSub('搜索结果·' + list.length + ' 部');
    cyrShowEmpty(list.length === 0);
  }

  function cyrSearch(keyword, record) {
    var text = String(keyword || '').trim();

    /* 空关键词：回到推荐态 */
    if (!text) {
      state.seq += 1;
      state.searchAll = [];
      state.type = '全部';
      cyrSyncTabs();
      cyrRenderRecommend();
      return;
    }

    state.mode = 'search';
    state.keyword = text;
    state.type = '全部';
    cyrSyncTabs();
    if (discover) discover.hidden = true;

    if (record) {
      cyrPushHistory(text);
      cyrRenderHistory();
    }

    var seq = ++state.seq;

    if (!CYR.api) {
      state.searchAll = cyrLocalSearch(text);
      cyrRenderSearch();
      return;
    }

    CYR.api('/api/videos/search?kw=' + encodeURIComponent(text) + '&page=1&size=100')
      .then(function (data) {
        if (seq !== state.seq) return;
        state.searchAll = (data && data.list ? data.list : []).map(cyrNormalize);
        cyrRenderSearch();
      }, function () {
        if (seq !== state.seq) return;
        state.searchAll = cyrLocalSearch(text);
        cyrRenderSearch();
      });
  }

  function cyrSubmit(record) {
    cyrSearch(input ? input.value : '', record !== false);
    if (input) input.blur();
  }

  /* ---------------------- 事件绑定 ---------------------- */
  if (searchBtn) {
    searchBtn.addEventListener('click', function () {
      cyrSubmit(true);
    });
  }

  if (input) {
    input.addEventListener('keydown', function (event) {
      if (event.key !== 'Enter') return;
      if (event.isComposing || event.keyCode === 229) return;
      event.preventDefault();
      cyrSubmit(true);
    });
  }

  if (micBtn) {
    micBtn.addEventListener('click', function () {
      if (CYR.toast) CYR.toast('语音搜索开发中');
    });
  }

  if (historyClear) {
    historyClear.addEventListener('click', function () {
      cyrWriteHistory([]);
      cyrRenderHistory();
      if (CYR.toast) CYR.toast('已清空搜索历史');
    });
  }

  if (historyBox) {
    historyBox.addEventListener('click', function (event) {
      var chip = event.target.closest ? event.target.closest('[data-kw]') : null;
      if (!chip) return;
      var kw = chip.getAttribute('data-kw');
      if (input) input.value = kw;
      cyrSearch(kw, true);
    });
  }

  if (discoverBox) {
    discoverBox.addEventListener('click', function (event) {
      var chip = event.target.closest ? event.target.closest('[data-kw]') : null;
      if (!chip) return;
      var kw = chip.getAttribute('data-kw');
      if (input) input.value = kw;
      cyrSearch(kw, true);
    });
  }

  if (discoverRefresh) {
    discoverRefresh.addEventListener('click', function () {
      state.discoverIndex = (state.discoverIndex + 1) % DISCOVER_GROUPS.length;
      cyrRenderDiscover();
    });
  }

  if (tabsBox) {
    tabsBox.addEventListener('click', function (event) {
      var tab = event.target.closest ? event.target.closest('.cyr_s-tab') : null;
      if (!tab) return;
      var type = tab.getAttribute('data-type');
      if (!type || type === state.type) return;
      state.type = type;
      cyrSyncTabs();
      if (state.mode === 'search') {
        cyrRenderSearch();
      } else {
        cyrRenderRecommend();
      }
    });
  }

  /* ---------------------- 初始化 ---------------------- */
  function cyrFetchVideos() {
    if (!CYR.api) return Promise.resolve(DATA.slice());
    return CYR.api('/api/videos/list?page=1&size=100').then(function (data) {
      var list = (data && data.list ? data.list : []).map(cyrNormalize);
      return list.length ? list : DATA.slice();
    }, function () {
      return DATA.slice();
    });
  }

  cyrRenderHistory();
  cyrRenderDiscover();
  cyrSyncTabs();

  var preset = '';
  try {
    preset = new URLSearchParams(window.location.search).get('q') || '';
  } catch (err) {
    preset = '';
  }

  cyrFetchVideos().then(function (list) {
    state.videos = list.map(cyrNormalize);
    if (preset) {
      if (input) input.value = preset;
      cyrSearch(preset, false);
      return;
    }
    /* 数据晚于用户搜索返回时，不覆盖当前搜索结果 */
    if (state.mode === 'rec' && !state.keyword) cyrRenderRecommend();
  });
})(window, document);
