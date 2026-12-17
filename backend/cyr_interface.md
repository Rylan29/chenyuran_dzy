# cyr_interface.md · 腾讯视频移动端复刻 接口文档

> 姓名：陈禹燃 | 学号：24001010325 |
> 时间：2026-12-10 | 大模型：DeepSeek-V4.1-Flash
> 服务地址：`http://127.0.0.1:8325` · 所有接口以 `/api` 为前缀
> 统一响应：`{ "code": 0, "msg": "提示信息", "data": {} }`，`code = 0` 成功，非 0 失败
> 鉴权方式：登录后把 `token` 存入 localStorage，请求头携带 `Authorization: Bearer <token>`
> 状态码约定：未登录 / token 失效返回 HTTP 401 + `code: 401`；非管理员返回 HTTP 403 + `code: 403`

---

## 一、接口清单

| 序号 | 接口路径 | 方法 | 说明 | 鉴权 |
| --- | --- | --- | --- | --- |
| 1 | `/api/health` | GET | 服务健康检查 | 无 |
| 2 | `/api/videos/list` | GET | 视频分页列表（可筛选类型） | 无 |
| 3 | `/api/videos/detail` | GET | 按 id 查询详情（含相关推荐） | 无 |
| 4 | `/api/videos/search` | GET | 关键词搜索 + 分页 | 无 |
| 5 | `/api/videos/related` | GET | 同类型相关推荐 | 无 |
| 6 | `/api/categories/list` | GET | 前台频道分类 | 无 |
| 7 | `/api/user/register` | POST | 注册 | 无 |
| 8 | `/api/user/login` | POST | 登录（返回 token） | 无 |
| 9 | `/api/user/profile` | GET | 个人资料 + 追剧数 | 登录 |
| 10 | `/api/user/logout` | POST | 退出登录 | 登录 |
| 11 | `/api/user/favorites` | GET | 我的追剧列表 | 登录 |
| 12 | `/api/user/favorites` | POST | 追剧 / 取消追剧（切换） | 登录 |
| 13 | `/api/user/favorites/:videoId` | DELETE | 取消追剧 | 登录 |
| 14 | `/api/admin/videos` | GET | 后台视频分页 + 搜索 | 管理员 |
| 15 | `/api/admin/videos` | POST | 新增视频 | 管理员 |
| 16 | `/api/admin/videos/:id` | PUT | 修改视频 | 管理员 |
| 17 | `/api/admin/videos/:id` | DELETE | 删除视频 | 管理员 |
| 18 | `/api/admin/categories` | GET | 后台分类分页 + 搜索 | 管理员 |
| 19 | `/api/admin/categories` | POST | 新增分类 | 管理员 |
| 20 | `/api/admin/categories/:id` | PUT | 修改分类 | 管理员 |
| 21 | `/api/admin/categories/:id` | DELETE | 删除分类 | 管理员 |
| 22 | `/api/admin/users` | GET | 后台用户分页 + 搜索 | 管理员 |
| 23 | `/api/admin/users/:id` | PUT | 修改用户昵称 / 角色 | 管理员 |
| 24 | `/api/admin/users/:id` | DELETE | 删除用户 | 管理员 |
| 25 | `/api/admin/stat/overview` | GET | 仪表盘统计与图表数据 | 管理员 |
| 26 | `/api/ai/chat` | POST | 问AI（普通响应） | 无 |
| 27 | `/api/ai/chat/stream` | POST | 问AI（SSE 流式响应） | 无 |
| 28 | `/api/sidebar` | GET | 侧边栏分组 + 条目（前台抽屉） | 无 |
| 29 | `/api/entries` | GET | 个人中心快捷入口 / 功能菜单条目 | 无 |
| 30 | `/api/admin/entry-groups` | GET | 后台入口分组分页 + 模块筛选 | 管理员 |
| 31 | `/api/admin/entry-groups` | POST | 新增入口分组 | 管理员 |
| 32 | `/api/admin/entry-groups/:id` | PUT | 修改入口分组 | 管理员 |
| 33 | `/api/admin/entry-groups/:id` | DELETE | 删除入口分组（级联删条目） | 管理员 |
| 34 | `/api/admin/entries` | GET | 后台入口条目分页 + 分组筛选 | 管理员 |
| 35 | `/api/admin/entries` | POST | 新增入口条目 | 管理员 |
| 36 | `/api/admin/entries/:id` | PUT | 修改入口条目 | 管理员 |
| 37 | `/api/admin/entries/:id` | DELETE | 删除入口条目 | 管理员 |
| 38 | `/api/admin/upload` | POST | 后台上传图片（表单 multipart），返回入库路径 | 登录 |

