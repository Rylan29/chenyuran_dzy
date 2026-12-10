/**
 * 姓名：陈禹燃 | 学号：24001010325 |
 * 时间：2026-12-10 | 大模型：DeepSeek-V4.1-Flash
 * 功能：用户表 cyr_user、追剧表 cyr_favorite、观看历史表 cyr_history 的数据访问层
 */
'use strict';

const { cyrQuery } = require('../config/cyr_db');
const { cyrMapVideo } = require('./cyr_video_model');

const cyrUserColumns = 'id, phone, nickname, role, created_at';

/** 去掉密码哈希等敏感字段 */
function cyrMapUser(row) {
  if (!row) return null;
  return {
    id: row.id,
    phone: row.phone,
    nickname: row.nickname || '',
    role: row.role || 'user',
    created_at: row.created_at || ''
  };
}

/** 登录用：返回含 password_hash 与 salt 的原始行 */
async function cyrFindByPhoneFull(phone) {
  const rows = await cyrQuery(
    'SELECT id, phone, nickname, role, password_hash, salt, created_at FROM cyr_user WHERE phone = ?',
    [phone]
  );
  return rows[0] || null;
}

async function cyrFindById(id) {
  const rows = await cyrQuery('SELECT ' + cyrUserColumns + ' FROM cyr_user WHERE id = ?', [id]);
  return cyrMapUser(rows[0]);
}

async function cyrCreateUser(data) {
  const rows = await cyrQuery(
    'INSERT INTO cyr_user (phone, nickname, password_hash, salt, role) VALUES (?, ?, ?, ?, ?)',
    [data.phone, data.nickname, data.passwordHash, data.salt, data.role || 'user']
  );
  return rows.insertId;
}

/** 后台用户列表：分页 + 手机号/昵称搜索 */
async function cyrFindUserPage(options) {
  const page = Math.max(1, parseInt(options.page, 10) || 1);
  const size = Math.min(60, Math.max(1, parseInt(options.size, 10) || 10));
  const offset = (page - 1) * size;
  const params = [];
  let whereSql = '';

  if (options.kw) {
    whereSql = ' WHERE phone LIKE ? OR nickname LIKE ?';
    const like = '%' + options.kw + '%';
    params.push(like, like);
  }

  const totalRow = await cyrQuery('SELECT COUNT(*) AS total FROM cyr_user' + whereSql, params);
  const rows = await cyrQuery(
    'SELECT ' + cyrUserColumns + ' FROM cyr_user' + whereSql + ' ORDER BY id ASC LIMIT ? OFFSET ?',
    params.concat([size, offset])
  );

  return {
    total: Number(totalRow[0].total || 0),
    page: page,
    size: size,
    list: rows.map(cyrMapUser)
  };
}

async function cyrUpdateUser(id, data) {
  const rows = await cyrQuery('UPDATE cyr_user SET nickname = ?, role = ? WHERE id = ?', [
    data.nickname, data.role, id
  ]);
  return rows.affectedRows;
}

async function cyrRemoveUser(id) {
  const rows = await cyrQuery('DELETE FROM cyr_user WHERE id = ?', [id]);
  return rows.affectedRows;
}

async function cyrCountUsers() {
  const rows = await cyrQuery('SELECT COUNT(*) AS total FROM cyr_user');
  return Number(rows[0].total || 0);
}

/** 近 7 天新增用户（仪表盘折线图），缺失日期补 0 */
async function cyrWeekNewUsers() {
  const rows = await cyrQuery(
    'SELECT DATE(created_at) AS day, COUNT(*) AS count FROM cyr_user ' +
    'WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY) GROUP BY DATE(created_at)'
  );
  const map = {};
  rows.forEach(function (row) {
    const key = typeof row.day === 'string' ? row.day : String(row.day).slice(0, 10);
    map[key] = Number(row.count);
  });

  const list = [];
  for (let i = 6; i >= 0; i -= 1) {
    const d = new Date();
    d.setDate(d.getDate() - i);
    const key = d.getFullYear() + '-' +
      String(d.getMonth() + 1).padStart(2, '0') + '-' +
      String(d.getDate()).padStart(2, '0');
    list.push({ date: key, count: map[key] || 0 });
  }
  return list;
}

/** 某用户追剧列表（关联视频信息） */
async function cyrListFavorites(userId) {
  const rows = await cyrQuery(
    'SELECT v.id, v.title, v.type, v.poster, v.hero, v.score, v.`year`, v.region, v.episodes, ' +
    'v.description, v.cast_list, v.tag_list, v.rank_text, v.play_count, v.created_at ' +
    'FROM cyr_favorite f JOIN cyr_video v ON v.id = f.video_id ' +
    'WHERE f.user_id = ? ORDER BY f.created_at DESC, f.id DESC',
    [userId]
  );
  return rows.map(cyrMapVideo);
}

