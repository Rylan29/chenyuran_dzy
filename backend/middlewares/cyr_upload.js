/**
 * 姓名：陈禹燃 | 学号：24001010325 |
 * 时间：2026-12-14 | 大模型：DeepSeek-V4.1-Flash
 * 功能：图片上传中间件 —— 接收后台表单选择的图片，保存到 frontend/images 并返回相对路径
 */
'use strict';

const path = require('path');
const fs = require('fs');
const multer = require('multer');

/* 站点图片目录：backend/middlewares -> 上两级 -> frontend/images */
const CYR_IMAGE_DIR = path.join(__dirname, '../../frontend/images');
const CYR_MAX_SIZE = 5 * 1024 * 1024;
const CYR_ALLOW_TYPES = ['image/jpeg', 'image/png', 'image/webp', 'image/gif'];

const cyrStorage = multer.diskStorage({
  destination: function (req, file, cb) {
    if (!fs.existsSync(CYR_IMAGE_DIR)) {
      fs.mkdirSync(CYR_IMAGE_DIR, { recursive: true });
    }
    cb(null, CYR_IMAGE_DIR);
  },
  filename: function (req, file, cb) {
    var ext = path.extname(file.originalname || '').toLowerCase();
    if (!ext) ext = '.png';
    cb(null, 'cyr_upload_' + Date.now() + ext);
  }
});

const cyrUpload = multer({
  storage: cyrStorage,
  limits: { fileSize: CYR_MAX_SIZE },
  fileFilter: function (req, file, cb) {
    if (CYR_ALLOW_TYPES.indexOf(file.mimetype) === -1) {
      cb(new Error('只支持 JPG / PNG / WEBP / GIF 格式的图片'));
      return;
    }
    cb(null, true);
  }
});

module.exports = { cyrUpload, CYR_IMAGE_DIR };