---

## 二、前台内容接口

### 1. 服务健康检查

- 接口路径：`/api/health`
- HTTP 方法：`GET`
- 请求参数：无
- 响应格式：

```json
{ "code": 0, "msg": "ok", "data": { "service": "cyr-tencent-backend", "time": "2026-12-10T06:26:31.512Z" } }
```

- 修改时间：2026-12-10

### 2. 视频列表

- 接口路径：`/api/videos/list`
- HTTP 方法：`GET`
- 请求参数：

| 参数 | 必填 | 类型 | 说明 |
| --- | --- | --- | --- |
| page | 否 | int | 页码，默认 1 |
| size | 否 | int | 每页条数，默认 12，上限 60 |
| type | 否 | string | 分类名，如 `电视剧`；传 `推荐` 或不传表示全部 |
| kw | 否 | string | 标题 / 类型 / 简介关键词 |

请求示例：`/api/videos/list?page=1&size=6&type=综艺`

- 响应格式：

```json
{
  "code": 0,
  "msg": "ok",
  "data": {
    "total": 2,
    "page": 1,
    "size": 6,
    "list": [
      {
        "id": 2,
        "title": "现在就出发4",
        "type": "综艺",
        "poster": "images/card1.png",
        "hero": "images/card1.png",
        "score": 8.9,
        "year": "2026",
        "region": "中国大陆",
        "episodes": "更新至 第9期",
        "description": "几位常驻嘉宾再次背上行囊……",
        "desc": "几位常驻嘉宾再次背上行囊……",
        "cast": ["沈腾", "白敬亭", "贾冰", "宋亚轩"],
        "tags": ["真人秀", "旅行", "爆笑", "独播"],
        "rank": "综艺热播榜第1名",
        "playCount": 745384,
        "createdAt": "2026-12-10 14:26:40"
      }
    ]
  }
}
```

- 修改时间：2026-12-10

### 3. 视频详情

- 接口路径：`/api/videos/detail`
- HTTP 方法：`GET`
- 请求参数：

| 参数 | 必填 | 类型 | 说明 |
| --- | --- | --- | --- |
| id | 是 | int | 内容 id，详情页通过 `URLSearchParams` 解析 |

请求示例：`/api/videos/detail?id=3`

- 响应格式（字段同列表项，额外返回 `related` 相关推荐数组）：

```json
{
  "code": 0,
  "msg": "ok",
  "data": {
    "id": 3,
    "title": "斗破苍穹年番",
    "type": "动漫",
    "score": 9.4,
    "episodes": "更新至 215 集",
    "cast": ["不一", "陈奕雯", "黑石稔", "冯骏骅"],
    "tags": ["玄幻", "热血", "升级", "国漫"],
    "desc": "萧炎自魔兽山脉归来……",
    "related": [{ "id": 12, "title": "深海", "type": "动漫", "score": 9.2 }]
  }
}
```

- 失败示例：`{ "code": 404, "msg": "内容不存在或已下架", "data": null }`
- 修改时间：2026-12-10

### 4. 搜索

- 接口路径：`/api/videos/search`
- HTTP 方法：`GET`
- 请求参数：

| 参数 | 必填 | 类型 | 说明 |
| --- | --- | --- | --- |
| kw | 是 | string | 关键词，匹配标题 / 类型 / 简介 / 演员 / 标签 |
| page | 否 | int | 页码，默认 1 |
| size | 否 | int | 每页条数，默认 100 |

请求示例：`/api/videos/search?kw=三体&page=1`

- 响应格式：

```json
{ "code": 0, "msg": "ok", "data": { "kw": "三体", "total": 1, "page": 1, "size": 100, "list": [{ "id": 10, "title": "三体", "type": "电视剧", "score": 9.5 }] } }
```

- 修改时间：2026-12-10

### 5. 相关推荐

- 接口路径：`/api/videos/related`
- HTTP 方法：`GET`
- 请求参数：`id`（必填，内容 id）、`limit`（否，默认 8）
- 请求示例：`/api/videos/related?id=1&limit=8`
- 响应格式：`{ "code": 0, "msg": "ok", "data": [ { "id": 4, "title": "兰香如故", "type": "电视剧" } ] }`
- 修改时间：2026-12-10

### 6. 分类列表

- 接口路径：`/api/categories/list`
- HTTP 方法：`GET`
- 请求参数：无
- 响应格式：

