# cyr_database.md · 腾讯视频移动端复刻 数据库文档

> 姓名：陈禹燃 | 学号：24001010325 |
> 时间：2026-12-10 | 大模型：DeepSeek-V4.1-Flash
> 后端路径：路径 A（Node.js + Express + MySQL）
> 数据库：MySQL 9.0 · 库名 `cyr_tencent` · 字符集 `utf8mb4`

本文件按执行顺序记录建库、建表与测试数据 SQL，**仅凭本文件即可在新机器上完整重建数据库**。

---

## 一、数据库概况

| 项目 | 内容 |
| --- | --- |
| 数据库类型 | MySQL 9.0（InnoDB，utf8mb4_unicode_ci） |
| 库名 | `cyr_tencent` |
| 连接配置 | `backend/.env` 中的 `DB_USER`、`DB_PASSWORD`、`DB_HOST`、`DB_NAME` |
| 连接驱动 | `mysql2/promise` 连接池（`backend/config/cyr_db.js`） |
| 初始化脚本 | `backend/scripts/cyr_init_db.js`（`npm run initdb`，幂等：已有数据时跳过种子写入） |
| 表数量 | 4 张：`cyr_category` / `cyr_video` / `cyr_user` / `cyr_favorite` |
| 命名约定 | 表名、索引名、约束名统一 `cyr_` 前缀 |

### 实体关系

```
cyr_user 1 ──── N cyr_favorite N ──── 1 cyr_video
cyr_category 1 ──── N cyr_video（按 cyr_video.type = cyr_category.name 逻辑关联）
```

- `cyr_favorite` 通过 `user_id`、`video_id` 关联用户与内容，并建立 `UNIQUE(user_id, video_id)`，避免重复追剧。
- `cyr_video.type` 保存分类名称，与 `cyr_category.name` 对应，便于后台维护分类后前台直接按名称筛选。
- 删除用户或内容时，其追剧记录由外键 `ON DELETE CASCADE` 自动清理。

---

## 二、建库与建表 SQL（按执行顺序）

```sql
-- 1. 创建数据库
CREATE DATABASE IF NOT EXISTS `cyr_tencent`
  DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci;
USE `cyr_tencent`;

-- 2. 分类表
CREATE TABLE IF NOT EXISTS `cyr_category` (
  `id` int unsigned NOT NULL AUTO_INCREMENT COMMENT '分类主键',
  `name` varchar(20) NOT NULL COMMENT '分类名称',
  `sort` int NOT NULL DEFAULT '0' COMMENT '排序值，越小越靠前',
  PRIMARY KEY (`id`),
  UNIQUE KEY `cyr_uk_category_name` (`name`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='前台频道分类表';

-- 3. 视频内容表
CREATE TABLE IF NOT EXISTS `cyr_video` (
  `id` int unsigned NOT NULL AUTO_INCREMENT COMMENT '内容主键',
  `title` varchar(60) NOT NULL COMMENT '片名',
  `type` varchar(20) NOT NULL COMMENT '类型（对应 cyr_category.name）',
  `poster` varchar(200) DEFAULT '' COMMENT '竖版海报路径',
  `hero` varchar(200) DEFAULT '' COMMENT '横版大图路径',
  `score` decimal(3,1) DEFAULT '0.0' COMMENT '评分',
  `year` varchar(10) DEFAULT '' COMMENT '年份',
  `region` varchar(20) DEFAULT '' COMMENT '地区',
  `episodes` varchar(30) DEFAULT '' COMMENT '集数 / 片长',
  `description` text COMMENT '内容简介',
  `cast_list` text COMMENT '演员数组 JSON',
  `tag_list` text COMMENT '标签数组 JSON',
  `rank_text` varchar(40) DEFAULT '' COMMENT '榜单文案',
  `play_count` int unsigned NOT NULL DEFAULT '0' COMMENT '播放量',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '入库时间',
  PRIMARY KEY (`id`),
  KEY `cyr_idx_video_type` (`type`),
  KEY `cyr_idx_video_score` (`score`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='视频内容表';

-- 4. 用户表
CREATE TABLE IF NOT EXISTS `cyr_user` (
  `id` int unsigned NOT NULL AUTO_INCREMENT COMMENT '用户主键',
  `phone` char(11) NOT NULL COMMENT '手机号，登录账号',
  `nickname` varchar(20) NOT NULL COMMENT '昵称',
  `password_hash` char(128) NOT NULL COMMENT 'scrypt 密码哈希',
  `salt` char(32) NOT NULL COMMENT '密码盐',
  `role` enum('user','admin') NOT NULL DEFAULT 'user' COMMENT '角色',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '注册时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `cyr_uk_user_phone` (`phone`),
  KEY `cyr_idx_user_created` (`created_at`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户表';

-- 5. 追剧（收藏）表
CREATE TABLE IF NOT EXISTS `cyr_favorite` (
  `id` int unsigned NOT NULL AUTO_INCREMENT COMMENT '追剧主键',
  `user_id` int unsigned NOT NULL COMMENT '用户 id',
  `video_id` int unsigned NOT NULL COMMENT '视频 id',
  `created_at` datetime NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '追剧时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `cyr_uk_favorite` (`user_id`,`video_id`),
  KEY `cyr_idx_favorite_user` (`user_id`),
  KEY `cyr_idx_favorite_video` (`video_id`),
  CONSTRAINT `cyr_fk_favorite_user` FOREIGN KEY (`user_id`) REFERENCES `cyr_user` (`id`) ON DELETE CASCADE,
  CONSTRAINT `cyr_fk_favorite_video` FOREIGN KEY (`video_id`) REFERENCES `cyr_video` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户追剧表';
```

---

## 三、表结构说明

### 3.1 cyr_category（分类表，8 条）

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| id | int unsigned | PK, AI | 分类主键 |
| name | varchar(20) | NOT NULL, UNIQUE | 分类名称，与 `cyr_video.type` 对应 |
| sort | int | DEFAULT 0 | 排序值，越小越靠前 |

### 3.2 cyr_video（视频内容表，12 条）

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| id | int unsigned | PK, AI | 详情页 `detail.html?id=` 使用 |
| title | varchar(60) | NOT NULL | 片名 |
| type | varchar(20) | NOT NULL, INDEX | 类型 |
| poster | varchar(200) | 可空 | 竖版海报，如 `images/card1.png` |
| hero | varchar(200) | 可空 | 横版大图，首页轮播使用 |
| score | decimal(3,1) | 可空 | 评分 |
| year | varchar(10) | 可空 | 年份 |
| region | varchar(20) | 可空 | 地区 |
| episodes | varchar(30) | 可空 | 集数 / 片长描述 |
| description | text | 可空 | 内容简介 |
| cast_list | text | 可空 | 演员数组 JSON，如 `["李一桐","王佳佳"]` |
| tag_list | text | 可空 | 标签数组 JSON，如 `["古装","悬疑"]` |
| rank_text | varchar(40) | 可空 | 榜单文案 |
| play_count | int unsigned | DEFAULT 0 | 播放量 |
| created_at | datetime | DEFAULT CURRENT_TIMESTAMP | 入库时间 |

