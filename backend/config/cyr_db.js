/**
 * 姓名：陈禹燃 | 学号：24001010325 |
 * 时间：2026-12-10 | 大模型：DeepSeek-V4.1-Flash
 * 功能：MySQL 连接池（读取 backend/.env 中的 DB_USER / DB_PASSWORD / DB_HOST / DB_NAME）
 */
'use strict';

const mysql = require('mysql2/promise');

const cyrPool = mysql.createPool({
  host: process.env.DB_HOST || '127.0.0.1',
  user: process.env.DB_USER,
  password: process.env.DB_PASSWORD,
  database: process.env.DB_NAME,
  waitForConnections: true,
  connectionLimit: 10,
  queueLimit: 0,
  charset: 'utf8mb4',
  dateStrings: true,
  /* MySQL 8/9 默认 caching_sha2_password，本机明文连接需允许获取 RSA 公钥，否则首次认证会失败 */
  allowPublicKeyRetrieval: true
});

/** 执行查询，统一走连接池 */
async function cyrQuery(sql, params) {
  const [rows] = await cyrPool.query(sql, params || []);
  return rows;
}

module.exports = { cyrPool, cyrQuery };
