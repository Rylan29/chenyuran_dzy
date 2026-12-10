/**
 * 姓名：陈禹燃 | 学号：24001010325 |
 * 时间：2026-12-10 | 大模型：DeepSeek-V4.1-Flash
 * 功能：后台管理接口 —— 视频 / 分类 / 用户的增删改查（含搜索与分页）与仪表盘统计
 *       全部接口由 cyrAdminRequired 中间件拦截未登录（401）与非管理员（403）
 */
'use strict';

const cyrVideoModel = require('../models/cyr_video_model');
const cyrCategoryModel = require('../models/cyr_category_model');
const cyrUserModel = require('../models/cyr_user_model');
const { cyrOk, cyrFail } = require('../utils/cyr_response');

/** 把表单里的数组字段统一成字符串数组 */
function cyrToArray(value) {
  if (Array.isArray(value)) {
    return value.map(function (item) { return String(item).trim(); }).filter(Boolean);
  }
  if (typeof value === 'string') {
    return value.split(/[,，]/).map(function (item) { return item.trim(); }).filter(Boolean);
  }
  return [];
}

/** 校验并整理视频表单数据 */
function cyrReadVideoForm(body) {
  const title = String(body.title || '').trim();
  const type = String(body.type || '').trim();
  if (!title) return { error: '请填写视频标题' };
  if (!type) return { error: '请选择视频类型' };

  const score = Number(body.score);
  return {
    data: {
      title: title,
      type: type,
      poster: String(body.poster || '').trim(),
      hero: String(body.hero || '').trim(),
      score: isNaN(score) ? 0 : Math.max(0, Math.min(10, score)),
      year: String(body.year || '').trim(),
      region: String(body.region || '').trim(),
      episodes: String(body.episodes || '').trim(),
      description: String(body.description || body.desc || '').trim(),
      cast: cyrToArray(body.cast),
      tags: cyrToArray(body.tags),
      rank: String(body.rank || '').trim(),
      status: Number(body.status) === 0 ? 0 : 1
    }
  };
}

/* ===================== 视频管理 ===================== */

/** GET /api/admin/videos?page=1&size=10&kw= （后台列表始终包含未上架内容） */
async function cyrVideoList(req, res) {
  const data = await cyrVideoModel.cyrFindPage({
    page: req.query.page,
    size: req.query.size,
    kw: req.query.kw,
    includeDraft: true
  });
  return cyrOk(res, data);
}

/** POST /api/admin/videos */
async function cyrVideoCreate(req, res) {
  const form = cyrReadVideoForm(req.body);
  if (form.error) return cyrFail(res, 400, form.error);

  const id = await cyrVideoModel.cyrCreate(form.data);
  console.log('[后台] 新增视频 id=%s title=%s by=%s', id, form.data.title, req.cyrUser.id);
  return cyrOk(res, { id: id }, '视频新增成功');
}

/** PUT /api/admin/videos/:id */
async function cyrVideoUpdate(req, res) {
  const id = parseInt(req.params.id, 10);
  if (!id) return cyrFail(res, 400, '缺少合法的视频 id');

  const exists = await cyrVideoModel.cyrFindById(id);
  if (!exists) return cyrFail(res, 404, '视频不存在');

  const form = cyrReadVideoForm(req.body);
  if (form.error) return cyrFail(res, 400, form.error);

  await cyrVideoModel.cyrUpdate(id, form.data);
  console.log('[后台] 修改视频 id=%s by=%s', id, req.cyrUser.id);
  return cyrOk(res, { id: id }, '视频修改成功');
}

/** DELETE /api/admin/videos/:id */
async function cyrVideoRemove(req, res) {
  const id = parseInt(req.params.id, 10);
  if (!id) return cyrFail(res, 400, '缺少合法的视频 id');

  const affected = await cyrVideoModel.cyrRemove(id);
  if (!affected) return cyrFail(res, 404, '视频不存在');

  console.log('[后台] 删除视频 id=%s by=%s', id, req.cyrUser.id);
  return cyrOk(res, { id: id }, '视频已删除');
}

/* ===================== 分类管理 ===================== */

/** GET /api/admin/categories?page=1&size=10&kw= */
async function cyrCategoryList(req, res) {
  const data = await cyrCategoryModel.cyrFindCategoryPage({
    page: req.query.page,
    size: req.query.size,
    kw: req.query.kw
  });
  return cyrOk(res, data);
}

/** POST /api/admin/categories */
async function cyrCategoryCreate(req, res) {
  const name = String(req.body.name || '').trim();
  const sort = parseInt(req.body.sort, 10) || 0;
  if (!name) return cyrFail(res, 400, '请填写分类名称');
  if (name.length > 20) return cyrFail(res, 400, '分类名称不能超过 20 个字');

  const exists = await cyrCategoryModel.cyrFindByName(name);
  if (exists) return cyrFail(res, 409, '该分类名称已存在');

  const id = await cyrCategoryModel.cyrCreateCategory({ name: name, sort: sort });
  console.log('[后台] 新增分类 id=%s name=%s', id, name);
  return cyrOk(res, { id: id }, '分类新增成功');
}

