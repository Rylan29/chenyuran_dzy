/* ============================================================
   作者：陈禹燃  学号：24001010325
   建立时间：2026-12-07（2026-12-09 按参考截图重做）
   使用模型：DeepSeek-V4.1-Flash
   功能名称：腾讯视频复刻·注册页脚本
   功能简介：手机号 / 昵称 / 密码 / 确认密码 / 图形验证码 / 用户协议逐项校验，
              失败滚动到首个错误；校验通过后调用 POST /api/user/register，
              成功提示「注册成功，请登录」并带手机号跳转登录页，
              手机号已存在等后端提示显示在对应字段。
   ============================================================ */

(function (window, document) {
  'use strict';

  var CYR = window.CYR || {};

  var form = document.getElementById('cyr_register_form');
  var phoneInput = document.getElementById('cyr_phone');
  var nicknameInput = document.getElementById('cyr_nickname');
  var pwdInput = document.getElementById('cyr_pwd');
  var pwd2Input = document.getElementById('cyr_pwd2');
  var captchaInput = document.getElementById('cyr_captcha');
  var captchaCanvas = document.getElementById('cyr_captcha_canvas');
  var agreeBox = document.getElementById('cyr_agree');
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
    ['phone', 'nickname', 'pwd', 'pwd2', 'captcha', 'agree'].forEach(clearError);
  }

  function scrollToFirstError() {
    var target = form ? form.querySelector('.cyr_field.is-error') : null;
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

  function friendlyMessage(err, fallback) {
    var msg = err && err.message ? String(err.message) : '';
    if (/[\u4e00-\u9fa5]/.test(msg)) return msg;
    if (/abort|timeout|timed out/i.test(msg)) return '请求超时，请稍后重试';
    return fallback;
  }

  function setBusy(on) {
    if (!submitBtn) return;
    submitBtn.disabled = on;
    submitBtn.textContent = on ? '注册中…' : '注册';
  }

  function resetCaptcha() {
    if (captcha) captcha.refresh();
    if (captchaInput) captchaInput.value = '';
  }

  /* ---------------------- 密码显示切换 ---------------------- */
  function bindToggle(toggleId, input) {
    var toggle = document.getElementById(toggleId);
    if (!toggle || !input) return;
    toggle.addEventListener('click', function () {
      var show = input.type === 'password';
      input.type = show ? 'text' : 'password';
      toggle.textContent = show ? '隐藏' : '显示';
      toggle.setAttribute('aria-label', show ? '隐藏密码' : '显示密码');
      input.focus();
    });
  }
  bindToggle('cyr_pwd_toggle', pwdInput);
  bindToggle('cyr_pwd2_toggle', pwd2Input);

  /* ---------------------- 输入时清除错误 ---------------------- */
  [
    [phoneInput, 'phone'],
    [nicknameInput, 'nickname'],
    [pwdInput, 'pwd'],
    [pwd2Input, 'pwd2'],
    [captchaInput, 'captcha']
  ].forEach(function (pair) {
    if (!pair[0]) return;
    pair[0].addEventListener('input', function () {
      clearError(pair[1]);
    });
  });

  if (agreeBox) {
    agreeBox.addEventListener('change', function () {
      if (agreeBox.checked) clearError('agree');
    });
  }

  /* ---------------------- 提交 ---------------------- */
  if (form) {
    form.addEventListener('submit', function (event) {
      event.preventDefault();
      if (submitBtn && submitBtn.disabled) return;
      clearAll();

      var phone = phoneInput ? phoneInput.value.trim() : '';
      var nickname = nicknameInput ? nicknameInput.value.trim() : '';
      var password = pwdInput ? pwdInput.value : '';
      var password2 = pwd2Input ? pwd2Input.value : '';
      var code = captchaInput ? captchaInput.value.trim() : '';
      var ok = true;

      if (!isPhone(phone)) {
        showError('phone', phone ? '手机号格式不正确，请输入 11 位手机号' : '请输入手机号');
        ok = false;
      }
      if (!nickname) {
        showError('nickname', '请输入昵称');
        ok = false;
      } else if (nickname.length > 20) {
        showError('nickname', '昵称长度需为 1-20 位');
        ok = false;
      }
      if (!isPassword(password)) {
        showError('pwd', password ? '密码长度需为 6-20 位' : '请输入密码');
        ok = false;
      }
      if (!password2) {
        showError('pwd2', '请再次输入密码');
        ok = false;
      } else if (password2 !== password) {
        showError('pwd2', '两次输入的密码不一致');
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
      if (agreeBox && !agreeBox.checked) {
        showError('agree', '请先阅读并勾选《用户协议》和《隐私政策》');
        ok = false;
      }

      if (!ok) {
        resetCaptcha();
        scrollToFirstError();
        return;
      }

      if (!CYR.api) {
        showError('phone', '注册服务暂不可用，请稍后重试');
        resetCaptcha();
        scrollToFirstError();
        return;
      }

      setBusy(true);
      var navigating = false;

      CYR.api('/api/user/register', {
        method: 'POST',
        body: { phone: phone, password: password, nickname: nickname }
      }).then(function () {
        if (CYR.toast) CYR.toast('注册成功，请登录');
        navigating = true;
        window.setTimeout(function () {
          window.location.href = 'login.html?phone=' + encodeURIComponent(phone);
        }, 1000);
      }, function (err) {
        var msg = err && err.message ? String(err.message) : '';
        if (/已注册|已存在|手机号/.test(msg)) {
          showError('phone', msg);
        } else if (/昵称/.test(msg)) {
          showError('nickname', msg);
        } else if (/密码/.test(msg)) {
          showError('pwd', msg);
        } else if (/network|fetch|abort|超时|Failed|NetworkError/i.test(msg)) {
          showError('phone', '网络异常，请确认后端服务已启动');
        } else {
          showError('phone', friendlyMessage(err, '注册失败，请稍后重试'));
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