```json
{ "code": 0, "msg": "ok", "data": [ { "id": 1, "name": "电视剧", "sort": 1 }, { "id": 2, "name": "电影", "sort": 2 } ] }
```

- 修改时间：2026-12-10

---

## 三、用户接口

### 7. 注册

- 接口路径：`/api/user/register`
- HTTP 方法：`POST`
- 请求参数（JSON）：

| 参数 | 必填 | 类型 | 说明 |
| --- | --- | --- | --- |
| phone | 是 | string | 11 位手机号，`^1[3-9]\d{9}$` |
| password | 是 | string | 6-20 位 |
| nickname | 是 | string | 1-20 位 |

请求示例：

```json
{ "phone": "13800001111", "password": "123456", "nickname": "新用户" }
```

- 响应格式：

```json
{ "code": 0, "msg": "注册成功", "data": { "id": 9, "phone": "13800001111", "nickname": "新用户" } }
```

- 失败示例：`{ "code": 409, "msg": "该手机号已注册，请直接登录", "data": null }`
- 修改时间：2026-12-10

### 8. 登录

- 接口路径：`/api/user/login`
- HTTP 方法：`POST`
- 请求参数（JSON）：`phone`（必填）、`password`（必填）
- 请求示例：

```json
{ "phone": "13800000000", "password": "admin123" }
```

- 响应格式：

```json
{
  "code": 0,
  "msg": "登录成功",
  "data": {
    "token": "eyJ1aWQiOjEsInJvbGUiOiJhZG1pbiIsImV4cCI6MTc5NzU2NDAwMDAwMH0.6f1c...",
    "user": { "id": 1, "phone": "13800000000", "nickname": "管理员", "role": "admin", "created_at": "2026-10-31 14:26:40" }
  }
}
```

- 失败示例：`{ "code": 401, "msg": "密码不正确，请重新输入", "data": null }`（HTTP 200，前端按 msg 提示）
- 修改时间：2026-12-10

### 9. 个人资料

- 接口路径：`/api/user/profile`
- HTTP 方法：`GET`
- 请求参数：无（需请求头 `Authorization: Bearer <token>`）
- 响应格式：

```json
{ "code": 0, "msg": "ok", "data": { "id": 2, "phone": "13900000000", "nickname": "测试用户", "role": "user", "created_at": "2026-12-04 14:26:40", "follows": 3 } }
```

- 未登录示例（HTTP 401）：`{ "code": 401, "msg": "未登录或登录已过期", "data": null }`
- 修改时间：2026-12-10

### 10. 退出登录

- 接口路径：`/api/user/logout`
- HTTP 方法：`POST`
- 请求参数：无（需 token）
- 响应格式：`{ "code": 0, "msg": "已退出登录", "data": {} }`
- 说明：token 为无状态签名令牌，前端收到成功响应后清除 localStorage 中的 `cyr_token`、`cyr_user`
- 修改时间：2026-12-10

### 11. 我的追剧列表

- 接口路径：`/api/user/favorites`
- HTTP 方法：`GET`
- 请求参数：无（需 token）
- 响应格式：

```json
{ "code": 0, "msg": "ok", "data": [ { "id": 1, "title": "美人余", "type": "电视剧", "poster": "images/card10.png", "score": 9.2, "episodes": "更新至 32 集" } ] }
```

- 修改时间：2026-12-10

### 12. 追剧 / 取消追剧

- 接口路径：`/api/user/favorites`
- HTTP 方法：`POST`
- 请求参数（JSON）：`videoId`（必填，int）
- 请求示例：`{ "videoId": 5 }`
- 响应格式：

```json
{ "code": 0, "msg": "已加入追剧", "data": { "followed": true, "videoId": 5 } }
```

- 再次调用同一 videoId：`{ "code": 0, "msg": "已取消追剧", "data": { "followed": false, "videoId": 5 } }`
- 修改时间：2026-12-10

### 13. 取消追剧（RESTful）

- 接口路径：`/api/user/favorites/:videoId`
- HTTP 方法：`DELETE`
- 请求参数：路径参数 `videoId`
- 请求示例：`DELETE /api/user/favorites/5`
- 响应格式：`{ "code": 0, "msg": "已取消追剧", "data": { "followed": false, "videoId": 5, "removed": 1 } }`
- 修改时间：2026-12-10

---

## 四、后台管理接口（均需管理员 token）

> 未携带 token：HTTP 401 `{"code":401,"msg":"未登录或登录已过期","data":null}`
> 普通用户 token：HTTP 403 `{"code":403,"msg":"该账号没有管理员权限","data":null}`

