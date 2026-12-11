/**
 * 姓名：陈禹燃 | 学号：24001010325 |
 * 时间：2026-12-10 | 大模型：DeepSeek-V4.1-Flash
 * 功能：页面入口接口 —— 前台侧边栏 / 个人中心读取启用数据，后台提供分组与条目的增删改查
 *       数据全部来自 cyr_entry_group / cyr_entry，改库或改后台即可上线，无需改前端代码
 */
'use strict';

const cyrEntryModel = require('../models/cyr_entry_model');
const { cyrOk, cyrFail } = require('../utils/cyr_response');

/** 统一去空格截断 */
function cyrText(value, max) {
  const text = String(value === undefined || value === null ? '' : value).trim();
  return max ? text.slice(0, max) : text;
}

/** 校验分组表单 */
function cyrReadGroupForm(body) {
  const module = cyrText(body.module, 20) || 'sidebar';
  if (cyrEntryModel.CYR_MODULES.indexOf(module) === -1) return { error: '模块只能是 sidebar / profile_action / profile_menu' };

  const title = cyrText(body.title, 30);
  if (!title) return { error: '请填写分组标题' };

  const layout = cyrText(body.layout, 20) || 'grid';
  if (cyrEntryModel.CYR_LAYOUTS.indexOf(layout) === -1) return { error: '布局只能是 coins / collapse / grid / actions / menu' };

  const iconStyle = cyrText(body.iconStyle, 10) || 'none';
  if (cyrEntryModel.CYR_ICON_STYLES.indexOf(iconStyle) === -1) return { error: '图标底色只能是 none / gold / orange / gray' };

  return {
    data: {
      module: module,
      title: title,
      subtitle: cyrText(body.subtitle, 60),
      icon: cyrText(body.icon, 20),
      iconStyle: iconStyle,
      layout: layout,
      moreText: cyrText(body.moreText !== undefined ? body.moreText : body.more_text, 20),
      sort: parseInt(body.sort, 10) || 0,
      status: Number(body.status) === 0 ? 0 : 1
    }
  };
}

/** 校验条目表单 */
function cyrReadEntryForm(body) {
  const groupId = parseInt(body.groupId !== undefined ? body.groupId : body.group_id, 10);
  if (!groupId) return { error: '请选择所属分组' };

  const title = cyrText(body.title, 40);
  if (!title) return { error: '请填写条目名称' };

  return {
    groupId: groupId,
    data: {
      groupId: groupId,
      title: title,
      subtitle: cyrText(body.subtitle, 80),
      icon: cyrText(body.icon, 20),
      actionText: cyrText(body.actionText !== undefined ? body.actionText : body.action_text, 20),
      link: cyrText(body.link, 200),
      badge: cyrText(body.badge, 12),
      highlight: Number(body.highlight) === 1 || body.highlight === true ? 1 : 0,
      sort: parseInt(body.sort, 10) || 0,
      status: Number(body.status) === 0 ? 0 : 1
    }
  };
}

/* ===================== 前台 ===================== */

/** GET /api/sidebar —— 侧边栏分组（含条目） */
async function cyrSidebar(req, res) {
  const list = await cyrEntryModel.cyrListPublicGroups('sidebar');
  console.log('[接口] 侧边栏入口 %s 组', list.length);
  return cyrOk(res, { module: 'sidebar', list: list });
}

/** GET /api/entries?module=profile_action|profile_menu —— 个人中心条目 */
async function cyrEntries(req, res) {
  const module = cyrText(req.query.module, 20) || 'profile_menu';
  if (cyrEntryModel.CYR_MODULES.indexOf(module) === -1) {
    return cyrFail(res, 400, 'module 只能是 sidebar / profile_action / profile_menu');
  }

  const list = await cyrEntryModel.cyrListPublicEntries(module);
  console.log('[接口] 入口条目 module=%s 共 %s 条', module, list.length);
  return cyrOk(res, { module: module, list: list });
}

/* ===================== 后台：分组 ===================== */

/** GET /api/admin/entry-groups?module=&page=&size=&kw= */
async function cyrAdminGroupList(req, res) {
  const data = await cyrEntryModel.cyrFindGroupPage({
    page: req.query.page,
    size: req.query.size,
    module: req.query.module,
    kw: req.query.kw
  });
  console.log('[后台] 入口分组列表 共 %s 组', data.total);
  return cyrOk(res, data);
}

/** POST /api/admin/entry-groups */
async function cyrAdminGroupCreate(req, res) {
  const form = cyrReadGroupForm(req.body);
  if (form.error) return cyrFail(res, 400, form.error);

  if (!form.data.sort) form.data.sort = await cyrEntryModel.cyrNextGroupSort(form.data.module);

  const id = await cyrEntryModel.cyrCreateGroup(form.data);
  console.log('[后台] 新增入口分组 id=%s title=%s by=%s', id, form.data.title, req.cyrUser.id);
  return cyrOk(res, { id: id }, '分组新增成功');
}