> 接口返回时 `cast_list` / `tag_list` 会被解析成 `cast` / `tags` 数组，并补充 `desc` 字段与 `description` 保持一致，前端无需二次转换。

### 3.3 cyr_user（用户表，8 条）

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| id | int unsigned | PK, AI | 用户主键 |
| phone | char(11) | NOT NULL, UNIQUE | 手机号，登录账号 |
| nickname | varchar(20) | NOT NULL | 昵称 |
| password_hash | char(128) | NOT NULL | `scryptSync(password, salt, 64)` 的十六进制 |
| salt | char(32) | NOT NULL | 16 字节随机盐（十六进制） |
| role | enum('user','admin') | DEFAULT 'user' | 角色，后台鉴权依据 |
| created_at | datetime | DEFAULT CURRENT_TIMESTAMP | 注册时间，仪表盘近 7 天折线图数据来源 |

### 3.4 cyr_favorite（追剧表，13 条）

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| id | int unsigned | PK, AI | 主键 |
| user_id | int unsigned | NOT NULL, FK | 关联 `cyr_user.id`，级联删除 |
| video_id | int unsigned | NOT NULL, FK | 关联 `cyr_video.id`，级联删除 |
| created_at | datetime | DEFAULT CURRENT_TIMESTAMP | 追剧时间 |
| — | — | UNIQUE(user_id, video_id) | 同一用户同一内容仅一条 |

### 3.5 索引与约束

| 名称 | 类型 | 表 | 字段 | 用途 |
| --- | --- | --- | --- | --- |
| cyr_uk_category_name | UNIQUE | cyr_category | name | 分类重名校验 |
| cyr_idx_video_type | INDEX | cyr_video | type | 分类筛选 |
| cyr_idx_video_score | INDEX | cyr_video | score | 评分排序 |
| cyr_uk_user_phone | UNIQUE | cyr_user | phone | 注册手机号唯一 |
| cyr_idx_user_created | INDEX | cyr_user | created_at | 近 7 天统计 |
| cyr_uk_favorite | UNIQUE | cyr_favorite | user_id, video_id | 防重复追剧 |
| cyr_idx_favorite_user | INDEX | cyr_favorite | user_id | 查询我的追剧 |
| cyr_idx_favorite_video | INDEX | cyr_favorite | video_id | 级联删除与统计 |
| cyr_fk_favorite_user | FOREIGN KEY | cyr_favorite | user_id | 关联用户 |
| cyr_fk_favorite_video | FOREIGN KEY | cyr_favorite | video_id | 关联视频 |

---

## 四、测试数据 INSERT（按执行顺序，可直接执行）

### 4.1 分类（8 条）

```sql
INSERT INTO `cyr_category` (`id`, `name`, `sort`) VALUES (1, '电视剧', 1);
INSERT INTO `cyr_category` (`id`, `name`, `sort`) VALUES (2, '电影', 2);
INSERT INTO `cyr_category` (`id`, `name`, `sort`) VALUES (3, '综艺', 3);
INSERT INTO `cyr_category` (`id`, `name`, `sort`) VALUES (4, '动漫', 4);
INSERT INTO `cyr_category` (`id`, `name`, `sort`) VALUES (5, '少儿', 5);
INSERT INTO `cyr_category` (`id`, `name`, `sort`) VALUES (6, '纪录片', 6);
INSERT INTO `cyr_category` (`id`, `name`, `sort`) VALUES (7, '短剧', 7);
INSERT INTO `cyr_category` (`id`, `name`, `sort`) VALUES (8, '体育', 8);
```

### 4.2 视频（12 条）

