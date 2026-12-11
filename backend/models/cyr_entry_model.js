/**
 * 姓名：陈禹燃 | 学号：24001010325 |
 * 时间：2026-12-10 | 大模型：DeepSeek-V4.1-Flash
 * 功能：页面入口（分组 cyr_entry_group / 条目 cyr_entry）数据访问层
 *       前台只读取启用状态的数据，后台提供分页、增删改查
 */
'use strict';

const { cyrQuery } = require('../config/cyr_db');

const CYR_MODULES = ['sidebar', 'profile_action', 'profile_menu'];
const CYR_LAYOUTS = ['coins', 'collapse', 'grid', 'actions', 'menu'];
const CYR_ICON_STYLES = ['none', 'gold', 'orange', 'gray'];

/** 分组字段统一成前端易读的驼峰结构 */
function cyrMapGroup(row) {
  return {
    id: row.id,
    module: row.module,
    title: row.title,
    subtitle: row.subtitle || '',
    icon: row.icon || '',
    iconStyle: row.icon_style || 'none',
    layout: row.layout || 'grid',
    moreText: row.more_text || '',
    sort: Number(row.sort_order || 0),
    status: Number(row.status),
    createdAt: row.created_at,
    entries: []
  };
}

function cyrMapEntry(row) {
  return {
    id: row.id,
    groupId: row.group_id,
    groupTitle: row.group_title === undefined ? '' : row.group_title,
    module: row.module === undefined ? '' : row.module,
    title: row.title,
    subtitle: row.subtitle || '',
    icon: row.icon || '',
    actionText: row.action_text || '',
    link: row.link || '',
    badge: row.badge || '',
    highlight: Number(row.highlight) === 1,
    sort: Number(row.sort_order || 0),
    status: Number(row.status),
    createdAt: row.created_at
  };
}

const CYR_GROUP_FIELDS = 'id, module, title, subtitle, icon, icon_style, layout, more_text, sort_order, status, created_at';
const CYR_ENTRY_FIELDS = 'id, group_id, title, subtitle, icon, action_text, link, badge, highlight, sort_order, status, created_at';

/* ===================== 前台读取 ===================== */

/** 某模块下所有启用的分组，分组内挂载启用条目（侧边栏用） */
async function cyrListPublicGroups(module) {
  const groups = await cyrQuery(
    'SELECT ' + CYR_GROUP_FIELDS + ' FROM cyr_entry_group ' +
    'WHERE module = ? AND status = 1 ORDER BY sort_order ASC, id ASC',
    [module]
  );
  if (!groups.length) return [];

  const ids = groups.map(function (row) { return row.id; });
  const entries = await cyrQuery(
    'SELECT ' + CYR_ENTRY_FIELDS + ' FROM cyr_entry ' +
    'WHERE status = 1 AND group_id IN (?) ORDER BY group_id ASC, sort_order ASC, id ASC',
    [ids]
  );

  const map = {};
  const list = groups.map(function (row) {
    const group = cyrMapGroup(row);
    map[group.id] = group;
    return group;
  });

  entries.forEach(function (row) {
    const entry = cyrMapEntry(row);
    if (map[entry.groupId]) map[entry.groupId].entries.push(entry);
  });

  return list;
}

/** 某模块下所有启用条目（平铺，个人中心用） */
async function cyrListPublicEntries(module) {
  const rows = await cyrQuery(
    'SELECT e.' + CYR_ENTRY_FIELDS.split(', ').join(', e.') + ', g.title AS group_title ' +
    'FROM cyr_entry e INNER JOIN cyr_entry_group g ON g.id = e.group_id ' +
    'WHERE e.status = 1 AND g.status = 1 AND g.module = ? ' +
    'ORDER BY g.sort_order ASC, e.sort_order ASC, e.id ASC',
    [module]
  );
  return rows.map(cyrMapEntry);
}

/* ===================== 后台：分组 ===================== */

async function cyrFindGroupPage(options) {
  const page = Math.max(1, parseInt(options.page, 10) || 1);
  const size = Math.min(60, Math.max(1, parseInt(options.size, 10) || 10));
  const offset = (page - 1) * size;
  const params = [];
  const conditions = [];

  if (options.module && CYR_MODULES.indexOf(options.module) !== -1) {
    conditions.push('g.module = ?');
    params.push(options.module);
  }
  if (options.kw) {
    conditions.push('g.title LIKE ?');
    params.push('%' + options.kw + '%');
  }

  const whereSql = conditions.length ? ' WHERE ' + conditions.join(' AND ') : '';
  const totalRow = await cyrQuery(
    'SELECT COUNT(*) AS total FROM cyr_entry_group g' + whereSql,
    params
  );
  const rows = await cyrQuery(
    'SELECT g.' + CYR_GROUP_FIELDS.split(', ').join(', g.') + ', ' +
    '(SELECT COUNT(*) FROM cyr_entry e WHERE e.group_id = g.id) AS entry_count ' +
    'FROM cyr_entry_group g' + whereSql +
    ' ORDER BY g.module ASC, g.sort_order ASC, g.id ASC LIMIT ? OFFSET ?',
    params.concat([size, offset])
  );

  return {
    total: Number(totalRow[0].total || 0),
    page: page,
    size: size,
    list: rows.map(function (row) {
      const group = cyrMapGroup(row);
      group.entryCount = Number(row.entry_count || 0);
      return group;
    })
  };
}

