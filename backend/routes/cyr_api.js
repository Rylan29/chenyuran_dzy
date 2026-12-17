/**
 * 姓名：陈禹燃 | 学号：24001010325 |
 * 时间：2026-12-10 | 大模型：DeepSeek-V4.1-Flash
 * 功能：路由汇总 —— 所有接口统一 /api 前缀，前台公开、用户需登录、后台需管理员
 */
'use strict';

const express = require('express');
const { cyrWrap, cyrOk, cyrFail } = require('../utils/cyr_response');
const { cyrAuthRequired, cyrAuthOptional, cyrAdminRequired } = require('../middlewares/cyr_auth');
const { cyrUpload } = require('../middlewares/cyr_upload');

const cyrVideoController = require('../controllers/cyr_video_controller');
const cyrUserController = require('../controllers/cyr_user_controller');
const cyrAdminController = require('../controllers/cyr_admin_controller');
const cyrEntryController = require('../controllers/cyr_entry_controller');
const cyrAiController = require('../controllers/cyr_ai_controller');

const cyrRouter = express.Router();

/* ---------------- 健康检查 ---------------- */
cyrRouter.get('/health', function (req, res) {
  res.json({ code: 0, msg: 'ok', data: { service: 'cyr-tencent-backend', time: new Date().toISOString() } });
});

/* ---------------- 前台内容（公开，带 token 时管理员可看到未上架内容） ---------------- */
cyrRouter.get('/videos/list', cyrAuthOptional, cyrWrap(cyrVideoController.cyrList));
cyrRouter.get('/videos/detail', cyrAuthOptional, cyrWrap(cyrVideoController.cyrDetail));
cyrRouter.get('/videos/search', cyrAuthOptional, cyrWrap(cyrVideoController.cyrSearch));
cyrRouter.get('/videos/related', cyrAuthOptional, cyrWrap(cyrVideoController.cyrRelated));
cyrRouter.get('/categories/list', cyrWrap(cyrVideoController.cyrCategories));

/* ---------------- 页面入口（公开：侧边栏 / 个人中心由后台配制） ---------------- */
cyrRouter.get('/sidebar', cyrWrap(cyrEntryController.cyrSidebar));
cyrRouter.get('/entries', cyrWrap(cyrEntryController.cyrEntries));

/* ---------------- 用户（注册 / 登录公开） ---------------- */
cyrRouter.post('/user/register', cyrWrap(cyrUserController.cyrRegister));
cyrRouter.post('/user/login', cyrWrap(cyrUserController.cyrLogin));

/* ---------------- 用户（需要登录） ---------------- */
cyrRouter.get('/user/profile', cyrAuthRequired, cyrWrap(cyrUserController.cyrProfile));
cyrRouter.post('/user/logout', cyrAuthRequired, cyrWrap(cyrUserController.cyrLogout));
cyrRouter.get('/user/favorites', cyrAuthRequired, cyrWrap(cyrUserController.cyrFavorites));
cyrRouter.post('/user/favorites', cyrAuthRequired, cyrWrap(cyrUserController.cyrToggleFavorite));
cyrRouter.delete('/user/favorites/:videoId', cyrAuthRequired, cyrWrap(cyrUserController.cyrUnfavorite));

/* 观看历史：登录后跨设备同步最新进度 */
cyrRouter.get('/user/history', cyrAuthRequired, cyrWrap(cyrUserController.cyrHistoryList));
cyrRouter.post('/user/history', cyrAuthRequired, cyrWrap(cyrUserController.cyrHistorySave));
cyrRouter.delete('/user/history', cyrAuthRequired, cyrWrap(cyrUserController.cyrHistoryClear));
cyrRouter.delete('/user/history/:videoId', cyrAuthRequired, cyrWrap(cyrUserController.cyrHistoryRemove));