/** PUT /api/admin/entry-groups/:id */
async function cyrAdminGroupUpdate(req, res) {
  const id = parseInt(req.params.id, 10);
  if (!id) return cyrFail(res, 400, '缺少合法的分组 id');

  const exists = await cyrEntryModel.cyrFindGroupById(id);
  if (!exists) return cyrFail(res, 404, '分组不存在');

  const form = cyrReadGroupForm(req.body);
  if (form.error) return cyrFail(res, 400, form.error);

  if (!form.data.sort) form.data.sort = exists.sort;

  await cyrEntryModel.cyrUpdateGroup(id, form.data);
  console.log('[后台] 修改入口分组 id=%s title=%s by=%s', id, form.data.title, req.cyrUser.id);
  return cyrOk(res, { id: id }, '分组修改成功');
}

/** DELETE /api/admin/entry-groups/:id */
async function cyrAdminGroupRemove(req, res) {
  const id = parseInt(req.params.id, 10);
  if (!id) return cyrFail(res, 400, '缺少合法的分组 id');

  const affected = await cyrEntryModel.cyrRemoveGroup(id);
  if (!affected) return cyrFail(res, 404, '分组不存在');

  console.log('[后台] 删除入口分组 id=%s by=%s', id, req.cyrUser.id);
  return cyrOk(res, { id: id }, '分组已删除（组内条目一并删除）');
}

/* ===================== 后台：条目 ===================== */

/** GET /api/admin/entries?group_id=&module=&page=&size=&kw= */
async function cyrAdminEntryList(req, res) {
  const data = await cyrEntryModel.cyrFindEntryPage({
    page: req.query.page,
    size: req.query.size,
    groupId: parseInt(req.query.group_id || req.query.groupId, 10) || 0,
    module: req.query.module,
    kw: req.query.kw
  });
  console.log('[后台] 入口条目列表 共 %s 条', data.total);
  return cyrOk(res, data);
}

/** POST /api/admin/entries */
async function cyrAdminEntryCreate(req, res) {
  const form = cyrReadEntryForm(req.body);
  if (form.error) return cyrFail(res, 400, form.error);

  const group = await cyrEntryModel.cyrFindGroupById(form.groupId);
  if (!group) return cyrFail(res, 404, '所属分组不存在');

  if (!form.data.sort) form.data.sort = await cyrEntryModel.cyrNextEntrySort(form.groupId);

  const id = await cyrEntryModel.cyrCreateEntry(form.data);
  console.log('[后台] 新增入口条目 id=%s title=%s by=%s', id, form.data.title, req.cyrUser.id);
  return cyrOk(res, { id: id }, '条目新增成功');
}

/** PUT /api/admin/entries/:id */
async function cyrAdminEntryUpdate(req, res) {
  const id = parseInt(req.params.id, 10);
  if (!id) return cyrFail(res, 400, '缺少合法的条目 id');

  const exists = await cyrEntryModel.cyrFindEntryById(id);
  if (!exists) return cyrFail(res, 404, '条目不存在');

  const form = cyrReadEntryForm(req.body);
  if (form.error) return cyrFail(res, 400, form.error);

  const group = await cyrEntryModel.cyrFindGroupById(form.groupId);
  if (!group) return cyrFail(res, 404, '所属分组不存在');

  if (!form.data.sort) form.data.sort = exists.sort;

  await cyrEntryModel.cyrUpdateEntry(id, form.data);
  console.log('[后台] 修改入口条目 id=%s title=%s by=%s', id, form.data.title, req.cyrUser.id);
  return cyrOk(res, { id: id }, '条目修改成功');
}

/** DELETE /api/admin/entries/:id */
async function cyrAdminEntryRemove(req, res) {
  const id = parseInt(req.params.id, 10);
  if (!id) return cyrFail(res, 400, '缺少合法的条目 id');

  const affected = await cyrEntryModel.cyrRemoveEntry(id);
  if (!affected) return cyrFail(res, 404, '条目不存在');

  console.log('[后台] 删除入口条目 id=%s by=%s', id, req.cyrUser.id);
  return cyrOk(res, { id: id }, '条目已删除');
}

module.exports = {
  cyrSidebar,
  cyrEntries,
  cyrAdminGroupList,
  cyrAdminGroupCreate,
  cyrAdminGroupUpdate,
  cyrAdminGroupRemove,
  cyrAdminEntryList,
  cyrAdminEntryCreate,
  cyrAdminEntryUpdate,
  cyrAdminEntryRemove
};
