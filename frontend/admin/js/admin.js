/* ============================================================
   作者：陈禹燃  学号：24001010325
   建立时间：2026-12-07
   使用模型：DeepSeek-V4.1-Flash
   功能名称：腾讯视频复刻·后台管理公共脚本
   功能简介：统一管理后台的接口请求（自动携带管理员 Bearer token）、
              登录态读写与 401/403 拦截、侧栏与顶栏布局、表格渲染、
              分页、弹窗、Toast 与 HTML 转义。所有函数统一 cyr_ 前缀。
   ============================================================ */

(function (window, document) {
  'use strict';

  var TOKEN_KEY = 'cyr_admin_token';
  var USER_KEY = 'cyr_admin_user';
  var FALLBACK_ORIGIN = 'http://127.0.0.1:8325';
  var LOGIN_URL = '../admin/login.html';
  var TIMEOUT = 8000;
  var PAGE = document.documentElement.getAttribute('data-admin') || '';

  /* ---------------------- 本地存储 ---------------------- */
  function cyr_readRaw(key) {
    try { return window.localStorage.getItem(key); } catch (err) { return null; }
  }

  function cyr_writeRaw(key, value) {
    try { window.localStorage.setItem(key, value); } catch (err) { /* 隐私模式下静默失败 */ }
  }

  function cyr_removeRaw(key) {
    try { window.localStorage.removeItem(key); } catch (err) { /* 忽略 */ }
  }

  function cyr_getToken() {
    return cyr_readRaw(TOKEN_KEY) || '';
  }

  function cyr_getUser() {
    var raw = cyr_readRaw(USER_KEY);
    if (!raw) return null;
    try {
      var user = JSON.parse(raw);
      return user && typeof user === 'object' ? user : null;
    } catch (err) {
      return null;
    }
  }

  function cyr_setSession(token, user) {
    if (token) cyr_writeRaw(TOKEN_KEY, String(token));
    if (user) cyr_writeRaw(USER_KEY, JSON.stringify(user));
  }

  function cyr_clearSession() {
    cyr_removeRaw(TOKEN_KEY);
    cyr_removeRaw(USER_KEY);
  }

  /* ---------------------- 进入页面守卫 ----------------------
     本脚本在 <head> 中同步执行：无 token 时在页面渲染前就跳转，
     避免管理页内容闪现。普通用户只能进入视频管理，其余页面重定向。 */
  var CYR_ADMIN_ONLY_PAGES = ['dashboard', 'categories', 'users', 'entries'];

  if (PAGE === 'login') {
    var cyr_loginUser = cyr_getUser();
    if (cyr_getToken() && cyr_loginUser) {
      window.location.replace(cyr_loginUser.role === 'admin' ? 'index.html' : 'videos.html');
    }
  } else if (PAGE && !cyr_getToken()) {
    window.location.replace(LOGIN_URL);
  } else if (PAGE && CYR_ADMIN_ONLY_PAGES.indexOf(PAGE) !== -1) {
    var cyr_roleUser = cyr_getUser() || {};
    if (cyr_roleUser.role !== 'admin') {
      window.location.replace('videos.html');
    }
  }

  /* ---------------------- 接口地址与请求 ---------------------- */
  /* 页面由后端托管在 8325 时走同源，其余情况（直接双击 html）走本机后端 */
  function cyr_baseUrl() {
    return window.location.port === '8325' ? '' : FALLBACK_ORIGIN;
  }

  function cyr_api(path, options) {
    var opts = options || {};
    var url = /^https?:\/\//i.test(path) ? path : cyr_baseUrl() + path;
    var headers = { 'Content-Type': 'application/json' };
    var key;

    if (opts.headers && typeof opts.headers === 'object') {
      for (key in opts.headers) {
        if (Object.prototype.hasOwnProperty.call(opts.headers, key)) {
          headers[key] = opts.headers[key];
        }
      }
    }

    var token = cyr_getToken();
    if (token) headers.Authorization = 'Bearer ' + token;

    var body;
    if (opts.body !== undefined && opts.body !== null) {
      body = typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body);
    }

    var controller = window.AbortController ? new window.AbortController() : null;
    var timer = controller ? window.setTimeout(function () { controller.abort(); }, TIMEOUT) : null;

    return window.fetch(url, {
      method: opts.method || 'GET',
      headers: headers,
      body: body,
      signal: controller ? controller.signal : undefined,
      cache: 'no-store'
    }).then(function (res) {
      return res.text().then(function (text) {
        if (timer) { window.clearTimeout(timer); timer = null; }
        var payload = null;
        try { payload = text ? JSON.parse(text) : null; } catch (err) { payload = null; }

        var authed = res.status === 401 || res.status === 403
          || (payload && (payload.code === 401 || payload.code === 403));
        if (authed) {
          cyr_clearSession();
          if (opts.authRedirect !== false) {
            window.location.replace(LOGIN_URL);
          }
          var authErr = new Error((payload && payload.msg) || '登录状态已失效');
          authErr.code = 401;
          authErr.status = res.status;
          authErr.auth = true;
          throw authErr;
        }

        if (!payload || typeof payload !== 'object') {
          var badErr = new Error('接口返回格式异常');
          badErr.status = res.status;
          throw badErr;
        }

        if (payload.code !== 0) {
          var apiErr = new Error(payload.msg || '请求失败');
          apiErr.code = payload.code;
          apiErr.status = res.status;
          throw apiErr;
        }

        return payload.data;
      });
    }, function (error) {
      if (timer) { window.clearTimeout(timer); timer = null; }
      throw error;
    });
  }

  var cyr_fetchJSON = cyr_api;

  /* ---------------------- HTML 转义 ---------------------- */
  function cyr_escapeHtml(value) {
    return String(value === undefined || value === null ? '' : value)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /* ---------------------- 表格渲染 ---------------------- */
  /* columns: [{ key, render(row) }]，render 返回 HTML 片段 */
  function cyr_renderTable(tbody, rows, columns, emptyText) {
    if (!tbody) return;
    if (!rows || !rows.length) {
      tbody.innerHTML = '<tr><td class="cyr_table-empty" colspan="' + columns.length + '">'
        + cyr_escapeHtml(emptyText || '暂无数据') + '</td></tr>';
      return;
    }
    tbody.innerHTML = rows.map(function (row) {
      var cells = columns.map(function (col) {
        var inner = typeof col.render === 'function'
          ? col.render(row)
          : cyr_escapeHtml(row[col.key]);
        return '<td>' + (inner === undefined || inner === null ? '' : inner) + '</td>';
      }).join('');
      return '<tr>' + cells + '</tr>';
    }).join('');
  }

  /* ---------------------- 分页 ---------------------- */
  function cyr_renderPager(container, options) {
    if (!container) return;
    var page = options.page || 1;
    var size = options.size || 10;
    var total = options.total || 0;
    var pages = Math.max(1, Math.ceil(total / size));

    container.innerHTML = ''
      + '<button type="button" class="cyr_page-btn" data-page="' + (page - 1) + '"'
      + (page <= 1 ? ' disabled' : '') + '>上一页</button>'
      + '<span class="cyr_page-info">第 ' + page + ' / ' + pages + ' 页 · 共 ' + total + ' 条</span>'
      + '<button type="button" class="cyr_page-btn" data-page="' + (page + 1) + '"'
      + (page >= pages ? ' disabled' : '') + '>下一页</button>';

    var buttons = container.querySelectorAll('button[data-page]');
    for (var i = 0; i < buttons.length; i += 1) {
      buttons[i].addEventListener('click', function () {
        var target = parseInt(this.getAttribute('data-page'), 10);
        if (!target || target < 1 || target > pages || target === page) return;
        if (typeof options.onChange === 'function') options.onChange(target);
      });
    }
  }

  /* ---------------------- 弹窗 ---------------------- */
  function cyr_openModal(id) {
    var el = typeof id === 'string' ? document.getElementById(id) : id;
    if (!el) return;
    el.classList.add('is-open');
    el.setAttribute('aria-hidden', 'false');
    document.body.classList.add('cyr_modal-open');
  }

  function cyr_closeModal(id) {
    var el = typeof id === 'string' ? document.getElementById(id) : id;
    if (!el) return;
    el.classList.remove('is-open');
    el.setAttribute('aria-hidden', 'true');
    if (!document.querySelector('.cyr_modal.is-open')) {
      document.body.classList.remove('cyr_modal-open');
    }
  }

  function cyr_bindModals() {
    document.addEventListener('click', function (ev) {
      var closeBtn = ev.target.closest ? ev.target.closest('[data-close]') : null;
      if (closeBtn) {
        cyr_closeModal(closeBtn.getAttribute('data-close'));
        return;
      }
      if (ev.target.classList && ev.target.classList.contains('cyr_modal')) {
        cyr_closeModal(ev.target);
      }
    });

    document.addEventListener('keydown', function (ev) {
      if (ev.key !== 'Escape') return;
      var opened = document.querySelector('.cyr_modal.is-open');
      if (opened) cyr_closeModal(opened);
    });
  }

  /* ---------------------- Toast ---------------------- */
  function cyr_toast(message, type) {
    var box = document.getElementById('cyr_toast_box');
    if (!box) {
      box = document.createElement('div');
      box.id = 'cyr_toast_box';
      box.className = 'cyr_toast-box';
      document.body.appendChild(box);
    }
    var item = document.createElement('div');
    item.className = 'cyr_toast cyr_toast-' + (type || 'info');
    item.textContent = message;
    box.appendChild(item);
    window.setTimeout(function () { item.classList.add('is-hide'); }, 2200);
    window.setTimeout(function () {
      if (item.parentNode) item.parentNode.removeChild(item);
    }, 2600);
  }

  /* ---------------------- 图标 ---------------------- */
  function cyr_icon(name) {
    var icons = {
      dashboard: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="3.5" width="7" height="7" rx="1.4"/><rect x="13.5" y="3.5" width="7" height="7" rx="1.4"/><rect x="3.5" y="13.5" width="7" height="7" rx="1.4"/><rect x="13.5" y="13.5" width="7" height="7" rx="1.4"/></svg>',
      videos: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="3.5" y="5" width="17" height="14" rx="2"/><path d="M10 9.2l5 2.8-5 2.8z"/></svg>',
      categories: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 6.5h10M4 12h16M4 17.5h7"/></svg>',
      entries: '<svg viewBox="0 0 24 24" aria-hidden="true"><rect x="4" y="4.5" width="7" height="6" rx="1.4"/><rect x="13" y="4.5" width="7" height="6" rx="1.4"/><rect x="4" y="13.5" width="7" height="6" rx="1.4"/><rect x="13" y="13.5" width="7" height="6" rx="1.4"/></svg>',
      users: '<svg viewBox="0 0 24 24" aria-hidden="true"><circle cx="9" cy="8.5" r="3.2"/><path d="M3.5 19c.6-3.1 2.8-4.8 5.5-4.8s4.9 1.7 5.5 4.8"/><path d="M16 5.6a3 3 0 010 5.8M17.2 14.4c1.8.5 3 2 3.3 4.1"/></svg>',
      home: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M4 10.5L12 4l8 6.5V20H4z"/></svg>',
      logout: '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M14 4.5H6.5A1.5 1.5 0 005 6v12a1.5 1.5 0 001.5 1.5H14"/><path d="M17 8l4 4-4 4M21 12H10"/></svg>'
    };
    return icons[name] || '';
  }

  /* ---------------------- 布局 ---------------------- */
  var CYR_NAV = [
    { key: 'dashboard', href: 'index.html', label: '仪表盘', icon: 'dashboard' },
    { key: 'videos', href: 'videos.html', label: '视频管理', icon: 'videos' },
    { key: 'categories', href: 'categories.html', label: '分类管理', icon: 'categories' },
    { key: 'entries', href: 'entries.html', label: '入口管理', icon: 'entries' },
    { key: 'users', href: 'users.html', label: '用户管理', icon: 'users' }
  ];

  var CYR_TITLES = {
    dashboard: '仪表盘',
    videos: '视频管理',
    categories: '分类管理',
    entries: '入口管理',
    users: '用户管理'
  };

  function cyr_mountLayout() {
    var sidebar = document.getElementById('cyr_sidebar');
    var topbar = document.getElementById('cyr_topbar');
    var user = cyr_getUser() || {};
    var nickname = user.nickname || '管理员';
    var isAdmin = user.role === 'admin';
    /* 角色分级：普通用户只保留视频管理菜单 */
    var navItems = CYR_NAV.filter(function (item) {
      return isAdmin || item.key === 'videos';
    });

    if (sidebar) {
      var navHtml = navItems.map(function (item) {
        return '<a class="cyr_nav-link' + (item.key === PAGE ? ' is-active' : '') + '" href="' + item.href + '">'
          + '<span class="cyr_nav-icon">' + cyr_icon(item.icon) + '</span>'
          + '<span class="cyr_nav-label">' + cyr_escapeHtml(item.label) + '</span>'
          + '</a>';
      }).join('');

      sidebar.innerHTML = ''
        + '<div class="cyr_brand">'
        + '<span class="cyr_brand-mark">V</span>'
        + '<span class="cyr_brand-text">腾讯视频<small>管理后台</small></span>'
        + '</div>'
        + '<nav class="cyr_nav">' + navHtml + '</nav>'
        + '<div class="cyr_sidebar-foot">'
        + '<a class="cyr_nav-link" href="../index.html">'
        + '<span class="cyr_nav-icon">' + cyr_icon('home') + '</span>'
        + '<span class="cyr_nav-label">返回前台</span></a>'
        + '<button type="button" class="cyr_nav-link cyr_nav-logout" id="cyr_logout">'
        + '<span class="cyr_nav-icon">' + cyr_icon('logout') + '</span>'
        + '<span class="cyr_nav-label">退出登录</span></button>'
        + '</div>';

      var logoutBtn = document.getElementById('cyr_logout');
      if (logoutBtn) logoutBtn.addEventListener('click', cyr_logout);
    }

    if (topbar) {
      topbar.innerHTML = ''
        + '<h1 class="cyr_topbar-title">' + cyr_escapeHtml(CYR_TITLES[PAGE] || '管理后台') + '</h1>'
        + '<div class="cyr_topbar-user">'
        + '<span class="cyr_avatar">' + cyr_escapeHtml(nickname.slice(0, 1)) + '</span>'
        + '<span class="cyr_topbar-name">' + cyr_escapeHtml(nickname) + '</span>'
        + '<span class="cyr_badge-role">' + (isAdmin ? '管理员' : '视频编辑') + '</span>'
        + '</div>';
    }
  }

  /* ---------------------- 退出登录 ---------------------- */
  function cyr_logout() {
    cyr_api('/api/user/logout', { method: 'POST', authRedirect: false })
      .catch(function () { /* 接口失败也要清理本地登录态 */ })
      .then(function () {
        cyr_clearSession();
        window.location.replace('login.html');
      });
  }

  /* ---------------------- 初始化 ---------------------- */
  document.addEventListener('DOMContentLoaded', function () {
    cyr_bindModals();
    if (PAGE && PAGE !== 'login') cyr_mountLayout();
  });

  window.CYRAdmin = {
    page: PAGE,
    getToken: cyr_getToken,
    getUser: cyr_getUser,
    setSession: cyr_setSession,
    clearSession: cyr_clearSession,
    baseUrl: cyr_baseUrl,
    api: cyr_api,
    fetchJSON: cyr_fetchJSON,
    escapeHtml: cyr_escapeHtml,
    renderTable: cyr_renderTable,
    renderPager: cyr_renderPager,
    openModal: cyr_openModal,
    closeModal: cyr_closeModal,
    toast: cyr_toast,
    logout: cyr_logout,
    mountLayout: cyr_mountLayout,
    confirm: function (message) { return window.confirm(message); }
  };
})(window, document);
