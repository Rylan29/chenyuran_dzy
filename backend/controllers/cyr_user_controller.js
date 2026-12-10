/**
 * 姓名：陈禹燃 | 学号：24001010325 |
 * 时间：2026-12-10 | 大模型：DeepSeek-V4.1-Flash
 * 功能：用户接口 —— 注册、登录、个人资料、退出登录、追剧（收藏）、观看历史
 */
'use strict';

const cyrUserModel = require('../models/cyr_user_model');
const cyrVideoModel = require('../models/cyr_video_model');
const { cyrMakeSalt, cyrHashPassword, cyrVerifyPassword } = require('../utils/cyr_password');
const { cyrCreateToken } = require('../utils/cyr_token');
const { cyrOk, cyrFail } = require('../utils/cyr_response');

const cyrPhoneReg = /^1[3-9]\d{9}$/;

/** POST /api/user/register  body: { phone, password, nickname } */
async function cyrRegister(req, res) {
  const phone = String(req.body.phone || '').trim();
  const password = String(req.body.password || '');
  const nickname = String(req.body.nickname || '').trim();

  if (!cyrPhoneReg.test(phone)) return cyrFail(res, 400, '手机号格式不正确，请输入 11 位手机号');
  if (password.length < 6 || password.length > 20) return cyrFail(res, 400, '密码长度需为 6-20 位');
  if (!nickname) return cyrFail(res, 400, '请输入昵称');
  if (nickname.length > 20) return cyrFail(res, 400, '昵称长度需为 1-20 位');

  const exists = await cyrUserModel.cyrFindByPhoneFull(phone);
  if (exists) return cyrFail(res, 409, '该手机号已注册，请直接登录');

  const salt = cyrMakeSalt();
  const id = await cyrUserModel.cyrCreateUser({
    phone: phone,
    nickname: nickname,
    passwordHash: cyrHashPassword(password, salt),
    salt: salt,
    role: 'user'
  });

  console.log('[接口] 注册成功 id=%s phone=%s', id, phone);
  return cyrOk(res, { id: id, phone: phone, nickname: nickname }, '注册成功');
}

/** POST /api/user/login  body: { phone, password } */
async function cyrLogin(req, res) {
  const phone = String(req.body.phone || '').trim();
  const password = String(req.body.password || '');

  if (!cyrPhoneReg.test(phone)) return cyrFail(res, 400, '手机号格式不正确');
  if (!password) return cyrFail(res, 400, '请输入密码');

  const row = await cyrUserModel.cyrFindByPhoneFull(phone);
  if (!row) return cyrFail(res, 404, '该手机号尚未注册');
  if (!cyrVerifyPassword(password, row.salt, row.password_hash)) {
    return cyrFail(res, 401, '密码不正确，请重新输入');
  }

  const user = cyrUserModel.cyrMapUser(row);
  const token = cyrCreateToken(user);
  console.log('[接口] 登录成功 id=%s phone=%s role=%s', user.id, user.phone, user.role);
  return cyrOk(res, { token: token, user: user }, '登录成功');
}

/** GET /api/user/profile —— 需要登录 */
async function cyrProfile(req, res) {
  const user = req.cyrUser;
  const follows = await cyrUserModel.cyrCountUserFavorites(user.id);
  const histories = await cyrUserModel.cyrCountHistory(user.id);
  console.log('[接口] 个人资料 id=%s 追剧=%s 历史=%s', user.id, follows, histories);
  return cyrOk(res, Object.assign({}, user, { follows: follows, histories: histories }));
}

/** POST /api/user/logout —— token 为无状态签名，前端清除本地登录态即可 */
async function cyrLogout(req, res) {
  console.log('[接口] 退出登录 id=%s', req.cyrUser && req.cyrUser.id);
  return cyrOk(res, {}, '已退出登录');
}

/** GET /api/user/favorites —— 需要登录，返回追剧视频列表 */
async function cyrFavorites(req, res) {
  const list = await cyrUserModel.cyrListFavorites(req.cyrUser.id);
  console.log('[接口] 追剧列表 id=%s 共 %s 条', req.cyrUser.id, list.length);
  return cyrOk(res, list);
}

