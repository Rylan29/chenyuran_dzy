/* ============================================================
   作者：陈禹燃  学号：24001010325
   建立时间：2026-12-07
   使用模型：DeepSeek-V4.1-Flash
   功能名称：腾讯视频复刻·共享数据与工具函数
   功能简介：定义 window.CYR_DATA（12 条影视数据）与 window.CYR_UTIL
             （localStorage 读写、按 id 取视频、按关键词/类型筛选）。
   ============================================================ */

(function (window) {
  'use strict';

  /* ---------------------- 12 条影片数据 ---------------------- */
  var DATA = [
    {
      id: 1,
      title: '美人余',
      type: '电视剧',
      poster: 'images/card10.png',
      hero: 'images/card10.png',
      score: 9.2,
      year: 2026,
      region: '中国大陆',
      episodes: '更新至 32 集',
      desc: '江南小城的余姓绣娘，因一幅失传的绣谱卷入豪门旧案。她凭着一手绝活与过人的心计，在深宅与商行之间步步为营，既要守住祖辈的清白，也要为枉死的亲人讨回公道。针线之下，藏着的是二十年前那桩无人敢提的旧事。',
      cast: ['李一桐', '王佳佳', '常华森', '曾梦雪'],
      tags: ['古装', '悬疑', '家族', '独播'],
      rank: '电视剧热播榜第1名'
    },
    {
      id: 2,
      title: '现在就出发4',
      type: '综艺',
      poster: 'images/card1.png',
      hero: 'images/card1.png',
      score: 8.9,
      year: 2026,
      region: '中国大陆',
      episodes: '更新至 第9期',
      desc: '几位常驻嘉宾再次背上行囊，从西北戈壁走到东海渔村，一路靠着临时组队与即兴游戏换取食宿。没有剧本，只有真实的狼狈和大笑，他们要在陌生的地方重新认识彼此，也把一路的风景与善意带回镜头前。',
      cast: ['沈腾', '白敬亭', '贾冰', '宋亚轩'],
      tags: ['真人秀', '旅行', '爆笑', '独播'],
      rank: '综艺热播榜第1名'
    },
    {
      id: 3,
      title: '斗破苍穹年番',
      type: '动漫',
      poster: 'images/card2.png',
      hero: 'images/card2.png',
      score: 9.4,
      year: 2026,
      region: '中国大陆',
      episodes: '更新至 215 集',
      desc: '萧炎自魔兽山脉归来，修为再攀新境，却在加玛帝国的风起云涌中被推上风口。药老的行踪、魂殿的阴影、古族的恩怨层层揭开，少年握紧陨落心炎，要在群雄环伺的乱世里，为师长与故人讨一个说法。',
      cast: ['不一', '陈奕雯', '黑石稔', '冯骏骅'],
      tags: ['玄幻', '热血', '升级', '国漫'],
      rank: '动漫热搜榜第1名'
    },
    {
      id: 4,
      title: '兰香如故',
      type: '电视剧',
      poster: 'images/card3.png',
      hero: 'images/card3.png',
      score: 8.7,
      year: 2025,
      region: '中国大陆',
      episodes: '全 40 集',
      desc: '民国年间，兰家独女从海外学成归来，接手濒临破产的香料铺子。她以新式配方与旧派商帮周旋，在乱世里撑起一门生意，也在一桩桩香方失窃案中，重新读懂父亲留下的那本手札与半生的隐忍。',
      cast: ['谭松韵', '刘学义', '李梦', '郑合惠子'],
      tags: ['年代', '家族', '商战', '会员全集'],
      rank: '电视剧会员榜第2名'
    },
    {
      id: 5,
      title: '功夫女足',
      type: '电影',
      poster: 'images/card4.png',
      hero: 'images/card4.png',
      score: 8.5,
      year: 2026,
      region: '中国香港',
      episodes: '片长 118 分钟',
      desc: '一支被解散多年的女子足球队，因一场荒诞的友谊赛重新集结。昔日的队友如今各奔生活，有人开起了拳馆，有人在菜市场讨生活。她们用最土的办法训练，把少林拳脚踢进绿茵场，只为赢回那口气。',
      cast: ['张小斐', '迪丽热巴', '张艺兴', '刘嘉玲'],
      tags: ['喜剧', '运动', '励志', '燃'],
      rank: '电影热播榜第1名'
    },
    {
      id: 6,
      title: '给阿嬷的情书',
      type: '电影',
      poster: 'images/card5.png',
      hero: 'images/card5.png',
      score: 9.3,
      year: 2025,
      region: '中国大陆',
      episodes: '片长 126 分钟',
      desc: '孙女在整理老屋时，翻出一沓从未寄出的信。信里是阿嬷年轻时与一位船工的故事，跨越海峡、跨越半生。她循着地址一路南寻，把那些没说完的话，替阿嬷送到了风里，也送回了自己心里。',
      cast: ['李思潼', '王彦桐', '吴少卿', '郑润奇'],
      tags: ['剧情', '亲情', '催泪', '口碑'],
      rank: '电影口碑榜第1名'
    },
    {
      id: 7,
      title: '蒸蒸日上',
      type: '电视剧',
      poster: 'images/card6.png',
      hero: 'images/card6.png',
      score: 8.4,
      year: 2026,
      region: '中国大陆',
      episodes: '更新至 24 集',
      desc: '东北小城的一家老饭馆，迎来了一位从大城市回来的女律师。她替街坊打官司，也替自家守着那口老灶。热气腾腾的包子铺背后，是一群人咬牙把日子过下去的故事，烟火气里藏着不服输的骨头。',
      cast: ['王皓', '高叶', '韩东君', '王丽娜'],
      tags: ['都市', '生活', '喜剧', '东北'],
      rank: '电视剧飙升榜第1名'
    },
    {
      id: 8,
      title: '熊出没·伴我熊芯',
      type: '少儿',
      poster: 'images/card7.png',
      hero: 'images/card7.png',
      score: 9.0,
      year: 2025,
      region: '中国大陆',
      episodes: '全 52 集',
      desc: '光头强在森林里捡到一只迷路的小熊崽，熊大熊二只好临时当起了"奶爸"。他们教它找蜂蜜、躲陷阱、认星星，也在一场突如其来的山火里，学会了什么叫真正的守护。森林依旧热闹，笑声里多了几分温柔。',
      cast: ['张伟', '张秉君', '谭笑', '缪莹莹'],
      tags: ['动画', '合家欢', '冒险', '少儿'],
      rank: '少儿热播榜第1名'
    },
    {
      id: 9,
      title: '风生水起',
      type: '综艺',
      poster: 'images/card8.png',
      hero: 'images/card8.png',
      score: 8.2,
      year: 2026,
      region: '中国大陆',
      episodes: '更新至 第6期',
      desc: '一群年轻人扎进沿海小城，从零开始盘下一间濒临倒闭的老店。选品、装修、吆喝、算账，全凭自己。镜头不回避亏损与争吵，也记录下第一笔盈利时的雀跃，这是一场关于生意、也关于成长的真实试验。',
      cast: ['韩东君', '傅菁', '王伊瑶', '尹铸胜'],
      tags: ['经营', '真人秀', '创业', '职场'],
      rank: '综艺热度榜第3名'
    },
    {
      id: 10,
      title: '三体',
      type: '电视剧',
      poster: 'images/card9.png',
      hero: 'images/card9.png',
      score: 9.5,
      year: 2024,
      region: '中国大陆',
      episodes: '全 30 集',
      desc: '纳米科学家汪淼被卷入一连串离奇的科学家自杀事件，眼前不断浮现的倒计时把他推向一个秘密组织。随着《三体》游戏的真相浮出水面，人类第一次意识到，宇宙深处有一双眼睛，已经注视了这片文明四十年。',
      cast: ['张鲁一', '于和伟', '陈瑾', '王子文'],
      tags: ['科幻', '悬疑', '硬核', '经典'],
      rank: '科幻剧口碑榜第1名'
    },
    {
      id: 11,
      title: '庆余年2',
      type: '电视剧',
      poster: 'images/card10.png',
      hero: 'images/card10.png',
      score: 9.1,
      year: 2024,
      region: '中国大陆',
      episodes: '全 36 集',
      desc: '范闲自北齐归来，京都的棋局比从前更凶险。朝堂之上暗流涌动，庆帝的心思深不可测，身边的故人各有立场。他要在权谋与情义之间找到那条窄路，护住想护的人，也把藏在庙堂之下的秘密一层层揭开。',
      cast: ['张若昀', '李沁', '陈道明', '吴刚'],
      tags: ['古装', '权谋', '爽剧', '大IP'],
      rank: '电视剧热搜榜第2名'
    },
    {
      id: 12,
      title: '深海',
      type: '动漫',
      poster: 'images/card8.png',
      hero: 'images/card8.png',
      score: 9.2,
      year: 2023,
      region: '中国大陆',
      episodes: '片长 112 分钟',
      desc: '一个沉默的小女孩在海上漂泊，误入一艘五彩斑斓的深海大饭店。那里有会说话的鱼、贪吃的水母和一只总在找妈妈的南河。梦境越绚烂，现实越沉重，她要在醒来之前，学会对这个世界说一句"我不怕"。',
      cast: ['苏鑫', '王亭文', '滕奎兴', '杨婷'],
      tags: ['动画', '奇幻', '治愈', '国漫'],
      rank: '动画电影口碑榜第1名'
    }
  ];

  /* ---------------------- 工具函数 ---------------------- */
  var STORAGE_KEY = 'cyr_tencent_v1';
  var USER_KEY = 'cyr_user';
  var ACCOUNT_KEY = 'cyr_accounts';

  var UTIL = {
    /* 读取 localStorage，解析失败或不可用时返回默认值 */
    read: function (key, fallback) {
      try {
        var raw = window.localStorage.getItem(key);
        if (raw === null || raw === undefined) return fallback;
        return JSON.parse(raw);
      } catch (err) {
        return fallback;
      }
    },

    /* 写入 localStorage，隐私模式等异常静默失败 */
    write: function (key, value) {
      try {
        window.localStorage.setItem(key, JSON.stringify(value));
        return true;
      } catch (err) {
        return false;
      }
    },

    /* 按 id 取视频，找不到返回 null */
    getById: function (id) {
      var n = parseInt(id, 10);
      for (var i = 0; i < DATA.length; i++) {
        if (DATA[i].id === n) return DATA[i];
      }
      return null;
    },

    /* 按关键词（标题/演员/标签）与类型筛选 */
    filter: function (keyword, type) {
      var kw = (keyword || '').trim().toLowerCase();
      return DATA.filter(function (item) {
        var matchType = !type || type === '推荐' || item.type === type;
        if (!matchType) return false;
        if (!kw) return true;
        var hay = [item.title].concat(item.cast, item.tags).join(' ').toLowerCase();
        return hay.indexOf(kw) !== -1;
      });
    },

    /* 同类型推荐，排除自身，最多 limit 条 */
    related: function (item, limit) {
      if (!item) return [];
      var list = DATA.filter(function (v) {
        return v.id !== item.id && v.type === item.type;
      });
      /* 同类型不足时用其余作品补齐 */
      if (list.length < limit) {
        DATA.forEach(function (v) {
          if (v.id !== item.id && list.indexOf(v) === -1) list.push(v);
        });
      }
      return list.slice(0, limit || 6);
    },

    /* 简单哈希：djb2 变体，仅用于课程演示，不能用于真实安全场景 */
    hashPassword: function (text) {
      var str = String(text || '');
      var hash = 5381;
      for (var i = 0; i < str.length; i++) {
        hash = ((hash << 5) + hash) + str.charCodeAt(i);
        hash |= 0;
      }
      return 'cyr' + (hash >>> 0).toString(16) + '_' + str.length;
    },

    /* 当前登录用户 { phone, nickname, token, time }，未登录返回 null */
    getUser: function () {
      var user = UTIL.read(USER_KEY, null);
      return (user && typeof user === 'object' && user.phone) ? user : null;
    },
    setUser: function (user) {
      return UTIL.write(USER_KEY, user || null);
    },
    clearUser: function () {
      try {
        window.localStorage.removeItem(USER_KEY);
      } catch (err) {
        /* 隐私模式等异常静默失败 */
      }
    },

    /* 已注册账号数组，元素含 phone / nickname / password / time */
    getAccounts: function () {
      var list = UTIL.read(ACCOUNT_KEY, []);
      return Array.isArray(list) ? list : [];
    },
    saveAccounts: function (list) {
      return UTIL.write(ACCOUNT_KEY, Array.isArray(list) ? list : []);
    },

    /* 追剧列表：{ id: true } */
    getFollows: function () {
      var map = UTIL.read(STORAGE_KEY + '_follow', {}) || {};
      return (typeof map === 'object') ? map : {};
    },
    isFollowed: function (id) {
      return !!UTIL.getFollows()[id];
    },
    toggleFollow: function (id) {
      var map = UTIL.getFollows();
      if (map[id]) { delete map[id]; } else { map[id] = true; }
      UTIL.write(STORAGE_KEY + '_follow', map);
      return !!map[id];
    },

    /* 格式化：9.2 分、2026·中国大陆 */
    score: function (n) {
      var num = Number(n);
      return isNaN(num) ? '暂无' : num.toFixed(1);
    },
    meta: function (item) {
      if (!item) return '';
      return [item.year, item.region, item.episodes].filter(Boolean).join(' · ');
    }
  };

  window.CYR_DATA = DATA;
  window.CYR_UTIL = UTIL;
})(window);
