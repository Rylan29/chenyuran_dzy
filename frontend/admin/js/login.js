/* ============================================================
   作者：陈禹燃  学号：24001010325
   建立时间：2026-12-07
   使用模型：DeepSeek-V4.1-Flash
   功能名称：腾讯视频复刻·后台登录逻辑
   功能简介：校验手机号与密码后调用 POST /api/user/login，
              判断返回用户 role 是否为 admin；非管理员给出
              「该账号没有管理员权限」提示；成功后保存管理员
              登录态并跳转仪表盘；同时处理密码显示切换与错误提示。
   ============================================================ */

(function (window, document) {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var A = window.CYRAdmin;
    if (!A) return;

    var form = document.getElementById('cyr_login_form');
    var phoneInput = document.getElementById('cyr_login_phone');
    var pwdInput = document.getElementById('cyr_login_pwd');
    var pwdToggle = document.getElementById('cyr_pwd_toggle');
    var errorBox = document.getElementById('cyr_login_error');
    var submitBtn = document.getElementById('cyr_login_submit');

    function cyr_showError(message) {
      if (errorBox) errorBox.textContent = message || '';
    }

    function cyr_setLoading(loading) {
      if (!submitBtn) return;
      submitBtn.disabled = loading;
      submitBtn.textContent = loading ? '登录中…' : '登录';
    }

    if (pwdToggle) {
      pwdToggle.addEventListener('click', function () {
        var visible = pwdInput.type === 'text';
        pwdInput.type = visible ? 'password' : 'text';
        pwdToggle.textContent = visible ? '显示' : '隐藏';
        pwdInput.focus();
      });
    }

    if (!form) return;

    form.addEventListener('submit', function (ev) {
      ev.preventDefault();
      cyr_showError('');

      var phone = String(phoneInput.value || '').trim();
      var password = String(pwdInput.value || '');

      if (!/^1[3-9]\d{9}$/.test(phone)) {
        cyr_showError('请输入正确的 11 位手机号');
        phoneInput.focus();
        return;
      }
      if (password.length < 6 || password.length > 20) {
        cyr_showError('密码长度需为 6-20 位');
        pwdInput.focus();
        return;
      }

      cyr_setLoading(true);
      A.api('/api/user/login', {
        method: 'POST',
        body: { phone: phone, password: password },
        authRedirect: false
      }).then(function (data) {
        var user = data && data.user;
        if (!user) {
          A.clearSession();
          throw new Error('登录结果异常，请稍后重试');
        }
        A.setSession(data.token, user);
        /* 角色分级：管理员进仪表盘，普通用户只进视频管理 */
        window.location.replace(user.role === 'admin' ? 'index.html' : 'videos.html');
      }).catch(function (err) {
        if (err && err.auth) return;
        cyr_showError(err && err.message ? err.message : '登录失败，请稍后再试');
        cyr_setLoading(false);
      });
    });
  });
})(window, document);
