/* ============================================================
   作者：陈禹燃  学号：24001010325
   建立时间：2026-12-07
   使用模型：DeepSeek-V4.1-Flash
   功能名称：腾讯视频复刻·频道列表页脚本
   功能简介：URL 参数决定初始分类，分类 Tab 过滤，三列网格渲染；
              优先调用 /api/videos/list 分页加载，接口不可用时回落到
              window.CYR_DATA 本地数据，保证直接打开 html 也能正常显示。
   ============================================================ */

(function (window, document) {
  'use strict';

  var DATA = window.CYR_DATA || [];
  var UTIL = window.CYR_UTIL;
  var CYR = window.CYR || {};
  var PAGE_SIZE = 12;

  var listBox = document.getElementById('cyr_list');
  var emptyBox = document.getElementById('cyr_empty');
  var moreBtn = document.getElementById('cyr_more');
  var tabsBox = document.getElementById('cyr_tabs');

  var currentType = '推荐';
  var currentPage = 0;
  var total = 0;
  var loadedCount = 0;
  var busy = false;
  var localMode = false;

  /* 从 URL 读取 type，不在合法分类里则回落到推荐 */
  function readTypeFromUrl() {
    var params = new URLSearchParams(window.location.search);
    var type = params.get('type');
    var valid = ['推荐', '电视剧', '电影', '综艺', '动漫', '少儿', '纪录片'];
    if (type && valid.indexOf(type) !== -1) return type;
    return '推荐';
  }

  /* 同步 Tab 高亮 */
  function syncTabs() {
    if (!tabsBox) return;
    var items = tabsBox.querySelectorAll('.cyr_tab-item');
    for (var i = 0; i < items.length; i++) {
      items[i].classList.toggle('is-active', items[i].getAttribute('data-type') === currentType);
    }
  }

  /* 交给 api.js 统一修正图片路径 */
  function normalize(item) {
    return CYR.normalizeVideo ? CYR.normalizeVideo(item) : item;
  }

  /* 追加一批卡片 */
  function appendItems(list) {
    if (!listBox || !list.length) return;
    list.forEach(function (item, i) {
      var wrap = document.createElement('div');
      wrap.innerHTML = CYR.posterCard(item, 'list');
      var node = wrap.firstChild;
      /* 逐张错峰入场 */
      node.style.animationDelay = (i * 35) + 'ms';
      listBox.appendChild(node);
    });
    loadedCount += list.length;
    if (emptyBox) emptyBox.hidden = total > 0;
    updateMoreState();
  }

  /* 加载更多按钮状态 */
  function updateMoreState() {
    if (!moreBtn) return;
    if (!total || !loadedCount) {
      moreBtn.hidden = true;
      moreBtn.disabled = false;
      return;
    }
    moreBtn.hidden = false;
    var rest = total - loadedCount;
    if (rest <= 0) {
      moreBtn.textContent = '已经到底啦';
      moreBtn.disabled = true;
    } else {
      moreBtn.textContent = '加载更多（还有 ' + rest + ' 条）';
      moreBtn.disabled = false;
    }
  }

  /* 本地兜底：按页切片，保持与接口一致的分页节奏 */
  function loadLocal(page) {
    var all = UTIL ? UTIL.filter('', currentType) : DATA.slice();
    total = all.length;
    var start = Math.max(0, loadedCount);
    var slice = all.slice(start, page * PAGE_SIZE);
    currentPage = page;
    appendItems(slice);
  }

  /* 请求某一页；失败时自动退回本地数据 */
  function loadPage(page, reset) {
    if (busy) return;
    busy = true;

    if (reset) {
      currentPage = 0;
      total = 0;
      loadedCount = 0;
      localMode = false;
      if (listBox) listBox.innerHTML = '';
      if (emptyBox) emptyBox.hidden = true;
      if (moreBtn) {
        moreBtn.hidden = false;
        moreBtn.disabled = true;
        moreBtn.textContent = '加载中…';
      }
    }

    function done() {
      busy = false;
      if (emptyBox) emptyBox.hidden = total > 0;
      updateMoreState();
    }

    if (!CYR.api || localMode) {
      loadLocal(page);
      done();
      return;
    }

    var path = '/api/videos/list?page=' + page + '&size=' + PAGE_SIZE +
      (currentType === '推荐' ? '' : '&type=' + encodeURIComponent(currentType));

    CYR.api(path).then(function (data) {
      if (reset) {
        total = Number(data && data.total) || 0;
        if (listBox) listBox.innerHTML = '';
        loadedCount = 0;
      }
      var list = (data && data.list ? data.list : []).map(normalize);
      currentPage = page;
      appendItems(list);
      done();
    }, function () {
      /* 接口不可用：不打断用户，后续分页也直接用本地数据 */
      localMode = true;
      loadLocal(page);
      done();
    });
  }

  /* 切换分类：重置数据并重绘 */
  function switchType(type, push) {
    currentType = type;
    syncTabs();

    /* 让 Tab 自身滚到可见区域 */
    if (tabsBox) {
      var active = tabsBox.querySelector('.cyr_tab-item.is-active');
      if (active) {
        var offset = active.offsetLeft - tabsBox.offsetLeft;
        tabsBox.scrollTo({
          left: offset - (tabsBox.clientWidth - active.offsetWidth) / 2,
          behavior: 'smooth'
        });
      }
    }

    /* 更新地址栏但不新增历史记录 */
    if (push !== false && window.history && window.history.replaceState) {
      var url = 'list.html' + (type === '推荐' ? '' : '?type=' + encodeURIComponent(type));
      window.history.replaceState({ type: type }, '', url);
    }

    loadPage(1, true);
  }

  /* 分类点击 */
  if (tabsBox) {
    tabsBox.addEventListener('click', function (e) {
      var item = e.target.closest ? e.target.closest('.cyr_tab-item') : null;
      if (!item) return;
      var type = item.getAttribute('data-type');
      if (!type || type === currentType) return;
      switchType(type);
      if (CYR.toast) CYR.toast(type === '推荐' ? '已切换到推荐' : '已筛选「' + type + '」');
    });
  }

  /* 加载更多 */
  if (moreBtn) {
    moreBtn.addEventListener('click', function () {
      if (moreBtn.disabled || busy) return;
      loadPage(currentPage + 1, false);
    });
  }

  /* 首次进入 */
  switchType(readTypeFromUrl(), false);
})(window, document);