```sql
INSERT INTO `cyr_video` (`id`, `title`, `type`, `poster`, `hero`, `score`, `year`, `region`, `episodes`, `description`, `cast_list`, `tag_list`, `rank_text`, `play_count`) VALUES (1, '美人余', '电视剧', 'images/card10.png', 'images/card10.png', '9.2', '2026', '中国大陆', '更新至 32 集', '江南小城的余姓绣娘，因一幅失传的绣谱卷入豪门旧案。她凭着一手绝活与过人的心计，在深宅与商行之间步步为营，既要守住祖辈的清白，也要为枉死的亲人讨回公道。针线之下，藏着的是二十年前那桩无人敢提的旧事。', '["李一桐","王佳佳","常华森","曾梦雪"]', '["古装","悬疑","家族","独播"]', '电视剧热播榜第1名', 161284);
INSERT INTO `cyr_video` (`id`, `title`, `type`, `poster`, `hero`, `score`, `year`, `region`, `episodes`, `description`, `cast_list`, `tag_list`, `rank_text`, `play_count`) VALUES (2, '现在就出发4', '综艺', 'images/card1.png', 'images/card1.png', '8.9', '2026', '中国大陆', '更新至 第9期', '几位常驻嘉宾再次背上行囊，从西北戈壁走到东海渔村，一路靠着临时组队与即兴游戏换取食宿。没有剧本，只有真实的狼狈和大笑，他们要在陌生的地方重新认识彼此，也把一路的风景与善意带回镜头前。', '["沈腾","白敬亭","贾冰","宋亚轩"]', '["真人秀","旅行","爆笑","独播"]', '综艺热播榜第1名', 745384);
INSERT INTO `cyr_video` (`id`, `title`, `type`, `poster`, `hero`, `score`, `year`, `region`, `episodes`, `description`, `cast_list`, `tag_list`, `rank_text`, `play_count`) VALUES (3, '斗破苍穹年番', '动漫', 'images/card2.png', 'images/card2.png', '9.4', '2026', '中国大陆', '更新至 215 集', '萧炎自魔兽山脉归来，修为再攀新境，却在加玛帝国的风起云涌中被推上风口。药老的行踪、魂殿的阴影、古族的恩怨层层揭开，少年握紧陨落心炎，要在群雄环伺的乱世里，为师长与故人讨一个说法。', '["不一","陈奕雯","黑石稔","冯骏骅"]', '["玄幻","热血","升级","国漫"]', '动漫热搜榜第1名', 419913);
INSERT INTO `cyr_video` (`id`, `title`, `type`, `poster`, `hero`, `score`, `year`, `region`, `episodes`, `description`, `cast_list`, `tag_list`, `rank_text`, `play_count`) VALUES (4, '兰香如故', '电视剧', 'images/card3.png', 'images/card3.png', '8.7', '2025', '中国大陆', '全 40 集', '民国年间，兰家独女从海外学成归来，接手濒临破产的香料铺子。她以新式配方与旧派商帮周旋，在乱世里撑起一门生意，也在一桩桩香方失窃案中，重新读懂父亲留下的那本手札与半生的隐忍。', '["谭松韵","刘学义","李梦","郑合惠子"]', '["年代","家族","商战","会员全集"]', '电视剧会员榜第2名', 636407);
INSERT INTO `cyr_video` (`id`, `title`, `type`, `poster`, `hero`, `score`, `year`, `region`, `episodes`, `description`, `cast_list`, `tag_list`, `rank_text`, `play_count`) VALUES (5, '功夫女足', '电影', 'images/card4.png', 'images/card4.png', '8.5', '2026', '中国香港', '片长 118 分钟', '一支被解散多年的女子足球队，因一场荒诞的友谊赛重新集结。昔日的队友如今各奔生活，有人开起了拳馆，有人在菜市场讨生活。她们用最土的办法训练，把少林拳脚踢进绿茵场，只为赢回那口气。', '["张小斐","迪丽热巴","张艺兴","刘嘉玲"]', '["喜剧","运动","励志","燃"]', '电影热播榜第1名', 510250);
INSERT INTO `cyr_video` (`id`, `title`, `type`, `poster`, `hero`, `score`, `year`, `region`, `episodes`, `description`, `cast_list`, `tag_list`, `rank_text`, `play_count`) VALUES (6, '给阿嬷的情书', '电影', 'images/card5.png', 'images/card5.png', '9.3', '2025', '中国大陆', '片长 126 分钟', '孙女在整理老屋时，翻出一沓从未寄出的信。信里是阿嬷年轻时与一位船工的故事，跨越海峡、跨越半生。她循着地址一路南寻，把那些没说完的话，替阿嬷送到了风里，也送回了自己心里。', '["李思潼","王彦桐","吴少卿","郑润奇"]', '["剧情","亲情","催泪","口碑"]', '电影口碑榜第1名', 629018);
INSERT INTO `cyr_video` (`id`, `title`, `type`, `poster`, `hero`, `score`, `year`, `region`, `episodes`, `description`, `cast_list`, `tag_list`, `rank_text`, `play_count`) VALUES (7, '蒸蒸日上', '电视剧', 'images/card6.png', 'images/card6.png', '8.4', '2026', '中国大陆', '更新至 24 集', '东北小城的一家老饭馆，迎来了一位从大城市回来的女律师。她替街坊打官司，也替自家守着那口老灶。热气腾腾的包子铺背后，是一群人咬牙把日子过下去的故事，烟火气里藏着不服输的骨头。', '["王皓","高叶","韩东君","王丽娜"]', '["都市","生活","喜剧","东北"]', '电视剧飙升榜第1名', 288212);
INSERT INTO `cyr_video` (`id`, `title`, `type`, `poster`, `hero`, `score`, `year`, `region`, `episodes`, `description`, `cast_list`, `tag_list`, `rank_text`, `play_count`) VALUES (8, '熊出没·伴我熊芯', '少儿', 'images/card7.png', 'images/card7.png', '9.0', '2025', '中国大陆', '全 52 集', '光头强在森林里捡到一只迷路的小熊崽，熊大熊二只好临时当起了奶爸。他们教它找蜂蜜、躲陷阱、认星星，也在一场突如其来的山火里，学会了什么叫真正的守护。森林依旧热闹，笑声里多了几分温柔。', '["张伟","张秉君","谭笑","缪莹莹"]', '["动画","合家欢","冒险","少儿"]', '少儿热播榜第1名', 356243);
INSERT INTO `cyr_video` (`id`, `title`, `type`, `poster`, `hero`, `score`, `year`, `region`, `episodes`, `description`, `cast_list`, `tag_list`, `rank_text`, `play_count`) VALUES (9, '风生水起', '综艺', 'images/card8.png', 'images/card8.png', '8.2', '2026', '中国大陆', '更新至 第6期', '一群年轻人扎进沿海小城，从零开始盘下一间濒临倒闭的老店。选品、装修、吆喝、算账，全凭自己。镜头不回避亏损与争吵，也记录下第一笔盈利时的雀跃，这是一场关于生意、也关于成长的真实试验。', '["韩东君","傅菁","王伊瑶","尹铸胜"]', '["经营","真人秀","创业","职场"]', '综艺热度榜第3名', 309348);
INSERT INTO `cyr_video` (`id`, `title`, `type`, `poster`, `hero`, `score`, `year`, `region`, `episodes`, `description`, `cast_list`, `tag_list`, `rank_text`, `play_count`) VALUES (10, '三体', '电视剧', 'images/card9.png', 'images/card9.png', '9.5', '2024', '中国大陆', '全 30 集', '纳米科学家汪淼被卷入一连串离奇的科学家自杀事件，眼前不断浮现的倒计时把他推向一个秘密组织。随着《三体》游戏的真相浮出水面，人类第一次意识到，宇宙深处有一双眼睛，已经注视了这片文明四十年。', '["张鲁一","于和伟","陈瑾","王子文"]', '["科幻","悬疑","硬核","经典"]', '科幻剧口碑榜第1名', 919655);
INSERT INTO `cyr_video` (`id`, `title`, `type`, `poster`, `hero`, `score`, `year`, `region`, `episodes`, `description`, `cast_list`, `tag_list`, `rank_text`, `play_count`) VALUES (11, '庆余年2', '电视剧', 'images/card10.png', 'images/card10.png', '9.1', '2024', '中国大陆', '全 36 集', '范闲自北齐归来，京都的棋局比从前更凶险。朝堂之上暗流涌动，庆帝的心思深不可测，身边的故人各有立场。他要在权谋与情义之间找到那条窄路，护住想护的人，也把藏在庙堂之下的秘密一层层揭开。', '["张若昀","李沁","陈道明","吴刚"]', '["古装","权谋","爽剧","大IP"]', '电视剧热搜榜第2名', 608297);
INSERT INTO `cyr_video` (`id`, `title`, `type`, `poster`, `hero`, `score`, `year`, `region`, `episodes`, `description`, `cast_list`, `tag_list`, `rank_text`, `play_count`) VALUES (12, '深海', '动漫', 'images/card8.png', 'images/card8.png', '9.2', '2023', '中国大陆', '片长 112 分钟', '一个沉默的小女孩在海上漂泊，误入一艘五彩斑斓的深海大饭店。那里有会说话的鱼、贪吃的水母和一只总在找妈妈的南河。梦境越绚烂，现实越沉重，她要在醒来之前，学会对这个世界说一句我不怕。', '["苏鑫","王亭文","滕奎兴","杨婷"]', '["动画","奇幻","治愈","国漫"]', '动画电影口碑榜第1名', 347340);
```