/* ---------------- 后台管理 ---------------- */
/* 视频管理：登录即可使用（普通用户登录后台只能管理视频），可看到未上架内容 */
cyrRouter.get('/admin/videos', cyrAuthRequired, cyrWrap(cyrAdminController.cyrVideoList));
cyrRouter.post('/admin/videos', cyrAuthRequired, cyrWrap(cyrAdminController.cyrVideoCreate));
cyrRouter.put('/admin/videos/:id', cyrAuthRequired, cyrWrap(cyrAdminController.cyrVideoUpdate));
cyrRouter.delete('/admin/videos/:id', cyrAuthRequired, cyrWrap(cyrAdminController.cyrVideoRemove));

/* 图片上传：后台表单选择本地图片后上传到 frontend/images，返回可直接入库的相对路径 */
cyrRouter.post('/admin/upload', cyrAuthRequired, function (req, res) {
  cyrUpload.single('file')(req, res, function (err) {
    if (err) {
      const msg = err.code === 'LIMIT_FILE_SIZE' ? '图片不能超过 5MB' : (err.message || '图片上传失败');
      return cyrFail(res, 400, msg);
    }
    if (!req.file) return cyrFail(res, 400, '请选择要上传的图片');
    return cyrOk(res, { path: 'images/' + req.file.filename }, '图片上传成功');
  });
});

/* 分类与用户管理：仅管理员（普通用户 403） */

cyrRouter.get('/admin/categories', cyrAdminRequired, cyrWrap(cyrAdminController.cyrCategoryList));
cyrRouter.post('/admin/categories', cyrAdminRequired, cyrWrap(cyrAdminController.cyrCategoryCreate));
cyrRouter.put('/admin/categories/:id', cyrAdminRequired, cyrWrap(cyrAdminController.cyrCategoryUpdate));
cyrRouter.delete('/admin/categories/:id', cyrAdminRequired, cyrWrap(cyrAdminController.cyrCategoryRemove));

cyrRouter.get('/admin/users', cyrAdminRequired, cyrWrap(cyrAdminController.cyrUserList));
cyrRouter.put('/admin/users/:id', cyrAdminRequired, cyrWrap(cyrAdminController.cyrUserUpdate));
cyrRouter.delete('/admin/users/:id', cyrAdminRequired, cyrWrap(cyrAdminController.cyrUserRemove));

cyrRouter.get('/admin/stat/overview', cyrAdminRequired, cyrWrap(cyrAdminController.cyrOverview));

/* 页面入口管理：仅管理员（分组 + 条目） */
cyrRouter.get('/admin/entry-groups', cyrAdminRequired, cyrWrap(cyrEntryController.cyrAdminGroupList));
cyrRouter.post('/admin/entry-groups', cyrAdminRequired, cyrWrap(cyrEntryController.cyrAdminGroupCreate));
cyrRouter.put('/admin/entry-groups/:id', cyrAdminRequired, cyrWrap(cyrEntryController.cyrAdminGroupUpdate));
cyrRouter.delete('/admin/entry-groups/:id', cyrAdminRequired, cyrWrap(cyrEntryController.cyrAdminGroupRemove));

cyrRouter.get('/admin/entries', cyrAdminRequired, cyrWrap(cyrEntryController.cyrAdminEntryList));
cyrRouter.post('/admin/entries', cyrAdminRequired, cyrWrap(cyrEntryController.cyrAdminEntryCreate));
cyrRouter.put('/admin/entries/:id', cyrAdminRequired, cyrWrap(cyrEntryController.cyrAdminEntryUpdate));
cyrRouter.delete('/admin/entries/:id', cyrAdminRequired, cyrWrap(cyrEntryController.cyrAdminEntryRemove));

/* ---------------- LLM 能力（公开，便于前台问AI 使用） ---------------- */
cyrRouter.post('/ai/chat', cyrWrap(cyrAiController.cyrChat));
cyrRouter.post('/ai/chat/stream', cyrAiController.cyrChatStream);

module.exports = cyrRouter;
