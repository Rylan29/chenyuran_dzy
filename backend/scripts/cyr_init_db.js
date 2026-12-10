/**
 * 姓名：陈禹燃 | 学号：24001010325 |
 * 时间：2026-12-10 | 大模型：DeepSeek-V4.1-Flash
 * 功能：数据库初始化脚本 —— 自动建库、建表（cyr_ 前缀）并写入测试数据
 * 用法：在 backend 目录执行 npm run initdb
 */
'use strict';

const path = require('path');
const dotenv = require('dotenv');
const mysql = require('mysql2/promise');

dotenv.config({ path: path.join(__dirname, '..', '.env') });

const { cyrMakeSalt, cyrHashPassword } = require('../utils/cyr_password');

const cyrDbName = process.env.DB_NAME || 'cyr_tencent';

const cyrTables = [
  `CREATE TABLE IF NOT EXISTS cyr_category (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '分类主键',
    name VARCHAR(20) NOT NULL COMMENT '分类名称',
    sort INT NOT NULL DEFAULT 0 COMMENT '排序值，越小越靠前',
    PRIMARY KEY (id),
    UNIQUE KEY cyr_uk_category_name (name)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='前台频道分类表'`,

  `CREATE TABLE IF NOT EXISTS cyr_video (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '内容主键',
    title VARCHAR(60) NOT NULL COMMENT '片名',
    type VARCHAR(20) NOT NULL COMMENT '类型（对应 cyr_category.name）',
    poster VARCHAR(200) DEFAULT '' COMMENT '竖版海报路径',
    hero VARCHAR(200) DEFAULT '' COMMENT '横版大图路径',
    score DECIMAL(3,1) DEFAULT 0.0 COMMENT '评分',
    \`year\` VARCHAR(10) DEFAULT '' COMMENT '年份',
    region VARCHAR(20) DEFAULT '' COMMENT '地区',
    episodes VARCHAR(30) DEFAULT '' COMMENT '集数 / 片长',
    description TEXT COMMENT '内容简介',
    cast_list TEXT COMMENT '演员数组 JSON',
    tag_list TEXT COMMENT '标签数组 JSON',
    rank_text VARCHAR(40) DEFAULT '' COMMENT '榜单文案',
    play_count INT UNSIGNED NOT NULL DEFAULT 0 COMMENT '播放量',
    status TINYINT NOT NULL DEFAULT 1 COMMENT '1 已上架 / 0 未上架（仅管理员可见）',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '入库时间',
    PRIMARY KEY (id),
    KEY cyr_idx_video_type (type),
    KEY cyr_idx_video_score (score)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='视频内容表'`,

  `CREATE TABLE IF NOT EXISTS cyr_user (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '用户主键',
    phone CHAR(11) NOT NULL COMMENT '手机号，登录账号',
    nickname VARCHAR(20) NOT NULL COMMENT '昵称',
    password_hash CHAR(128) NOT NULL COMMENT 'scrypt 密码哈希',
    salt CHAR(32) NOT NULL COMMENT '密码盐',
    role ENUM('user','admin') NOT NULL DEFAULT 'user' COMMENT '角色',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '注册时间',
    PRIMARY KEY (id),
    UNIQUE KEY cyr_uk_user_phone (phone),
    KEY cyr_idx_user_created (created_at)
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户表'`,

  `CREATE TABLE IF NOT EXISTS cyr_favorite (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '追剧主键',
    user_id INT UNSIGNED NOT NULL COMMENT '用户 id',
    video_id INT UNSIGNED NOT NULL COMMENT '视频 id',
    created_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '追剧时间',
    PRIMARY KEY (id),
    UNIQUE KEY cyr_uk_favorite (user_id, video_id),
    KEY cyr_idx_favorite_user (user_id),
    KEY cyr_idx_favorite_video (video_id),
    CONSTRAINT cyr_fk_favorite_user FOREIGN KEY (user_id) REFERENCES cyr_user (id) ON DELETE CASCADE,
    CONSTRAINT cyr_fk_favorite_video FOREIGN KEY (video_id) REFERENCES cyr_video (id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户追剧表'`,

  `CREATE TABLE IF NOT EXISTS cyr_history (
    id INT UNSIGNED NOT NULL AUTO_INCREMENT COMMENT '观看历史主键',
    user_id INT UNSIGNED NOT NULL COMMENT '用户 id',
    video_id INT UNSIGNED NOT NULL COMMENT '视频 id',
    episode VARCHAR(30) NOT NULL DEFAULT '第01集' COMMENT '观看集数文案',
    progress TINYINT UNSIGNED NOT NULL DEFAULT 0 COMMENT '观看进度百分比 0-100',
    updated_at DATETIME NOT NULL DEFAULT CURRENT_TIMESTAMP COMMENT '最近观看时间',
    PRIMARY KEY (id),
    UNIQUE KEY cyr_uk_history (user_id, video_id),
    KEY cyr_idx_history_user (user_id),
    KEY cyr_idx_history_video (video_id),
    CONSTRAINT cyr_fk_history_user FOREIGN KEY (user_id) REFERENCES cyr_user (id) ON DELETE CASCADE,
    CONSTRAINT cyr_fk_history_video FOREIGN KEY (video_id) REFERENCES cyr_video (id) ON DELETE CASCADE
  ) ENGINE=InnoDB DEFAULT CHARSET=utf8mb4 COLLATE=utf8mb4_unicode_ci COMMENT='用户观看历史表'`
];