### 14. 后台视频列表

- 接口路径：`/api/admin/videos`
- HTTP 方法：`GET`
- 请求参数：`page`（默认 1）、`size`（默认 10）、`kw`（可选，搜索标题 / 类型 / 简介 / 演员 / 标签）
- 请求示例：`/api/admin/videos?page=1&size=10&kw=三体`
- 响应格式：与前台列表一致，`data = { total, page, size, list }`
- 修改时间：2026-12-10

### 15. 新增视频

- 接口路径：`/api/admin/videos`
- HTTP 方法：`POST`
- 请求参数（JSON）：

| 参数 | 必填 | 类型 | 说明 |
| --- | --- | --- | --- |
| title | 是 | string | 片名，≤60 字 |
| type | 是 | string | 分类名 |
| score | 否 | number | 0-10 |
| year / region / episodes / rank | 否 | string | 年份 / 地区 / 集数 / 榜单文案 |
| poster / hero | 否 | string | 如 `images/card1.png` |
| description | 否 | string | 简介 |
| cast / tags | 否 | array | 演员、标签数组（也接受逗号分隔字符串） |

请求示例：

```json
{
  "title": "新剧测试",
  "type": "电视剧",
  "score": 8.8,
  "year": "2026",
  "region": "中国大陆",
  "episodes": "全 10 集",
  "rank": "测试榜第1名",
  "poster": "images/card1.png",
  "description": "这是一条新增测试数据",
  "cast": ["张三", "李四"],
  "tags": ["测试", "接口"]
}
```

- 响应格式：`{ "code": 0, "msg": "视频新增成功", "data": { "id": 13 } }`
- 修改时间：2026-12-10

### 16. 修改视频

- 接口路径：`/api/admin/videos/:id`
- HTTP 方法：`PUT`
- 请求参数：路径 `id` + 同新增视频的 JSON 字段（全量覆盖）
- 响应格式：`{ "code": 0, "msg": "视频修改成功", "data": { "id": 13 } }`
- 修改时间：2026-12-10

### 17. 删除视频

- 接口路径：`/api/admin/videos/:id`
- HTTP 方法：`DELETE`
- 请求参数：路径 `id`
- 响应格式：`{ "code": 0, "msg": "视频已删除", "data": { "id": 13 } }`
- 修改时间：2026-12-10

### 18. 后台分类列表

- 接口路径：`/api/admin/categories`
- HTTP 方法：`GET`
- 请求参数：`page`（默认 1）、`size`（默认 10）、`kw`（可选，按名称搜索）
- 响应格式：

```json
{ "code": 0, "msg": "ok", "data": { "total": 8, "page": 1, "size": 10, "list": [ { "id": 1, "name": "电视剧", "sort": 1 } ] } }
```

- 修改时间：2026-12-10

### 19. 新增分类

- 接口路径：`/api/admin/categories`
- HTTP 方法：`POST`
- 请求参数（JSON）：`name`（必填，≤20 字，唯一）、`sort`（否，int）
- 请求示例：`{ "name": "纪录片", "sort": 6 }`
- 响应格式：`{ "code": 0, "msg": "分类新增成功", "data": { "id": 9 } }`
- 重名示例：`{ "code": 409, "msg": "该分类名称已存在", "data": null }`
- 修改时间：2026-12-10

### 20. 修改分类

- 接口路径：`/api/admin/categories/:id`
- HTTP 方法：`PUT`
- 请求参数：路径 `id` + `{ "name": "短剧", "sort": 7 }`
- 响应格式：`{ "code": 0, "msg": "分类修改成功", "data": { "id": 7 } }`
- 修改时间：2026-12-10

### 21. 删除分类

- 接口路径：`/api/admin/categories/:id`
- HTTP 方法：`DELETE`
- 请求参数：路径 `id`
- 响应格式：`{ "code": 0, "msg": "分类已删除", "data": { "id": 9 } }`
- 修改时间：2026-12-10

### 22. 后台用户列表

- 接口路径：`/api/admin/users`
- HTTP 方法：`GET`
- 请求参数：`page`（默认 1）、`size`（默认 10）、`kw`（可选，搜索手机号 / 昵称）
- 响应格式：

```json
{
  "code": 0,
  "msg": "ok",
  "data": {
    "total": 8,
    "page": 1,
    "size": 10,
    "list": [
      { "id": 2, "phone": "13900000000", "nickname": "测试用户", "role": "user", "created_at": "2026-12-04 14:26:40" }
    ]
  }
}
```

