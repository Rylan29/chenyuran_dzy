/* ============================================================
   作者：陈禹燃  学号：24001010325
   建立时间：2026-12-07（2026-12-09 按参考截图重做）
   使用模型：DeepSeek-V4.1-Flash
   功能名称：腾讯视频复刻·登录页脚本
   功能简介：手机号 / 密码 / 图形验证码逐项校验，密码显示切换，记住手机号；
              支持从 login.html?phone= 预填并勾选记住；校验失败滚动到首个错误；
              校验通过后调用 POST /api/user/login，成功保存 token 与用户信息
              并跳转个人中心，失败显示中文提示。
   ============================================================ */

(function (window, document) {
  'use strict';

  var CYR = window.CYR || {};
  var REMEMBER_KEY = 'cyr_remember_phone';

  var form = document.getElementById('cyr_login_form');
  var phoneInput = document.getElementById('cyr_phone');
  var pwdInput = document.getElementById('cyr_pwd');
  var pwdToggle = document.getElementById('cyr_pwd_toggle');
  var captchaInput = document.getElementById('cyr_captcha');
  var captchaCanvas = document.getElementById('cyr_captcha_canvas');
  var rememberBox = document.getElementById('cyr_remember');
  var alertEl = document.getElementById('cyr_form_alert');
  var submitBtn = form ? form.querySelector('.cyr_submit') : null;

  var captcha = CYR.authCaptcha
    ? CYR.authCaptcha(captchaCanvas)
    : (CYR.captcha ? CYR.captcha(captchaCanvas) : null);

  /* 手动点击刷新时清空旧输入，避免用旧验证码提交 */
  if (captchaCanvas && captchaInput) {
    captchaCanvas.addEventListener('click', function () {
      captchaInput.value = '';
      clearError('captcha');
    });
  }

  /* ---------------------- 错误提示 ---------------------- */
  function showError(field, message) {
    var wrap = document.getElementById('cyr_field_' + field);
    var err = document.getElementById('cyr_' + field + '_err');
    if (wrap) wrap.classList.add('is-error');
    if (err) {
      err.textContent = message;
      err.classList.add('is-show');
    }
  }

  function clearError(field) {
    var wrap = document.getElementById('cyr_field_' + field);
    var err = document.getElementById('cyr_' + field + '_err');
    if (wrap) wrap.classList.remove('is-error');
    if (err) {
      err.textContent = '';
      err.classList.remove('is-show');
    }
  }

  function clearAll() {
    clearError('phone');
    clearError('pwd');
    clearError('captcha');
    clearAlert();
  }

  function showAlert(message) {
    if (!alertEl) return;
    alertEl.textContent = message;
    alertEl.classList.add('is-show');
  }

  function clearAlert() {
    if (!alertEl) return;
    alertEl.textContent = '';
    alertEl.classList.remove('is-show');
  }

  function scrollToFirstError() {
    var target = form ? form.querySelector('.cyr_field.is-error') : null;
    if (!target) {
      target = alertEl && alertEl.classList.contains('is-show') ? alertEl : null;
    }
    if (!target) return;
    if (target.scrollIntoView) {
      target.scrollIntoView({ behavior: 'smooth', block: 'center' });
    }
  }

  /* ---------------------- 规则 ---------------------- */
  function isPhone(text) {
    return /^1[3-9]\d{9}$/.test(text);
  }

  function isPassword(text) {
    return text.length >= 6 && text.length <= 20;
  }

  /* 后端不可用时避免出现英文原始报错 */
  function friendlyMessage(err, fallback) {
    var msg = err && err.message ? String(err.message) : '';
    if (/[\u4e00-\u9fa5]/.test(msg)) return msg;
    if (/abort|timeout|timed out/i.test(msg)) return '请求超时，请稍后重试';
    return fallback;
  }

  function setBusy(on) {
    if (!submitBtn) return;
    submitBtn.disabled = on;
    submitBtn.textContent = on ? '登录中…' : '登录';
  }

  function resetCaptcha() {
    if (captcha) captcha.refresh();
    if (captchaInput) captchaInput.value = '';
  }

  /* ---------------------- 密码显示切换 ---------------------- */
  if (pwdToggle && pwdInput) {
    pwdToggle.addEventListener('click', function () {
      var show = pwdInput.type === 'password';
      pwdInput.type = show ? 'text' : 'password';
      pwdToggle.textContent = show ? '隐藏' : '显示';
      pwdToggle.setAttribute('aria-label', show ? '隐藏密码' : '显示密码');
      pwdInput.focus();
    });
  }

  /* ---------------------- 输入时清除错误 ---------------------- */
  [[phoneInput, 'phone'], [pwdInput, 'pwd'], [captchaInput, 'captcha']].forEach(function (pair) {
    if (!pair[0]) return;
    pair[0].addEventListener('input', function () {
      clearError(pair[1]);
      clearAlert();
    });
  });

  /* ---------------------- 记住手机号 / URL 回填 ---------------------- */
  if (phoneInput && rememberBox) {
    var urlPhone = '';
    var saved = '';
    try {
      urlPhone = (new window.URLSearchParams(window.location.search).get('phone') || '')
        .replace(/\D/g, '').slice(0, 11);
    } catch (err) {
      urlPhone = '';
    }
    try {
      saved = window.localStorage.getItem(REMEMBER_KEY) || '';
    } catch (err) {
      saved = '';
    }

    if (urlPhone) {
      phoneInput.value = urlPhone;
      rememberBox.checked = true;
    } else if (saved) {
      phoneInput.value = saved;
      rememberBox.checked = true;
    }
  }

  /* ---------------------- 提交 ---------------------- */
  if (form) {
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (submitBtn && submitBtn.disabled) return;
      clearAll();

      var phone = phoneInput ? phoneInput.value.trim() : '';
      var password = pwdInput ? pwdInput.value : '';
      var code = captchaInput ? captchaInput.value.trim() : '';
      var ok = true;

      if (!isPhone(phone)) {
        showError('phone', phone ? '手机号格式不正确，请输入 11 位手机号' : '请输入手机号');
        ok = false;
      }
      if (!isPassword(password)) {
        showError('pwd', password ? '密码长度需为 6-20 位' : '请输入密码');
        ok = false;
      }
      if (!code) {
        showError('captcha', '请输入图形验证码');
        ok = false;
      } else if (code.length !== 4) {
        showError('captcha', '请输入 4 位图形验证码');
        ok = false;
      } else if (captcha && !captcha.check(code)) {
        showError('captcha', '验证码不正确，请重新输入');
        ok = false;
      }
      if (!ok) {
        resetCaptcha();
        scrollToFirstError();
        return;
      }

      if (!CYR.api) {
        showAlert('登录服务暂不可用，请稍后重试');
        resetCaptcha();
        scrollToFirstError();
        return;
      }

      setBusy(true);
      var navigating = false;

      CYR.api('/api/user/login', {
        method: 'POST',
        body: { phone: phone, password: password }
      }).then(function (data) {
        if (!data || !data.token || !data.user) {
          showAlert('登录结果异常，请稍后重试');
          resetCaptcha();
          scrollToFirstError();
          return;
        }

        /* 记住手机号 */
        try {
          if (rememberBox && rememberBox.checked) {
            window.localStorage.setItem(REMEMBER_KEY, phone);
          } else {
            window.localStorage.removeItem(REMEMBER_KEY);
          }
        } catch (err) {
          /* 隐私模式等异常静默失败 */
        }

        CYR.setSession(data.token, data.user);
        if (CYR.toast) CYR.toast('登录成功');
        navigating = true;
        window.setTimeout(function () {
          window.location.href = 'profile.html';
        }, 500);
      }, function (err) {
        var msg = err && err.message ? String(err.message) : '';
        if (/不存在/.test(msg)) {
          showError('phone', msg);
        } else if (/密码/.test(msg)) {
          showError('pwd', msg);
        } else if (/手机号/.test(msg)) {
          showError('phone', msg);
        } else if (/network|fetch|abort|超时|Failed|NetworkError/i.test(msg)) {
          showAlert('网络异常，请确认后端服务已启动');
        } else {
          showAlert(friendlyMessage(err, '登录失败，请稍后重试'));
        }
        resetCaptcha();
        scrollToFirstError();
      }).then(function () {
        if (!navigating) setBusy(false);
      }, function () {
        setBusy(false);
      });
    });
  }
})(window, document);