/* ---------------------- 分类测试数据（8 条） ---------------------- */
const cyrCategories = [
  ['电视剧', 1], ['电影', 2], ['综艺', 3], ['动漫', 4],
  ['少儿', 5], ['纪录片', 6], ['短剧', 7], ['体育', 8]
];

/* ---------------------- 视频测试数据（12 条） ---------------------- */
const cyrVideos = [
  {
    title: '美人余', type: '电视剧', poster: 'images/card10.png', score: 9.2, year: '2026',
    region: '中国大陆', episodes: '更新至 32 集', rank: '电视剧热播榜第1名',
    cast: ['李一桐', '王佳佳', '常华森', '曾梦雪'], tags: ['古装', '悬疑', '家族', '独播'],
    description: '江南小城的余姓绣娘，因一幅失传的绣谱卷入豪门旧案。她凭着一手绝活与过人的心计，在深宅与商行之间步步为营，既要守住祖辈的清白，也要为枉死的亲人讨回公道。针线之下，藏着的是二十年前那桩无人敢提的旧事。'
  },
  {
    title: '现在就出发4', type: '综艺', poster: 'images/card1.png', score: 8.9, year: '2026',
    region: '中国大陆', episodes: '更新至 第9期', rank: '综艺热播榜第1名',
    cast: ['沈腾', '白敬亭', '贾冰', '宋亚轩'], tags: ['真人秀', '旅行', '爆笑', '独播'],
    description: '几位常驻嘉宾再次背上行囊，从西北戈壁走到东海渔村，一路靠着临时组队与即兴游戏换取食宿。没有剧本，只有真实的狼狈和大笑，他们要在陌生的地方重新认识彼此，也把一路的风景与善意带回镜头前。'
  },
  {
    title: '斗破苍穹年番', type: '动漫', poster: 'images/card2.png', score: 9.4, year: '2026',
    region: '中国大陆', episodes: '更新至 215 集', rank: '动漫热搜榜第1名',
    cast: ['不一', '陈奕雯', '黑石稔', '冯骏骅'], tags: ['玄幻', '热血', '升级', '国漫'],
    description: '萧炎自魔兽山脉归来，修为再攀新境，却在加玛帝国的风起云涌中被推上风口。药老的行踪、魂殿的阴影、古族的恩怨层层揭开，少年握紧陨落心炎，要在群雄环伺的乱世里，为师长与故人讨一个说法。'
  },
  {
    title: '兰香如故', type: '电视剧', poster: 'images/card3.png', score: 8.7, year: '2025',
    region: '中国大陆', episodes: '全 40 集', rank: '电视剧会员榜第2名',
    cast: ['谭松韵', '刘学义', '李梦', '郑合惠子'], tags: ['年代', '家族', '商战', '会员全集'],
    description: '民国年间，兰家独女从海外学成归来，接手濒临破产的香料铺子。她以新式配方与旧派商帮周旋，在乱世里撑起一门生意，也在一桩桩香方失窃案中，重新读懂父亲留下的那本手札与半生的隐忍。'
  },
  {
    title: '功夫女足', type: '电影', poster: 'images/card4.png', score: 8.5, year: '2026',
    region: '中国香港', episodes: '片长 118 分钟', rank: '电影热播榜第1名',
    cast: ['张小斐', '迪丽热巴', '张艺兴', '刘嘉玲'], tags: ['喜剧', '运动', '励志', '燃'],
    description: '一支被解散多年的女子足球队，因一场荒诞的友谊赛重新集结。昔日的队友如今各奔生活，有人开起了拳馆，有人在菜市场讨生活。她们用最土的办法训练，把少林拳脚踢进绿茵场，只为赢回那口气。'
  },
  {
    title: '给阿嬷的情书', type: '电影', poster: 'images/card5.png', score: 9.3, year: '2025',
    region: '中国大陆', episodes: '片长 126 分钟', rank: '电影口碑榜第1名',
    cast: ['李思潼', '王彦桐', '吴少卿', '郑润奇'], tags: ['剧情', '亲情', '催泪', '口碑'],
    description: '孙女在整理老屋时，翻出一沓从未寄出的信。信里是阿嬷年轻时与一位船工的故事，跨越海峡、跨越半生。她循着地址一路南寻，把那些没说完的话，替阿嬷送到了风里，也送回了自己心里。'
  },
  {
    title: '蒸蒸日上', type: '电视剧', poster: 'images/card6.png', score: 8.4, year: '2026',
    region: '中国大陆', episodes: '更新至 24 集', rank: '电视剧飙升榜第1名',
    cast: ['王皓', '高叶', '韩东君', '王丽娜'], tags: ['都市', '生活', '喜剧', '东北'],
    description: '东北小城的一家老饭馆，迎来了一位从大城市回来的女律师。她替街坊打官司，也替自家守着那口老灶。热气腾腾的包子铺背后，是一群人咬牙把日子过下去的故事，烟火气里藏着不服输的骨头。'
  },
  {
    title: '熊出没·伴我熊芯', type: '少儿', poster: 'images/card7.png', score: 9.0, year: '2025',
    region: '中国大陆', episodes: '全 52 集', rank: '少儿热播榜第1名',
    cast: ['张伟', '张秉君', '谭笑', '缪莹莹'], tags: ['动画', '合家欢', '冒险', '少儿'],
    description: '光头强在森林里捡到一只迷路的小熊崽，熊大熊二只好临时当起了奶爸。他们教它找蜂蜜、躲陷阱、认星星，也在一场突如其来的山火里，学会了什么叫真正的守护。森林依旧热闹，笑声里多了几分温柔。'
  },
  {
    title: '风生水起', type: '综艺', poster: 'images/card8.png', score: 8.2, year: '2026',
    region: '中国大陆', episodes: '更新至 第6期', rank: '综艺热度榜第3名',
    cast: ['韩东君', '傅菁', '王伊瑶', '尹铸胜'], tags: ['经营', '真人秀', '创业', '职场'],
    description: '一群年轻人扎进沿海小城，从零开始盘下一间濒临倒闭的老店。选品、装修、吆喝、算账，全凭自己。镜头不回避亏损与争吵，也记录下第一笔盈利时的雀跃，这是一场关于生意、也关于成长的真实试验。'
  },
  {
    title: '三体', type: '电视剧', poster: 'images/card9.png', score: 9.5, year: '2024',
    region: '中国大陆', episodes: '全 30 集', rank: '科幻剧口碑榜第1名',
    cast: ['张鲁一', '于和伟', '陈瑾', '王子文'], tags: ['科幻', '悬疑', '硬核', '经典'],
    description: '纳米科学家汪淼被卷入一连串离奇的科学家自杀事件，眼前不断浮现的倒计时把他推向一个秘密组织。随着《三体》游戏的真相浮出水面，人类第一次意识到，宇宙深处有一双眼睛，已经注视了这片文明四十年。'
  },
  {
    title: '庆余年2', type: '电视剧', poster: 'images/card10.png', score: 9.1, year: '2024',
    region: '中国大陆', episodes: '全 36 集', rank: '电视剧热搜榜第2名',
    cast: ['张若昀', '李沁', '陈道明', '吴刚'], tags: ['古装', '权谋', '爽剧', '大IP'],
    description: '范闲自北齐归来，京都的棋局比从前更凶险。朝堂之上暗流涌动，庆帝的心思深不可测，身边的故人各有立场。他要在权谋与情义之间找到那条窄路，护住想护的人，也把藏在庙堂之下的秘密一层层揭开。'
  },
  {
    title: '深海', type: '动漫', poster: 'images/card8.png', score: 9.2, year: '2023',
    region: '中国大陆', episodes: '片长 112 分钟', rank: '动画电影口碑榜第1名',
    cast: ['苏鑫', '王亭文', '滕奎兴', '杨婷'], tags: ['动画', '奇幻', '治愈', '国漫'],
    description: '一个沉默的小女孩在海上漂泊，误入一艘五彩斑斓的深海大饭店。那里有会说话的鱼、贪吃的水母和一只总在找妈妈的南河。梦境越绚烂，现实越沉重，她要在醒来之前，学会对这个世界说一句我不怕。'
  }
];

