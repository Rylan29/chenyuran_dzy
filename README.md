# 腾讯视频移动端复刻（高级网页设计 I · 三级项目）

- 作者：陈禹燃　学号：24001010325
- 时间：2026-12-10 | 大模型：DeepSeek-V4.1-Flash
- 技术栈：原生 HTML5 + CSS3 + JavaScript（ES6+），后端 Node.js + Express + MySQL
- 后端路径：路径 A（真实后端 + 真实数据库），端口固定 `8325`

## 一、项目简介

以腾讯视频 App 为模仿对象，完成一套移动端影视站点：前台包含首页、列表、详情、搜索、登录、注册、个人中心、问AI 共 8 个页面；后台包含登录、仪表盘、视频管理、分类管理、用户管理 5 个页面。所有列表 / 详情 / 搜索结果由后端接口驱动，登录态通过 token 保持，后台接口做 401 / 403 拦截。

## 二、目录结构

```
24001010325cyr_tengxun/
├── frontend/                   # 前端（由 Express 静态托管）
│   ├── index.html              # 首页（一级）
│   ├── list.html               # 栏目/列表页（二级）
│   ├── detail.html             # 内容/详情页（三级，URL 传参）
│   ├── search.html             # 搜索页
│   ├── login.html              # 登录页
│   ├── register.html           # 注册页
│   ├── profile.html            # 个人中心
│   ├── ai.html                 # 问AI（LLM 能力）
│   ├── css/                    # chenyuran.css / auth.css / search.css / ai.css
│   ├── js/                     # api.js / data.js / chenyuran.js / 各页面脚本
│   ├── fonts/                  # 本地 iconfont（css + ttf/woff/woff2）
│   ├── images/                 # 本地图片素材
│   └── admin/                  # 后台管理（独立计算，不计入 8 个前台页面）
│       ├── login.html / index.html / videos.html / categories.html / users.html
│       ├── css/admin.css
│       └── js/admin.js / dashboard.js / videos.js / categories.js / users.js / login.js
├── backend/
│   ├── app.js                  # 入口：cors、静态托管、/api 路由、统一错误处理
│   ├── config/cyr_db.js        # MySQL 连接池
│   ├── middlewares/cyr_auth.js # token 校验（401）与管理员校验（403）
│   ├── controllers/            # 内容 / 用户 / 后台 / LLM 控制器
│   ├── models/                 # 内容 / 用户 / 分类数据访问层
│   ├── routes/cyr_api.js       # 全部接口路由
│   ├── utils/                  # 统一响应、密码 scrypt、token 签名
│   ├── scripts/cyr_init_db.js  # 建库建表 + 测试数据（npm run initdb）
│   ├── cyr_interface.md        # 接口文档
│   ├── cyr_database.md         # 数据库文档（可完整重建）
│   └── package.json
├── chenyuran_prompt.md         # 提示词记录
├── AGENTS.md                   # 项目开发规范
└── README.md
```

## 三、本地运行

```powershell
# 1. 启动 MySQL，确认 backend/.env 中的 DB_USER / DB_PASSWORD / DB_HOST / DB_NAME
cd backend
npm config set registry https://registry.npmmirror.com
npm i

# 2. 建库建表并写入测试数据（幂等）
npm run initdb

# 3. 启动服务
npm start
```

- 前台首页：<http://127.0.0.1:8325/index.html>
- 管理后台：<http://127.0.0.1:8325/admin/login.html>
- 演示账号：
  - 管理员：`13800000000` / `admin123`
  - 普通用户：`13900000000` / `123456`

## 四、功能与技术要点

| 模块 | 说明 |
| --- | --- |
| 数据驱动 | 列表 / 详情 / 搜索全部通过 `fetch` 调用接口渲染，详情页用 `URLSearchParams` 解析 `?id=` |
| 登录鉴权 | scrypt 加盐密码哈希 + HMAC 签名 token（7 天），401 统一清登录态，后台 403 拦截 |
| 图形验证码 | canvas 绘制 4 位随机字符（颜色 / 旋转 / 干扰线 / 噪点），点击刷新 |
| 交互效果 | 轮播图（自动 + 拖拽）、tab 选项卡、滚动监听吸顶 + 返回顶部、搜索历史 localStorage、表单校验、搜索过滤、加载更多 |
| 动画 | CSS transition（卡片悬停、按钮反馈）、animation（指示点呼吸、卡片错峰入场）、canvas（验证码、首页背景绘制、后台图表） |
| 后台 CRUD | 视频 / 分类 / 用户 3 个实体，均支持列表、搜索、分页、新增 / 编辑 / 删除 |
| 角色区分 | 管理员：个人中心显示角色徽标与管理员专区、后台全部菜单、前台可见未上架内容（海报带「未上架」角标）；普通用户：无管理员专区、后台仅视频管理、前台只看已上架内容 |
| 仪表盘 | 4 张统计卡片 + canvas 手绘柱状图（分类内容数量）与折线图（近 7 天新增用户），数据来自 `/api/admin/stat/overview` |
| LLM 能力 | 「问AI」页面多轮对话 + SSE 流式输出；配置 `LLM_API_KEY` 时调用真实大模型，未配置时用数据库影视知识降级回答 |
| 规范 | 类名 / 变量 / 函数 / 表名 `cyr_` 前缀；前端零 CDN、零第三方库，图片与 iconfont 全部本地 |

## 五、说明

- 本项目为课程作业，后端 `cors` 全开、token 签名密钥写在 `backend/.env`，不适用于生产环境。
- `backend/.env`、`node_modules/` 已在 `.gitignore` 中排除，源码包不包含依赖与凭据。
