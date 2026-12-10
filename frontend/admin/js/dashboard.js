/* ============================================================
   作者：陈禹燃  学号：24001010325
   建立时间：2026-12-07
   使用模型：DeepSeek-V4.1-Flash
   功能名称：腾讯视频复刻·后台仪表盘逻辑
   功能简介：加载 GET /api/admin/stat/overview，填充四项统计卡片，
              并用原生 canvas 手绘「分类内容数量」柱状图与「近 7 天
              新增用户」折线图；按 devicePixelRatio 缩放保证清晰，
              窗口 resize 时防抖重绘，不依赖 ECharts 等任何外链库。
   ============================================================ */

(function (window, document) {
  'use strict';

  document.addEventListener('DOMContentLoaded', function () {
    var A = window.CYRAdmin;
    if (!A) return;

    var state = { overview: null };
    var rafId = 0;

    function cyr_setText(id, value) {
      var el = document.getElementById(id);
      if (el) el.textContent = String(value === undefined || value === null ? 0 : value);
    }

    function cyr_loadOverview() {
      A.api('/api/admin/stat/overview').then(function (data) {
        state.overview = data || {};
        cyr_setText('cyr_stat_videos', data.videoCount);
        cyr_setText('cyr_stat_users', data.userCount);
        cyr_setText('cyr_stat_categories', data.categoryCount);
        cyr_setText('cyr_stat_favorites', data.favoriteCount);
        cyr_drawAll();
      }).catch(function (err) {
        if (err && err.auth) return;
        A.toast((err && err.message) || '统计数据加载失败', 'error');
      });
    }

    /* ---------------------- canvas 基础 ---------------------- */
    function cyr_prepare(canvas) {
      var dpr = window.devicePixelRatio || 1;
      var width = Math.max(canvas.clientWidth || 360, 240);
      var height = Math.max(canvas.clientHeight || 240, 180);
      canvas.width = Math.round(width * dpr);
      canvas.height = Math.round(height * dpr);
      var ctx = canvas.getContext('2d');
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
      ctx.clearRect(0, 0, width, height);
      return { ctx: ctx, w: width, h: height };
    }

    function cyr_emptyText(ctx, w, h) {
      ctx.fillStyle = '#9aa1ac';
      ctx.font = '13px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'center';
      ctx.textBaseline = 'middle';
      ctx.fillText('暂无数据', w / 2, h / 2);
    }

    function cyr_niceMax(value) {
      var max = Math.max(1, Math.ceil(value));
      if (max <= 5) return max;
      return Math.ceil(max / 4) * 4;
    }

    function cyr_drawGrid(ctx, box, max, steps) {
      ctx.save();
      ctx.lineWidth = 1;
      ctx.strokeStyle = '#eef0f4';
      ctx.fillStyle = '#9aa1ac';
      ctx.font = '12px "Microsoft YaHei", sans-serif';
      ctx.textAlign = 'right';
      ctx.textBaseline = 'middle';
      for (var i = 0; i <= steps; i += 1) {
        var y = box.top + box.height - (box.height / steps) * i;
        ctx.beginPath();
        ctx.moveTo(box.left, y);
        ctx.lineTo(box.left + box.width, y);
        ctx.stroke();
        ctx.fillText(String(Math.round((max / steps) * i)), box.left - 8, y);
      }
      ctx.restore();
    }

    function cyr_topRoundRect(ctx, x, y, w, h, r) {
      var radius = Math.min(r, w / 2, h);
      ctx.beginPath();
      ctx.moveTo(x + radius, y);
      ctx.lineTo(x + w - radius, y);
      ctx.quadraticCurveTo(x + w, y, x + w, y + radius);
      ctx.lineTo(x + w, y + h);
      ctx.lineTo(x, y + h);
      ctx.lineTo(x, y + radius);
      ctx.quadraticCurveTo(x, y, x + radius, y);
      ctx.closePath();
    }

    /* ---------------------- 柱状图：分类内容数量 ---------------------- */
    function cyr_drawBar(canvas, data) {
      if (!canvas) return;
      var view = cyr_prepare(canvas);
      var ctx = view.ctx;
      var w = view.w;
      var h = view.h;
      var box = { left: 44, top: 28, width: w - 62, height: h - 74 };
      if (box.width <= 20 || box.height <= 20) return;

      if (!data || !data.length) {
        cyr_emptyText(ctx, w, h);
        return;
      }

      var counts = data.map(function (item) { return Number(item.count) || 0; });
      var max = cyr_niceMax(Math.max.apply(null, counts));
      var steps = max <= 5 ? max : 4;
      cyr_drawGrid(ctx, box, max, steps);

      var slot = box.width / data.length;
      var barWidth = Math.min(46, slot * 0.52);

      data.forEach(function (item, index) {
        var value = Number(item.count) || 0;
        var barHeight = max ? (value / max) * box.height : 0;
        var x = box.left + slot * index + (slot - barWidth) / 2;
        var y = box.top + box.height - barHeight;

        if (barHeight > 0) {
          cyr_topRoundRect(ctx, x, y, barWidth, barHeight, 5);
          ctx.fillStyle = '#2f6bff';
          ctx.fill();
        }

        ctx.fillStyle = '#1f2329';
        ctx.font = '600 12px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(String(value), x + barWidth / 2, y - 5);

        ctx.fillStyle = '#5b626d';
        ctx.font = '12px "Microsoft YaHei", sans-serif';
        ctx.textBaseline = 'top';
        ctx.fillText(String(item.type || ''), x + barWidth / 2, box.top + box.height + 10);
      });
    }

    /* ---------------------- 折线图：近 7 天新增用户 ---------------------- */
    function cyr_drawLine(canvas, data) {
      if (!canvas) return;
      var view = cyr_prepare(canvas);
      var ctx = view.ctx;
      var w = view.w;
      var h = view.h;
      var box = { left: 44, top: 28, width: w - 68, height: h - 74 };
      if (box.width <= 20 || box.height <= 20) return;

      if (!data || !data.length) {
        cyr_emptyText(ctx, w, h);
        return;
      }

      var counts = data.map(function (item) { return Number(item.count) || 0; });
      var max = cyr_niceMax(Math.max.apply(null, counts));
      var steps = max <= 5 ? max : 4;
      cyr_drawGrid(ctx, box, max, steps);

      var stepX = data.length > 1 ? box.width / (data.length - 1) : 0;
      var points = data.map(function (item, index) {
        var value = Number(item.count) || 0;
        return {
          x: box.left + stepX * index,
          y: box.top + box.height - (max ? (value / max) * box.height : 0),
          value: value,
          date: String(item.date || '')
        };
      });

      /* 面积填充 */
      var gradient = ctx.createLinearGradient(0, box.top, 0, box.top + box.height);
      gradient.addColorStop(0, 'rgba(47, 107, 255, 0.22)');
      gradient.addColorStop(1, 'rgba(47, 107, 255, 0.02)');
      ctx.beginPath();
      ctx.moveTo(points[0].x, box.top + box.height);
      points.forEach(function (point) { ctx.lineTo(point.x, point.y); });
      ctx.lineTo(points[points.length - 1].x, box.top + box.height);
      ctx.closePath();
      ctx.fillStyle = gradient;
      ctx.fill();

      /* 折线 */
      ctx.beginPath();
      points.forEach(function (point, index) {
        if (index === 0) ctx.moveTo(point.x, point.y);
        else ctx.lineTo(point.x, point.y);
      });
      ctx.strokeStyle = '#2f6bff';
      ctx.lineWidth = 2.5;
      ctx.lineJoin = 'round';
      ctx.stroke();

      /* 数据点与文字 */
      points.forEach(function (point) {
        ctx.beginPath();
        ctx.arc(point.x, point.y, 4, 0, Math.PI * 2);
        ctx.fillStyle = '#fff';
        ctx.fill();
        ctx.strokeStyle = '#2f6bff';
        ctx.lineWidth = 2.5;
        ctx.stroke();

        ctx.fillStyle = '#1f2329';
        ctx.font = '600 12px "Microsoft YaHei", sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'bottom';
        ctx.fillText(String(point.value), point.x, point.y - 9);

        ctx.fillStyle = '#5b626d';
        ctx.font = '12px "Microsoft YaHei", sans-serif';
        ctx.textBaseline = 'top';
        ctx.fillText(point.date.slice(5), point.x, box.top + box.height + 10);
      });
    }

    /* ---------------------- 统一重绘 ---------------------- */
    function cyr_drawAll() {
      if (!state.overview) return;
      cyr_drawBar(document.getElementById('cyr_chart_type'), state.overview.typeStats || []);
      cyr_drawLine(document.getElementById('cyr_chart_week'), state.overview.weekNew || []);
    }

    window.addEventListener('resize', function () {
      if (rafId) window.cancelAnimationFrame(rafId);
      rafId = window.requestAnimationFrame(function () {
        rafId = 0;
        cyr_drawAll();
      });
    });

    cyr_loadOverview();
  });
})(window, document);