/* ---------------------- 用户测试数据（8 条） ---------------------- */
const cyrUsers = [
  { phone: '13800000000', nickname: '管理员', password: 'admin123', role: 'admin', daysAgo: 40 },
  { phone: '13900000000', nickname: '测试用户', password: '123456', role: 'user', daysAgo: 6 },
  { phone: '13911112222', nickname: '追剧小能手', password: '123456', role: 'user', daysAgo: 5 },
  { phone: '13922223333', nickname: '周末看片', password: '123456', role: 'user', daysAgo: 4 },
  { phone: '13933334444', nickname: '悬疑爱好者', password: '123456', role: 'user', daysAgo: 3 },
  { phone: '13944445555', nickname: '国漫加油', password: '123456', role: 'user', daysAgo: 2 },
  { phone: '13955556666', nickname: '综艺常驻', password: '123456', role: 'user', daysAgo: 1 },
  { phone: '13966667777', nickname: '电影收藏家', password: '123456', role: 'user', daysAgo: 0 }
];

/* ---------------------- 追剧测试数据（12 条） ---------------------- */
const cyrFavorites = [
  [2, 1], [2, 2], [2, 3],
  [3, 4], [3, 5],
  [4, 6], [4, 7],
  [5, 8], [5, 9],
  [6, 10], [6, 11], [7, 12]
];

