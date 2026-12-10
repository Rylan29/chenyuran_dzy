/**
 * 姓名：陈禹燃 | 学号：24001010325 |
 * 时间：2026-12-10 | 大模型：DeepSeek-V4.1-Flash
 * 功能：登录 token 的签发与校验（payload + HMAC-SHA256 签名，7 天有效）
 */
'use strict';

const crypto = require('crypto');

const cyrSecret = process.env.CYR_TOKEN_SECRET || 'cyr_tencent_default_secret';
const cyrMaxAge = 7 * 24 * 60 * 60 * 1000;

function cyrBase64Url(text) {
  return Buffer.from(text, 'utf8').toString('base64')
    .replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/g, '');
}

function cyrFromBase64Url(text) {
  const padded = String(text).replace(/-/g, '+').replace(/_/g, '/');
  return Buffer.from(padded, 'base64').toString('utf8');
}

function cyrSign(body) {
  return crypto.createHmac('sha256', cyrSecret).update(body).digest('hex');
}

/** 签发 token：{ uid, role, exp } */
function cyrCreateToken(user) {
  const payload = {
    uid: user.id,
    role: user.role,
    exp: Date.now() + cyrMaxAge
  };
  const body = cyrBase64Url(JSON.stringify(payload));
  return body + '.' + cyrSign(body);
}

/** 校验 token，返回 payload；非法或过期返回 null */
function cyrReadToken(token) {
  if (!token || typeof token !== 'string') return null;
  const parts = token.split('.');
  if (parts.length !== 2) return null;

  const body = parts[0];
  const signature = parts[1];
  const expect = cyrSign(body);
  if (signature.length !== expect.length) return null;
  if (!crypto.timingSafeEqual(Buffer.from(signature), Buffer.from(expect))) return null;

  let payload;
  try {
    payload = JSON.parse(cyrFromBase64Url(body));
  } catch (err) {
    return null;
  }
  if (!payload || !payload.uid) return null;
  if (!payload.exp || payload.exp < Date.now()) return null;
  return payload;
}

module.exports = { cyrCreateToken, cyrReadToken };