/** POST /api/user/favorites  body: { videoId } —— 已追则取消，未追则加入 */
async function cyrToggleFavorite(req, res) {
  const videoId = parseInt(req.body.videoId, 10);
  if (!videoId) return cyrFail(res, 400, '缺少合法的 videoId');

  const video = await cyrVideoModel.cyrFindById(videoId);
  if (!video) return cyrFail(res, 404, '内容不存在或已下架');

  const exists = await cyrUserModel.cyrIsFavorite(req.cyrUser.id, videoId);
  if (exists) {
    await cyrUserModel.cyrRemoveFavorite(req.cyrUser.id, videoId);
    console.log('[接口] 取消追剧 user=%s video=%s', req.cyrUser.id, videoId);
    return cyrOk(res, { followed: false, videoId: videoId }, '已取消追剧');
  }

  await cyrUserModel.cyrAddFavorite(req.cyrUser.id, videoId);
  console.log('[接口] 加入追剧 user=%s video=%s', req.cyrUser.id, videoId);
  return cyrOk(res, { followed: true, videoId: videoId }, '已加入追剧');
}

/** DELETE /api/user/favorites/:videoId */
async function cyrUnfavorite(req, res) {
  const videoId = parseInt(req.params.videoId, 10);
  if (!videoId) return cyrFail(res, 400, '缺少合法的 videoId');

  const affected = await cyrUserModel.cyrRemoveFavorite(req.cyrUser.id, videoId);
  return cyrOk(res, { followed: false, videoId: videoId, removed: affected }, '已取消追剧');
}

/* ---------------------- 观看历史 ---------------------- */

/** GET /api/user/history —— 需要登录，返回观看历史（含视频信息） */
async function cyrHistoryList(req, res) {
  const list = await cyrUserModel.cyrListHistory(req.cyrUser.id);
  console.log('[接口] 观看历史 id=%s 共 %s 条', req.cyrUser.id, list.length);
  return cyrOk(res, list);
}

/** POST /api/user/history  body: { videoId, episode, progress }
 *  progress 省略时自动在当前进度上前进 8%（新记录从 3% 开始），用于模拟继续观看 */
async function cyrHistorySave(req, res) {
  const userId = req.cyrUser.id;
  const videoId = parseInt(req.body.videoId, 10);
  if (!videoId) return cyrFail(res, 400, '缺少合法的 videoId');

  const video = await cyrVideoModel.cyrFindById(videoId);
  if (!video) return cyrFail(res, 404, '内容不存在或已下架');

  const exist = await cyrUserModel.cyrFindHistory(userId, videoId);
  const episode = String(req.body.episode || '').trim().slice(0, 30) ||
    (exist && exist.episode) || '第01集';

  let progress;
  const rawProgress = req.body.progress;
  if (rawProgress === undefined || rawProgress === null || rawProgress === '') {
    progress = exist ? Math.min(100, Number(exist.progress || 0) + 8) : 3;
  } else {
    const parsed = parseInt(rawProgress, 10);
    if (Number.isNaN(parsed)) return cyrFail(res, 400, '观看进度需为 0-100 的数字');
    progress = Math.min(100, Math.max(0, parsed));
  }

  const record = await cyrUserModel.cyrSaveHistory(userId, videoId, episode, progress);
  console.log('[接口] 记录观看历史 user=%s video=%s %s %s%%', userId, videoId, episode, progress);
  return cyrOk(res, record, '观看记录已同步');
}

/** DELETE /api/user/history/:videoId —— 删除单条记录 */
async function cyrHistoryRemove(req, res) {
  const videoId = parseInt(req.params.videoId, 10);
  if (!videoId) return cyrFail(res, 400, '缺少合法的 videoId');

  const affected = await cyrUserModel.cyrRemoveHistory(req.cyrUser.id, videoId);
  console.log('[接口] 删除观看历史 user=%s video=%s', req.cyrUser.id, videoId);
  return cyrOk(res, { videoId: videoId, removed: affected }, '已删除该记录');
}

/** DELETE /api/user/history —— 清空全部记录 */
async function cyrHistoryClear(req, res) {
  const affected = await cyrUserModel.cyrClearHistory(req.cyrUser.id);
  console.log('[接口] 清空观看历史 user=%s 共 %s 条', req.cyrUser.id, affected);
  return cyrOk(res, { removed: affected }, '观看历史已清空');
}

module.exports = {
  cyrRegister,
  cyrLogin,
  cyrProfile,
  cyrLogout,
  cyrFavorites,
  cyrToggleFavorite,
  cyrUnfavorite,
  cyrHistoryList,
  cyrHistorySave,
  cyrHistoryRemove,
  cyrHistoryClear
};
