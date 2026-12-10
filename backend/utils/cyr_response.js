/**
 * 姓名：陈禹燃 | 学号：24001010325 |
 * 时间：2026-12-10 | 大模型：DeepSeek-V4.1-Flash
 * 功能：统一 JSON 响应格式 { code, msg, data }，code = 0 表示成功
 */
'use strict';

/** 成功响应 */
function cyrOk(res, data, msg) {
  return res.json({ code: 0, msg: msg || 'ok', data: data === undefined ? {} : data });
}

/** 失败响应，httpStatus 默认 200，鉴权失败使用 401/403 */
function cyrFail(res, code, msg, httpStatus) {
  const status = httpStatus || 200;
  return res.status(status).json({ code: code || 1, msg: msg || '请求失败', data: null });
}

/** 业务异常：controller 抛出后由全局错误中间件转换成统一格式 */
class cyrBizError extends Error {
  constructor(message, code, httpStatus) {
    super(message);
    this.code = code || 1;
    this.httpStatus = httpStatus || 200;
  }
}

/** 把 async 控制器包装成 Express 可识别的形式 */
function cyrWrap(handler) {
  return function (req, res, next) {
    Promise.resolve(handler(req, res, next)).catch(next);
  };
}

module.exports = { cyrOk, cyrFail, cyrBizError, cyrWrap };