async function cyrIsFavorite(userId, videoId) {
  const rows = await cyrQuery(
    'SELECT id FROM cyr_favorite WHERE user_id = ? AND video_id = ?',
    [userId, videoId]
  );
  return rows.length > 0;
}

async function cyrAddFavorite(userId, videoId) {
  await cyrQuery(
    'INSERT INTO cyr_favorite (user_id, video_id) VALUES (?, ?) ' +
    'ON DUPLICATE KEY UPDATE user_id = user_id',
    [userId, videoId]
  );
}

async function cyrRemoveFavorite(userId, videoId) {
  const rows = await cyrQuery(
    'DELETE FROM cyr_favorite WHERE user_id = ? AND video_id = ?',
    [userId, videoId]
  );
  return rows.affectedRows;
}

async function cyrCountFavorites() {
  const rows = await cyrQuery('SELECT COUNT(*) AS total FROM cyr_favorite');
  return Number(rows[0].total || 0);
}

async function cyrCountUserFavorites(userId) {
  const rows = await cyrQuery('SELECT COUNT(*) AS total FROM cyr_favorite WHERE user_id = ?', [userId]);
  return Number(rows[0].total || 0);
}

/* ---------------------- 观看历史 cyr_history ---------------------- */

/** 行 -> 接口对象：视频信息 + 集数 + 进度 + 最近观看时间 */
function cyrMapHistory(row) {
  const video = cyrMapVideo(row);
  if (!video) return null;
  return Object.assign(video, {
    videoId: row.video_id,
    episode: row.episode || '',
    progress: Number(row.progress || 0),
    updatedAt: row.updated_at || ''
  });
}

/** 某用户观看历史列表（按最近观看时间倒序） */
async function cyrListHistory(userId) {
  const rows = await cyrQuery(
    'SELECT h.video_id, h.episode, h.progress, h.updated_at, ' +
    'v.id, v.title, v.type, v.poster, v.hero, v.score, v.`year`, v.region, v.episodes, ' +
    'v.description, v.cast_list, v.tag_list, v.rank_text, v.play_count, v.status, v.created_at ' +
    'FROM cyr_history h JOIN cyr_video v ON v.id = h.video_id ' +
    'WHERE h.user_id = ? ORDER BY h.updated_at DESC, h.id DESC',
    [userId]
  );
  return rows.map(cyrMapHistory);
}

/** 单条观看记录（不存在返回 null） */
async function cyrFindHistory(userId, videoId) {
  const rows = await cyrQuery(
    'SELECT h.video_id, h.episode, h.progress, h.updated_at, ' +
    'v.id, v.title, v.type, v.poster, v.hero, v.score, v.`year`, v.region, v.episodes, ' +
    'v.description, v.cast_list, v.tag_list, v.rank_text, v.play_count, v.status, v.created_at ' +
    'FROM cyr_history h JOIN cyr_video v ON v.id = h.video_id ' +
    'WHERE h.user_id = ? AND h.video_id = ?',
    [userId, videoId]
  );
  return rows[0] ? cyrMapHistory(rows[0]) : null;
}

/** 写入 / 更新观看记录，同一用户同一内容只保留一条（同步最新进度） */
async function cyrSaveHistory(userId, videoId, episode, progress) {
  await cyrQuery(
    'INSERT INTO cyr_history (user_id, video_id, episode, progress, updated_at) ' +
    'VALUES (?, ?, ?, ?, NOW()) ' +
    'ON DUPLICATE KEY UPDATE episode = VALUES(episode), progress = VALUES(progress), updated_at = NOW()',
    [userId, videoId, episode, progress]
  );
  return cyrFindHistory(userId, videoId);
}

async function cyrRemoveHistory(userId, videoId) {
  const rows = await cyrQuery(
    'DELETE FROM cyr_history WHERE user_id = ? AND video_id = ?',
    [userId, videoId]
  );
  return rows.affectedRows;
}

async function cyrClearHistory(userId) {
  const rows = await cyrQuery('DELETE FROM cyr_history WHERE user_id = ?', [userId]);
  return rows.affectedRows;
}

async function cyrCountHistory(userId) {
  const rows = await cyrQuery('SELECT COUNT(*) AS total FROM cyr_history WHERE user_id = ?', [userId]);
  return Number(rows[0].total || 0);
}

module.exports = {
  cyrMapUser,
  cyrFindByPhoneFull,
  cyrFindById,
  cyrCreateUser,
  cyrFindUserPage,
  cyrUpdateUser,
  cyrRemoveUser,
  cyrCountUsers,
  cyrWeekNewUsers,
  cyrListFavorites,
  cyrIsFavorite,
  cyrAddFavorite,
  cyrRemoveFavorite,
  cyrCountFavorites,
  cyrCountUserFavorites,
  cyrMapHistory,
  cyrListHistory,
  cyrFindHistory,
  cyrSaveHistory,
  cyrRemoveHistory,
  cyrClearHistory,
  cyrCountHistory
};