/* ---------------------- 观看历史测试数据（10 条） ----------------------
   [用户 id, 视频 id, 观看集数, 观看进度 %, 距今小时数] */
const cyrHistories = [
  [2, 1, '第12集', 33, 2],
  [2, 3, '第215集', 100, 5],
  [2, 2, '第9期', 17, 26],
  [3, 10, '第4集', 4, 30],
  [3, 11, '第3集', 1, 30],
  [4, 5, '正片', 91, 31],
  [5, 6, '正片', 96, 32],
  [6, 11, '第20集', 62, 50],
  [7, 4, '第8集', 45, 52],
  [8, 12, '正片', 28, 80]
];

async function cyrSeed(conn) {
  /* 分类 */
  const [categoryRows] = await conn.query('SELECT COUNT(*) AS total FROM cyr_category');
  if (!categoryRows[0].total) {
    for (const item of cyrCategories) {
      await conn.query('INSERT INTO cyr_category (name, sort) VALUES (?, ?)', item);
    }
    console.log('[初始化] 写入分类 %s 条', cyrCategories.length);
  }

  /* 视频 */
  const [videoRows] = await conn.query('SELECT COUNT(*) AS total FROM cyr_video');
  if (!videoRows[0].total) {
    const cyrDraftTitles = ['蒸蒸日上', '风生水起'];
    for (const video of cyrVideos) {
      const status = cyrDraftTitles.indexOf(video.title) !== -1 ? 0 : 1;
      await conn.query(
        'INSERT INTO cyr_video (title, type, poster, hero, score, `year`, region, episodes, ' +
        'description, cast_list, tag_list, rank_text, play_count, status) ' +
        'VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)',
        [video.title, video.type, video.poster, video.poster, video.score, video.year, video.region,
          video.episodes, video.description, JSON.stringify(video.cast), JSON.stringify(video.tags),
          video.rank, Math.floor(Math.random() * 900000) + 100000, status]
      );
    }
    console.log('[初始化] 写入视频 %s 条（其中 2 条为未上架，仅管理员可见）', cyrVideos.length);
  }

  /* 用户 */
  const [userRows] = await conn.query('SELECT COUNT(*) AS total FROM cyr_user');
  if (!userRows[0].total) {
    for (const user of cyrUsers) {
      const salt = cyrMakeSalt();
      await conn.query(
        'INSERT INTO cyr_user (phone, nickname, password_hash, salt, role, created_at) ' +
        'VALUES (?, ?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL ? DAY))',
        [user.phone, user.nickname, cyrHashPassword(user.password, salt), salt, user.role, user.daysAgo]
      );
    }
    console.log('[初始化] 写入用户 %s 条（管理员 13800000000 / admin123）', cyrUsers.length);
  }

  /* 追剧 */
  const [favoriteRows] = await conn.query('SELECT COUNT(*) AS total FROM cyr_favorite');
  if (!favoriteRows[0].total) {
    for (const item of cyrFavorites) {
      await conn.query(
        'INSERT INTO cyr_favorite (user_id, video_id) VALUES (?, ?) ' +
        'ON DUPLICATE KEY UPDATE user_id = user_id',
        item
      );
    }
    console.log('[初始化] 写入追剧记录 %s 条', cyrFavorites.length);
  }

  /* 观看历史 */
  const [historyRows] = await conn.query('SELECT COUNT(*) AS total FROM cyr_history');
  if (!historyRows[0].total) {
    for (const item of cyrHistories) {
      await conn.query(
        'INSERT INTO cyr_history (user_id, video_id, episode, progress, updated_at) ' +
        'VALUES (?, ?, ?, ?, DATE_SUB(NOW(), INTERVAL ? HOUR)) ' +
        'ON DUPLICATE KEY UPDATE episode = VALUES(episode), progress = VALUES(progress)',
        item
      );
    }
    console.log('[初始化] 写入观看历史 %s 条', cyrHistories.length);
  }
}

