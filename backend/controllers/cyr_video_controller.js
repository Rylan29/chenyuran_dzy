/**
 * 姓名：陈禹燃 | 学号：24001010325 |
 * 时间：2026-12-10 | 大模型：DeepSeek-V4.1-Flash
 * 功能：前台内容接口 —— 列表、详情、搜索、相关推荐、分类
 */
'use strict';

const cyrVideoModel = require('../models/cyr_video_model');
const cyrCategoryModel = require('../models/cyr_category_model');
const { cyrOk, cyrFail } = require('../utils/cyr_response');

/** 管理员可以看到未上架（status = 0）内容，游客与普通用户只看已上架 */
function cyrCanSeeDraft(req) {
  return !!(req.cyrUser && req.cyrUser.role === 'admin');
}

/** GET /api/videos/list?page=1&size=12&type=电视剧 */
async function cyrList(req, res) {
  const data = await cyrVideoModel.cyrFindPage({
    page: req.query.page,
    size: req.query.size,
    type: req.query.type,
    kw: req.query.kw,
    includeDraft: cyrCanSeeDraft(req)
  });
  console.log('[接口] 视频列表 page=%s size=%s type=%s total=%s 角色=%s',
    data.page, data.size, req.query.type || '推荐', data.total,
    req.cyrUser ? req.cyrUser.role : '游客');
  return cyrOk(res, data);
}

/** GET /api/videos/detail?id=3 */
async function cyrDetail(req, res) {
  const id = parseInt(req.query.id, 10);
  if (!id || id < 1) return cyrFail(res, 400, '缺少合法的 id 参数');

  const video = await cyrVideoModel.cyrFindById(id);
  if (!video) return cyrFail(res, 404, '内容不存在或已下架');
  if (Number(video.status) === 0 && !cyrCanSeeDraft(req)) {
    return cyrFail(res, 404, '内容不存在或已下架');
  }

  const related = await cyrVideoModel.cyrFindRelated(
    video.id, video.type, 8, cyrCanSeeDraft(req)
  );
  console.log('[接口] 视频详情 id=%s title=%s status=%s', video.id, video.title, video.status);
  return cyrOk(res, Object.assign({}, video, { related: related }));
}

/** GET /api/videos/search?kw=美人余&page=1&size=10 */
async function cyrSearch(req, res) {
  const kw = String(req.query.kw || '').trim();
  if (!kw) {
    return cyrOk(res, { total: 0, page: 1, size: Number(req.query.size) || 10, list: [], kw: '' });
  }

  const data = await cyrVideoModel.cyrFindPage({
    page: req.query.page,
    size: req.query.size || 100,
    kw: kw,
    includeDraft: cyrCanSeeDraft(req)
  });
  console.log('[接口] 搜索 kw=%s 命中=%s 条', kw, data.total);
  return cyrOk(res, Object.assign({ kw: kw }, data));
}

/** GET /api/videos/related?id=1&limit=8 */
async function cyrRelated(req, res) {
  const id = parseInt(req.query.id, 10);
  if (!id) return cyrFail(res, 400, '缺少合法的 id 参数');

  const video = await cyrVideoModel.cyrFindById(id);
  if (!video) return cyrFail(res, 404, '内容不存在或已下架');

  const list = await cyrVideoModel.cyrFindRelated(
    video.id, video.type, req.query.limit, cyrCanSeeDraft(req)
  );
  return cyrOk(res, list);
}

/** GET /api/categories/list */
async function cyrCategories(req, res) {
  const list = await cyrCategoryModel.cyrListAll();
  console.log('[接口] 分类列表 共 %s 个', list.length);
  return cyrOk(res, list);
}

module.exports = { cyrList, cyrDetail, cyrSearch, cyrRelated, cyrCategories };
