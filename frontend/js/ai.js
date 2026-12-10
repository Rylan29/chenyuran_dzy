/* ============================================================
   作者：陈禹燃  学号：24001010325
   建立时间：2026-12-07
   使用模型：DeepSeek-V4.1-Flash
   功能名称：腾讯视频复刻·问AI脚本
   功能简介：聊天层交互与原 ai.js 一致：会话持久化、流式 / 非流式请求、
              历史会话抽屉；返回键优先回退，兜底回到腾讯视频首页。
   ============================================================ */
(function () {
    'use strict';

    // 本地打开或通过 8102 静态服务打开时，统一请求 8325 的中间层
    var API_BASE = location.port === '8325' ? '' : 'http://127.0.0.1:8325';
    var API_URL = API_BASE + '/api/ai/chat';
    var STORAGE_KEY = 'cyr_ai_sessions_v1';
    var ACTIVE_KEY = 'cyr_ai_active_v1';

    var $ = function (id) { return document.getElementById(id); };

    var chatBody = $('chatBody');
    var chatInput = $('chatInput');
    var sendBtn = $('sendBtn');
    var historyDrawer = $('historyDrawer');
    var historyList = $('historyList');
    var drawerMask = $('drawerMask');

    var sessions = [];
    var activeId = null;
    var controller = null;
    var sending = false;
    var abortReason = '';

    /* ---------- 数据持久化 ---------- */
    function readStore(key, fallback) {
        try {
            var raw = localStorage.getItem(key);
            return raw ? JSON.parse(raw) : fallback;
        } catch (err) {
            return fallback;
        }
    }

    function writeStore(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch (err) {
            console.warn('[问AI] 本地存储写入失败', err);
        }
    }

    function uid() {
        return Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 7);
    }

    function loadSessions() {
        var stored = readStore(STORAGE_KEY, []);
        sessions = Array.isArray(stored) ? stored.filter(function (s) {
            return s && typeof s.id === 'string' && Array.isArray(s.messages);
        }) : [];
        activeId = readStore(ACTIVE_KEY, null);
        if (!getActive()) {
            activeId = sessions.length ? sessions[0].id : null;
        }
    }

    function saveSessions() {
        writeStore(STORAGE_KEY, sessions);
        writeStore(ACTIVE_KEY, activeId);
    }

    function getActive() {
        for (var i = 0; i < sessions.length; i += 1) {
            if (sessions[i].id === activeId) return sessions[i];
        }
        return null;
    }

    function createSession() {
        var now = Date.now();
        var session = {
            id: uid(),
            title: '新对话',
            createdAt: now,
            updatedAt: now,
            messages: []
        };
        sessions.unshift(session);
        activeId = session.id;
        saveSessions();
        return session;
    }

    function ensureSession() {
        var session = getActive();
        if (!session) session = createSession();
        return session;
    }

    function titleFrom(text) {
        var clean = text.replace(/\s+/g, ' ').trim();
        return clean.length > 16 ? clean.slice(0, 16) + '…' : clean;
    }

    function formatTime(ts) {
        try {
            return new Date(ts).toLocaleString('zh-CN', {
                month: '2-digit',
                day: '2-digit',
                hour: '2-digit',
                minute: '2-digit'
            });
        } catch (err) {
            return '';
        }
    }

    /* ---------- Markdown-lite ---------- */
    function escapeHtml(text) {
        return String(text).replace(/[&<>"']/g, function (ch) {
            return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[ch];
        });
    }

    function inlineFormat(text) {
        return text
            .replace(/`([^`]+)`/g, '<code>$1</code>')
            .replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>')
            .replace(/__([^_]+)__/g, '<strong>$1</strong>');
    }

    function formatLines(text) {
        return text.split('\n').map(function (line) {
            var match = line.match(/^\s*#{1,4}\s+(.*)$/);
            if (match) return '<p class="md-h">' + inlineFormat(match[1]) + '</p>';

            match = line.match(/^\s*[-*+]\s+(.*)$/);
            if (match) return '<p class="md-li">• ' + inlineFormat(match[1]) + '</p>';

            match = line.match(/^\s*(\d+)[.、)]\s+(.*)$/);
            if (match) return '<p class="md-li">' + match[1] + '. ' + inlineFormat(match[2]) + '</p>';

            if (!line.trim()) return '<span class="md-gap"></span>';

            return '<p>' + inlineFormat(line) + '</p>';
        }).join('');
    }

    function renderMarkdown(text) {
        var escaped = escapeHtml(text || '');
        var parts = escaped.split('```');
        var html = '';

        parts.forEach(function (part, index) {
            if (index % 2 === 1) {
                var raw = part.replace(/^\n/, '').replace(/\n$/, '');
                var newline = raw.indexOf('\n');
                var code = raw;
                if (newline > -1) {
                    var lang = raw.slice(0, newline).trim();
                    code = /^[\w+#.-]*$/.test(lang) ? raw.slice(newline + 1) : raw;
                }
                html += '<pre class="code-block"><code>' + code + '</code></pre>';
            } else {
                html += formatLines(part);
            }
        });

        return html;
    }

    /* ---------- 渲染聊天 ---------- */
    function scrollToBottom() {
        chatBody.scrollTop = chatBody.scrollHeight;
    }

    function updateScrollButton() {
        var btn = $('scrollBottom');
        if (!btn) return;
        btn.hidden = isNearBottom();
    }

    function renderWelcome() {
        var wrap = document.createElement('div');
        wrap.className = 'welcome';

        var logo = document.createElement('div');
        logo.className = 'welcome-logo';
        logo.setAttribute('aria-hidden', 'true');
        logo.innerHTML = '<i></i><i></i>';

        var title = document.createElement('h2');
        title.textContent = '有什么想看的？';

        var desc = document.createElement('p');
        desc.textContent = '问我推荐、找片，或者聊聊正在追的剧';

        var list = document.createElement('div');
        list.className = 'quick-list';

        [
            '推荐一部适合周末看的国产剧',
            '最近有什么热度很高的综艺？',
            '《美人余》讲了一个什么故事？',
            '想找一部适合全家一起看的动画'
        ].forEach(function (question) {
            var chip = document.createElement('button');
            chip.type = 'button';
            chip.className = 'quick-chip';
            chip.textContent = question;
            chip.addEventListener('click', function () {
                sendMessage(question);
            });
            list.appendChild(chip);
        });

        wrap.appendChild(logo);
        wrap.appendChild(title);
        wrap.appendChild(desc);
        wrap.appendChild(list);
        chatBody.appendChild(wrap);
    }

    function formatClock(ts) {
        if (!ts) return '';
        try {
            return new Date(ts).toLocaleTimeString('zh-CN', {
                hour: '2-digit',
                minute: '2-digit',
                hour12: false
            });
        } catch (err) {
            return '';
        }
    }

    function createMessageEl(message, options) {
        var opts = options || {};
        var role = message.role === 'user' ? 'user' : 'assistant';
        var msg = document.createElement('div');
        msg.className = 'msg ' + role;

        var avatar = document.createElement('span');
        avatar.className = 'msg-avatar' + (role === 'user' ? ' me' : '');
        avatar.textContent = role === 'user' ? '我' : 'AI';
        avatar.setAttribute('aria-hidden', 'true');

        var main = document.createElement('div');
        main.className = 'msg-main';

        var bubble = document.createElement('div');
        bubble.className = 'bubble' + (message.error ? ' error' : '');
        if (role === 'assistant') {
            bubble.innerHTML = renderMarkdown(message.content);
        } else {
            bubble.textContent = message.content;
        }
        main.appendChild(bubble);

        var meta = document.createElement('div');
        meta.className = 'msg-meta';

        var time = document.createElement('span');
        time.className = 'msg-time';
        time.textContent = formatClock(message.time);
        meta.appendChild(time);

        if (role === 'assistant' && message.error && opts.canRetry) {
            var retry = document.createElement('button');
            retry.type = 'button';
            retry.className = 'msg-action retry';
            retry.textContent = '重试';
            retry.addEventListener('click', function () { retryMessage(message); });
            meta.appendChild(retry);
        } else if (role === 'assistant' && opts.canRegenerate) {
            var copy = document.createElement('button');
            copy.type = 'button';
            copy.className = 'msg-action';
            copy.textContent = '复制';
            copy.addEventListener('click', function () { copyText(message.content, copy); });

            var regen = document.createElement('button');
            regen.type = 'button';
            regen.className = 'msg-action';
            regen.textContent = '重新生成';
            regen.addEventListener('click', regenerateMessage);

            meta.appendChild(copy);
            meta.appendChild(regen);
        }

        main.appendChild(meta);
        msg.appendChild(avatar);
        msg.appendChild(main);
        return msg;
    }

    function updateChatHeader() {
        var session = getActive();
        var nameEl = $('chatSessionName');
        if (nameEl) nameEl.textContent = session ? (session.title || '新对话') : '新对话';
    }

    function renderChat() {
        var session = ensureSession();
        chatBody.innerHTML = '';

        if (!session.messages.length) {
            renderWelcome();
        } else {
            var lastAssistant = -1;
            session.messages.forEach(function (message, index) {
                if (message.role === 'assistant' && !message.error) lastAssistant = index;
            });
            var lastIndex = session.messages.length - 1;

            session.messages.forEach(function (message, index) {
                chatBody.appendChild(createMessageEl(message, {
                    canRegenerate: index === lastAssistant && lastAssistant === lastIndex,
                    canRetry: index === lastIndex
                }));
            });
        }

        updateChatHeader();
        stickToBottom = true;
        scrollToBottom();
        updateScrollButton();
    }

    function addMessage(role, content, isError) {
        var session = ensureSession();
        var message = {
            role: role,
            content: content,
            time: Date.now(),
            error: !!isError
        };
        session.messages.push(message);
        if (role === 'user' && session.title === '新对话') {
            session.title = titleFrom(content);
        }
        session.updatedAt = Date.now();
        saveSessions();
        renderChat();
        return message;
    }

    function appendStreaming() {
        var msg = document.createElement('div');
        msg.className = 'msg assistant';
        msg.id = 'typingMsg';

        var avatar = document.createElement('span');
        avatar.className = 'msg-avatar';
        avatar.textContent = 'AI';
        avatar.setAttribute('aria-hidden', 'true');

        var main = document.createElement('div');
        main.className = 'msg-main';

        var bubble = document.createElement('div');
        bubble.className = 'bubble';
        bubble.innerHTML = '<span class="typing" aria-label="AI 正在思考"><i></i><i></i><i></i></span><span class="thinking-time">思考中 0s</span>';

        main.appendChild(bubble);
        msg.appendChild(avatar);
        msg.appendChild(main);
        chatBody.appendChild(msg);
        stickToBottom = true;
        scrollToBottom();
        updateScrollButton();

        return { root: msg, bubble: bubble, typing: true };
    }

    function setStreamText(state, text) {
        if (state.typing) {
            state.typing = false;
            state.bubble.innerHTML = '';
        }
        state.bubble.innerHTML = renderMarkdown(text);
    }

    function removeStreaming(state) {
        if (state && state.root && state.root.parentNode) state.root.remove();
    }

    function copyText(text, btn) {
        var done = function () {
            var old = btn.textContent;
            btn.textContent = '已复制';
            setTimeout(function () { btn.textContent = old; }, 1200);
        };
        if (navigator.clipboard && navigator.clipboard.writeText) {
            navigator.clipboard.writeText(text).then(done).catch(function () {
                fallbackCopy(text);
                done();
            });
        } else {
            fallbackCopy(text);
            done();
        }
    }

    function fallbackCopy(text) {
        var area = document.createElement('textarea');
        area.value = text;
        area.style.position = 'fixed';
        area.style.opacity = '0';
        document.body.appendChild(area);
        area.select();
        try { document.execCommand('copy'); } catch (err) { /* 忽略 */ }
        area.remove();
    }

    function retryMessage(message) {
        if (sending) return;
        var session = getActive();
        if (!session) return;
        var index = session.messages.indexOf(message);
        if (index < 0) return;
        session.messages.splice(index, 1);
        session.updatedAt = Date.now();
        saveSessions();
        renderChat();
        requestReply();
    }

    function regenerateMessage() {
        if (sending) return;
        var session = getActive();
        if (!session || !session.messages.length) return;
        var last = session.messages[session.messages.length - 1];
        if (!last || last.role !== 'assistant' || last.error) return;
        session.messages.pop();
        session.updatedAt = Date.now();
        saveSessions();
        renderChat();
        requestReply();
    }

    /* ---------- 发送消息 ---------- */
    function syncSendState() {
        sendBtn.classList.toggle('stop', sending);
        sendBtn.classList.toggle('is-empty', !sending && !chatInput.value.trim());
        sendBtn.setAttribute('aria-label', sending ? '停止生成' : '发送');
    }

    function autoResize() {
        chatInput.style.height = 'auto';
        chatInput.style.height = Math.min(chatInput.scrollHeight, 112) + 'px';
    }

    var stickToBottom = true;

    function isNearBottom() {
        return chatBody.scrollHeight - chatBody.scrollTop - chatBody.clientHeight < 120;
    }

    function buildPayload(session) {
        return {
            messages: session.messages
                .filter(function (message) {
                    return !message.error && (message.role === 'user' || message.role === 'assistant');
                })
                .map(function (message) {
                    return { role: message.role, content: message.content };
                })
        };
    }

    async function requestNonStream(payload, signal) {
        var response = await fetch(API_URL, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload),
            signal: signal
        });
        var json = await response.json();
        if (json && json.code === 0 && json.data && json.data.reply) {
            return json.data.reply;
        }
        throw new Error((json && json.msg) || '模型服务无响应');
    }

    async function sendMessage(text) {
        var content = String(text || '').trim();
        if (!content || sending) return;

        addMessage('user', content);
        chatInput.value = '';
        autoResize();
        syncSendState();
        await requestReply();
    }

    async function requestReply() {
        if (sending) return;
        var session = ensureSession();
        var payload = buildPayload(session);
        if (!payload.messages.length) return;

        sending = true;
        abortReason = '';
        stickToBottom = true;
        syncSendState();

        console.log('[问AI] 请求参数', payload);

        var stream = appendStreaming();
        var startedAt = Date.now();
        var thinkTimer = setInterval(function () {
            if (!stream.typing) return;
            var seconds = Math.floor((Date.now() - startedAt) / 1000);
            var timerEl = stream.bubble.querySelector('.thinking-time');
            if (timerEl) timerEl.textContent = '思考中 ' + seconds + 's';
        }, 500);

        var full = '';
        var frame = 0;

        function paint() {
            frame = 0;
            if (stream.typing) setStreamText(stream, full);
            else stream.bubble.innerHTML = renderMarkdown(full);
            if (stickToBottom) scrollToBottom();
        }

        function pushDelta(delta) {
            full += delta;
            if (!frame) frame = requestAnimationFrame(paint);
        }

        controller = new AbortController();
        var timeout = setTimeout(function () {
            abortReason = 'timeout';
            controller.abort();
        }, 125000);

        try {
            var response = await fetch(API_BASE + '/api/ai/chat/stream', {
                method: 'POST',
                headers: { 'Content-Type': 'application/json' },
                body: JSON.stringify(payload),
                signal: controller.signal
            });

            if (!response.ok || !response.body) {
                throw new Error('STREAM_UNAVAILABLE');
            }

            var reader = response.body.getReader();
            var decoder = new TextDecoder('utf-8');
            var buffer = '';
            var streamError = '';

            while (true) {
                var chunk = await reader.read();
                if (chunk.done) break;
                buffer += decoder.decode(chunk.value, { stream: true });

                var index;
                while ((index = buffer.indexOf('\n')) > -1) {
                    var line = buffer.slice(0, index).trim();
                    buffer = buffer.slice(index + 1);
                    if (line.indexOf('data:') !== 0) continue;

                    var data = line.slice(5).trim();
                    if (!data) continue;

                    var json;
                    try { json = JSON.parse(data); } catch (err) { continue; }

                    if (json.delta) {
                        pushDelta(json.delta);
                    } else if (json.reply && !full) {
                        full = json.reply;
                        if (frame) { cancelAnimationFrame(frame); frame = 0; }
                        setStreamText(stream, full);
                    } else if (json.code && json.msg) {
                        streamError = json.msg;
                    }
                }
            }

            if (frame) { cancelAnimationFrame(frame); frame = 0; }
            if (streamError) throw new Error(streamError);
            if (!full.trim()) throw new Error('模型没有返回内容');

            console.log('[问AI] 流式响应', full);
            removeStreaming(stream);
            addMessage('assistant', full);
        } catch (err) {
            if (frame) { cancelAnimationFrame(frame); frame = 0; }
            var aborted = err && err.name === 'AbortError';

            if (!full && !aborted && err.message !== '模型没有返回内容') {
                try {
                    var reply = await requestNonStream(payload, controller.signal);
                    removeStreaming(stream);
                    addMessage('assistant', reply);
                    return;
                } catch (fallbackErr) {
                    err = fallbackErr;
                }
            }

            removeStreaming(stream);
            console.warn('[问AI] 请求异常', err && err.message);

            if (aborted) {
                if (full.trim()) addMessage('assistant', full);
                addMessage('assistant', abortReason === 'timeout' ? '⏱ 模型响应超时，请稍后再试。' : '⏹ 已停止生成。', true);
            } else {
                if (full.trim()) addMessage('assistant', full);
                addMessage('assistant', '请求失败：' + ((err && err.message) || '网络异常，请确认后端已启动。'), true);
            }
        } finally {
            clearInterval(thinkTimer);
            clearTimeout(timeout);
            controller = null;
            sending = false;
            syncSendState();
        }
    }

    sendBtn.addEventListener('click', function () {
        if (sending) {
            abortReason = 'user';
            if (controller) controller.abort();
            return;
        }
        sendMessage(chatInput.value);
    });

    chatInput.addEventListener('input', function () {
        autoResize();
        syncSendState();
    });

    chatInput.addEventListener('keydown', function (event) {
        if (event.key !== 'Enter' || event.shiftKey) return;
        if (event.isComposing || event.keyCode === 229) return;
        event.preventDefault();
        if (sending) return;
        sendMessage(chatInput.value);
    });

    /* ---------- 会话管理 ---------- */
    function leaveChat() {
        if (document.referrer && document.referrer.indexOf(location.origin) === 0) {
            window.history.back();
        } else if (window.history.length > 1) {
            window.history.back();
        } else {
            /* 兜底回到腾讯视频首页 */
            location.href = 'index.html';
        }
    }

    function startNewChat() {
        var current = getActive();
        if (current && !current.messages.length) {
            closeHistory();
            renderChat();
            chatInput.focus();
            return;
        }
        createSession();
        closeHistory();
        renderChat();
        chatInput.focus();
    }

    function renderHistory() {
        historyList.innerHTML = '';

        var keyword = (($('historySearch') && $('historySearch').value) || '').trim().toLowerCase();
        var sorted = sessions.slice().sort(function (a, b) {
            if (!!a.pinned !== !!b.pinned) return a.pinned ? -1 : 1;
            return b.updatedAt - a.updatedAt;
        }).filter(function (session) {
            if (!keyword) return true;
            if ((session.title || '').toLowerCase().indexOf(keyword) > -1) return true;
            return session.messages.some(function (message) {
                return String(message.content || '').toLowerCase().indexOf(keyword) > -1;
            });
        });

        if (!sorted.length) {
            var empty = document.createElement('li');
            empty.className = 'history-empty';
            empty.textContent = keyword ? '没有匹配的会话' : '还没有历史对话';
            historyList.appendChild(empty);
            return;
        }

        sorted.forEach(function (session) {
            var item = document.createElement('li');
            item.className = 'history-item' + (session.id === activeId ? ' active' : '');

            var open = document.createElement('button');
            open.type = 'button';
            open.className = 'history-open';

            var title = document.createElement('span');
            title.className = 'h-title';
            title.textContent = session.title || '新对话';
            if (session.pinned) {
                var pinTag = document.createElement('span');
                pinTag.className = 'h-pin-tag';
                pinTag.textContent = '置顶';
                title.appendChild(pinTag);
            }

            var meta = document.createElement('span');
            meta.className = 'h-meta';
            meta.textContent = formatTime(session.updatedAt) + ' · ' + session.messages.length + ' 条消息';

            open.appendChild(title);
            open.appendChild(meta);
            open.addEventListener('click', function () {
                activeId = session.id;
                saveSessions();
                closeHistory();
                renderChat();
            });

            var actions = document.createElement('div');
            actions.className = 'history-actions';

            var pin = document.createElement('button');
            pin.type = 'button';
            pin.textContent = session.pinned ? '取消置顶' : '置顶';
            pin.addEventListener('click', function () {
                session.pinned = !session.pinned;
                saveSessions();
                renderHistory();
            });

            var rename = document.createElement('button');
            rename.type = 'button';
            rename.textContent = '重命名';
            rename.addEventListener('click', function () {
                var next = window.prompt('请输入新的会话名称', session.title || '新对话');
                if (next === null) return;
                var trimmed = next.trim();
                if (!trimmed) return;
                session.title = trimmed.slice(0, 40);
                session.updatedAt = Date.now();
                saveSessions();
                renderHistory();
                if (session.id === activeId) renderChat();
            });

            var remove = document.createElement('button');
            remove.type = 'button';
            remove.className = 'danger';
            remove.textContent = '删除';
            remove.addEventListener('click', function () {
                if (!window.confirm('确定删除「' + (session.title || '新对话') + '」吗？')) return;
                sessions = sessions.filter(function (row) {
                    return row.id !== session.id;
                });
                if (activeId === session.id) {
                    activeId = sessions.length ? sessions[0].id : null;
                }
                saveSessions();
                if (!getActive()) createSession();
                renderHistory();
                renderChat();
            });

            actions.appendChild(pin);
            actions.appendChild(rename);
            actions.appendChild(remove);

            item.appendChild(open);
            item.appendChild(actions);
            historyList.appendChild(item);
        });
    }

    function openHistory() {
        renderHistory();
        historyDrawer.hidden = false;
        drawerMask.hidden = false;
        historyDrawer.classList.add('closing');
        requestAnimationFrame(function () {
            requestAnimationFrame(function () {
                historyDrawer.classList.remove('closing');
            });
        });
    }

    function closeHistory() {
        if (historyDrawer.hidden) return;
        historyDrawer.classList.add('closing');
        drawerMask.hidden = true;
        setTimeout(function () {
            historyDrawer.hidden = true;
        }, 260);
    }

    /* ---------- 事件绑定 ---------- */
    $('closeChat').addEventListener('click', leaveChat);
    $('newChatBtn').addEventListener('click', startNewChat);
    $('drawerNewChat').addEventListener('click', startNewChat);
    $('historyBtn').addEventListener('click', openHistory);
    $('closeHistory').addEventListener('click', closeHistory);
    drawerMask.addEventListener('click', closeHistory);

    chatBody.addEventListener('scroll', function () {
        stickToBottom = isNearBottom();
        updateScrollButton();
    });

    $('scrollBottom').addEventListener('click', function () {
        stickToBottom = true;
        scrollToBottom();
        updateScrollButton();
    });

    $('historySearch').addEventListener('input', renderHistory);

    $('clearCurrentChat').addEventListener('click', function () {
        if (sending) {
            window.alert('请先停止生成，再清空对话');
            return;
        }
        var session = getActive();
        if (!session || !session.messages.length) return;
        if (!window.confirm('确定清空当前对话吗？')) return;
        session.messages = [];
        session.title = '新对话';
        session.updatedAt = Date.now();
        saveSessions();
        renderHistory();
        renderChat();
        chatInput.focus();
    });

    // 打开页面即记录请求地址，方便检查配置
    console.log('[问AI] 接口地址', API_URL);

    loadSessions();
    renderChat();
    syncSendState();

    // 从搜索页带入的问题直接预填到输入框
    var preset = new URLSearchParams(location.search).get('q') || '';
    if (preset) {
        chatInput.value = preset;
        autoResize();
        syncSendState();
    }
    chatInput.focus();
})();