### 4.3 用户（8 条）

密码不存明文，均为 `scryptSync(明文, salt, 64)` 的十六进制；下表哈希可直接插入并使用对应明文登录。

| id | 手机号 | 昵称 | 角色 | 明文密码 |
| --- | --- | --- | --- | --- |
| 1 | 13800000000 | 管理员 | admin | admin123 |
| 2 | 13900000000 | 测试用户 | user | 123456 |
| 3 | 13911112222 | 追剧小能手 | user | 123456 |
| 4 | 13922223333 | 周末看片 | user | 123456 |
| 5 | 13933334444 | 悬疑爱好者 | user | 123456 |
| 6 | 13944445555 | 国漫加油 | user | 123456 |
| 7 | 13955556666 | 综艺常驻 | user | 123456 |
| 8 | 13966667777 | 电影收藏家 | user | 123456 |

```sql
INSERT INTO `cyr_user` (`id`, `phone`, `nickname`, `password_hash`, `salt`, `role`, `created_at`) VALUES (1, '13800000000', '管理员', '7f6cdf0481fb2947577b4ead7bb4dfb19f9d2ff3ab25c186ceb9557e71ef93f4a49d4f2de45a0c1217774aeb6f58366297bac503b80be20f97c898cc7a157f50', '98a70ffd4453f4ca9f1ff88c3b6ebda2', 'admin', '2026-10-31 14:26:40');
INSERT INTO `cyr_user` (`id`, `phone`, `nickname`, `password_hash`, `salt`, `role`, `created_at`) VALUES (2, '13900000000', '测试用户', '7f18ade57ca4dceb79af8b2b36a41915da9e2a0921418f7a447589e0a79f4c438bc19bb421a35fca5cbb9fbde3a130fe840afbf5c276a422952ac3fe889f989f', 'dc64916e7e99346d6dac637a1cacf422', 'user', '2026-12-04 14:26:40');
INSERT INTO `cyr_user` (`id`, `phone`, `nickname`, `password_hash`, `salt`, `role`, `created_at`) VALUES (3, '13911112222', '追剧小能手', 'be3d0bd6f5bd548fa4ce29d53b43e83a355be2da1b087507ce957a913b05036e3498f696efe6fddea1650c54243d521435ff06ceb284c4250857f0c328d8fb18', '57e8117fb0ac643e0563fb32444fadc7', 'user', '2026-12-05 14:26:40');
INSERT INTO `cyr_user` (`id`, `phone`, `nickname`, `password_hash`, `salt`, `role`, `created_at`) VALUES (4, '13922223333', '周末看片', '4d3f48c05a2f2be0dd6639ccb117a5a80bd7042cb525e0042a563b372d5fff0750712da6f4bc10cdef5ffc92a036b5b4bdca7d58b6002c460420272ceeb1b5da', 'ea4159b54c77c5a10321b75dd0998898', 'user', '2026-12-06 14:26:40');
INSERT INTO `cyr_user` (`id`, `phone`, `nickname`, `password_hash`, `salt`, `role`, `created_at`) VALUES (5, '13933334444', '悬疑爱好者', 'd8451dc443eb4ca2857690f3bdcd5dfb0bd47560dc688b0e05cb5f97fb4363dd08e88c4ec4d3fe75aeb30383283ab0355614cdb2bf09bc5c873ebab8785f20b7', '62fa244c66605d04a31365b62effd441', 'user', '2026-12-07 14:26:40');
INSERT INTO `cyr_user` (`id`, `phone`, `nickname`, `password_hash`, `salt`, `role`, `created_at`) VALUES (6, '13944445555', '国漫加油', '4ebebe594aad6596fc238239670fbea9e8b14e87acb8ebee8866410649df4520031c5677e742e6c6b9791e43672eae6f285970e9ca128c5a545be38041ddae4d', 'e8540a1b570b41f9d626df2822eba3e0', 'user', '2026-12-08 14:26:40');
INSERT INTO `cyr_user` (`id`, `phone`, `nickname`, `password_hash`, `salt`, `role`, `created_at`) VALUES (7, '13955556666', '综艺常驻', '4512c133f9617a706f81aa3c320478e586f57112ee1d9f0c16228d4fa0915fe72507a47d0f38fa089d6a527e8088ea0f3e3819a91323f85d0367b38efb5d3c5c', '29758c0e9cbb13ea3e914c9d5b922701', 'user', '2026-12-09 14:26:40');
INSERT INTO `cyr_user` (`id`, `phone`, `nickname`, `password_hash`, `salt`, `role`, `created_at`) VALUES (8, '13966667777', '电影收藏家', 'a4ea0e53df4e92b2993291acceabb7cf38825effdf50ade8952392c0313ecc83109b60a010aebea7a188324ed06294382473cfba6001371d0f4b33386219a249', 'f9fcdb71a0d69527c4644aa7816e7f10', 'user', '2026-12-10 14:26:40');
```

### 4.4 追剧记录（13 条）

```sql
INSERT INTO `cyr_favorite` (`id`, `user_id`, `video_id`, `created_at`) VALUES (1, 2, 1, '2026-12-10 14:26:40');
INSERT INTO `cyr_favorite` (`id`, `user_id`, `video_id`, `created_at`) VALUES (2, 2, 2, '2026-12-10 14:26:40');
INSERT INTO `cyr_favorite` (`id`, `user_id`, `video_id`, `created_at`) VALUES (3, 2, 3, '2026-12-10 14:26:40');
INSERT INTO `cyr_favorite` (`id`, `user_id`, `video_id`, `created_at`) VALUES (4, 3, 4, '2026-12-10 14:26:40');
INSERT INTO `cyr_favorite` (`id`, `user_id`, `video_id`, `created_at`) VALUES (5, 3, 5, '2026-12-10 14:26:40');
INSERT INTO `cyr_favorite` (`id`, `user_id`, `video_id`, `created_at`) VALUES (6, 4, 6, '2026-12-10 14:26:40');
INSERT INTO `cyr_favorite` (`id`, `user_id`, `video_id`, `created_at`) VALUES (7, 4, 7, '2026-12-10 14:26:40');
INSERT INTO `cyr_favorite` (`id`, `user_id`, `video_id`, `created_at`) VALUES (8, 5, 8, '2026-12-10 14:26:40');
INSERT INTO `cyr_favorite` (`id`, `user_id`, `video_id`, `created_at`) VALUES (9, 5, 9, '2026-12-10 14:26:40');
INSERT INTO `cyr_favorite` (`id`, `user_id`, `video_id`, `created_at`) VALUES (10, 6, 10, '2026-12-10 14:26:40');
INSERT INTO `cyr_favorite` (`id`, `user_id`, `video_id`, `created_at`) VALUES (11, 6, 11, '2026-12-10 14:26:40');
INSERT INTO `cyr_favorite` (`id`, `user_id`, `video_id`, `created_at`) VALUES (12, 7, 12, '2026-12-10 14:26:40');
INSERT INTO `cyr_favorite` (`id`, `user_id`, `video_id`, `created_at`) VALUES (13, 1, 5, '2026-12-10 14:26:40');
```