/** PUT /api/admin/categories/:id */
async function cyrCategoryUpdate(req, res) {
  const id = parseInt(req.params.id, 10);
  if (!id) return cyrFail(res, 400, '缺少合法的分类 id');

  const name = String(req.body.name || '').trim();
  const sort = parseInt(req.body.sort, 10) || 0;
  if (!name) return cyrFail(res, 400, '请填写分类名称');

  const same = await cyrCategoryModel.cyrFindByName(name);
  if (same && Number(same.id) !== id) return cyrFail(res, 409, '该分类名称已存在');

  const affected = await cyrCategoryModel.cyrUpdateCategory(id, { name: name, sort: sort });
  if (!affected) return cyrFail(res, 404, '分类不存在');

  console.log('[后台] 修改分类 id=%s name=%s', id, name);
  return cyrOk(res, { id: id }, '分类修改成功');
}

/** DELETE /api/admin/categories/:id */
async function cyrCategoryRemove(req, res) {
  const id = parseInt(req.params.id, 10);
  if (!id) return cyrFail(res, 400, '缺少合法的分类 id');

  const affected = await cyrCategoryModel.cyrRemoveCategory(id);
  if (!affected) return cyrFail(res, 404, '分类不存在');

  console.log('[后台] 删除分类 id=%s', id);
  return cyrOk(res, { id: id }, '分类已删除');
}

/* ===================== 用户管理 ===================== */

/** GET /api/admin/users?page=1&size=10&kw= */
async function cyrUserList(req, res) {
  const data = await cyrUserModel.cyrFindUserPage({
    page: req.query.page,
    size: req.query.size,
    kw: req.query.kw
  });
  return cyrOk(res, data);
}

/** PUT /api/admin/users/:id  body: { nickname, role } */
async function cyrUserUpdate(req, res) {
  const id = parseInt(req.params.id, 10);
  if (!id) return cyrFail(res, 400, '缺少合法的用户 id');

  const nickname = String(req.body.nickname || '').trim();
  const role = req.body.role === 'admin' ? 'admin' : 'user';
  if (!nickname) return cyrFail(res, 400, '请填写昵称');

  const exists = await cyrUserModel.cyrFindById(id);
  if (!exists) return cyrFail(res, 404, '用户不存在');

  await cyrUserModel.cyrUpdateUser(id, { nickname: nickname, role: role });
  console.log('[后台] 修改用户 id=%s role=%s', id, role);
  return cyrOk(res, { id: id }, '用户信息已更新');
}

/** DELETE /api/admin/users/:id */
async function cyrUserRemove(req, res) {
  const id = parseInt(req.params.id, 10);
  if (!id) return cyrFail(res, 400, '缺少合法的用户 id');
  if (id === req.cyrUser.id) return cyrFail(res, 400, '不能删除当前登录的管理员账号');

  const affected = await cyrUserModel.cyrRemoveUser(id);
  if (!affected) return cyrFail(res, 404, '用户不存在');

  console.log('[后台] 删除用户 id=%s by=%s', id, req.cyrUser.id);
  return cyrOk(res, { id: id }, '用户已删除');
}

/* ===================== 仪表盘 ===================== */

/** GET /api/admin/stat/overview —— 卡片数字 + 两张图表的数据 */
async function cyrOverview(req, res) {
  const [videoCount, userCount, categoryCount, favoriteCount, typeStats, weekNew] = await Promise.all([
    cyrVideoModel.cyrCountAll(),
    cyrUserModel.cyrCountUsers(),
    cyrCategoryModel.cyrCountCategories(),
    cyrUserModel.cyrCountFavorites(),
    cyrVideoModel.cyrTypeStats(),
    cyrUserModel.cyrWeekNewUsers()
  ]);

  console.log('[后台] 仪表盘统计 视频=%s 用户=%s 分类=%s 收藏=%s',
    videoCount, userCount, categoryCount, favoriteCount);

  return cyrOk(res, {
    videoCount: videoCount,
    userCount: userCount,
    categoryCount: categoryCount,
    favoriteCount: favoriteCount,
    typeStats: typeStats,
    weekNew: weekNew
  });
}

module.exports = {
  cyrVideoList,
  cyrVideoCreate,
  cyrVideoUpdate,
  cyrVideoRemove,
  cyrCategoryList,
  cyrCategoryCreate,
  cyrCategoryUpdate,
  cyrCategoryRemove,
  cyrUserList,
  cyrUserUpdate,
  cyrUserRemove,
  cyrOverview
};
