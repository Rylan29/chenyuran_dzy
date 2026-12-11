/* ============================================================
   姓名：陈禹燃 | 学号：24001010325 |
   时间：2026-12-10 | 大模型：DeepSeek-V4.1-Flash
   功能名称：腾讯视频复刻·后台入口管理逻辑
   功能简介：维护前台侧边栏与个人中心的入口数据。
              分组：/api/admin/entry-groups（分页、模块筛选、关键词、增删改）；
              条目：/api/admin/entries（分页、分组筛选、关键词、增删改）。
              改动即时生效，前台刷新页面即可看到新的侧边栏 / 个人中心结构。
   ============================================================ */

(function (window, document) {
  'use strict';

  var CYR_ICON_OPTIONS = [
    ['', '无'],
    ['coin', '金币'],
    ['clock', '时钟'],
    ['play', '播放'],
    ['flame', '火焰'],
    ['game', '游戏手柄'],
    ['goods', '购物袋'],
    ['shirt', '个性装扮'],
    ['book', '小说'],
    ['box', '抽卡盒'],
    ['card', '卡牌'],
    ['popcorn', '爆米花'],
    ['wifi', '流量'],
    ['gift', '礼包'],
    ['list', '列表'],
    ['download', '下载'],
    ['star', '收藏星标'],
    ['bag', '周边礼袋'],
    ['ticket', '额度票券'],
    ['order', '订单'],
    ['ai', '对话'],
    ['smile', '表情'],
    ['chart', '柱状图'],
    ['more', '四宫格']
  ];

  var CYR_MODULE_LABEL = {
    sidebar: '侧边栏',
    profile_action: '个人中心·快捷入口',
    profile_menu: '个人中心·功能菜单'
  };

  var CYR_LAYOUT_LABEL = {
    coins: '金币卡',
    collapse: '折叠卡',
    grid: '服务宫格',
    actions: '快捷入口',
    menu: '列表菜单'
  };

  document.addEventListener('DOMContentLoaded', function () {
    var A = window.CYRAdmin;
    if (!A) return;

    var GROUP_MODAL = 'cyr_group_modal';
    var ENTRY_MODAL = 'cyr_entry_modal';

    var groupState = { page: 1, size: 10, kw: '', module: '', total: 0, list: [] };
    var entryState = { page: 1, size: 10, kw: '', groupId: 0, total: 0, list: [] };
    var allGroups = [];

    var groupBody = document.getElementById('cyr_group_body');
    var groupPager = document.getElementById('cyr_group_pager');
    var entryBody = document.getElementById('cyr_entry_body');
    var entryPager = document.getElementById('cyr_entry_pager');
    var entryTip = document.getElementById('cyr_entry_tip');

    var groupForm = document.getElementById('cyr_group_form');
    var groupModalTitle = document.getElementById('cyr_group_modal_title');
    var groupFilter = document.getElementById('cyr_entry_group');       /* 条目区顶部的分组筛选 */
    var groupSelect = document.getElementById('cyr_entry_group_form');  /* 条目弹窗内的所属分组 */

    function cyrShowError(err) {
      if (err && err.auth) return;
      A.toast((err && err.message) || '操作失败，请稍后再试', 'error');
    }

    function cyrStatusCell(value) {
      return Number(value) === 1
        ? '<span class="cyr_type-badge">启用</span>'
        : '<span class="cyr_type-badge" style="background:#f3f4f6;color:#6b7280">停用</span>';
    }

    function cyrFillIconSelect(select) {
      if (!select) return;
      select.innerHTML = CYR_ICON_OPTIONS.map(function (item) {
        return '<option value="' + A.escapeHtml(item[0]) + '">' + A.escapeHtml(item[1]) + '</option>';
      }).join('');
    }

    cyrFillIconSelect(document.getElementById('cyr_group_icon'));
    cyrFillIconSelect(document.getElementById('cyr_entry_icon'));

    /* ---------------------- 分组 ---------------------- */
    function cyrLoadGroups() {
      var query = '?page=' + groupState.page + '&size=' + groupState.size
        + (groupState.module ? '&module=' + encodeURIComponent(groupState.module) : '')
        + (groupState.kw ? '&kw=' + encodeURIComponent(groupState.kw) : '');
      A.api('/api/admin/entry-groups' + query).then(function (data) {
        groupState.total = data.total || 0;
        groupState.page = data.page || 1;
        groupState.size = data.size || groupState.size;
        groupState.list = data.list || [];
        if (!groupState.list.length && groupState.page > 1) {
          groupState.page -= 1;
          return cyrLoadGroups();
        }
        cyrRenderGroups();
      }).catch(cyrShowError);
    }

    function cyrRenderGroups() {
      A.renderTable(groupBody, groupState.list, [
        { render: function (item) { return A.escapeHtml(item.id); } },
        { render: function (item) { return '<span class="cyr_cell-title">' + A.escapeHtml(item.title) + '</span>'; } },
        { render: function (item) { return A.escapeHtml(CYR_MODULE_LABEL[item.module] || item.module); } },
        { render: function (item) { return A.escapeHtml(CYR_LAYOUT_LABEL[item.layout] || item.layout); } },
        { key: 'sort' },
        { render: function (item) { return A.escapeHtml(item.entryCount === undefined ? 0 : item.entryCount); } },
        { render: function (item) { return cyrStatusCell(item.status); } },
        {
          render: function (item) {
            return '<div class="cyr_row-actions">'
              + '<button class="cyr_btn cyr_btn-sm" type="button" data-entry="' + A.escapeHtml(item.id) + '">看条目</button>'
              + '<button class="cyr_btn cyr_btn-sm" type="button" data-edit="' + A.escapeHtml(item.id) + '">编辑</button>'
              + '<button class="cyr_btn cyr_btn-sm cyr_btn-danger" type="button" data-delete="' + A.escapeHtml(item.id) + '">删除</button>'
              + '</div>';
          }
        }
      ], '暂无分组数据');

      A.renderPager(groupPager, {
        page: groupState.page,
        size: groupState.size,
        total: groupState.total,
        onChange: function (page) {
          groupState.page = page;
          cyrLoadGroups();
        }
      });
    }

    function cyrFindGroup(id) {
      var target = String(id);
      for (var i = 0; i < groupState.list.length; i += 1) {
        if (String(groupState.list[i].id) === target) return groupState.list[i];
      }
      return null;
    }

    /* 条目弹窗与筛选用的完整分组下拉（一次取 60 条足够） */
    function cyrLoadAllGroups() {
      A.api('/api/admin/entry-groups?page=1&size=60').then(function (data) {
        allGroups = data.list || [];
        cyrFillGroupSelects();
      }).catch(function (err) {
        if (err && err.auth) return;
        A.toast('分组下拉加载失败，请刷新页面', 'error');
      });
    }

    function cyrGroupOptionText(group) {
      return (CYR_MODULE_LABEL[group.module] || group.module) + ' / ' + group.title;
    }

    function cyrFillGroupSelects() {
      var options = allGroups.map(function (group) {
        return '<option value="' + A.escapeHtml(group.id) + '">' + A.escapeHtml(cyrGroupOptionText(group)) + '</option>';
      }).join('');

      if (groupFilter) {
        groupFilter.innerHTML = '<option value="">全部分组</option>' + options;
        groupFilter.value = entryState.groupId ? String(entryState.groupId) : '';
      }
      if (groupSelect) groupSelect.innerHTML = options;

      if (entryTip) {
        var current = null;
        for (var i = 0; i < allGroups.length; i += 1) {
          if (String(allGroups[i].id) === String(entryState.groupId)) current = allGroups[i];
        }
        entryTip.textContent = current
          ? '当前分组：' + cyrGroupOptionText(current) + '（点分组行的「看条目」可切换）'
          : '未选择分组时展示全部条目，可点分组行的「看条目」只看该组';
      }
    }

    function cyrOpenGroupCreate() {
      if (!groupForm) return;
      groupForm.reset();
      document.getElementById('cyr_group_id').value = '';
      var moduleSelect = document.getElementById('cyr_group_module_form');
      if (moduleSelect) moduleSelect.value = groupState.module || 'sidebar';
      var layoutSelect = document.getElementById('cyr_group_layout');
      if (layoutSelect) layoutSelect.value = groupState.module === 'profile_menu' ? 'menu'
        : (groupState.module === 'profile_action' ? 'actions' : 'grid');
      if (groupModalTitle) groupModalTitle.textContent = '新增分组';
      A.openModal(GROUP_MODAL);
      document.getElementById('cyr_group_title').focus();
    }

    function cyrOpenGroupEdit(item) {
      if (!groupForm || !item) return;
      document.getElementById('cyr_group_id').value = item.id;
      document.getElementById('cyr_group_module_form').value = item.module;
      document.getElementById('cyr_group_layout').value = item.layout;
      document.getElementById('cyr_group_title').value = item.title || '';
      document.getElementById('cyr_group_subtitle').value = item.subtitle || '';
      document.getElementById('cyr_group_icon').value = item.icon || '';
      document.getElementById('cyr_group_icon_style').value = item.iconStyle || 'none';
      document.getElementById('cyr_group_more').value = item.moreText || '';
      document.getElementById('cyr_group_sort').value = String(item.sort === undefined ? 0 : item.sort);
      document.getElementById('cyr_group_status').value = String(item.status === undefined ? 1 : item.status);
      if (groupModalTitle) groupModalTitle.textContent = '编辑分组';
      A.openModal(GROUP_MODAL);
      document.getElementById('cyr_group_title').focus();
    }

    function cyrCollectGroup() {
      return {
        module: document.getElementById('cyr_group_module_form').value,
        title: String(document.getElementById('cyr_group_title').value || '').trim(),
        subtitle: String(document.getElementById('cyr_group_subtitle').value || '').trim(),
        icon: document.getElementById('cyr_group_icon').value,
        iconStyle: document.getElementById('cyr_group_icon_style').value,
        layout: document.getElementById('cyr_group_layout').value,
        moreText: String(document.getElementById('cyr_group_more').value || '').trim(),
        sort: parseInt(document.getElementById('cyr_group_sort').value, 10) || 0,
        status: Number(document.getElementById('cyr_group_status').value) === 0 ? 0 : 1
      };
    }

    function cyrSubmitGroup(ev) {
      ev.preventDefault();
      var id = String(document.getElementById('cyr_group_id').value || '').trim();
      var payload = cyrCollectGroup();
      if (!payload.title) {
        A.toast('请填写分组标题', 'error');
        document.getElementById('cyr_group_title').focus();
        return;
      }

      var submitBtn = groupForm.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = '保存中…';
      }

      var request = id
        ? A.api('/api/admin/entry-groups/' + encodeURIComponent(id), { method: 'PUT', body: payload })
        : A.api('/api/admin/entry-groups', { method: 'POST', body: payload });

      request.then(function () {
        A.closeModal(GROUP_MODAL);
        A.toast(id ? '分组修改成功' : '分组新增成功', 'success');
        if (!id) groupState.page = 1;
        cyrLoadGroups();
        cyrLoadAllGroups();
        cyrLoadEntries();
      }).catch(cyrShowError).then(function () {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = '保存';
        }
      });
    }

    function cyrDeleteGroup(item) {
      if (!A.confirm('删除分组「' + item.title + '」会连同组内条目一起删除，确定继续吗？')) return;
      A.api('/api/admin/entry-groups/' + encodeURIComponent(item.id), { method: 'DELETE' })
        .then(function () {
          A.toast('已删除分组「' + item.title + '」', 'success');
          if (String(entryState.groupId) === String(item.id)) entryState.groupId = 0;
          cyrLoadGroups();
          cyrLoadAllGroups();
          cyrLoadEntries();
        })
        .catch(cyrShowError);
    }

    /* ---------------------- 条目 ---------------------- */
    function cyrLoadEntries() {
      var query = '?page=' + entryState.page + '&size=' + entryState.size
        + (entryState.groupId ? '&group_id=' + encodeURIComponent(entryState.groupId) : '')
        + (entryState.kw ? '&kw=' + encodeURIComponent(entryState.kw) : '');
      A.api('/api/admin/entries' + query).then(function (data) {
        entryState.total = data.total || 0;
        entryState.page = data.page || 1;
        entryState.size = data.size || entryState.size;
        entryState.list = data.list || [];
        if (!entryState.list.length && entryState.page > 1) {
          entryState.page -= 1;
          return cyrLoadEntries();
        }
        cyrRenderEntries();
      }).catch(cyrShowError);
    }

    function cyrRenderEntries() {
      A.renderTable(entryBody, entryState.list, [
        { render: function (item) { return A.escapeHtml(item.id); } },
        {
          render: function (item) {
            return '<span class="cyr_cell-title">' + A.escapeHtml(item.groupTitle || '')
              + '</span><br><span style="font-size:12px;color:#6b7280">'
              + A.escapeHtml(CYR_MODULE_LABEL[item.module] || item.module) + '</span>';
          }
        },
        { render: function (item) { return '<span class="cyr_cell-title">' + A.escapeHtml(item.title) + '</span>'; } },
        { render: function (item) { return A.escapeHtml(item.icon || '-'); } },
        {
          render: function (item) {
            var badge = item.badge ? '角标 ' + item.badge : '';
            var action = item.actionText ? '按钮 ' + item.actionText : '';
            return A.escapeHtml([badge, action].filter(Boolean).join(' / ') || '-');
          }
        },
        {
          render: function (item) {
            var text = item.link ? item.link : (item.subtitle || '-');
            return A.escapeHtml(text);
          }
        },
        { key: 'sort' },
        { render: function (item) { return cyrStatusCell(item.status); } },
        {
          render: function (item) {
            return '<div class="cyr_row-actions">'
              + '<button class="cyr_btn cyr_btn-sm" type="button" data-edit="' + A.escapeHtml(item.id) + '">编辑</button>'
              + '<button class="cyr_btn cyr_btn-sm cyr_btn-danger" type="button" data-delete="' + A.escapeHtml(item.id) + '">删除</button>'
              + '</div>';
          }
        }
      ], '暂无条目数据');

      A.renderPager(entryPager, {
        page: entryState.page,
        size: entryState.size,
        total: entryState.total,
        onChange: function (page) {
          entryState.page = page;
          cyrLoadEntries();
        }
      });
    }

    function cyrFindEntry(id) {
      var target = String(id);
      for (var i = 0; i < entryState.list.length; i += 1) {
        if (String(entryState.list[i].id) === target) return entryState.list[i];
      }
      return null;
    }

    function cyrOpenEntryCreate() {
      if (!allGroups.length) {
        A.toast('请先创建分组', 'error');
        return;
      }
      document.getElementById('cyr_entry_form').reset();
      document.getElementById('cyr_entry_id').value = '';
      if (groupSelect) {
        groupSelect.value = entryState.groupId
          ? String(entryState.groupId)
          : String(allGroups[0].id);
      }
      if (document.getElementById('cyr_entry_modal_title')) {
        document.getElementById('cyr_entry_modal_title').textContent = '新增条目';
      }
      A.openModal(ENTRY_MODAL);
      document.getElementById('cyr_entry_title').focus();
    }

    function cyrOpenEntryEdit(item) {
      if (!item) return;
      document.getElementById('cyr_entry_id').value = item.id;
      if (groupSelect) groupSelect.value = String(item.groupId);
      document.getElementById('cyr_entry_title').value = item.title || '';
      document.getElementById('cyr_entry_subtitle').value = item.subtitle || '';
      document.getElementById('cyr_entry_icon').value = item.icon || '';
      document.getElementById('cyr_entry_action').value = item.actionText || '';
      document.getElementById('cyr_entry_link').value = item.link || '';
      document.getElementById('cyr_entry_badge').value = item.badge || '';
      document.getElementById('cyr_entry_highlight').value = item.highlight ? '1' : '0';
      document.getElementById('cyr_entry_sort').value = String(item.sort === undefined ? 0 : item.sort);
      document.getElementById('cyr_entry_status').value = String(item.status === undefined ? 1 : item.status);
      if (document.getElementById('cyr_entry_modal_title')) {
        document.getElementById('cyr_entry_modal_title').textContent = '编辑条目';
      }
      A.openModal(ENTRY_MODAL);
      document.getElementById('cyr_entry_title').focus();
    }

    function cyrCollectEntry() {
      return {
        groupId: parseInt(groupSelect ? groupSelect.value : 0, 10) || 0,
        title: String(document.getElementById('cyr_entry_title').value || '').trim(),
        subtitle: String(document.getElementById('cyr_entry_subtitle').value || '').trim(),
        icon: document.getElementById('cyr_entry_icon').value,
        actionText: String(document.getElementById('cyr_entry_action').value || '').trim(),
        link: String(document.getElementById('cyr_entry_link').value || '').trim(),
        badge: String(document.getElementById('cyr_entry_badge').value || '').trim(),
        highlight: Number(document.getElementById('cyr_entry_highlight').value) === 1 ? 1 : 0,
        sort: parseInt(document.getElementById('cyr_entry_sort').value, 10) || 0,
        status: Number(document.getElementById('cyr_entry_status').value) === 0 ? 0 : 1
      };
    }

    function cyrSubmitEntry(ev) {
      ev.preventDefault();
      var form = document.getElementById('cyr_entry_form');
      var id = String(document.getElementById('cyr_entry_id').value || '').trim();
      var payload = cyrCollectEntry();

      if (!payload.groupId) {
        A.toast('请选择所属分组', 'error');
        return;
      }
      if (!payload.title) {
        A.toast('请填写条目名称', 'error');
        document.getElementById('cyr_entry_title').focus();
        return;
      }

      var submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = '保存中…';
      }

      var request = id
        ? A.api('/api/admin/entries/' + encodeURIComponent(id), { method: 'PUT', body: payload })
        : A.api('/api/admin/entries', { method: 'POST', body: payload });

      request.then(function () {
        A.closeModal(ENTRY_MODAL);
        A.toast(id ? '条目修改成功' : '条目新增成功', 'success');
        if (!id) entryState.page = 1;
        cyrLoadEntries();
        cyrLoadGroups();
      }).catch(cyrShowError).then(function () {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = '保存';
        }
      });
    }

    function cyrDeleteEntry(item) {
      if (!A.confirm('确定删除条目「' + item.title + '」吗？')) return;
      A.api('/api/admin/entries/' + encodeURIComponent(item.id), { method: 'DELETE' })
        .then(function () {
          A.toast('已删除条目「' + item.title + '」', 'success');
          cyrLoadEntries();
          cyrLoadGroups();
        })
        .catch(cyrShowError);
    }

    /* ---------------------- 事件绑定 ---------------------- */
    if (groupBody) {
      groupBody.addEventListener('click', function (ev) {
        var target = ev.target.closest ? ev.target : null;
        if (!target) return;

        var entryBtn = target.closest('[data-entry]');
        if (entryBtn) {
          entryState.groupId = parseInt(entryBtn.getAttribute('data-entry'), 10) || 0;
          entryState.page = 1;
          cyrFillGroupSelects();
          cyrLoadEntries();
          return;
        }
        var editBtn = target.closest('[data-edit]');
        if (editBtn) {
          var editItem = cyrFindGroup(editBtn.getAttribute('data-edit'));
          if (editItem) cyrOpenGroupEdit(editItem);
          return;
        }
        var deleteBtn = target.closest('[data-delete]');
        if (deleteBtn) {
          var deleteItem = cyrFindGroup(deleteBtn.getAttribute('data-delete'));
          if (deleteItem) cyrDeleteGroup(deleteItem);
        }
      });
    }

    if (entryBody) {
      entryBody.addEventListener('click', function (ev) {
        var target = ev.target.closest ? ev.target : null;
        if (!target) return;

        var editBtn = target.closest('[data-edit]');
        if (editBtn) {
          var editItem = cyrFindEntry(editBtn.getAttribute('data-edit'));
          if (editItem) cyrOpenEntryEdit(editItem);
          return;
        }
        var deleteBtn = target.closest('[data-delete]');
        if (deleteBtn) {
          var deleteItem = cyrFindEntry(deleteBtn.getAttribute('data-delete'));
          if (deleteItem) cyrDeleteEntry(deleteItem);
        }
      });
    }

    var groupAddBtn = document.getElementById('cyr_group_add');
    if (groupAddBtn) groupAddBtn.addEventListener('click', cyrOpenGroupCreate);

    var entryAddBtn = document.getElementById('cyr_entry_add');
    if (entryAddBtn) entryAddBtn.addEventListener('click', cyrOpenEntryCreate);

    function cyrDoGroupSearch() {
      var kwInput = document.getElementById('cyr_group_kw');
      var moduleSelect = document.getElementById('cyr_group_module');
      groupState.kw = kwInput ? String(kwInput.value || '').trim() : '';
      groupState.module = moduleSelect ? moduleSelect.value : '';
      groupState.page = 1;
      cyrLoadGroups();
    }

    var groupSearchBtn = document.getElementById('cyr_group_search');
    if (groupSearchBtn) groupSearchBtn.addEventListener('click', cyrDoGroupSearch);

    var groupKw = document.getElementById('cyr_group_kw');
    if (groupKw) {
      groupKw.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          cyrDoGroupSearch();
        }
      });
    }

    function cyrDoEntrySearch() {
      var kwInput = document.getElementById('cyr_entry_kw');
      entryState.kw = kwInput ? String(kwInput.value || '').trim() : '';
      entryState.groupId = groupFilter ? (parseInt(groupFilter.value, 10) || 0) : entryState.groupId;
      entryState.page = 1;
      cyrFillGroupSelects();
      cyrLoadEntries();
    }

    var entrySearchBtn = document.getElementById('cyr_entry_search');
    if (entrySearchBtn) entrySearchBtn.addEventListener('click', cyrDoEntrySearch);

    var entryKw = document.getElementById('cyr_entry_kw');
    if (entryKw) {
      entryKw.addEventListener('keydown', function (ev) {
        if (ev.key === 'Enter') {
          ev.preventDefault();
          cyrDoEntrySearch();
        }
      });
    }

    if (groupFilter) {
      groupFilter.addEventListener('change', function () {
        entryState.groupId = parseInt(groupFilter.value, 10) || 0;
        entryState.page = 1;
        cyrFillGroupSelects();
        cyrLoadEntries();
      });
    }

    if (groupForm) groupForm.addEventListener('submit', cyrSubmitGroup);

    var entryForm = document.getElementById('cyr_entry_form');
    if (entryForm) entryForm.addEventListener('submit', cyrSubmitEntry);

    /* ---------------------- 初始化 ---------------------- */
    cyrLoadGroups();
    cyrLoadAllGroups();
    cyrLoadEntries();
  });
})(window, document);