- 修改时间：2026-12-10

### 23. 修改用户

- 接口路径：`/api/admin/users/:id`
- HTTP 方法：`PUT`
- 请求参数（JSON）：`nickname`（必填）、`role`（`user` / `admin`）
- 请求示例：`{ "nickname": "测试用户", "role": "user" }`
- 响应格式：`{ "code": 0, "msg": "用户信息已更新", "data": { "id": 2 } }`
- 修改时间：2026-12-10

### 24. 删除用户

- 接口路径：`/api/admin/users/:id`
- HTTP 方法：`DELETE`
- 请求参数：路径 `id`
- 响应格式：`{ "code": 0, "msg": "用户已删除", "data": { "id": 9 } }`
- 失败示例：`{ "code": 400, "msg": "不能删除当前登录的管理员账号", "data": null }`
- 修改时间：2026-12-10

### 25. 仪表盘统计

- 接口路径：`/api/admin/stat/overview`
- HTTP 方法：`GET`
- 请求参数：无
- 响应格式（数字来自 SQL 统计，图表数据长度固定：分类数 / 近 7 天）：

```json
{
  "code": 0,
  "msg": "ok",
  "data": {
    "videoCount": 12,
    "userCount": 8,
    "categoryCount": 8,
    "favoriteCount": 13,
    "typeStats": [
      { "type": "电视剧", "count": 5 },
      { "type": "动漫", "count": 2 }
    ],
    "weekNew": [
      { "date": "2026-12-04", "count": 1 },
      { "date": "2026-12-05", "count": 1 },
      { "date": "2026-12-10", "count": 1 }
    ]
  }
}
```

- 修改时间：2026-12-10

---

## 五、LLM 能力接口（问AI）

### 26. 问AI（普通响应）

- 接口路径：`/api/ai/chat`
- HTTP 方法：`POST`
- 请求参数（JSON）：

| 参数 | 必填 | 类型 | 说明 |
| --- | --- | --- | --- |
| messages | 是 | array | 对话数组，元素 `{ role: 'user' \| 'assistant', content: string }`，后端只取最近 10 条 |

请求示例：

```json
{ "messages": [{ "role": "user", "content": "推荐几部电视剧" }] }
```

- 响应格式：

```json
{
  "code": 0,
  "msg": "ok",
  "data": {
    "reply": "给你挑了 3 部高分电视剧：\n\n· **三体**（电视剧，9.5 分）纳米科学家汪淼被卷入……\n\n· **美人余**（电视剧，9.2 分）江南小城的余姓绣娘……",
    "mode": "local"
  }
}
```

- 说明：`mode = "model"` 表示已配置 `LLM_API_KEY` 并调用了真实大模型；`mode = "local"` 表示未配置密钥，使用数据库影视知识降级回答
- 修改时间：2026-12-10

### 27. 问AI（SSE 流式）

- 接口路径：`/api/ai/chat/stream`
- HTTP 方法：`POST`
- 请求参数：同上（`messages`）
- 响应格式：`Content-Type: text/event-stream`，逐片推送：

```
data: {"delta":"给你挑了"}
data: {"delta":" 3 部高分"}
data: {"delta":"电视剧："}
data: {"done":true}
```

- 异常推送：`data: {"code":500,"msg":"模型服务异常：...","data":null}`
- 修改时间：2026-12-10

---

## 六、错误码约定

| code | 含义 | HTTP 状态 |
| --- | --- | --- |
| 0 | 成功 | 200 |
| 400 | 参数校验失败 | 200（鉴权类为 401/403） |
| 401 | 未登录 / token 失效 / 密码错误 | 401（登录失败为 200） |
| 403 | 无管理员权限 | 403 |
| 404 | 资源不存在 / 接口不存在 | 404 |
| 409 | 唯一性冲突（手机号、分类名） | 200 |
| 500 | 服务器内部错误 | 500 |

---

## 七、2026-12-10 追加：按角色返回不同内容 / 不同权限

> 需求：管理员与普通用户看到的内容不一致。本次调整涉及 7 个接口，均为追加式修改，原有参数与响应字段保持兼容。

### 7.1 内容接口支持可选登录（角色影响返回数据）

`/api/videos/list`、`/api/videos/detail`、`/api/videos/search`、`/api/videos/related` 改为「可选登录」：

- 不携带 token（游客）或携带普通用户 token：只返回 `status = 1` 的已上架内容；
- 携带管理员 token：额外返回 `status = 0` 的未上架内容，响应中每条数据都带 `status` 字段。