async function cyrFindGroupById(id) {
  const rows = await cyrQuery('SELECT ' + CYR_GROUP_FIELDS + ' FROM cyr_entry_group WHERE id = ?', [id]);
  return rows[0] ? cyrMapGroup(rows[0]) : null;
}

async function cyrCreateGroup(data) {
  const rows = await cyrQuery(
    'INSERT INTO cyr_entry_group (module, title, subtitle, icon, icon_style, layout, more_text, sort_order, status) ' +
    'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [data.module, data.title, data.subtitle, data.icon, data.iconStyle, data.layout,
      data.moreText, data.sort, data.status]
  );
  return rows.insertId;
}

async function cyrUpdateGroup(id, data) {
  const rows = await cyrQuery(
    'UPDATE cyr_entry_group SET module = ?, title = ?, subtitle = ?, icon = ?, icon_style = ?, ' +
    'layout = ?, more_text = ?, sort_order = ?, status = ? WHERE id = ?',
    [data.module, data.title, data.subtitle, data.icon, data.iconStyle, data.layout,
      data.moreText, data.sort, data.status, id]
  );
  return rows.affectedRows;
}

async function cyrRemoveGroup(id) {
  const rows = await cyrQuery('DELETE FROM cyr_entry_group WHERE id = ?', [id]);
  return rows.affectedRows;
}

/** 同模块下的下一个排序值（新增时默认排在最后） */
async function cyrNextGroupSort(module) {
  const rows = await cyrQuery(
    'SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM cyr_entry_group WHERE module = ?',
    [module]
  );
  return Number(rows[0].next || 1);
}

/* ===================== 后台：条目 ===================== */

async function cyrFindEntryPage(options) {
  const page = Math.max(1, parseInt(options.page, 10) || 1);
  const size = Math.min(100, Math.max(1, parseInt(options.size, 10) || 10));
  const offset = (page - 1) * size;
  const params = [];
  const conditions = [];

  if (options.groupId) {
    conditions.push('e.group_id = ?');
    params.push(options.groupId);
  }
  if (options.module && CYR_MODULES.indexOf(options.module) !== -1) {
    conditions.push('g.module = ?');
    params.push(options.module);
  }
  if (options.kw) {
    conditions.push('e.title LIKE ?');
    params.push('%' + options.kw + '%');
  }

  const whereSql = conditions.length ? ' WHERE ' + conditions.join(' AND ') : '';
  const totalRow = await cyrQuery(
    'SELECT COUNT(*) AS total FROM cyr_entry e INNER JOIN cyr_entry_group g ON g.id = e.group_id' + whereSql,
    params
  );
  const rows = await cyrQuery(
    'SELECT e.' + CYR_ENTRY_FIELDS.split(', ').join(', e.') + ', g.title AS group_title, g.module ' +
    'FROM cyr_entry e INNER JOIN cyr_entry_group g ON g.id = e.group_id' + whereSql +
    ' ORDER BY g.module ASC, g.sort_order ASC, e.sort_order ASC, e.id ASC LIMIT ? OFFSET ?',
    params.concat([size, offset])
  );

  return {
    total: Number(totalRow[0].total || 0),
    page: page,
    size: size,
    list: rows.map(cyrMapEntry)
  };
}

async function cyrFindEntryById(id) {
  const rows = await cyrQuery(
    'SELECT e.' + CYR_ENTRY_FIELDS.split(', ').join(', e.') + ', g.title AS group_title, g.module ' +
    'FROM cyr_entry e INNER JOIN cyr_entry_group g ON g.id = e.group_id WHERE e.id = ?',
    [id]
  );
  return rows[0] ? cyrMapEntry(rows[0]) : null;
}

async function cyrCreateEntry(data) {
  const rows = await cyrQuery(
    'INSERT INTO cyr_entry (group_id, title, subtitle, icon, action_text, link, badge, highlight, sort_order, status) ' +
    'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
    [data.groupId, data.title, data.subtitle, data.icon, data.actionText, data.link,
      data.badge, data.highlight, data.sort, data.status]
  );
  return rows.insertId;
}

async function cyrUpdateEntry(id, data) {
  const rows = await cyrQuery(
    'UPDATE cyr_entry SET group_id = ?, title = ?, subtitle = ?, icon = ?, action_text = ?, link = ?, ' +
    'badge = ?, highlight = ?, sort_order = ?, status = ? WHERE id = ?',
    [data.groupId, data.title, data.subtitle, data.icon, data.actionText, data.link,
      data.badge, data.highlight, data.sort, data.status, id]
  );
  return rows.affectedRows;
}

async function cyrRemoveEntry(id) {
  const rows = await cyrQuery('DELETE FROM cyr_entry WHERE id = ?', [id]);
  return rows.affectedRows;
}

/** 同分组下的下一个排序值 */
async function cyrNextEntrySort(groupId) {
  const rows = await cyrQuery(
    'SELECT COALESCE(MAX(sort_order), 0) + 1 AS next FROM cyr_entry WHERE group_id = ?',
    [groupId]
  );
  return Number(rows[0].next || 1);
}

module.exports = {
  CYR_MODULES,
  CYR_LAYOUTS,
  CYR_ICON_STYLES,
  cyrListPublicGroups,
  cyrListPublicEntries,
  cyrFindGroupPage,
  cyrFindGroupById,
  cyrCreateGroup,
  cyrUpdateGroup,
  cyrRemoveGroup,
  cyrNextGroupSort,
  cyrFindEntryPage,
  cyrFindEntryById,
  cyrCreateEntry,
  cyrUpdateEntry,
  cyrRemoveEntry,
  cyrNextEntrySort
};