---

## 五、在新机器上重建数据库

### 方式一：一条命令自动重建（推荐，与代码一致）

```powershell
cd backend
# 1) 确认 backend/.env 中的 DB_USER / DB_PASSWORD / DB_HOST / DB_NAME 已填好
# 2) 安装依赖
npm i
# 3) 建库建表并写入测试数据（幂等，可重复执行）
npm run initdb
# 4) 启动服务
npm start
```

### 方式二：执行本文件的 SQL

把「二、建库与建表 SQL」与「四、测试数据 INSERT」依次在 MySQL 客户端中执行，即可得到一个内容一致的数据库：

```powershell
mysql -uroot -p < cyr_database_full.sql
```

### 验证查询

```sql
USE cyr_tencent;
SELECT COUNT(*) FROM cyr_category;                    -- 8
SELECT COUNT(*) FROM cyr_video;                       -- 12
SELECT COUNT(*) FROM cyr_user;                        -- 8
SELECT COUNT(*) FROM cyr_favorite;                    -- 13
SELECT type, COUNT(*) FROM cyr_video GROUP BY type;   -- 各类内容数量（仪表盘柱状图）
SELECT DATE(created_at) d, COUNT(*) FROM cyr_user
  WHERE created_at >= DATE_SUB(CURDATE(), INTERVAL 6 DAY)
  GROUP BY d;                                         -- 近 7 天新增用户（仪表盘折线图）
```

---

## 六、数据安全说明

- 数据库连接凭据只存在于 `backend/.env`，`.env` 已加入 `.gitignore`，不随源码提交。
- 密码使用 scrypt 加盐哈希，接口与日志均不返回 `password_hash`、`salt`。
- 登录 token 为服务端 HMAC-SHA256 签名的无状态令牌（7 天有效），前端存 localStorage，请求携带 `Authorization: Bearer <token>`。
- 后台接口统一鉴权：未登录返回 401，非管理员返回 403。
- 内容图片全部位于 `frontend/images/`，路径以 `images/` 开头，随源码提交。


---

## 七、2026-12-10 追加：内容上架状态字段（管理员 / 普通用户可见内容区分）

> 需求：管理员能看到未上架内容，游客与普通用户只能看到已上架内容。按执行顺序追加以下 SQL（已执行）。

```sql
-- 1. 视频表增加上架状态字段，默认 1（已上架）
ALTER TABLE `cyr_video`
  ADD COLUMN `status` TINYINT NOT NULL DEFAULT 1 COMMENT '1 已上架 / 0 未上架（仅管理员可见）' AFTER `play_count`;

-- 2. 把两条内容设为未上架，用于演示角色差异
UPDATE `cyr_video` SET `status` = 0 WHERE `id` IN (7, 9);
```

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| status | tinyint | NOT NULL DEFAULT 1 | 1 已上架（所有人可见），0 未上架（仅管理员可见） |

- 新机器执行 `npm run initdb` 时会直接创建带 `status` 字段的表，并把「蒸蒸日上」「风生水起」两条写成 `status = 0`。
- 验证查询：

```sql
SELECT status, COUNT(*) FROM cyr_video GROUP BY status;  -- 1 => 10 条，0 => 2 条
```

- 修改时间：2026-12-10

---

## 八、2026-12-10 追加：观看历史表 cyr_history（与后端同步最新进度）

> 需求：观看历史页展示真实数据，登录后跨设备同步最新进度；当前演示数据为 14 条（内容见第九节）。

```sql
-- 1. 新建观看历史表：同一用户同一内容只保留一条，重复观看更新进度与时间
CREATE TABLE IF NOT EXISTS `cyr_history` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '观看历史主键',
  `user_id` INT UNSIGNED NOT NULL COMMENT '用户 id',
  `video_id` INT UNSIGNED NOT NULL COMMENT '视频 id',
  `episode` VARCHAR(30) NOT NULL DEFAULT '第01集' COMMENT '观看集数文案',
  `progress` TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '观看进度百分比 0-100',
  `updated_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '最近观看时间',
  PRIMARY KEY (`id`),
  UNIQUE KEY `cyr_uk_history` (`user_id`, `video_id`),
  KEY `cyr_idx_history_user` (`user_id`),
  KEY `cyr_idx_history_video` (`video_id`),
  CONSTRAINT `cyr_fk_history_user` FOREIGN KEY (`user_id`) REFERENCES `cyr_user` (`id`) ON DELETE CASCADE,
  CONSTRAINT `cyr_fk_history_video` FOREIGN KEY (`video_id`) REFERENCES `cyr_video` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户观看历史表';

-- 2. 测试数据（10 条，覆盖 7 个用户，时间从 2 小时前到 80 小时前，便于展示今天 / 昨天 / 更早分组）
INSERT INTO `cyr_history` (`user_id`, `video_id`, `episode`, `progress`, `updated_at`) VALUES
(2, 1,  '第12集',  33,  DATE_SUB(NOW(), INTERVAL 2 HOUR)),
(2, 3,  '第215集', 100, DATE_SUB(NOW(), INTERVAL 5 HOUR)),
(2, 2,  '第9期',   17,  DATE_SUB(NOW(), INTERVAL 26 HOUR)),
(3, 10, '第4集',   4,   DATE_SUB(NOW(), INTERVAL 30 HOUR)),
(3, 11, '第3集',   1,   DATE_SUB(NOW(), INTERVAL 30 HOUR)),
(4, 5,  '正片',    91,  DATE_SUB(NOW(), INTERVAL 31 HOUR)),
(5, 6,  '正片',    96,  DATE_SUB(NOW(), INTERVAL 32 HOUR)),
(6, 11, '第20集',  62,  DATE_SUB(NOW(), INTERVAL 50 HOUR)),
(7, 4,  '第8集',   45,  DATE_SUB(NOW(), INTERVAL 52 HOUR)),
(8, 12, '正片',    28,  DATE_SUB(NOW(), INTERVAL 80 HOUR));
```

| 字段 | 类型 | 约束 | 说明 |
| --- | --- | --- | --- |
| id | int unsigned | PK, AUTO_INCREMENT | 历史主键 |
| user_id | int unsigned | NOT NULL, 外键 | 用户 id，用户删除时级联删除 |
| video_id | int unsigned | NOT NULL, 外键 | 视频 id，内容删除时级联删除 |
| episode | varchar(30) | NOT NULL DEFAULT '第01集' | 最近观看的集数文案 |
| progress | tinyint unsigned | NOT NULL DEFAULT 0 | 观看进度百分比 0-100，100 表示已看完 |
| updated_at | datetime | NOT NULL | 最近观看时间，列表按它倒序分组 |

- `cyr_uk_history (user_id, video_id)` 唯一键保证「一个用户 + 一部内容」只有一条记录，接口用 `ON DUPLICATE KEY UPDATE` 覆盖为最新集数与进度。
- 新机器执行 `npm run initdb` 会自动建表并写入演示数据（当前为 14 条，见第九节）。
- 验证查询：

```sql
SELECT user_id, video_id, episode, progress, updated_at
FROM cyr_history ORDER BY updated_at DESC;   -- 共 14 条