请求示例：`GET /api/videos/list?page=1&size=60` + `Authorization: Bearer <管理员 token>`

| 请求身份 | 列表 total | 详情 `?id=7`（未上架） |
| --- | --- | --- |
| 游客 | 10 | `{"code":404,"msg":"内容不存在或已下架","data":null}` |
| 普通用户 | 10 | 同上 404 |
| 管理员 | 12 | `code 0`，`data.status = 0` |

响应新增字段：

```json
{ "id": 7, "title": "蒸蒸日上", "status": 0, "playCount": 288212 }
```

前端表现：管理员在首页 / 列表 / 搜索 / 详情的海报左上角看到「未上架」角标，详情页榜单文案后追加「未上架（仅管理员可见）」。

- 修改时间：2026-12-10

### 7.2 后台视频接口权限下调为「登录即可」

| 接口 | 原权限 | 现权限 | 说明 |
| --- | --- | --- | --- |
| `GET/POST/PUT/DELETE /api/admin/videos[/:id]` | 管理员 | 已登录用户 | 普通用户登录后台只能管理视频，列表始终包含未上架内容 |
| `/api/admin/categories*`、`/api/admin/users*`、`/api/admin/stat/overview` | 管理员 | 管理员 | 普通用户访问返回 HTTP 403 |

普通用户访问分类接口示例：

```json
{ "code": 403, "msg": "该账号没有管理员权限", "data": null }
```

- 修改时间：2026-12-10

### 7.3 新增 / 修改视频支持 `status`

`POST /api/admin/videos`、`PUT /api/admin/videos/:id` 请求体新增可选字段：

| 参数 | 必填 | 类型 | 说明 |
| --- | --- | --- | --- |
| status | 否 | int | 1 已上架（默认），0 未上架 |

请求示例：

```json
{
  "title": "新剧测试",
  "type": "电视剧",
  "score": 8.8,
  "poster": "images/card1.png",
  "description": "未上架内容示例",
  "cast": ["张三"],
  "tags": ["测试"],
  "status": 0
}
```

- 响应格式：`{ "code": 0, "msg": "视频新增成功", "data": { "id": 14 } }`
- 修改时间：2026-12-10

### 7.4 后台页面前端权限分级

| 页面 | 管理员 | 普通用户 |
| --- | --- | --- |
| admin/index.html（仪表盘） | 可见 | 自动跳转 videos.html |
| admin/videos.html（视频管理） | 可见 | 可见（唯一可访问菜单） |
| admin/categories.html、admin/users.html | 可见 | 自动跳转 videos.html |

后台登录不再限制角色：管理员登录后进入仪表盘，普通用户登录后直接进入视频管理；侧边栏菜单与顶栏角色徽标按角色渲染。

- 修改时间：2026-12-10

---

## 八、观看历史接口（2026-12-10 新增）

> 观看历史统一走后端，登录后跨设备同步最新进度；四个接口均需登录（`Authorization: Bearer <token>`），未登录返回 401。
> 列表按 `updated_at` 倒序，视频信息与内容接口字段一致，额外返回 `videoId / episode / progress / updatedAt`。

### 8.1 获取观看历史

- 接口路径：`/api/user/history`
- HTTP 方法：`GET`
- 请求参数：无（用户从 token 解析）
- 响应示例：

```json
{
  "code": 0,
  "msg": "success",
  "data": [
    {
      "id": 1,
      "title": "美人余",
      "type": "电视剧",
      "poster": "images/card10.png",
      "episodes": "更新至 32 集",
      "tags": ["古装", "悬疑", "家族", "独播"],
      "score": 9.2,
      "videoId": 1,
      "episode": "第12集",
      "progress": 33,
      "updatedAt": "2026-12-10 13:09:22"
    }
  ]
}
```

- 修改时间：2026-12-10

### 8.2 写入 / 更新观看记录（同步最新进度）

- 接口路径：`/api/user/history`
- HTTP 方法：`POST`
- 请求参数：

| 参数 | 必填 | 类型 | 说明 |
| --- | --- | --- | --- |
| videoId | 是 | int | 视频 id |
| episode | 否 | string | 观看集数文案，如「第01集 / 第9期 / 正片」，最长 30 字 |
| progress | 否 | int | 观看进度 0-100；省略时在原有进度上加 8%（新记录从 3% 开始），用于模拟继续观看 |

- 请求示例：

```json
{ "videoId": 1, "episode": "第12集", "progress": 33 }
```

- 响应示例（返回更新后的记录）：

