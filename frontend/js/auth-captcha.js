/* ============================================================
   作者：陈禹燃  学号：24001010325
   建立时间：2026-12-09
   使用模型：DeepSeek-V4.1-Flash
   功能名称：腾讯视频复刻·登录 / 注册图形验证码
   功能简介：在 120×52 的 canvas 上按设备像素比清晰绘制 4 位随机字符，
             每个字符随机颜色、字号与轻微旋转，叠加 2-3 条干扰线与噪点；
             点击 canvas 重新生成，check 校验不区分大小写。
             仅被 login.html 与 register.html 引用。
   ============================================================ */

(function (window) {
  'use strict';

  var CYR = window.CYR || {};

  var CSS_WIDTH = 120;
  var CSS_HEIGHT = 52;
  var CHARS = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
  var COLORS = ['#ff8a3d', '#ffd24a', '#6fc9ff', '#7ef0b2', '#ff7ab8'];

  function rand(min, max) {
    return Math.floor(Math.random() * (max - min + 1)) + min;
  }

  CYR.authCaptcha = function (canvas) {
    if (!canvas || !canvas.getContext) return null;

    var ctx = canvas.getContext('2d');
    var code = '';

    /* 按 DPR 放大位图，绘制坐标仍使用 120×52 的 CSS 像素 */
    function setup() {
      var dpr = Math.min(window.devicePixelRatio || 1, 3);
      var w = Math.round(CSS_WIDTH * dpr);
      var h = Math.round(CSS_HEIGHT * dpr);
      if (canvas.width !== w) canvas.width = w;
      if (canvas.height !== h) canvas.height = h;
      ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    }

    function draw() {
      var i;

      setup();
      ctx.clearRect(0, 0, CSS_WIDTH, CSS_HEIGHT);

      /* 深灰底 */
      var bg = ctx.createLinearGradient(0, 0, CSS_WIDTH, CSS_HEIGHT);
      bg.addColorStop(0, '#26262b');
      bg.addColorStop(1, '#1e1e23');
      ctx.fillStyle = bg;
      ctx.fillRect(0, 0, CSS_WIDTH, CSS_HEIGHT);

      /* 2-3 条干扰线 */
      var lines = rand(2, 3);
      for (i = 0; i < lines; i++) {
        ctx.beginPath();
        ctx.strokeStyle = 'rgba(255, 255, 255, ' + (0.08 + Math.random() * 0.12).toFixed(2) + ')';
        ctx.lineWidth = 1;
        ctx.moveTo(rand(0, CSS_WIDTH), rand(0, CSS_HEIGHT));
        ctx.lineTo(rand(0, CSS_WIDTH), rand(0, CSS_HEIGHT));
        ctx.stroke();
      }

      /* 噪点 */
      for (i = 0; i < 26; i++) {
        ctx.fillStyle = 'rgba(255, 255, 255, ' + (0.08 + Math.random() * 0.16).toFixed(2) + ')';
        ctx.fillRect(rand(1, CSS_WIDTH - 2), rand(1, CSS_HEIGHT - 2), 1.5, 1.5);
      }

      /* 4 个字符：随机颜色、字号、旋转角 */
      code = '';
      for (i = 0; i < 4; i++) {
        var ch = CHARS.charAt(rand(0, CHARS.length - 1));
        code += ch;

        ctx.save();
        ctx.translate(15 + i * 30 + rand(-2, 2), CSS_HEIGHT / 2 + rand(-2, 2));
        ctx.rotate(rand(-18, 18) * Math.PI / 180);
        ctx.font = 'italic 700 ' + rand(21, 27) + 'px Arial, "PingFang SC", sans-serif';
        ctx.fillStyle = COLORS[rand(0, COLORS.length - 1)];
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(ch, 0, 0);
        ctx.restore();
      }
    }

    canvas.addEventListener('click', draw);
    draw();

    return {
      refresh: draw,
      /* 前端校验，不区分大小写 */
      check: function (input) {
        return String(input || '').trim().toUpperCase() === code;
      }
    };
  };

  window.CYR = CYR;
})(window);
