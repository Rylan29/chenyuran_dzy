/**
 * 姓名：陈禹燃 | 学号：24001010325 |
 * 时间：2026-12-10 | 大模型：DeepSeek-V4.1-Flash
 * 功能：LLM 能力接口 —— 问AI 观影助手
 *       1) 配置了 LLM_API_KEY 时，代理 OpenAI Chat Completions 协议的大模型；
 *       2) 未配置密钥时，使用数据库中的影视知识做本地降级回答，保证功能可演示。
 *       支持普通响应 POST /api/ai/chat 与 SSE 流式响应 POST /api/ai/chat/stream
 */
'use strict';

const cyrVideoModel = require('../models/cyr_video_model');
const { cyrOk, cyrFail } = require('../utils/cyr_response');

const cyrSystemPrompt = '你是腾讯视频 App 的「问AI」观影助手。请用简体中文、口语化地回答，' +
  '推荐影视时给出片名、类型、评分与一句话看点，回答控制在 180 字以内。';

/** 只保留 role / content，并限制上下文轮数 */
function cyrNormalizeMessages(messages) {
  if (!Array.isArray(messages)) return [];
  return messages
    .filter(function (item) {
      return item && (item.role === 'user' || item.role === 'assistant') && item.content;
    })
    .slice(-10)
    .map(function (item) {
      return { role: item.role, content: String(item.content).slice(0, 2000) };
    });
}

/** 是否已配置真实大模型 */
function cyrHasModel() {
  return !!(process.env.LLM_API_KEY && process.env.LLM_BASE_URL);
}

/* ===================== 本地降级回答 ===================== */

/** 用片子名、类型、简介拼出推荐文案 */
function cyrFormatVideo(video) {
  const score = Number(video.score || 0).toFixed(1);
  const desc = String(video.desc || '').slice(0, 46);
  return '· **' + video.title + '**（' + video.type + '，' + score + ' 分）' + desc + '…';
}

/** 基于数据库影视数据生成回答 */
async function cyrBuildLocalReply(messages) {
  const lastUser = messages.slice().reverse().filter(function (m) { return m.role === 'user'; })[0];
  const question = lastUser ? String(lastUser.content) : '';
  const page = await cyrVideoModel.cyrFindPage({ page: 1, size: 60 });
  const all = page.list || [];

  /* 1. 问到具体片名 */
  const hit = all.filter(function (video) {
    return question.indexOf(video.title) !== -1;
  })[0];
  if (hit) {
    return '《' + hit.title + '》是' + (hit.year || '近年') + '的' + hit.type + '，评分 ' +
      Number(hit.score || 0).toFixed(1) + ' 分，' + (hit.episodes || '') + '。\n\n' +
      String(hit.desc || '').slice(0, 120) + '\n\n主演：' + (hit.cast || []).join('、') +
      '。\n\n想看的话，可以在详情页点「追剧」，我会帮你同步到个人中心。';
  }

  /* 2. 按类型找片 */
  const types = ['电视剧', '电影', '综艺', '动漫', '少儿', '纪录片'];
  const askedType = types.filter(function (type) { return question.indexOf(type) !== -1; })[0];
  if (askedType) {
    const list = all.filter(function (video) { return video.type === askedType; })
      .sort(function (a, b) { return b.score - a.score; }).slice(0, 3);
    if (list.length) {
      return '给你挑了 ' + list.length + ' 部高分' + askedType + '：\n\n' +
        list.map(cyrFormatVideo).join('\n\n') + '\n\n需要我按演员或题材再筛一轮吗？';
    }
  }

  /* 3. 默认：高分推荐 */
  const top = all.slice().sort(function (a, b) { return b.score - a.score; }).slice(0, 3);
  return '根据站内评分，这几部最值得先看：\n\n' + top.map(cyrFormatVideo).join('\n\n') +
    '\n\n你可以直接说片名、类型或演员，我再帮你细挑。';
}

/* ===================== 真实大模型调用 ===================== */

/** 非流式调用，返回完整文本 */
async function cyrRequestModel(messages, signal) {
  const url = process.env.LLM_BASE_URL.replace(/\/+$/, '') + '/chat/completions';
  const response = await fetch(url, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      Authorization: 'Bearer ' + process.env.LLM_API_KEY
    },
    body: JSON.stringify({
      model: process.env.LLM_MODEL || 'qwen-plus',
      messages: [{ role: 'system', content: cyrSystemPrompt }].concat(messages),
      temperature: 0.7,
      stream: false
    }),
    signal: signal
  });

  const text = await response.text();
  let json = null;
  try { json = JSON.parse(text); } catch (err) { json = null; }

  if (!response.ok || !json) {
    throw new Error('大模型服务返回异常：' + (json && json.message ? json.message : response.status));
  }
  const content = json.choices && json.choices[0] && json.choices[0].message
    ? json.choices[0].message.content
    : '';
  if (!content) throw new Error('大模型没有返回内容');
  return String(content);
}

