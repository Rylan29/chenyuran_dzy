/* ============================================================
   姓名：陈禹燃 | 学号：24001010325 |
   时间：2026-12-10 | 大模型：DeepSeek-V4.1-Flash
   功能名称：腾讯视频复刻·后台分类管理逻辑
   功能简介：分页加载 /api/admin/categories（含关键词搜索），支持新增 /
              编辑弹窗（POST/PUT）与删除确认（DELETE）；重复名称、分类
              不存在等后端错误统一通过 Toast 提示，操作成功后刷新列表。
   ============================================================ */

(function (window, document) {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var A = window.CYRAdmin;
    if (!A) return;

    var MODAL = 'cyr_category_modal';
    var state = { page: 1, size: 10, kw: '', total: 0, list: [] };

    var tbody = document.getElementById('cyr_category_body');
    var pager = document.getElementById('cyr_category_pager');
    var form = document.getElementById('cyr_category_form');
    var modalTitle = document.getElementById('cyr_category_modal_title');
    var idInput = document.getElementById('cyr_category_id');
    var nameInput = document.getElementById('cyr_category_name');
    var sortInput = document.getElementById('cyr_category_sort');

    function cyr_showError(err) {
      if (err && err.auth) return;
      A.toast((err && err.message) || '操作失败，请稍后再试', 'error');
    }

    function cyr_load() {
      var query = '?page=' + state.page + '&size=' + state.size
        + (state.kw ? '&kw=' + encodeURIComponent(state.kw) : '');
      A.api('/api/admin/categories' + query).then(function (data) {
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

    function cyr_renderList() {
      A.renderTable(tbody, state.list, [
        { render: function (item) { return A.escapeHtml(item.id); } },
        { render: function (item) { return '<span class="cyr_cell-title">' + A.escapeHtml(item.name) + '</span>'; } },
        { key: 'sort' },
        {
          render: function (item) {
            return '<div class="cyr_row-actions">'
              + '<button class="cyr_btn cyr_btn-sm" type="button" data-edit="' + A.escapeHtml(item.id) + '">编辑</button>'
              + '<button class="cyr_btn cyr_btn-sm cyr_btn-danger" type="button" data-delete="' + A.escapeHtml(item.id) + '">删除</button>'
              + '</div>';
          }
        }
      ], '暂无分类数据');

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

    function cyr_openCreate() {
      if (!form) return;
      form.reset();
      if (idInput) idInput.value = '';
      if (sortInput) sortInput.value = String(state.total + 1);
      if (modalTitle) modalTitle.textContent = '新增分类';
      A.openModal(MODAL);
      if (nameInput) nameInput.focus();
    }

    function cyr_openEdit(item) {
      if (!form || !item) return;
      if (idInput) idInput.value = item.id;
      if (nameInput) nameInput.value = item.name || '';
      if (sortInput) sortInput.value = String(item.sort === undefined ? 0 : item.sort);
      if (modalTitle) modalTitle.textContent = '编辑分类';
      A.openModal(MODAL);
      if (nameInput) nameInput.focus();
    }

    function cyr_submit(ev) {
      ev.preventDefault();
      var id = idInput ? String(idInput.value || '').trim() : '';
      var name = nameInput ? String(nameInput.value || '').trim() : '';
      var sort = sortInput ? (parseInt(sortInput.value, 10) || 0) : 0;

      if (!name) {
        A.toast('请填写分类名称', 'error');
        if (nameInput) nameInput.focus();
        return;
      }

      var submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = '保存中…';
      }

      var request = id
        ? A.api('/api/admin/categories/' + encodeURIComponent(id), { method: 'PUT', body: { name: name, sort: sort } })
        : A.api('/api/admin/categories', { method: 'POST', body: { name: name, sort: sort } });

      request.then(function () {
        A.closeModal(MODAL);
        A.toast(id ? '分类修改成功' : '分类新增成功', 'success');
        if (!id) state.page = 1;
        cyr_load();
      }).catch(cyr_showError).then(function () {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = '保存';
        }
      });
    }

    function cyr_delete(item) {
      if (!A.confirm('确定删除分类「' + item.name + '」吗？')) return;
      A.api('/api/admin/categories/' + encodeURIComponent(item.id), { method: 'DELETE' })
        .then(function () {
          A.toast('已删除分类「' + item.name + '」', 'success');
          cyr_load();
        })
        .catch(cyr_showError);
    }

    if (tbody) {
      tbody.addEventListener('click', function (ev) {
        var editBtn = ev.target.closest ? ev.target.closest('[data-edit]') : null;
        if (editBtn) {
          var editItem = cyr_find(editBtn.getAttribute('data-edit'));
          if (editItem) cyr_openEdit(editItem);
          return;
        }
        var deleteBtn = ev.target.closest ? ev.target.closest('[data-delete]') : null;
        if (deleteBtn) {
          var deleteItem = cyr_find(deleteBtn.getAttribute('data-delete'));
          if (deleteItem) cyr_delete(deleteItem);
        }
      });
    }

    var addBtn = document.getElementById('cyr_category_add');
    if (addBtn) addBtn.addEventListener('click', cyr_openCreate);

    var searchBtn = document.getElementById('cyr_category_search');
    var kwInput = document.getElementById('cyr_category_kw');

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
