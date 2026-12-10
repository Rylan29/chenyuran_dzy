/* ============================================================
   姓名：陈禹燃 | 学号：24001010325 |
   时间：2026-12-10 | 大模型：DeepSeek-V4.1-Flash
   功能名称：腾讯视频复刻·观看历史页逻辑
   功能简介：登录后从 /api/user/history 拉取最新观看记录（与详情页写入的进度实时同步），
             未登录则读取本地 cyr_history；支持全部/电视剧/电影/综艺/动漫筛选、
             今天·昨天·更早分组、编辑模式删除单条与清空全部；
             「猜你在追」读取 /api/user/favorites 展示追剧列表。
   ============================================================ */

(function (window, document) {
  'use strict';

  var CYR = window.CYR || {};
  var HISTORY_KEY = 'cyr_history';

  var state = {
    mode: 'history',      /* history 观看历史 / follow 猜你在追 */
    type: '全部',
    list: [],
    edit: false,
    source: 'local'       /* server 已登录走后端 / local 未登录读本地 */
  };

  function $(id) {
    return document.getElementById(id);
  }

  function esc(text) {
    return typeof CYR.esc === 'function' ? CYR.esc(text) : String(text === undefined || text === null ? '' : text);
  }

  function pad(num) {
    return num < 10 ? '0' + num : String(num);
  }

  /* ---------------------- 时间处理 ---------------------- */
  function toDate(value) {
    if (!value) return null;
    if (value instanceof Date) return value;
    if (typeof value === 'number') return new Date(value);
    var date = new Date(String(value).replace(/-/g, '/'));
    return isNaN(date.getTime()) ? null : date;
  }

  function fmtClock(value) {
    var date = toDate(value);
    if (!date) return '';
    return pad(date.getMonth() + 1) + '-' + pad(date.getDate()) + ' ' +
      pad(date.getHours()) + ':' + pad(date.getMinutes());
  }

  function groupOf(value) {
    var date = toDate(value);
    if (!date) return '更早';
    var today = new Date();
    var start = new Date(today.getFullYear(), today.getMonth(), today.getDate()).getTime();
    var diff = start - new Date(date.getFullYear(), date.getMonth(), date.getDate()).getTime();
    var days = Math.round(diff / 86400000);
    if (days <= 0) return '今天';
    if (days === 1) return '昨天';
    return '更早';
  }

  /* ---------------------- 数据整理 ---------------------- */
  function normalizeServer(item) {
    return {
      id: item.id,
      title: item.title || '',
      type: item.type || '',
      poster: item.poster || '',
      episodes: item.episodes || '',
      tags: Array.isArray(item.tags) ? item.tags : [],
      episode: item.episode || '',
      progress: Number(item.progress || 0),
      time: item.updatedAt || ''
    };
  }

  function normalizeLocal(item) {
    return {
      id: item.id,
      title: item.title || '',
      type: item.type || '',
      poster: item.poster || '',
      episodes: item.episodes || '',
      tags: [],
      episode: '',
      progress: null,
      time: item.time || ''
    };
  }

  function normalizeFollow(item) {
    return {
      id: item.id,
      title: item.title || '',
      type: item.type || '',
      poster: item.poster || '',
      episodes: item.episodes || '',
      tags: Array.isArray(item.tags) ? item.tags : [],
      episode: '',
      progress: null,
      time: ''
    };
  }

  /* ---------------------- 文案 ---------------------- */
  function shortEpisodes(text) {
    return String(text || '').replace(/\s+/g, '');
  }

  function flagOf(item) {
    var tags = item.tags || [];
    if (tags.indexOf('独播') !== -1) {
      return '<span class="cyr_hs-flag is-exclusive">独播</span>';
    }
    var vip = tags.some(function (tag) {
      return String(tag).indexOf('会员') !== -1 || String(tag).toUpperCase() === 'VIP';
    });
    return vip ? '<span class="cyr_hs-flag is-vip">VIP</span>' : '';
  }

  function progressText(item) {
    if (state.mode === 'follow') {
      return item.episodes ? '已追剧 · ' + item.episodes : '已加入追剧列表';
    }
    if (item.progress === null || item.progress === undefined) {
      return '观看记录未同步';
    }
    if (item.progress >= 100) {
      return (item.episode ? item.episode + ' · ' : '') + '已看完';
    }
    return (item.episode ? item.episode + ' · ' : '') + '观看至' + item.progress + '%';
  }

  /* ---------------------- 渲染 ---------------------- */
  var listBox = $('cyr_hs_list');
  var emptyBox = $('cyr_hs_empty');
  var emptyText = $('cyr_hs_empty_text');
  var editBtn = $('cyr_hs_edit');
  var editbar = $('cyr_hs_editbar');
  var countEl = $('cyr_hs_count');
  var clearBtn = $('cyr_hs_clear');
  var filterBox = $('cyr_hs_filters');
  var tabsBox = $('cyr_hs_tabs');

  function itemHTML(item) {
    var ep = shortEpisodes(item.episodes);
    var time = fmtClock(item.time);
    var device = '';
    if (state.mode === 'history') {
      device = '<p class="cyr_hs-device">' +
        '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3" y="5" width="18" height="12" rx="1.6"/>' +
        '<path d="M9 20h6M12 17v3"/></svg>' +
        '本机' + (time ? ' ' + esc(time) : '') +
        '</p>';
    }
    return '' +
      '<div class="cyr_hs-item" data-id="' + esc(item.id) + '">' +
        '<a class="cyr_hs-link" href="detail.html?id=' + encodeURIComponent(item.id) + '">' +
          '<div class="cyr_hs-thumb">' +
            '<img src="' + esc(item.poster) + '" alt="' + esc(item.title) + '" loading="lazy">' +
            flagOf(item) +
            (ep ? '<span class="cyr_hs-ep">' + esc(ep) + '</span>' : '') +
          '</div>' +
          '<div class="cyr_hs-body">' +
            '<h3>' + esc(item.title) + '</h3>' +
            '<p class="cyr_hs-progress">' + esc(progressText(item)) + '</p>' +
            device +
          '</div>' +
        '</a>' +
        '<button class="cyr_hs-del" type="button" data-del="' + esc(item.id) + '">删除</button>' +
      '</div>';
  }

  function render() {
    if (!listBox) return;
    var filtered = state.list.filter(function (item) {
      return state.type === '全部' || item.type === state.type;
    });

    if (countEl) countEl.textContent = '共 ' + filtered.length + ' 条记录';

    if (!filtered.length) {
      listBox.innerHTML = '';
      listBox.hidden = true;
      if (emptyBox) emptyBox.hidden = false;
      if (emptyText) {
        if (state.mode === 'follow') {
          emptyText.textContent = '还没有追剧记录，去详情页点「+ 追剧」吧';
        } else if (state.type !== '全部') {
          emptyText.textContent = '该分类下还没有观看记录';
        } else {
          emptyText.textContent = '还没有观看记录，去首页挑一部开始吧';
        }
      }
      return;
    }

    listBox.hidden = false;
    if (emptyBox) emptyBox.hidden = true;

    var html = '';
    var lastGroup = '';
    filtered.forEach(function (item) {
      var group = state.mode === 'history' ? groupOf(item.time) : '';
      if (group && group !== lastGroup) {
        html += '<h2 class="cyr_hs-group">' + esc(group) + '</h2>';
        lastGroup = group;
      }
      html += itemHTML(item);
    });
    listBox.innerHTML = html;
    listBox.classList.toggle('is-editing', state.edit);
  }

  /* ---------------------- 数据加载 ---------------------- */
  function loadHistory() {
    var logged = CYR.isLoggedIn && CYR.isLoggedIn();

    if (logged && typeof CYR.api === 'function') {
      return CYR.api('/api/user/history').then(function (list) {
        state.source = 'server';
        state.list = (list || []).map(normalizeServer);
        console.log('[观看历史] 后端记录：', state.list);
        render();
      }).catch(function (err) {
        console.warn('[观看历史] 接口读取失败，回退本地记录：', err);
        loadLocalHistory();
      });
    }

    loadLocalHistory();
    return Promise.resolve();
  }

  function loadLocalHistory() {
    state.source = 'local';
    var raw = typeof CYR.readHistory === 'function' ? CYR.readHistory() : [];
    state.list = raw.map(normalizeLocal);
    console.log('[观看历史] 本地记录：', state.list);
    render();
  }

  function loadFollows() {
    if (!(CYR.isLoggedIn && CYR.isLoggedIn())) {
      state.list = [];
      render();
      if (CYR.toast) CYR.toast('登录后可同步查看追剧列表');
      return Promise.resolve();
    }
    return CYR.api('/api/user/favorites').then(function (list) {
      state.list = (list || []).map(normalizeFollow);
      console.log('[猜你在追] 追剧列表：', state.list);
      render();
    }).catch(function (err) {
      console.error('[猜你在追] 读取失败：', err);
      state.list = [];
      render();
      if (CYR.toast) CYR.toast((err && err.message) || '读取追剧列表失败');
    });
  }

  function reload() {
    return state.mode === 'follow' ? loadFollows() : loadHistory();
  }

  /* ---------------------- 删除 / 清空 ---------------------- */
  function removeLocalRecord(videoId) {
    var rest = (typeof CYR.readHistory === 'function' ? CYR.readHistory() : []).filter(function (item) {
      return String(item.id) !== String(videoId);
    });
    try {
      window.localStorage.setItem(HISTORY_KEY, JSON.stringify(rest));
    } catch (err) {
      /* 隐私模式忽略 */
    }
  }

  function deleteOne(videoId) {
    if (!window.confirm('确定删除这条观看记录吗？')) return;

    function done() {
      reload().then(function () {
        if (CYR.toast) CYR.toast('已删除该记录');
      });
    }

    if (state.source === 'server' && CYR.api) {
      CYR.api('/api/user/history/' + encodeURIComponent(videoId), { method: 'DELETE' })
        .then(done)
        .catch(function (err) {
          console.error('[观看历史] 删除失败：', err);
          if (CYR.toast) CYR.toast((err && err.message) || '删除失败');
        });
      return;
    }

    removeLocalRecord(videoId);
    done();
  }

  function clearAll() {
    if (!state.list.length) {
      if (CYR.toast) CYR.toast('暂无观看记录');
      return;
    }
    if (!window.confirm('确定清空全部观看历史吗？')) return;

    function done() {
      state.list = [];
      render();
      if (CYR.toast) CYR.toast('观看历史已清空');
    }

    if (state.source === 'server' && CYR.api) {
      CYR.api('/api/user/history', { method: 'DELETE' })
        .then(done)
        .catch(function (err) {
          console.error('[观看历史] 清空失败：', err);
          if (CYR.toast) CYR.toast((err && err.message) || '清空失败');
        });
      return;
    }

    if (typeof CYR.clearHistory === 'function') CYR.clearHistory();
    done();
  }

  /* ---------------------- 事件 ---------------------- */
  if (filterBox) {
    filterBox.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.cyr_tab-item') : null;
      if (!btn) return;
      var all = filterBox.querySelectorAll('.cyr_tab-item');
      for (var i = 0; i < all.length; i++) all[i].classList.remove('is-active');
      btn.classList.add('is-active');
      state.type = btn.getAttribute('data-type') || '全部';
      render();
    });
  }

  if (tabsBox) {
    tabsBox.addEventListener('click', function (e) {
      var btn = e.target.closest ? e.target.closest('.cyr_hs-tab') : null;
      if (!btn) return;
      var mode = btn.getAttribute('data-tab');
      if (mode === state.mode) return;

      var all = tabsBox.querySelectorAll('.cyr_hs-tab');
      for (var i = 0; i < all.length; i++) all[i].classList.remove('is-active');
      btn.classList.add('is-active');

      state.mode = mode;
      state.type = '全部';
      state.edit = false;
      state.list = [];

      if (filterBox) {
        var pills = filterBox.querySelectorAll('.cyr_tab-item');
        for (var k = 0; k < pills.length; k++) {
          pills[k].classList.toggle('is-active', pills[k].getAttribute('data-type') === '全部');
        }
      }
      if (listBox) listBox.classList.remove('is-editing');
      if (editBtn) {
        editBtn.textContent = '编辑';
        editBtn.hidden = mode === 'follow';   /* 追剧列表不支持批量编辑 */
      }
      if (editbar) editbar.hidden = true;

      reload();
    });
  }

  if (editBtn) {
    editBtn.addEventListener('click', function () {
      state.edit = !state.edit;
      editBtn.textContent = state.edit ? '完成' : '编辑';
      if (listBox) listBox.classList.toggle('is-editing', state.edit);
      if (editbar) editbar.hidden = !state.edit;
    });
  }

  if (listBox) {
    listBox.addEventListener('click', function (e) {
      var del = e.target.closest ? e.target.closest('.cyr_hs-del') : null;
      if (del) {
        e.preventDefault();
        deleteOne(del.getAttribute('data-del'));
        return;
      }
      if (state.edit) e.preventDefault();
    });
  }

  if (clearBtn) {
    clearBtn.addEventListener('click', clearAll);
  }

  /* ---------------------- 初始化 ---------------------- */
  loadHistory();
})(window, document);
