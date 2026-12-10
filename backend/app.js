/**
 * 姓名：陈禹燃 | 学号：24001010325 |
 * 时间：2026-12-10 | 大模型：DeepSeek-V4.1-Flash
 * 功能：Express 应用入口 —— 端口 8325、cors 全开、托管 frontend/ 静态资源、挂载 /api 路由
 */
'use strict';

const path = require('path');
const dotenv = require('dotenv');

dotenv.config({ path: path.join(__dirname, '.env') });

const express = require('express');
const cors = require('cors');
const { cyrPool } = require('./config/cyr_db');
const cyrRouter = require('./routes/cyr_api');
const { cyrFail } = require('./utils/cyr_response');

const cyrApp = express();
const cyrPort = Number(process.env.PORT) || 8325;
const cyrFrontend = path.join(__dirname, '..', 'frontend');

/* 课程作业：开放全部跨域，方便前端直接调试接口 */
cyrApp.use(cors());
cyrApp.use(express.json({ limit: '1mb' }));
cyrApp.use(express.urlencoded({ extended: true }));

/* 简单请求日志，便于演示与排查 */
cyrApp.use('/api', function (req, res, next) {
  console.log('[请求] %s %s', req.method, req.originalUrl);
  next();
});

/* 接口路由 */
cyrApp.use('/api', cyrRouter);

/* 静态资源：frontend/ 下的页面、css、js、fonts、images 与 admin/ */
cyrApp.use(express.static(cyrFrontend, { extensions: ['html'] }));

/* 接口 404 */
cyrApp.use('/api', function (req, res) {
  return cyrFail(res, 404, '接口不存在：' + req.originalUrl, 404);
});

/* 前台页面兜底：未知路径回首页 */
cyrApp.use(function (req, res) {
  res.status(404).sendFile(path.join(cyrFrontend, 'index.html'));
});

/* 统一错误处理 */
cyrApp.use(function (err, req, res, next) { // eslint-disable-line no-unused-vars
  console.error('[错误] %s %s', req.method, req.originalUrl, err);
  if (res.headersSent) return;
  return cyrFail(res, err.code || 500, err.message || '服务器内部错误', err.httpStatus || 500);
});

/* 启动 */
cyrApp.listen(cyrPort, function () {
  console.log('==================================================');
  console.log('腾讯视频复刻后端已启动：http://127.0.0.1:' + cyrPort);
  console.log('前台首页：http://127.0.0.1:' + cyrPort + '/index.html');
  console.log('管理后台：http://127.0.0.1:' + cyrPort + '/admin/login.html');
  console.log('数据库：' + (process.env.DB_NAME || '(未配置)'));
  console.log('==================================================');
});

/* 启动时检查数据库连通性 */
cyrPool.query('SELECT 1')
  .then(function () {
    console.log('[数据库] MySQL 连接成功');
  })
  .catch(function (err) {
    console.error('[数据库] 连接失败，请检查 backend/.env 与 MySQL 服务：', err.message);
  });
