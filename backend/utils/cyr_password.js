/**
 * 姓名：陈禹燃 | 学号：24001010325 |
 * 时间：2026-12-10 | 大模型：DeepSeek-V4.1-Flash
 * 功能：密码加盐哈希（scrypt）与校验，数据库不保存明文密码
 */
'use strict';

const crypto = require('crypto');

const cyrKeyLen = 64;

/** 生成 16 字节随机盐（十六进制） */
function cyrMakeSalt() {
  return crypto.randomBytes(16).toString('hex');
}

/** scrypt 派生 64 字节哈希（十六进制） */
function cyrHashPassword(password, salt) {
  return crypto.scryptSync(String(password), salt, cyrKeyLen).toString('hex');
}

/** 定时安全比较，避免时序攻击 */
function cyrVerifyPassword(password, salt, hash) {
  if (!password || !salt || !hash) return false;
  const input = Buffer.from(cyrHashPassword(password, salt), 'hex');
  let saved;
  try {
    saved = Buffer.from(String(hash), 'hex');
  } catch (err) {
    return false;
  }
  if (input.length !== saved.length) return false;
  return crypto.timingSafeEqual(input, saved);
}

module.exports = { cyrMakeSalt, cyrHashPassword, cyrVerifyPassword };
