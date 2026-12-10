/**
 * 姓名：陈禹燃 | 学号：24001010325 |
 * 时间：2026-12-10 | 大模型：DeepSeek-V4.1-Flash
 * 功能：鉴权中间件 —— 解析 Bearer token、拦截未登录（401）与非管理员（403）
 */
'use strict';

const { cyrReadToken } = require('../utils/cyr_token');
const cyrUserModel = require('../models/cyr_user_model');
const { cyrFail } = require('../utils/cyr_response');

/** 从请求头读取 token */
function cyrPickToken(req) {
  const header = req.headers.authorization || '';
  if (header.indexOf('Bearer ') === 0) return header.slice(7).trim();
  return '';
}

/** 必须登录 */
async function cyrAuthRequired(req, res, next) {
  const payload = cyrReadToken(cyrPickToken(req));
  if (!payload) return cyrFail(res, 401, '未登录或登录已过期', 401);

  try {
    const user = await cyrUserModel.cyrFindById(payload.uid);
    if (!user) return cyrFail(res, 401, '账号不存在或已被删除', 401);
    req.cyrUser = user;
    return next();
  } catch (err) {
    return next(err);
  }
}

/** 可选登录：有合法 token 就挂到 req.cyrUser，没有也放行（用于前台按角色展示内容） */
async function cyrAuthOptional(req, res, next) {
  const payload = cyrReadToken(cyrPickToken(req));
  if (!payload) return next();
  try {
    req.cyrUser = await cyrUserModel.cyrFindById(payload.uid);
  } catch (err) {
    req.cyrUser = null;
  }
  return next();
}

/** 必须是管理员（后台接口统一使用） */
function cyrAdminRequired(req, res, next) {
  cyrAuthRequired(req, res, function (err) {
    if (err) return next(err);
    if (!req.cyrUser || req.cyrUser.role !== 'admin') {
      return cyrFail(res, 403, '该账号没有管理员权限', 403);
    }
    return next();
  });
}

module.exports = { cyrAuthRequired, cyrAuthOptional, cyrAdminRequired, cyrPickToken };
