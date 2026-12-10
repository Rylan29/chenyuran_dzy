/**
 * 姓名：陈禹燃 | 学号：24001010325 |
 * 时间：2026-12-10 | 大模型：DeepSeek-V4.1-Flash
 * 功能：视频内容表 cyr_video 的数据访问层（列表 / 详情 / 搜索 / 增删改 / 统计）
 */
'use strict';

const { cyrQuery } = require('../config/cyr_db');

const cyrColumns = 'id, title, type, poster, hero, score, `year`, region, episodes, ' +
  'description, cast_list, tag_list, rank_text, play_count, status, created_at';

/** 数据库行 -> 接口对象（cast / tags 解析为数组，并补充 desc 兼容字段） */
function cyrMapVideo(row) {
  if (!row) return null;
  let cast = [];
  let tags = [];
  try { cast = JSON.parse(row.cast_list || '[]'); } catch (err) { cast = []; }
  try { tags = JSON.parse(row.tag_list || '[]'); } catch (err) { tags = []; }
  return {
    id: row.id,
    title: row.title,
    type: row.type,
    poster: row.poster || '',
    hero: row.hero || row.poster || '',
    score: row.score === null ? 0 : Number(row.score),
    year: row.year || '',
    region: row.region || '',
    episodes: row.episodes || '',
    description: row.description || '',
    desc: row.description || '',
    cast: Array.isArray(cast) ? cast : [],
    tags: Array.isArray(tags) ? tags : [],
    rank: row.rank_text || '',
    playCount: Number(row.play_count || 0),
    status: row.status === undefined || row.status === null ? 1 : Number(row.status),
    createdAt: row.created_at || ''
  };
}

/** 分页 + 类型筛选 + 关键词，返回 { total, page, size, list }
 *  includeDraft = true 时（管理员）可看到未上架内容 status = 0 */
async function cyrFindPage(options) {
  const page = Math.max(1, parseInt(options.page, 10) || 1);
  const size = Math.min(60, Math.max(1, parseInt(options.size, 10) || 12));
  const offset = (page - 1) * size;
  const params = [];
  const where = [];

  if (!options.includeDraft) where.push('status = 1');
  if (options.type && options.type !== '推荐') {
    where.push('type = ?');
    params.push(options.type);
  }
  if (options.kw) {
    where.push('(title LIKE ? OR type LIKE ? OR description LIKE ? OR cast_list LIKE ? OR tag_list LIKE ?)');
    const like = '%' + options.kw + '%';
    params.push(like, like, like, like, like);
  }

  const whereSql = where.length ? ' WHERE ' + where.join(' AND ') : '';
  const totalRow = await cyrQuery('SELECT COUNT(*) AS total FROM cyr_video' + whereSql, params);
  const rows = await cyrQuery(
    'SELECT ' + cyrColumns + ' FROM cyr_video' + whereSql + ' ORDER BY id ASC LIMIT ? OFFSET ?',
    params.concat([size, offset])
  );

  return {
    total: Number(totalRow[0].total || 0),
    page: page,
    size: size,
    list: rows.map(cyrMapVideo)
  };
}

/** 按 id 查询单条 */
async function cyrFindById(id) {
  const rows = await cyrQuery('SELECT ' + cyrColumns + ' FROM cyr_video WHERE id = ?', [id]);
  return cyrMapVideo(rows[0]);
}

/** 同类型相关推荐，不足时用其他高分内容补齐 */
async function cyrFindRelated(id, type, limit, includeDraft) {
  const max = Math.min(12, Math.max(1, parseInt(limit, 10) || 8));
  const statusSql = includeDraft ? '' : ' AND status = 1';
  const same = await cyrQuery(
    'SELECT ' + cyrColumns + ' FROM cyr_video WHERE type = ? AND id <> ?' + statusSql +
    ' ORDER BY score DESC LIMIT ?',
    [type, id, max]
  );
  const list = same.map(cyrMapVideo);
  if (list.length < max) {
    const rest = await cyrQuery(
      'SELECT ' + cyrColumns + ' FROM cyr_video WHERE id <> ?' + statusSql +
      ' ORDER BY score DESC LIMIT ?',
      [id, max]
    );
    rest.map(cyrMapVideo).forEach(function (item) {
      if (list.length >= max) return;
      const exists = list.some(function (v) { return v.id === item.id; });
      if (!exists) list.push(item);
    });
  }
  return list.slice(0, max);
}

/** 新增 */
async function cyrCreate(data) {
  const sql = 'INSERT INTO cyr_video ' +
    '(title, type, poster, hero, score, `year`, region, episodes, description, cast_list, tag_list, rank_text, status) ' +
    'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)';
  const rows = await cyrQuery(sql, [
    data.title, data.type, data.poster || '', data.hero || '', data.score || 0,
    data.year || '', data.region || '', data.episodes || '', data.description || '',
    JSON.stringify(data.cast || []), JSON.stringify(data.tags || []), data.rank || '',
    data.status === 0 ? 0 : 1
  ]);
  return rows.insertId;
}

/** 修改 */
async function cyrUpdate(id, data) {
  const sql = 'UPDATE cyr_video SET title = ?, type = ?, poster = ?, hero = ?, score = ?, ' +
    '`year` = ?, region = ?, episodes = ?, description = ?, cast_list = ?, tag_list = ?, rank_text = ?, ' +
    'status = ? WHERE id = ?';
  const rows = await cyrQuery(sql, [
    data.title, data.type, data.poster || '', data.hero || '', data.score || 0,
    data.year || '', data.region || '', data.episodes || '', data.description || '',
    JSON.stringify(data.cast || []), JSON.stringify(data.tags || []), data.rank || '',
    data.status === 0 ? 0 : 1, id
  ]);
  return rows.affectedRows;
}

/** 删除 */
async function cyrRemove(id) {
  const rows = await cyrQuery('DELETE FROM cyr_video WHERE id = ?', [id]);
  return rows.affectedRows;
}

/** 视频总数 */
async function cyrCountAll() {
  const rows = await cyrQuery('SELECT COUNT(*) AS total FROM cyr_video');
  return Number(rows[0].total || 0);
}

/** 各分类内容数量（仪表盘柱状图） */
async function cyrTypeStats() {
  const rows = await cyrQuery(
    'SELECT type, COUNT(*) AS count FROM cyr_video GROUP BY type ORDER BY count DESC, type ASC'
  );  return rows.map(function (row) {
    return { type: row.type, count: Number(row.count) };
  });
}

module.exports = {
  cyrMapVideo,
  cyrFindPage,
  cyrFindById,
  cyrFindRelated,
  cyrCreate,
  cyrUpdate,
  cyrRemove,
  cyrCountAll,
  cyrTypeStats
};