SELECT user_id, COUNT(*) FROM cyr_history GROUP BY user_id;  -- 用户 1、用户 2 各 7 条
```

- 修改时间：2026-12-10

---

## 九、2026-12-10 追加：观看历史内容改为参考图剧集（7 部内容 + 14 条历史）

> 需求：观看历史与个人中心观看历史卡片的内容要和参考截图一致，图片使用提供的 7 张横版海报。
> 海报已存入 `frontend/images/cyr_his1.jpg` ~ `cyr_his7.jpg`（画面自带 独播 / VIP 与 全N集 / 评分角标，前端不再叠加角标）。

```sql
-- 1. 新增 7 部演示内容（id 由自增分配；重复执行前先按片名查重）
INSERT INTO `cyr_video`
(`title`, `type`, `poster`, `hero`, `score`, `year`, `region`, `episodes`, `description`, `cast_list`, `tag_list`, `rank_text`, `play_count`, `status`)
VALUES
('尚公主',   '电视剧', 'images/cyr_his1.jpg', 'images/cyr_his1.jpg', 8.7, '2026', '中国大陆', '全 40 集', '大梁最受宠的公主被迫远嫁敌国……', '["孟子义","李昀锐","孔雪儿","张康乐"]', '["古装","爱情","权谋","独播"]', '电视剧古装榜第1名', 532117, 1),
('子夜归',   '电视剧', 'images/cyr_his2.jpg', 'images/cyr_his2.jpg', 8.9, '2026', '中国大陆', '全 38 集', '长安城每逢子夜便有人无故失踪……', '["田曦薇","许凯","王弘毅","李佳琦"]', '["古装","奇幻","悬疑","独播"]', '电视剧奇幻榜第1名', 418905, 1),
('一见你就笑', '综艺',  'images/cyr_his3.jpg', 'images/cyr_his3.jpg', 8.5, '2026', '中国大陆', '全 20 期', '一群高甜又搞笑的年轻人凑在一起……', '["刘浩存","王安宇","孙珍妮","王勉"]', '["真人秀","喜剧","恋爱","独播"]', '综艺热播榜第2名', 376420, 1),
('潜行',     '电影',   'images/cyr_his4.jpg', 'images/cyr_his4.jpg', 8.8, '2025', '中国香港', '片长 118 分钟', '卧底警员在毒枭集团潜伏七年……', '["刘德华","林家栋","彭于晏","刘雅瑟"]', '["犯罪","动作","卧底","VIP"]', '电影犯罪榜第1名', 690233, 1),
('风暴',     '电影',   'images/cyr_his5.jpg', 'images/cyr_his5.jpg', 8.9, '2025', '中国香港', '片长 106 分钟', '重案组督察在一次失败的抓捕后背负污名……', '["刘德华","古天乐","吴镇宇","袁泉"]', '["动作","警匪","枪战","VIP"]', '电影动作榜第2名', 645810, 1),
('追龙',     '电影',   'images/cyr_his6.jpg', 'images/cyr_his6.jpg', 9.4, '2025', '中国香港', '片长 128 分钟', '六十年代的九龙城寨，两个一无所有的年轻人……', '["甄子丹","刘德华","郑则仕","姜皓文"]', '["犯罪","传记","港片","VIP"]', '电影口碑榜第1名', 812649, 1),
('恶行之外', '电影',   'images/cyr_his7.jpg', 'images/cyr_his7.jpg', 7.7, '2026', '中国香港', '片长 112 分钟', '一桩看似普通的车祸牵出连环命案……', '["古天乐","林家栋","林嘉欣","张继聪"]', '["犯罪","悬疑","复仇","VIP"]', '电影悬疑榜第3名', 508372, 1);

-- 2. 重置观看历史（旧的演示记录已清空），按片名关联视频 id
DELETE FROM `cyr_history`;