```json
{
  "code": 0,
  "msg": "观看记录已同步",
  "data": {
    "id": 1,
    "title": "美人余",
    "videoId": 1,
    "episode": "第12集",
    "progress": 33,
    "updatedAt": "2026-12-10 14:20:31"
  }
}
```

- 说明：同一用户同一内容只保留一条记录（`UNIQUE(user_id, video_id)` + `ON DUPLICATE KEY UPDATE`），重复调用即覆盖为最新集数与进度。
- 修改时间：2026-12-10

### 8.3 删除单条观看记录

- 接口路径：`/api/user/history/:videoId`
- HTTP 方法：`DELETE`
- 请求参数：路径参数 `videoId`（视频 id）
- 响应示例：

```json
{ "code": 0, "msg": "已删除该记录", "data": { "videoId": 5, "removed": 1 } }
```

- 修改时间：2026-12-10

### 8.4 清空全部观看记录

- 接口路径：`/api/user/history`
- HTTP 方法：`DELETE`
- 请求参数：无
- 响应示例：

```json
{ "code": 0, "msg": "观看历史已清空", "data": { "removed": 3 } }
```

- 修改时间：2026-12-10

### 8.5 个人资料新增历史条数

`GET /api/user/profile` 响应 `data` 新增字段：

```json
{ "id": 2, "phone": "13900000000", "nickname": "测试用户", "role": "user", "follows": 1, "histories": 3 }
```

- 修改时间：2026-12-10

---

## 九、页面入口接口（2026-12-10 新增）

> 侧边栏与个人中心的入口不再写死在前端：数据存在 `cyr_entry_group` / `cyr_entry`，
> 后台「入口管理」页改完即时生效，前台刷新页面即可看到新结构。

### 9.1 侧边栏入口

- 接口路径：`/api/sidebar`
- HTTP 方法：`GET`
- 请求参数：无
- 响应格式：只返回 `status = 1` 的分组与条目，按 `sort_order` 升序

```json
{
  "code": 0,
  "msg": "ok",
  "data": {
    "module": "sidebar",
    "list": [
      {
        "id": 1,
        "module": "sidebar",
        "title": "金币中心",
        "subtitle": "",
        "icon": "coin",
        "iconStyle": "gold",
        "layout": "coins",
        "moreText": "查看更多",
        "sort": 1,
        "status": 1,
        "entries": [
          { "id": 1, "groupId": 1, "title": "签到", "subtitle": "", "icon": "", "actionText": "", "link": "", "badge": "3", "highlight": true, "sort": 1, "status": 1 },
          { "id": 5, "groupId": 1, "title": "预约领金币", "subtitle": "明日一键领金币", "icon": "clock", "actionText": "去预约", "link": "", "badge": "", "highlight": false, "sort": 5, "status": 1 }
        ]
      }
    ]
  }
}
```

- 说明：`layout` 决定渲染形态 —— `coins` 金币卡（有 `badge` 的渲染成签到格，其余渲染成任务行）、`collapse` 折叠卡、`grid` 服务宫格；`iconStyle` 取 `none / gold / orange / gray`。
- 修改时间：2026-12-10

### 9.2 个人中心入口条目

- 接口路径：`/api/entries?module=profile_action|profile_menu`
- HTTP 方法：`GET`
- 请求参数：
  - `module`：必填，`profile_action`（四宫格快捷入口）或 `profile_menu`（功能菜单）
- 响应格式：平铺列表，按分组与条目 `sort_order` 升序

```json
{
  "code": 0,
  "msg": "ok",
  "data": {
    "module": "profile_action",
    "list": [
      { "id": 23, "groupId": 7, "groupTitle": "快捷入口", "module": "profile_action", "title": "预约/加追", "subtitle": "", "icon": "list", "actionText": "", "link": "list.html?type=推荐", "badge": "", "highlight": false, "sort": 1, "status": 1 }
    ]
  }
}
```

- 说明：`link` 非空时渲染成 `a` 直接跳转，为空时渲染成按钮并弹出 `subtitle` 文案；`module` 非法返回 `code = 400`。
- 修改时间：2026-12-10

### 9.3 后台入口分组列表

- 接口路径：`/api/admin/entry-groups?page=1&size=10&module=sidebar&kw=金币`
- HTTP 方法：`GET`
- 鉴权：管理员 token
- 响应格式：分页结构，`entryCount` 为该组下条目数量

