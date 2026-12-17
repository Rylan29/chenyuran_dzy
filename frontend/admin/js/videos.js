/* ============================================================
   作者：陈禹燃  学号：24001010325
   建立时间：2026-12-07
   使用模型：DeepSeek-V4.1-Flash
   功能名称：腾讯视频复刻·后台视频管理逻辑
   功能简介：分页加载 /api/admin/videos，支持关键词搜索、新增与编辑
              弹窗（POST/PUT）、删除确认（DELETE）；类型下拉来自分类
              接口；操作完成后刷新列表并给出 Toast 提示。
   ============================================================ */

(function (window, document) {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var A = window.CYRAdmin;
    if (!A) return;

    var MODAL = 'cyr_video_modal';
    var state = { page: 1, size: 10, kw: '', total: 0, list: [] };

    var tbody = document.getElementById('cyr_video_body');
    var pager = document.getElementById('cyr_video_pager');
    var form = document.getElementById('cyr_video_form');
    var typeSelect = document.getElementById('cyr_video_type');
    var modalTitle = document.getElementById('cyr_video_modal_title');

    function cyr_el(id) { return document.getElementById(id); }

    function cyr_value(id) {
      var el = cyr_el(id);
      return el ? String(el.value || '').trim() : '';
    }

    function cyr_splitList(text) {
      return String(text || '').split(/[,，]/).map(function (item) {
        return item.trim();
      }).filter(Boolean);
    }

    function cyr_showError(err) {
      if (err && err.auth) return;
      A.toast((err && err.message) || '操作失败，请稍后再试', 'error');
    }

    /* ---------------------- 图片选择与预览 ---------------------- */
    /* 后端存的是「tencent/images/x.png」，后台页面在 /admin/ 下，统一归一为站点根路径 */
    function cyr_imageUrl(path) {
      var clean = String(path || '').trim().replace(/^\.?\/?tencent\//, '').replace(/^\//, '');
      return clean ? A.baseUrl() + '/' + clean : '';
    }

    function cyr_syncPreview(inputId, previewId) {
      var input = cyr_el(inputId);
      var thumb = cyr_el(previewId);
      if (!input || !thumb) return;

      var img = thumb.querySelector('img');
      if (!img) return;

      var url = cyr_imageUrl(input.value);
      if (!url) {
        thumb.classList.remove('is-show');
        img.removeAttribute('src');
        return;
      }

      /* 先探测是否能加载，加载成功才显示预览，避免出现破图占位 */
      var probe = new window.Image();
      probe.onload = function () {
        img.src = url;
        thumb.classList.add('is-show');
      };
      probe.onerror = function () {
        img.removeAttribute('src');
        thumb.classList.remove('is-show');
      };
      probe.src = url;
    }

    function cyr_uploadImage(fileInput) {
      var file = fileInput.files && fileInput.files[0];
      var targetId = fileInput.getAttribute('data-target');
      var previewId = fileInput.getAttribute('data-preview');
      if (!file || !targetId) return;

      if (file.size > 5 * 1024 * 1024) {
        A.toast('图片不能超过 5MB', 'error');
        fileInput.value = '';
        return;
      }

      var label = fileInput.parentNode;
      var textNode = label ? label.firstChild : null;
      var oldText = textNode ? textNode.nodeValue : '';

      if (textNode) textNode.nodeValue = '上传中…';
      if (label) label.classList.add('is-busy');

      var formData = new FormData();
      formData.append('file', file);

      var headers = {};
      var token = A.getToken();
      if (token) headers.Authorization = 'Bearer ' + token;

      window.fetch(A.baseUrl() + '/api/admin/upload', {
        method: 'POST',
        headers: headers,
        body: formData
      }).then(function (res) {
        return res.text().then(function (text) {
          var payload = null;
          try { payload = text ? JSON.parse(text) : null; } catch (err) { payload = null; }
          if (res.status === 401 || res.status === 403) {
            A.clearSession();
            window.location.replace('login.html');
            throw new Error('登录状态已失效');
          }
          if (!payload || payload.code !== 0 || !payload.data) {
            throw new Error((payload && payload.msg) || '图片上传失败');
          }
          return payload.data;
        });
      }).then(function (data) {
        var input = cyr_el(targetId);
        if (input) input.value = data.path;
        cyr_syncPreview(targetId, previewId);
        A.toast('图片上传成功', 'success');
      }, function (err) {
        A.toast((err && err.message) || '图片上传失败，请稍后再试', 'error');
      }).then(function () {
        if (textNode) textNode.nodeValue = oldText;
        if (label) label.classList.remove('is-busy');
        fileInput.value = '';
      });
    }

    function cyr_bindUpload() {
      var fileInputs = document.querySelectorAll('.cyr_upload-file');
      [].forEach.call(fileInputs, function (fileInput) {
        fileInput.addEventListener('change', function () {
          cyr_uploadImage(fileInput);
        });
      });

      ['cyr_video_poster', 'cyr_video_hero'].forEach(function (id) {
        var input = cyr_el(id);
        if (!input) return;
        input.addEventListener('input', function () {
          cyr_syncPreview(id, id + '_preview');
        });
      });
    }

    /* ---------------------- 类型下拉 ---------------------- */
    function cyr_fillTypes(types) {
      if (!typeSelect) return;
      typeSelect.innerHTML = types.map(function (type) {
        return '<option value="' + A.escapeHtml(type) + '">' + A.escapeHtml(type) + '</option>';
      }).join('');
    }

    function cyr_loadTypes() {
      A.api('/api/admin/categories?page=1&size=60').then(function (data) {
        var rows = (data && data.list) ? data.list : [];
        var types = rows.map(function (row) { return row.name; });
        if (!types.length) types = ['电视剧', '电影', '综艺', '动漫', '少儿', '纪录片'];
        cyr_fillTypes(types);
      }).catch(function () {
        cyr_fillTypes(['电视剧', '电影', '综艺', '动漫', '少儿', '纪录片']);
      });
    }

    function cyr_ensureTypeOption(type) {
      if (!typeSelect || !type) return;
      var exists = Array.prototype.some.call(typeSelect.options, function (option) {
        return option.value === type;
      });
      if (!exists) {
        var option = document.createElement('option');
        option.value = type;
        option.textContent = type;
        typeSelect.appendChild(option);
      }
    }

    /* ---------------------- 列表 ---------------------- */
    function cyr_load() {
      var query = '?page=' + state.page + '&size=' + state.size
        + (state.kw ? '&kw=' + encodeURIComponent(state.kw) : '');
      A.api('/api/admin/videos' + query).then(function (data) {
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
        { render: function (video) { return A.escapeHtml(video.id); } },
        { render: function (video) { return '<span class="cyr_cell-title">' + A.escapeHtml(video.title) + '</span>'; } },
        { render: function (video) { return '<span class="cyr_type-badge">' + A.escapeHtml(video.type) + '</span>'; } },
        { render: function (video) { return A.escapeHtml(Number(video.score || 0).toFixed(1)); } },
        { key: 'year' },
        { key: 'region' },
        { key: 'episodes' },
        {
          render: function (video) {
            return Number(video.status) === 0
              ? '<span class="cyr_type-badge" style="color:#c0392b;border-color:#e2b1aa;background:#fdecea">未上架</span>'
              : '<span class="cyr_type-badge" style="color:#1e8e3e;border-color:#b7dfc4;background:#eaf7ee">已上架</span>';
          }
        },
        {
          render: function (video) {
            return '<div class="cyr_row-actions">'
              + '<button class="cyr_btn cyr_btn-sm" type="button" data-edit="' + A.escapeHtml(video.id) + '">编辑</button>'
              + '<button class="cyr_btn cyr_btn-sm cyr_btn-danger" type="button" data-delete="' + A.escapeHtml(video.id) + '">删除</button>'
              + '</div>';
          }
        }
      ], '暂无视频数据');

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

    function cyr_findVideo(id) {
      var target = String(id);
      for (var i = 0; i < state.list.length; i += 1) {
        if (String(state.list[i].id) === target) return state.list[i];
      }
      return null;
    }

    /* ---------------------- 弹窗 ---------------------- */
    function cyr_openCreate() {
      if (!form) return;
      form.reset();
      cyr_el('cyr_video_id').value = '';
      if (modalTitle) modalTitle.textContent = '新增视频';
      if (typeSelect && typeSelect.options.length) typeSelect.selectedIndex = 0;
      cyr_syncPreview('cyr_video_poster', 'cyr_video_poster_preview');
      cyr_syncPreview('cyr_video_hero', 'cyr_video_hero_preview');
      A.openModal(MODAL);
      var title = cyr_el('cyr_video_title');
      if (title) title.focus();
    }

    function cyr_openEdit(video) {
      if (!form || !video) return;
      form.reset();
      cyr_ensureTypeOption(video.type);
      cyr_el('cyr_video_id').value = video.id;
      cyr_el('cyr_video_title').value = video.title || '';
      if (typeSelect) typeSelect.value = video.type || '';
      cyr_el('cyr_video_score').value = Number(video.score || 0);
      cyr_el('cyr_video_year').value = video.year || '';
      cyr_el('cyr_video_region').value = video.region || '';
      cyr_el('cyr_video_episodes').value = video.episodes || '';
      cyr_el('cyr_video_rank').value = video.rank || '';
      cyr_el('cyr_video_poster').value = video.poster || '';
      cyr_el('cyr_video_hero').value =
        video.hero && video.hero !== video.poster ? video.hero : '';
      cyr_el('cyr_video_desc').value = video.description || video.desc || '';
      cyr_el('cyr_video_cast').value = (video.cast || []).join(', ');
      cyr_el('cyr_video_tags').value = (video.tags || []).join(', ');
      var statusSelect = cyr_el('cyr_video_status');
      if (statusSelect) statusSelect.value = Number(video.status) === 0 ? '0' : '1';
      if (modalTitle) modalTitle.textContent = '编辑视频';
      cyr_syncPreview('cyr_video_poster', 'cyr_video_poster_preview');
      cyr_syncPreview('cyr_video_hero', 'cyr_video_hero_preview');
      A.openModal(MODAL);
    }

    /* ---------------------- 保存 ---------------------- */
    function cyr_submit(ev) {
      ev.preventDefault();
      if (document.querySelector('.cyr_upload-btn.is-busy')) {
        A.toast('图片上传中，请稍候再保存', 'error');
        return;
      }
      var id = cyr_value('cyr_video_id');
      var title = cyr_value('cyr_video_title');
      var type = typeSelect ? typeSelect.value : '';

      if (!title) {
        A.toast('请填写视频标题', 'error');
        cyr_el('cyr_video_title').focus();
        return;
      }
      if (!type) {
        A.toast('请选择视频类型', 'error');
        return;
      }

      var payload = {
        title: title,
        type: type,
        score: Number(cyr_value('cyr_video_score')) || 0,
        year: cyr_value('cyr_video_year'),
        region: cyr_value('cyr_video_region'),
        episodes: cyr_value('cyr_video_episodes'),
        rank: cyr_value('cyr_video_rank'),
        poster: cyr_value('cyr_video_poster'),
        hero: cyr_value('cyr_video_hero'),
        description: cyr_value('cyr_video_desc'),
        cast: cyr_splitList(cyr_value('cyr_video_cast')),
        tags: cyr_splitList(cyr_value('cyr_video_tags')),
        status: cyr_value('cyr_video_status') === '0' ? 0 : 1
      };

      var submitBtn = form.querySelector('button[type="submit"]');
      if (submitBtn) {
        submitBtn.disabled = true;
        submitBtn.textContent = '保存中…';
      }

      var request = id
        ? A.api('/api/admin/videos/' + encodeURIComponent(id), { method: 'PUT', body: payload })
        : A.api('/api/admin/videos', { method: 'POST', body: payload });

      request.then(function () {
        A.closeModal(MODAL);
        A.toast(id ? '视频修改成功' : '视频新增成功', 'success');
        if (!id) state.page = 1;
        cyr_load();
      }).catch(cyr_showError).then(function () {
        if (submitBtn) {
          submitBtn.disabled = false;
          submitBtn.textContent = '保存';
        }
      });
    }

    /* ---------------------- 删除 ---------------------- */
    function cyr_delete(video) {
      if (!A.confirm('确定删除视频「' + video.title + '」吗？删除后不可恢复。')) return;
      A.api('/api/admin/videos/' + encodeURIComponent(video.id), { method: 'DELETE' })
        .then(function () {
          A.toast('已删除「' + video.title + '」', 'success');
          cyr_load();
        })
        .catch(cyr_showError);
    }

    /* ---------------------- 事件绑定 ---------------------- */
    if (tbody) {
      tbody.addEventListener('click', function (ev) {
        var editBtn = ev.target.closest ? ev.target.closest('[data-edit]') : null;
        if (editBtn) {
          var editVideo = cyr_findVideo(editBtn.getAttribute('data-edit'));
          if (editVideo) cyr_openEdit(editVideo);
          return;
        }
        var deleteBtn = ev.target.closest ? ev.target.closest('[data-delete]') : null;
        if (deleteBtn) {
          var deleteVideo = cyr_findVideo(deleteBtn.getAttribute('data-delete'));
          if (deleteVideo) cyr_delete(deleteVideo);
        }
      });
    }

    var addBtn = document.getElementById('cyr_video_add');
    if (addBtn) addBtn.addEventListener('click', cyr_openCreate);

    var searchBtn = document.getElementById('cyr_video_search');
    var kwInput = document.getElementById('cyr_video_kw');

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

    cyr_bindUpload();
    cyr_loadTypes();
    cyr_load();
  });
})(window, document);