async function cyrMain() {
  console.log('[初始化] 目标数据库：%s@%s', cyrDbName, process.env.DB_HOST || '127.0.0.1');

  const conn = await mysql.createConnection({
    host: process.env.DB_HOST || '127.0.0.1',
    user: process.env.DB_USER,
    password: process.env.DB_PASSWORD,
    multipleStatements: true
  });

  await conn.query(
    'CREATE DATABASE IF NOT EXISTS `' + cyrDbName + '` ' +
    'DEFAULT CHARACTER SET utf8mb4 COLLATE utf8mb4_unicode_ci'
  );
  await conn.query('USE `' + cyrDbName + '`');

  for (const sql of cyrTables) {
    await conn.query(sql);
  }
  console.log('[初始化] 数据表创建完成：cyr_category / cyr_video / cyr_user / cyr_favorite / cyr_history');

  await cyrSeed(conn);

  const [summary] = await conn.query(
    'SELECT (SELECT COUNT(*) FROM cyr_category) AS c, (SELECT COUNT(*) FROM cyr_video) AS v, ' +
    '(SELECT COUNT(*) FROM cyr_user) AS u, (SELECT COUNT(*) FROM cyr_favorite) AS f, ' +
    '(SELECT COUNT(*) FROM cyr_history) AS h'
  );
  console.log('[初始化] 当前数据量：分类 %s / 视频 %s / 用户 %s / 追剧 %s / 历史 %s',
    summary[0].c, summary[0].v, summary[0].u, summary[0].f, summary[0].h);

  await conn.end();
  console.log('[初始化] 完成，可执行 npm start 启动服务');
}

cyrMain().catch(function (err) {
  console.error('[初始化] 失败：', err.message);
  process.exit(1);
});
