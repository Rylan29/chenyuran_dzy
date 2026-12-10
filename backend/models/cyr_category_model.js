/**
 * 姓名：陈禹燃 | 学号：24001010325 |
 * 时间：2026-12-10 | 大模型：DeepSeek-V4.1-Flash
 * 功能：分类表 cyr_category 的数据访问层
 */
'use strict';

const { cyrQuery } = require('../config/cyr_db');

/** 全部分类（前台频道导航用） */
async function cyrListAll() {
  const rows = await cyrQuery('SELECT id, name, sort FROM cyr_category ORDER BY sort ASC, id ASC');
  return rows.map(function (row) {
    return { id: row.id, name: row.name, sort: Number(row.sort || 0) };
  });
}

/** 后台分页 + 关键词搜索 */
async function cyrFindCategoryPage(options) {
  const page = Math.max(1, parseInt(options.page, 10) || 1);
  const size = Math.min(60, Math.max(1, parseInt(options.size, 10) || 10));
  const offset = (page - 1) * size;
  const params = [];
  let whereSql = '';

  if (options.kw) {
    whereSql = ' WHERE name LIKE ?';
    params.push('%' + options.kw + '%');
  }

  const totalRow = await cyrQuery('SELECT COUNT(*) AS total FROM cyr_category' + whereSql, params);
  const rows = await cyrQuery(
    'SELECT id, name, sort FROM cyr_category' + whereSql + ' ORDER BY sort ASC, id ASC LIMIT ? OFFSET ?',
    params.concat([size, offset])
  );

  return {
    total: Number(totalRow[0].total || 0),
    page: page,
    size: size,
    list: rows.map(function (row) {
      return { id: row.id, name: row.name, sort: Number(row.sort || 0) };
    })
  };
}

async function cyrFindByName(name) {
  const rows = await cyrQuery('SELECT id, name, sort FROM cyr_category WHERE name = ?', [name]);
  return rows[0] || null;
}

async function cyrCreateCategory(data) {
  const rows = await cyrQuery('INSERT INTO cyr_category (name, sort) VALUES (?, ?)', [
    data.name, data.sort || 0
  ]);
  return rows.insertId;
}

async function cyrUpdateCategory(id, data) {
  const rows = await cyrQuery('UPDATE cyr_category SET name = ?, sort = ? WHERE id = ?', [
    data.name, data.sort || 0, id
  ]);
  return rows.affectedRows;
}

async function cyrRemoveCategory(id) {
  const rows = await cyrQuery('DELETE FROM cyr_category WHERE id = ?', [id]);
  return rows.affectedRows;
}

async function cyrCountCategories() {
  const rows = await cyrQuery('SELECT COUNT(*) AS total FROM cyr_category');
  return Number(rows[0].total || 0);
}

module.exports = {
  cyrListAll,
  cyrFindCategoryPage,
  cyrFindByName,
  cyrCreateCategory,
  cyrUpdateCategory,
  cyrRemoveCategory,
  cyrCountCategories
};