-- 3. 管理员（user_id = 1）与测试用户（user_id = 2）各写入 7 条，集数、进度与时间均与参考截图一致
INSERT INTO `cyr_history` (`user_id`, `video_id`, `episode`, `progress`, `updated_at`)
SELECT 2, `id`, '第01集', 33, '2025-10-24 20:26:00' FROM `cyr_video` WHERE `title` = '尚公主'
UNION ALL SELECT 2, `id`, '第38集', 100, '2025-02-12 22:13:00' FROM `cyr_video` WHERE `title` = '子夜归'
UNION ALL SELECT 2, `id`, '第7期',  17,  '2025-02-12 17:43:00' FROM `cyr_video` WHERE `title` = '一见你就笑'
UNION ALL SELECT 2, `id`, '',       4,   '2025-02-03 13:37:00' FROM `cyr_video` WHERE `title` = '潜行'
UNION ALL SELECT 2, `id`, '',       1,   '2025-02-03 13:36:59' FROM `cyr_video` WHERE `title` = '风暴'
UNION ALL SELECT 2, `id`, '',       91,  '2025-02-03 13:34:00' FROM `cyr_video` WHERE `title` = '追龙'
UNION ALL SELECT 2, `id`, '',       96,  '2025-02-03 13:31:00' FROM `cyr_video` WHERE `title` = '恶行之外'
UNION ALL SELECT 1, `id`, '第01集', 33,  '2025-10-24 20:26:00' FROM `cyr_video` WHERE `title` = '尚公主'
UNION ALL SELECT 1, `id`, '第38集', 100, '2025-02-12 22:13:00' FROM `cyr_video` WHERE `title` = '子夜归'
UNION ALL SELECT 1, `id`, '第7期',  17,  '2025-02-12 17:43:00' FROM `cyr_video` WHERE `title` = '一见你就笑'
UNION ALL SELECT 1, `id`, '',       4,   '2025-02-03 13:37:00' FROM `cyr_video` WHERE `title` = '潜行'
UNION ALL SELECT 1, `id`, '',       1,   '2025-02-03 13:36:59' FROM `cyr_video` WHERE `title` = '风暴'
UNION ALL SELECT 1, `id`, '',       91,  '2025-02-03 13:34:00' FROM `cyr_video` WHERE `title` = '追龙'
UNION ALL SELECT 1, `id`, '',       96,  '2025-02-03 13:31:00' FROM `cyr_video` WHERE `title` = '恶行之外';
```

- 说明：`episode` 为空表示电影正片，前端只显示「观看至 N%」；电视剧 / 综艺显示「第N集 / 第N期 · 观看至 N%」或「已看完」。
- 7 条记录按 `updated_at DESC` 排序后都落在「更早」分组，与参考截图一致。
- 新机器执行 `npm run initdb` 会按 `cyrVideos` 数组顺序建好 19 部内容，并按片名关联写入这 14 条观看历史。
- 验证查询：

```sql
SELECT v.title, h.episode, h.progress, h.updated_at
FROM cyr_history h JOIN cyr_video v ON v.id = h.video_id
WHERE h.user_id = 2 ORDER BY h.updated_at DESC;   -- 7 条，顺序为 尚公主 → 子夜归 → 一见你就笑 → 潜行 → 风暴 → 追龙 → 恶行之外
```

- 修改时间：2026-12-10

---

## 九、页面入口表（2026-12-10 新增）

> 侧边栏与个人中心的入口改由数据库驱动：`cyr_entry_group` 存分组（卡片），
> `cyr_entry` 存分组内的条目（签到格 / 任务 / 服务 / 菜单项）。
> 后台「入口管理」页直接读写这两张表，前台刷新即生效。

### 9.1 建表

```sql
-- 1. 入口分组表：一条记录对应前台一张卡片
CREATE TABLE IF NOT EXISTS `cyr_entry_group` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '分组主键',
  `module` ENUM('sidebar','profile_action','profile_menu') NOT NULL COMMENT '所属模块：侧边栏 / 个人中心快捷入口 / 个人中心功能菜单',
  `title` VARCHAR(30) NOT NULL COMMENT '分组标题',
  `subtitle` VARCHAR(60) NOT NULL DEFAULT '' COMMENT '分组副标题',
  `icon` VARCHAR(20) NOT NULL DEFAULT '' COMMENT '图标键名（与前端图标表对应）',
  `icon_style` ENUM('none','gold','orange','gray') NOT NULL DEFAULT 'none' COMMENT '图标底色',
  `layout` ENUM('coins','collapse','grid','actions','menu') NOT NULL DEFAULT 'grid' COMMENT '渲染布局',
  `more_text` VARCHAR(20) NOT NULL DEFAULT '' COMMENT '卡片底部更多按钮文案，留空不显示',
  `sort_order` INT NOT NULL DEFAULT 0 COMMENT '排序值，越小越靠前',
  `status` TINYINT NOT NULL DEFAULT 1 COMMENT '1 启用 / 0 停用',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`),
  KEY `cyr_idx_entry_group_module` (`module`, `status`)
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='页面入口分组表（侧边栏 / 个人中心）';

-- 2. 入口条目表：分组内的一格 / 一行
CREATE TABLE IF NOT EXISTS `cyr_entry` (
  `id` INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '条目主键',
  `group_id` INT UNSIGNED NOT NULL COMMENT '所属分组 id',
  `title` VARCHAR(40) NOT NULL COMMENT '条目名称（签到格则存标签）',
  `subtitle` VARCHAR(80) NOT NULL DEFAULT '' COMMENT '副标题 / 未配置链接时的提示文案',
  `icon` VARCHAR(20) NOT NULL DEFAULT '' COMMENT '图标键名',
  `action_text` VARCHAR(20) NOT NULL DEFAULT '' COMMENT '按钮文案（金币任务胶囊）',
  `link` VARCHAR(200) NOT NULL DEFAULT '' COMMENT '跳转地址，留空则点击弹出提示',
  `badge` VARCHAR(12) NOT NULL DEFAULT '' COMMENT '金币数字等角标',
  `highlight` TINYINT NOT NULL DEFAULT 0 COMMENT '1 高亮（今日签到）',
  `sort_order` INT NOT NULL DEFAULT 0 COMMENT '排序值，越小越靠前',
  `status` TINYINT NOT NULL DEFAULT 1 COMMENT '1 启用 / 0 停用',
  `created_at` DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '创建时间',
  PRIMARY KEY (`id`),
  KEY `cyr_idx_entry_group` (`group_id`, `status`),
  CONSTRAINT `cyr_fk_entry_group` FOREIGN KEY (`group_id`) REFERENCES `cyr_entry_group` (`id`) ON DELETE CASCADE
) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='页面入口条目表';
```

### 9.2 分组测试数据（8 条）

```sql
INSERT INTO `cyr_entry_group` (`module`, `title`, `subtitle`, `icon`, `icon_style`, `layout`, `more_text`, `sort_order`, `status`) VALUES
('sidebar', '金币中心',     '', 'coin',  'gold',   'coins',    '查看更多', 1, 1),
('sidebar', '爱玩游戏',     '', 'game',  'orange', 'collapse', '',         2, 1),
('sidebar', '官方好物',     '', 'goods', 'gray',   'collapse', '',         3, 1),
('sidebar', '更多服务',     '', '',      'none',   'grid',     '',         4, 1),
('sidebar', '福利中心',     '', '',      'none',   'grid',     '',         5, 1),
('sidebar', '免流量看视频', '', '',      'none',   'grid',     '',         6, 1),
('profile_action', '快捷入口', '', '',   'none',   'actions',  '',         1, 1),
('profile_menu',   '功能菜单', '', '',   'none',   'menu',     '',         1, 1);
```

### 9.3 条目测试数据（30 条）

