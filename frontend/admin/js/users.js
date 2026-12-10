/* ============================================================
   作者：陈禹燃  学号：24001010325
   建立时间：2026-12-07
   使用模型：DeepSeek-V4.1-Flash
   功能名称：腾讯视频复刻·后台用户管理逻辑
   功能简介：分页加载 /api/admin/users，支持手机号 / 昵称搜索、
              编辑昵称与角色（PUT）、删除确认（DELETE）；后端拒绝
              删除当前登录账号时通过 Toast 展示错误信息。
   ============================================================ */

(function (window, document) {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var A = window.CYRAdmin;
    if (!A) return;

    var MODAL = 'cyr_user_modal';
    var state = { page: 1, size: 10, kw: '', total: 0, list: [] };

    var tbody = document.getElementById('cyr_user_body');
    var pager = document.getElementById('cyr_user_pager');
    var form = document.getElementById('cyr_user_form');
    var idInput = document.getElementById('cyr_user_id');
    var phoneInput = document.getElementById('cyr_user_phone');
    var nicknameInput = document.getElementById('cyr_user_nickname');
    var roleSelect = document.getElementById('cyr_user_role');

    function cyr_showError(err) {
      if (err && err.auth) return;
      A.toast((err && err.message) || '操作失败，请稍后再试', 'error');
    }

    function cyr_load() {
      var query = '?page=' + state.page + '&size=' + state.size
        + (state.kw ? '&kw=' + encodeURIComponent(state.kw) : '');
      A.api('/api/admin/users' + query).then(function (data) {
        state.total = data.total || 0;
        state.page = data.page || 1;
        state.size = data.size || state.size;
        state.list = data.list || [];
        if (!state.list.length && state.page > 1) {
          state.page -= 1;
          return cyr_load();
        }
        cyr_renderList();
      }).catch(cyr_showError);
    }

    function cyr_roleBadge(role) {
      var isAdmin = role === 'admin';
      return '<span class="cyr_role ' + (isAdmin ? 'cyr_role-admin' : 'cyr_role-user') + '">'
        + (isAdmin ? '管理员' : '普通用户') + '</span>';
    }

    function cyr_renderList() {
      A.renderTable(tbody, state.list, [
        { render: function (user) { return A.escapeHtml(user.id); } },
        { render: function (user) { return A.escapeHtml(user.phone); } },
        { render: function (user) { return '<span class="cyr_cell-title">' + A.escapeHtml(user.nickname) + '</span>'; } },
        { render: function (user) { return cyr_roleBadge(user.role); } },
        { render: function (user) { return A.escapeHtml(user.created_at || '-'); } },
        {
          render: function (user) {
            return '<div class="cyr_row-actions">'
              + '<button class="cyr_btn cyr_btn-sm" type="button" data-edit="' + A.escapeHtml(user.id) + '">编辑</button>'
              + '<button class="cyr_btn cyr_btn-sm cyr_btn-danger" type="button" data-delete="' + A.escapeHtml(user.id) + '">删除</button>'
              + '</div>';
          }
        }
      ], '暂无用户数据');

      A.renderPager(pager, {
        page: state.page,
        size: state.size,
        total: state.total,
        onChange: function (page) {
          state.page = page;
          cyr_load();
        }
      });
    }

    function cyr_find(id) {
      var target = String(id);
      for (var i = 0; i < state.list.length; i += 1) {
        if (String(state.list[i].id) === target) return state.list[i];
      }
      return null;
    }

    function cyr_openEdit(user) {
      if (!form || !user) return;
      if (idInput) idInput.value = user.id;
      if (phoneInput) phoneInput.value = user.phone || '';
      if (nicknameInput) nicknameInput.value = user.nickname || '';
      if (roleSelect) roleSelect.value = user.role === 'admin' ? 'admin' : 'user';
      A.openModal(MODAL);
      if (nicknameInput) nicknameInput.focus();
    }

    function cyr_submit(ev) {
      ev.preventDefault();
      var id = idInput ? String(idInput.value || '').trim() : '';
      var nickname = nicknameInput ? String(nicknameInput.value || '').trim() : '';
      var role = roleSelect ? roleSelect.value : 'user';

      if (!id) return;
      if (!nickname) {
        A.toast('请填写昵称', 'error');
        if (nicknameInput) nicknameInput.focus();
        return;
      }

      var submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = '保存中…';
      }

      A.api('/api/admin/users/' + encodeURIComponent(id), {
        method: 'PUT',
        body: { nickname: nickname, role: role }
      }).then(function () {
        A.closeModal(MODAL);
        A.toast('用户信息已更新', 'success');
        cyr_load();
      }).catch(cyr_showError).then(function () {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = '保存';
        }
      });
    }

    function cyr_delete(user) {
      if (!A.confirm('确定删除用户「' + (user.nickname || user.phone) + '」吗？')) return;
      A.api('/api/admin/users/' + encodeURIComponent(user.id), { method: 'DELETE' })
        .then(function () {
          A.toast('已删除用户「' + (user.nickname || user.phone) + '」', 'success');
          cyr_load();
        })
        .catch(cyr_showError);
    }

    if (tbody) {
      tbody.addEventListener('click', function (ev) {
        var editBtn = ev.target.closest ? ev.target.closest('[data-edit]') : null;
        if (editBtn) {
          var editUser = cyr_find(editBtn.getAttribute('data-edit'));
          if (editUser) cyr_openEdit(editUser);
          return;
        }
        var deleteBtn = ev.target.closest ? ev.target.closest('[data-delete]') : null;
        if (deleteBtn) {
          var deleteUser = cyr_find(deleteBtn.getAttribute('data-delete'));
          if (deleteUser) cyr_delete(deleteUser);
        }
      });
    }

    var searchBtn = document.getElementById('cyr_user_search');
    var kwInput = document.getElementById('cyr_user_kw');

    function cyr_doSearch() {
      state.kw = kwInput ? String(kwInput.value || '').trim() : '';
      state.page = 1;
      cyr_load();
    }

    if (searchBtn) searchBtn.addEventListener('click', cyr_doSearch);
    if (kwInput) {
      kwInput.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          cyr_doSearch();
        }
      });
    }

    if (form) form.addEventListener('submit', cyr_submit);

    cyr_load();
  });
})(window, document);