```json
{
  "code": 0,
  "msg": "ok",
  "data": {
    "total": 8,
    "page": 1,
    "size": 10,
    "list": [
      { "id": 1, "module": "sidebar", "title": "金币中心", "subtitle": "", "icon": "coin", "iconStyle": "gold", "layout": "coins", "moreText": "查看更多", "sort": 1, "status": 1, "entryCount": 7, "createdAt": "2026-12-10 21:02:11", "entries": [] }
    ]
  }
}
```

- 修改时间：2026-12-10

### 9.4 后台新增 / 修改入口分组

- 接口路径：`/api/admin/entry-groups`（POST 新增）、`/api/admin/entry-groups/:id`（PUT 修改）
- 鉴权：管理员 token
- 请求参数（JSON）：

```json
{
  "module": "sidebar",
  "title": "限时活动",
  "subtitle": "限时活动专区开发中",
  "icon": "gift",
  "iconStyle": "gold",
  "layout": "grid",
  "moreText": "",
  "sort": 7,
  "status": 1
}
```

- 响应示例：

```json
{ "code": 0, "msg": "分组新增成功", "data": { "id": 9 } }
```

- 说明：`module` 只能取 `sidebar / profile_action / profile_menu`；`layout` 只能取 `coins / collapse / grid / actions / menu`；`iconStyle` 只能取 `none / gold / orange / gray`；`sort` 传 0 或缺省时自动排到同模块末尾。
- 修改时间：2026-12-10

### 9.5 后台删除入口分组

- 接口路径：`/api/admin/entry-groups/:id`
- HTTP 方法：`DELETE`
- 鉴权：管理员 token
- 响应示例：

```json
{ "code": 0, "msg": "分组已删除（组内条目一并删除）", "data": { "id": 9 } }
```

- 修改时间：2026-12-10

### 9.6 后台入口条目列表

- 接口路径：`/api/admin/entries?page=1&size=10&group_id=1&module=sidebar&kw=金币`
- HTTP 方法：`GET`
- 鉴权：管理员 token
- 响应格式：分页结构，附带 `groupTitle` 与 `module`

```json
{
  "code": 0,
  "msg": "ok",
  "data": {
    "total": 30,
    "page": 1,
    "size": 10,
    "list": [
      { "id": 1, "groupId": 1, "groupTitle": "金币中心", "module": "sidebar", "title": "签到", "subtitle": "", "icon": "", "actionText": "", "link": "", "badge": "3", "highlight": true, "sort": 1, "status": 1 }
    ]
  }
}
```

- 修改时间：2026-12-10

### 9.7 后台新增 / 修改入口条目

- 接口路径：`/api/admin/entries`（POST 新增）、`/api/admin/entries/:id`（PUT 修改）
- 鉴权：管理员 token
- 请求参数（JSON）：

```json
{
  "groupId": 1,
  "title": "签到",
  "subtitle": "",
  "icon": "",
  "actionText": "",
  "link": "",
  "badge": "3",
  "highlight": 1,
  "sort": 1,
  "status": 1
}
```

- 响应示例：

```json
{ "code": 0, "msg": "条目新增成功", "data": { "id": 31 } }
```

- 说明：`group_id` 必须存在，否则返回 `code = 404`；`title` 必填；`sort` 传 0 或缺省时自动排到该分组末尾。
- 修改时间：2026-12-10

### 9.8 后台删除入口条目

- 接口路径：`/api/admin/entries/:id`
- HTTP 方法：`DELETE`
- 鉴权：管理员 token
- 响应示例：

```json
{ "code": 0, "msg": "条目已删除", "data": { "id": 31 } }
```

- 修改时间：2026-12-10

### 9.9 后台图片上传

- 接口路径：`/api/admin/upload`
- HTTP 方法：`POST`
- 鉴权：登录 token（`Authorization: Bearer <token>`）
- 请求参数：`multipart/form-data`，字段名固定为 `file`
  - 支持格式：JPG / PNG / WEBP / GIF
  - 大小上限：5MB
  - 保存位置：`frontend/images/cyr_upload_<时间戳>.<扩展名>`
- 请求示例（curl）：

```bash
curl -H "Authorization: Bearer <token>" -F "file=@poster.png" http://127.0.0.1:8325/api/admin/upload
```

- 响应格式：

```json
{ "code": 0, "msg": "图片上传成功", "data": { "path": "images/cyr_upload_1797227565230.png" } }
```

- 失败示例：

```json
{ "code": 400, "msg": "图片不能超过 5MB", "data": null }
```

- 说明：返回的 `path` 可直接作为视频的 `poster` / `hero` 字段值入库；未登录返回 401；非图片格式或超过 5MB 返回 400。
- 修改时间：2026-12-14