```sql
INSERT INTO `cyr_entry` (`group_id`, `title`, `subtitle`, `icon`, `action_text`, `link`, `badge`, `highlight`, `sort_order`, `status`)
SELECT g.id, '签到', '', '', '', '', '3', 1, 1, 1 FROM `cyr_entry_group` g WHERE g.module = 'sidebar' AND g.title = '金币中心'
UNION ALL SELECT g.id, '明天',   '', '', '', '', '3', 0, 2, 1 FROM `cyr_entry_group` g WHERE g.module = 'sidebar' AND g.title = '金币中心'
UNION ALL SELECT g.id, '第3天',  '', '', '', '', '5', 0, 3, 1 FROM `cyr_entry_group` g WHERE g.module = 'sidebar' AND g.title = '金币中心'
UNION ALL SELECT g.id, '第4天',  '', '', '', '', '5', 0, 4, 1 FROM `cyr_entry_group` g WHERE g.module = 'sidebar' AND g.title = '金币中心'
UNION ALL SELECT g.id, '预约领金币',     '明日一键领金币',   'clock', '去预约', '', '', 0, 5, 1 FROM `cyr_entry_group` g WHERE g.module = 'sidebar' AND g.title = '金币中心'
UNION ALL SELECT g.id, '看广告领金币',   '最高可领10000金币', 'play',  '去完成', '', '', 0, 6, 1 FROM `cyr_entry_group` g WHERE g.module = 'sidebar' AND g.title = '金币中心'
UNION ALL SELECT g.id, '幸运转盘赢金币', '单次最高+1000金币', 'flame', '去抽奖', '', '', 0, 7, 1 FROM `cyr_entry_group` g WHERE g.module = 'sidebar' AND g.title = '金币中心'
UNION ALL SELECT g.id, '个性装扮', '', 'shirt',    '', '', '', 0, 1, 1 FROM `cyr_entry_group` g WHERE g.module = 'sidebar' AND g.title = '更多服务'
UNION ALL SELECT g.id, '小说频道', '', 'book',     '', '', '', 0, 2, 1 FROM `cyr_entry_group` g WHERE g.module = 'sidebar' AND g.title = '更多服务'
UNION ALL SELECT g.id, '抽卡抽谷', '', 'box',      '', '', '', 0, 3, 1 FROM `cyr_entry_group` g WHERE g.module = 'sidebar' AND g.title = '更多服务'
UNION ALL SELECT g.id, '卡牌中心', '', 'card',     '', '', '', 0, 4, 1 FROM `cyr_entry_group` g WHERE g.module = 'sidebar' AND g.title = '更多服务'
UNION ALL SELECT g.id, '火龙漫剧', '', 'popcorn',  '', '', '', 0, 5, 1 FROM `cyr_entry_group` g WHERE g.module = 'sidebar' AND g.title = '更多服务'
UNION ALL SELECT g.id, '爱玩游戏',   '', 'game',   '', '', '', 0, 1, 1 FROM `cyr_entry_group` g WHERE g.module = 'sidebar' AND g.title = '福利中心'
UNION ALL SELECT g.id, '爱玩小游戏', '', 'gift',   '', '', '', 0, 2, 1 FROM `cyr_entry_group` g WHERE g.module = 'sidebar' AND g.title = '福利中心'
UNION ALL SELECT g.id, '宽带送会员', '', 'wifi',   '', '', '', 0, 1, 1 FROM `cyr_entry_group` g WHERE g.module = 'sidebar' AND g.title = '免流量看视频'
UNION ALL SELECT g.id, '领会员月卡', '', 'play',   '', '', '', 0, 2, 1 FROM `cyr_entry_group` g WHERE g.module = 'sidebar' AND g.title = '免流量看视频'
UNION ALL SELECT g.id, '领20G流量',  '', 'wifi',   '', '', '', 0, 3, 1 FROM `cyr_entry_group` g WHERE g.module = 'sidebar' AND g.title = '免流量看视频'
UNION ALL SELECT g.id, '预约/加追', '', 'list',     '', 'list.html?type=推荐', '', 0, 1, 1 FROM `cyr_entry_group` g WHERE g.module = 'profile_action' AND g.title = '快捷入口'
UNION ALL SELECT g.id, '下载', '暂无下载任务', 'download', '', '', '', 0, 2, 1 FROM `cyr_entry_group` g WHERE g.module = 'profile_action' AND g.title = '快捷入口'
UNION ALL SELECT g.id, '收藏', '', 'star', '', 'profile.html#cyr_history_card', '', 0, 3, 1 FROM `cyr_entry_group` g WHERE g.module = 'profile_action' AND g.title = '快捷入口'
UNION ALL SELECT g.id, '我的周边', '我的周边商城开发中', 'bag', '', '', '', 0, 4, 1 FROM `cyr_entry_group` g WHERE g.module = 'profile_action' AND g.title = '快捷入口'
UNION ALL SELECT g.id, '我的金币', '金币中心开发中', 'coin', '', '', '', 0, 1, 1 FROM `cyr_entry_group` g WHERE g.module = 'profile_menu' AND g.title = '功能菜单'
UNION ALL SELECT g.id, '我的游戏', '游戏中心开发中', 'game', '', '', '', 0, 2, 1 FROM `cyr_entry_group` g WHERE g.module = 'profile_menu' AND g.title = '功能菜单'
UNION ALL SELECT g.id, '额度', '额度中心开发中', 'ticket', '', '', '', 0, 3, 1 FROM `cyr_entry_group` g WHERE g.module = 'profile_menu' AND g.title = '功能菜单'
UNION ALL SELECT g.id, '订单资产', '订单资产开发中', 'order', '', '', '', 0, 4, 1 FROM `cyr_entry_group` g WHERE g.module = 'profile_menu' AND g.title = '功能菜单'
UNION ALL SELECT g.id, '免费看漫剧 / 问AI', '', 'ai', '', 'ai.html', '', 0, 5, 1 FROM `cyr_entry_group` g WHERE g.module = 'profile_menu' AND g.title = '功能菜单'
UNION ALL SELECT g.id, '摸鱼免费玩', '摸鱼专区开发中', 'smile', '', '', '', 0, 6, 1 FROM `cyr_entry_group` g WHERE g.module = 'profile_menu' AND g.title = '功能菜单'
UNION ALL SELECT g.id, '免流量领会员', '免流量领会员活动开发中', 'chart', '', '', '', 0, 7, 1 FROM `cyr_entry_group` g WHERE g.module = 'profile_menu' AND g.title = '功能菜单'
UNION ALL SELECT g.id, '领权益送会员', '权益中心开发中', 'gift', '', '', '', 0, 8, 1 FROM `cyr_entry_group` g WHERE g.module = 'profile_menu' AND g.title = '功能菜单'
UNION ALL SELECT g.id, '更多', '更多功能开发中', 'more', '', '', '', 0, 9, 1 FROM `cyr_entry_group` g WHERE g.module = 'profile_menu' AND g.title = '功能菜单';
```

- 验证查询：

```sql
SELECT g.module, g.title AS group_title, g.layout, COUNT(e.id) AS entries
FROM `cyr_entry_group` g LEFT JOIN `cyr_entry` e ON e.group_id = g.id
GROUP BY g.id ORDER BY g.module, g.sort_order;

SELECT g.title AS group_title, e.title, e.badge, e.action_text, e.link, e.sort_order
FROM `cyr_entry` e JOIN `cyr_entry_group` g ON g.id = e.group_id
WHERE g.module = 'sidebar' AND g.title = '金币中心' ORDER BY e.sort_order;  -- 7 条
```

- 修改时间：2026-12-10
