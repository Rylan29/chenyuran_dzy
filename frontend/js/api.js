/* ============================================================
   作者：陈禹燃  学号：24001010325
   建立时间：2026-12-07
   使用模型：DeepSeek-V4.1-Flash
   功能名称：腾讯视频复刻·后端接口封装
   功能简介：定义 window.CYR.api(path, options)，统一处理接口地址、
              JSON 请求头、Bearer token、{code,msg,data} 响应与 401 清理；
              同时提供登录态读写与本地追剧兜底工具。
   ============================================================ */

(function (window) {
  'use strict';

  var CYR = window.CYR || {};

  var TOKEN_KEY = 'cyr_token';
  var USER_KEY = 'cyr_user';
  var FOLLOW_KEY = 'cyr_follows';
  var FALLBACK_ORIGIN = 'http://127.0.0.1:8325';
  var TIMEOUT = 6000;

  /* ---------------------- localStorage 小工具 ---------------------- */
  function getRaw(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (err) {
      return null;
    }
  }

  function setRaw(key, value) {
    try {
      window.localStorage.setItem(key, value);
      return true;
    } catch (err) {
      return false;
    }
  }

  function removeRaw(key) {
    try {
      window.localStorage.removeItem(key);
    } catch (err) {
      /* 隐私模式等异常静默失败 */
    }
  }

  function readJSON(key, fallback) {
    var raw = getRaw(key);
    if (raw === null || raw === undefined || raw === '') return fallback;
    try {
      var value = JSON.parse(raw);
      return value === null || value === undefined ? fallback : value;
    } catch (err) {
      return fallback;
    }
  }

  /* ---------------------- 接口基础地址 ---------------------- */
  /* 页面由后端托管在 8325 时走同源，其余情况（直接双击 html）走本机后端 */
  function baseUrl() {
    return window.location.port === '8325' ? '' : FALLBACK_ORIGIN;
  }

  /* ---------------------- 登录态 ---------------------- */
  CYR.getToken = function () {
    return getRaw(TOKEN_KEY) || '';
  };

  CYR.getUser = function () {
    var user = readJSON(USER_KEY, null);
    return (user && typeof user === 'object') ? user : null;
  };

  CYR.setSession = function (token, user) {
    if (token) setRaw(TOKEN_KEY, String(token));
    if (user) setRaw(USER_KEY, JSON.stringify(user));
  };

  CYR.clearSession = function () {
    removeRaw(TOKEN_KEY);
    removeRaw(USER_KEY);
  };

  CYR.isLoggedIn = function () {
    return !!CYR.getToken();
  };

  /* ---------------------- 本地追剧兜底（未登录） ---------------------- */
  CYR.getLocalFollows = function () {
    var map = readJSON(FOLLOW_KEY, {});
    return (map && typeof map === 'object' && !Array.isArray(map)) ? map : {};
  };

  CYR.isLocalFollowed = function (id) {
    return !!CYR.getLocalFollows()[id];
  };

  CYR.toggleLocalFollow = function (id) {
    var map = CYR.getLocalFollows();
    if (map[id]) {
      delete map[id];
    } else {
      map[id] = true;
    }
    setRaw(FOLLOW_KEY, JSON.stringify(map));
    return !!map[id];
  };

  /* ---------------------- 数据路径归一 ---------------------- */
  /* 后端存的是「tencent/images/x.png」，相对 tencent/ 页面需要去掉前缀 */
  function fixPath(path) {
    return String(path || '').replace(/^\.?\/?tencent\//, '');
  }

  CYR.normalizeVideo = function (item) {
    if (!item || typeof item !== 'object') return item;
    var copy = {};
    for (var key in item) {
      if (Object.prototype.hasOwnProperty.call(item, key)) copy[key] = item[key];
    }
    if (copy.poster) copy.poster = fixPath(copy.poster);
    if (copy.hero) copy.hero = fixPath(copy.hero);
    if (!copy.desc && copy.description) copy.desc = copy.description;
    return copy;
  };

  /* ---------------------- 统一请求 ---------------------- */
  CYR.api = function (path, options) {
    var opts = options || {};
    var url = /^https?:\/\//i.test(path) ? path : baseUrl() + path;

    var headers = { 'Content-Type': 'application/json' };
    if (opts.headers && typeof opts.headers === 'object') {
      for (var key in opts.headers) {
        if (Object.prototype.hasOwnProperty.call(opts.headers, key)) {
          headers[key] = opts.headers[key];
        }
      }
    }

    var token = CYR.getToken();
    if (token) headers.Authorization = 'Bearer ' + token;

    var body;
    if (opts.body !== undefined && opts.body !== null) {
      body = typeof opts.body === 'string' ? opts.body : JSON.stringify(opts.body);
    }

    var controller = window.AbortController ? new window.AbortController() : null;
    var timer = controller ? window.setTimeout(function () { controller.abort(); }, TIMEOUT) : null;

    function clearTimer() {
      if (timer) {
        window.clearTimeout(timer);
        timer = null;
      }
    }

    return window.fetch(url, {
      method: opts.method || 'GET',
      headers: headers,
      body: body,
      signal: controller ? controller.signal : undefined,
      mode: 'cors',
      cache: 'no-store'
    }).then(function (res) {
      return res.text().then(function (text) {
        var payload = null;
        try {
          payload = text ? JSON.parse(text) : null;
        } catch (err) {
          payload = null;
        }

        /* 登录失效：清掉本地登录态，交给页面展示未登录 */
        if (res.status === 401 || (payload && payload.code === 401)) {
          CYR.clearSession();
          var expired = new Error((payload && payload.msg) || '登录已过期');
          expired.code = 401;
          expired.status = 401;
          throw expired;
        }

        if (!payload || typeof payload !== 'object') {
          var bad = new Error('接口返回格式异常');
          bad.status = res.status;
          throw bad;
        }

        if (payload.code !== 0) {
          var err = new Error(payload.msg || '请求失败');
          err.code = payload.code;
          err.status = res.status;
          throw err;
        }

        return payload.data;
      });
    }).then(function (data) {
      clearTimer();
      return data;
    }, function (error) {
      clearTimer();
      throw error;
    });
  };

  window.CYR = CYR;
})(window);