/** POST /api/ai/chat  body: { messages: [{role, content}] } */
async function cyrChat(req, res) {
  const messages = cyrNormalizeMessages(req.body.messages);
  if (!messages.length) return cyrFail(res, 400, '请先输入问题');

  console.log('[问AI] 收到 %s 轮对话，模式=%s', messages.length, cyrHasModel() ? '真实模型' : '本地降级');

  if (cyrHasModel()) {
    const reply = await cyrRequestModel(messages);
    return cyrOk(res, { reply: reply, mode: 'model' });
  }

  const reply = await cyrBuildLocalReply(messages);
  return cyrOk(res, { reply: reply, mode: 'local' });
}

/** POST /api/ai/chat/stream —— SSE：data: {"delta":"..."} */
async function cyrChatStream(req, res) {
  const messages = cyrNormalizeMessages(req.body.messages);
  if (!messages.length) {
    res.status(400).json({ code: 400, msg: '请先输入问题', data: null });
    return;
  }

  res.setHeader('Content-Type', 'text/event-stream; charset=utf-8');
  res.setHeader('Cache-Control', 'no-cache');
  res.setHeader('Connection', 'keep-alive');
  res.setHeader('X-Accel-Buffering', 'no');

  function cyrSendDelta(delta) {
    if (res.writableEnded) return;
    res.write('data: ' + JSON.stringify({ delta: delta }) + '\n\n');
  }

  function cyrSendEnd() {
    if (res.writableEnded) return;
    res.write('data: ' + JSON.stringify({ done: true }) + '\n\n');
    res.end();
  }

  /* 客户端断开：只能监听响应流关闭，请求流在 body 读完后就会触发 close，会把正常请求误判为已断开 */
  let closed = false;
  res.on('close', function () {
    if (!res.writableEnded) closed = true;
  });

  try {
    if (cyrHasModel()) {
      const url = process.env.LLM_BASE_URL.replace(/\/+$/, '') + '/chat/completions';
      const response = await fetch(url, {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          Authorization: 'Bearer ' + process.env.LLM_API_KEY
        },
        body: JSON.stringify({
          model: process.env.LLM_MODEL || 'qwen-plus',
          messages: [{ role: 'system', content: cyrSystemPrompt }].concat(messages),
          temperature: 0.7,
          stream: true
        })
      });

      if (!response.ok || !response.body) throw new Error('大模型流式接口不可用');

      const reader = response.body.getReader();
      const decoder = new TextDecoder('utf-8');
      let buffer = '';

      while (!closed) {
        const chunk = await reader.read();
        if (chunk.done) break;
        buffer += decoder.decode(chunk.value, { stream: true });

        let index;
        while ((index = buffer.indexOf('\n')) > -1) {
          const line = buffer.slice(0, index).trim();
          buffer = buffer.slice(index + 1);
          if (line.indexOf('data:') !== 0) continue;
          const payload = line.slice(5).trim();
          if (!payload || payload === '[DONE]') continue;

          let json = null;
          try { json = JSON.parse(payload); } catch (err) { continue; }
          const delta = json.choices && json.choices[0] && json.choices[0].delta
            ? json.choices[0].delta.content
            : '';
          if (delta) cyrSendDelta(delta);
        }
      }
      cyrSendEnd();
      return;
    }

    /* 本地降级：把答案分片推送，模拟流式效果 */
    const reply = await cyrBuildLocalReply(messages);
    const step = 4;
    for (let i = 0; i < reply.length && !closed; i += step) {
      cyrSendDelta(reply.slice(i, i + step));
      await new Promise(function (resolve) { setTimeout(resolve, 18); });
    }
    cyrSendEnd();
  } catch (err) {
    console.error('[问AI] 流式请求失败', err.message);
    if (!res.writableEnded) {
      res.write('data: ' + JSON.stringify({ code: 500, msg: '模型服务异常：' + err.message }) + '\n\n');
      res.end();
    }
  }
}

module.exports = { cyrChat, cyrChatStream };
