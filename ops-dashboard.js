/*!
 * ops-dashboard.js — 内容运营数据看板（v2.9.0）
 * ------------------------------------------------------------------
 * 依赖：必须在 nav-sidebar.js 之后加载（render 劫持最外层）。
 * 职责：view==='数据看板' 时在 #page 顶部注入高保真运营仪表盘（演示数据），
 *       原"公开数据看板 / 同行复盘"表单与云底部按钮原样保留在下方。
 * v2.9.0：8 个平台各一套专属演示数据，切换账户时数据/文案/量级随之刷新；
 *         顶部品牌字样与数据同一平台源，避免主题与数据错配。
 * 约束：不改动 header / 账户切换器 / 侧栏；全部配色走 --p-* 主题变量，
 *       自动适配 8 平台（小红书粉 / B站蓝 / 抖音黑底青绿字等）。
 * 零侵入：删 index.html 中本脚本引用即可回滚。
 */
(function () {
  'use strict';

  /* 统一色板（走主题变量，随平台换肤） */
  var SRC_COLORS = ['var(--p-brand)', 'var(--p-brand2)', 'var(--p-accent)', 'var(--p-border)'];
  var FAN_COLORS = ['var(--p-brand)', 'var(--p-brand2)', 'var(--p-accent)'];

  /* ---------- 8 平台专属演示数据集 ----------
   * kpis:[label,值,环比]×4 / trend:{exp[7]万,inter[7]万,expMax,top,days[7]}
   * tracks:[名称,值,占比,条宽]×6 / rank:[名次,标题,曝光,互动]×5
   * core:[标签,值,环比,图标]×6 / source:[[来源,占比]]×4 / kws:string[6]
   * pending:[标题,时间,状态]×4 / todo:[文案,已完成]×5
   * tear:{标题,数字[4],亮点[3]} / fans:[[性别,占比]]×3 / fansTop,fansMain
   * age:[年龄段,占比,条宽]×4 / efficiency:[标签,值,变化,是否下降]×4
   * goals:[目标,当前值,进度条宽,百分比]×4
   */
  var DATASETS = {
    xhs: {
      kpis: [['内容曝光量', '36万', '15.6%'], ['互动总量', '2.16万', '11.3%'], ['新增粉丝', '840', '7.5%'], ['潜在客户线索', '54', '10.2%']],
      trend: { exp: [11, 15, 19, 24, 28, 33, 36], inter: [0.66, 0.90, 1.14, 1.44, 1.68, 1.98, 2.16], expMax: 40, top: '近7天内容增长趋势', days: ['11.24', '11.25', '11.26', '11.27', '11.28', '11.29', '11.30'] },
      tracks: [['商业认知', '12.24万', 34, 100], ['个人成长', '9.7万', 25, 79], ['职场经验', '6.48万', 18, 53], ['内容创作', '4.32万', 12, 35], ['创业记录', '2.52万', 7, 21], ['效率工具', '1.44万', 4, 12]],
      rank: [['1', '你的专业技能解决什么问题', '9.8万', '0.61万'], ['2', '客户为什么愿意选择你', '8.2万', '0.47万'], ['3', '一篇内容开头怎么写', '8.5万', '0.36万'], ['4', '把客户提问变成选题', '5.1万', '0.36万'], ['5', '每周复盘的三个问题', '3.7万', '0.21万']],
      core: [['总笔记数', '16篇', '+14.3%', '▤'], ['笔记互动率', '6.0%', '+0.8pp', '♡'], ['内容播放量', '24.6万', '+17.2%', '▶'], ['收藏量', '0.64万', '+21.4%', '▣'], ['分享量', '0.18万', '+16.8%', '↗'], ['主页访问量', '1.28万', '+13.6%', '⌂']],
      source: [['推荐流量', 49], ['搜索流量', 31], ['关注流量', 14], ['其他来源', 6]],
      kws: ['专业定位', '客户需求', '内容表达', '选题复盘', '创业记录', '效率工具'],
      pending: [['专业服务的三个常见问题', '预计 12.01 19:30 发布', '草稿'], ['一次客户沟通复盘', '预计 12.01 19:30 发布', '待排期'], ['一周内容计划怎么做', '预计 12.02 19:30 发布', '待排期'], ['我的工作台开发记录', '预计 12.04 19:30 发布', '草稿']],
      todo: [['发布「内容选题规划」笔记', 1], ['回复昨日评论与私信', 1], ['审核并优化已发布内容', 1], ['整理下周选题方向', 0], ['更新内容发布排期表', 0]],
      tear: { title: '你的专业能解决什么问题？', nums: ['◉ 9.8万', '♡ 0.61万', '▣ 176', '↗ 0.24万'], hl: ['痛点切入：具体用户问题', '内容结构：场景+方法+示例', '互动引导：邀请读者补充'] },
      fans: [['女性', 68], ['男性', 29], ['其他', 3]], fansTop: '女性', fansMain: '68%',
      age: [['18-24岁', '14%', 34], ['25-34岁', '41%', 100], ['35-44岁', '32%', 78], ['45岁+', '13%', 32]],
      efficiency: [['平均创作时长', '2.1小时', '9.8%', 1], ['平均发布频率', '4篇/周', '22.4%', 0], ['素材复用率', '63%', '7.2pp', 0], ['AI辅助率', '47%', '11.6pp', 0]],
      goals: [['发布笔记 ≥ 6篇', '4/6', 67, '67%'], ['总曝光 ≥ 45万', '36万', 80, '80%'], ['新增粉丝 ≥ 1,200', '840', 70, '70%'], ['获取线索 ≥ 90', '54', 60, '60%']]
    },
    douyin: {
      kpis: [['视频播放量', '158万', '28.4%'], ['互动总量', '9.6万', '19.2%'], ['新增粉丝', '3260', '12.8%'], ['私信线索', '186', '15.6%']],
      trend: { exp: [42, 55, 68, 86, 104, 128, 158], inter: [2.1, 3.2, 4.5, 5.8, 7.1, 8.4, 9.6], expMax: 180, top: '近7天视频播放增长趋势', days: ['11.24', '11.25', '11.26', '11.27', '11.28', '11.29', '11.30'] },
      tracks: [['剧情段子', '48.6万', 31, 100], ['知识科普', '38.4万', 24, 79], ['生活记录', '28.4万', 18, 58], ['探店美食', '19.0万', 12, 39], ['穿搭美妆', '12.6万', 8, 26], ['职场干货', '11.0万', 7, 23]],
      rank: [['1', '15秒看完一个职场真相', '42.8万', '3.2万'], ['2', '打工人的一周真实记录', '36.5万', '2.6万'], ['3', '这三个习惯正在毁掉你', '28.1万', '1.8万'], ['4', '一分钟搞懂一个知识点', '24.6万', '1.2万'], ['5', '普通人如何做出爆款', '18.3万', '0.8万']],
      core: [['总作品数', '42条', '+18.6%', '▤'], ['视频完播率', '38.5%', '+2.4pp', '▶'], ['内容播放量', '158万', '+28.4%', '◉'], ['点赞量', '9.6万', '+19.2%', '♡'], ['评论量', '1.2万', '+13.6%', '▤'], ['转发量', '0.8万', '+16.4%', '↗']],
      source: [['推荐流量', 72], ['搜索流量', 12], ['关注流量', 10], ['其他来源', 6]],
      kws: ['完播率', '黄金3秒', '热点借势', 'BGM', '评论区', '人设定位'],
      pending: [['职场真相系列第6集', '预计 12.01 20:00 发布', '草稿'], ['知识科普：三个冷知识', '预计 12.02 20:00 发布', '待排期'], ['探店视频剪辑中', '预计 12.03 20:00 发布', '待排期'], ['一周爆款复盘', '预计 12.05 20:00 发布', '草稿']],
      todo: [['发布「职场真相」新视频', 1], ['回复评论区高赞留言', 1], ['跟进私信意向客户', 1], ['拆解本周爆款结构', 0], ['规划下周热点选题', 0]],
      tear: { title: '15秒看完一个职场真相', nums: ['◉ 42.8万', '♡ 3.2万', '▣ 0.9万', '↗ 0.5万'], hl: ['黄金3秒：反差开头留人', '节奏紧凑：全程无废话', '结尾设问：引爆评论区'] },
      fans: [['女性', 55], ['男性', 43], ['其他', 2]], fansTop: '女性', fansMain: '55%',
      age: [['18-24岁', '32%', 78], ['25-34岁', '38%', 100], ['35-44岁', '21%', 55], ['45岁+', '9%', 24]],
      efficiency: [['平均创作时长', '3.4小时', '12.6%', 1], ['平均发布频率', '6条/周', '28.4%', 0], ['素材复用率', '71%', '9.4pp', 0], ['AI辅助率', '58%', '15.2pp', 0]],
      goals: [['发布作品 ≥ 20条', '14/20', 70, '70%'], ['播放 ≥ 200万', '158万', 79, '79%'], ['新增粉丝 ≥ 5,000', '3260', 65, '65%'], ['私信 ≥ 300', '186', 62, '62%']]
    },
    sph: {
      kpis: [['内容曝光量', '18万', '9.8%'], ['互动总量', '1.2万', '6.4%'], ['新增粉丝', '460', '5.2%'], ['线索', '32', '8.1%']],
      trend: { exp: [5, 7, 9, 11, 13, 16, 18], inter: [0.3, 0.42, 0.55, 0.68, 0.82, 1.0, 1.2], expMax: 20, top: '近7天内容曝光增长趋势', days: ['11.24', '11.25', '11.26', '11.27', '11.28', '11.29', '11.30'] },
      tracks: [['职场成长', '5.4万', 30, 100], ['家庭生活', '4.3万', 24, 80], ['健康养生', '3.2万', 18, 59], ['创业记录', '2.2万', 12, 40], ['社会观察', '1.6万', 9, 30], ['读书成长', '1.3万', 7, 24]],
      rank: [['1', '中年转型，我踩过的三个坑', '4.6万', '0.32万'], ['2', '普通人如何经营好家庭', '3.8万', '0.26万'], ['3', '坚持早起的第100天', '2.9万', '0.18万'], ['4', '写给30岁自己的建议', '2.4万', '0.16万'], ['5', '小城创业的真实记录', '1.8万', '0.11万']],
      core: [['总视频数', '12条', '+9.2%', '▤'], ['视频完播率', '42%', '+1.8pp', '▶'], ['内容播放量', '18万', '+9.8%', '◉'], ['点赞量', '1.2万', '+6.4%', '♡'], ['转发量', '0.42万', '+11.2%', '↗'], ['在看量', '0.28万', '+8.6%', '▣']],
      source: [['朋友推荐', 58], ['公众号导流', 22], ['搜索流量', 12], ['其他来源', 8]],
      kws: ['社交推荐', '熟人裂变', '公众号联动', '视频号直播', '在看', '转发'],
      pending: [['职场成长系列第5期', '预计 12.01 19:00 发布', '草稿'], ['家庭生活记录', '预计 12.02 19:00 发布', '待排期'], ['健康养生科普', '预计 12.03 19:00 发布', '待排期'], ['月底复盘视频', '预计 12.06 19:00 发布', '草稿']],
      todo: [['发布「职场成长」新视频', 1], ['回复视频号留言', 1], ['同步公众号推文', 1], ['整理朋友推荐反馈', 0], ['规划下周内容', 0]],
      tear: { title: '中年转型，我踩过的三个坑', nums: ['◉ 4.6万', '♡ 0.32万', '▣ 152', '↗ 0.18万'], hl: ['熟人推荐：信任背书强', '共鸣话题：中年痛点', '引导转发：家庭群传播'] },
      fans: [['女性', 58], ['男性', 40], ['其他', 2]], fansTop: '女性', fansMain: '58%',
      age: [['18-24岁', '8%', 20], ['25-34岁', '28%', 70], ['35-44岁', '38%', 100], ['45岁+', '26%', 68]],
      efficiency: [['平均创作时长', '2.8小时', '6.2%', 1], ['平均发布频率', '3条/周', '14.6%', 0], ['素材复用率', '68%', '5.8pp', 0], ['AI辅助率', '42%', '9.6pp', 0]],
      goals: [['发布视频 ≥ 8条', '5/8', 63, '63%'], ['曝光 ≥ 25万', '18万', 72, '72%'], ['新增粉丝 ≥ 800', '460', 58, '58%'], ['线索 ≥ 60', '32', 53, '53%']]
    },
    weibo: {
      kpis: [['阅读量', '268万', '18.6%'], ['互动总量', '4.8万', '13.2%'], ['新增粉丝', '1580', '9.4%'], ['线索', '68', '7.8%']],
      trend: { exp: [68, 92, 118, 152, 186, 224, 268], inter: [1.2, 1.8, 2.4, 3.0, 3.6, 4.2, 4.8], expMax: 300, top: '近7天微博阅读增长趋势', days: ['11.24', '11.25', '11.26', '11.27', '11.28', '11.29', '11.30'] },
      tracks: [['热点解读', '80.4万', 30, 100], ['行业观点', '64.3万', 24, 80], ['职场经验', '48.2万', 18, 60], ['生活分享', '37.5万', 14, 47], ['摄影随拍', '21.4万', 8, 27], ['读书观影', '16.2万', 6, 20]],
      rank: [['1', '如何看待当下的行业变化', '72.6万', '1.6万'], ['2', '一个被低估的职场能力', '58.3万', '1.2万'], ['3', '这组数据说明了什么', '42.8万', '0.9万'], ['4', '普通人的破局思路', '36.4万', '0.7万'], ['5', '写给年轻人的几点建议', '28.2万', '0.4万']],
      core: [['总微博数', '86条', '+16.2%', '▤'], ['互动率', '4.2%', '+0.6pp', '♡'], ['阅读量', '268万', '+18.6%', '◉'], ['转发量', '1.2万', '+13.4%', '↗'], ['评论量', '0.9万', '+8.6%', '▤'], ['点赞量', '2.7万', '+15.8%', '♡']],
      source: [['推荐流', 46], ['话题页', 28], ['搜索流量', 18], ['其他来源', 8]],
      kws: ['热搜话题', '超话运营', '大V互动', '热点借势', '话题标签', '转发传播'],
      pending: [['行业变化深度解读', '预计 12.01 10:00 发布', '草稿'], ['职场能力系列', '预计 12.02 10:00 发布', '待排期'], ['本周热点复盘', '预计 12.03 10:00 发布', '待排期'], ['读者问答精选', '预计 12.05 10:00 发布', '草稿']],
      todo: [['发布「行业变化」长微博', 1], ['参与今日热点话题', 1], ['回复高赞评论', 1], ['维护超话互动', 0], ['选题库补充', 0]],
      tear: { title: '如何看待当下的行业变化', nums: ['◉ 72.6万', '♡ 1.6万', '▣ 0.8万', '↗ 0.5万'], hl: ['蹭热点：借势话题标签', '观点鲜明：引发转发', '大V互动：扩大传播'] },
      fans: [['女性', 58], ['男性', 40], ['其他', 2]], fansTop: '女性', fansMain: '58%',
      age: [['18-24岁', '26%', 64], ['25-34岁', '42%', 100], ['35-44岁', '22%', 52], ['45岁+', '10%', 24]],
      efficiency: [['平均创作时长', '1.6小时', '8.4%', 1], ['平均发布频率', '12条/周', '24.6%', 0], ['素材复用率', '76%', '8.2pp', 0], ['AI辅助率', '52%', '12.4pp', 0]],
      goals: [['发布微博 ≥ 40条', '28/40', 70, '70%'], ['阅读 ≥ 350万', '268万', 77, '77%'], ['新增粉丝 ≥ 2,500', '1580', 63, '63%'], ['线索 ≥ 100', '68', 68, '68%']]
    },
    bilibili: {
      kpis: [['播放量', '92万', '16.2%'], ['互动总量', '5.6万', '14.8%'], ['新增粉丝', '1240', '11.6%'], ['线索', '42', '6.5%']],
      trend: { exp: [22, 30, 38, 50, 62, 76, 92], inter: [1.1, 1.8, 2.5, 3.2, 4.0, 4.8, 5.6], expMax: 110, top: '近7天视频播放增长趋势', days: ['11.24', '11.25', '11.26', '11.27', '11.28', '11.29', '11.30'] },
      tracks: [['知识科普', '27.6万', 30, 100], ['数码测评', '22.1万', 24, 80], ['学习成长', '16.6万', 18, 60], ['生活Vlog', '12.9万', 14, 47], ['影视解说', '7.4万', 8, 27], ['游戏实况', '5.5万', 6, 20]],
      rank: [['1', '一期视频讲透一个概念', '28.4万', '1.8万'], ['2', '2026最值得入手的数码好物', '22.6万', '1.2万'], ['3', '我是如何高效学习的', '16.8万', '0.9万'], ['4', '独居生活的一天', '12.4万', '0.7万'], ['5', '被低估的经典电影', '8.6万', '0.4万']],
      core: [['总视频数', '28期', '+12.6%', '▤'], ['三连率', '12.8%', '+1.4pp', '▣'], ['播放量', '92万', '+16.2%', '▶'], ['弹幕数', '1.8万', '+14.6%', '▤'], ['投币数', '0.9万', '+9.8%', '◉'], ['收藏数', '2.1万', '+18.4%', '▣']],
      source: [['推荐流量', 52], ['搜索流量', 30], ['关注流量', 12], ['其他来源', 6]],
      kws: ['一键三连', '弹幕互动', '封面标题', '中长视频', '充电计划', '知识区'],
      pending: [['知识科普第12期', '预计 12.01 18:00 发布', '草稿'], ['数码测评：年度好物', '预计 12.03 18:00 发布', '待排期'], ['学习成长分享', '预计 12.04 18:00 发布', '待排期'], ['月末总结Vlog', '预计 12.06 18:00 发布', '草稿']],
      todo: [['发布「知识科普」新视频', 1], ['回复弹幕与评论', 1], ['跟进充电支持者', 1], ['优化下期封面标题', 0], ['整理选题清单', 0]],
      tear: { title: '一期视频讲透一个概念', nums: ['◉ 28.4万', '♡ 1.8万', '▣ 2.1万', '↗ 0.9万'], hl: ['内容密度：干货不注水', '标题封面：信息量清晰', '引导三连：收藏投币'] },
      fans: [['男性', 62], ['女性', 36], ['其他', 2]], fansTop: '男性', fansMain: '62%',
      age: [['18-24岁', '44%', 100], ['25-34岁', '36%', 82], ['35-44岁', '15%', 34], ['45岁+', '5%', 12]],
      efficiency: [['平均创作时长', '5.2小时', '10.4%', 1], ['平均发布频率', '3期/周', '12.6%', 0], ['素材复用率', '58%', '6.4pp', 0], ['AI辅助率', '44%', '10.2pp', 0]],
      goals: [['发布视频 ≥ 12期', '8/12', 67, '67%'], ['播放 ≥ 120万', '92万', 77, '77%'], ['新增粉丝 ≥ 2,000', '1240', 62, '62%'], ['线索 ≥ 80', '42', 53, '53%']]
    },
    gzh: {
      kpis: [['阅读量', '6.8万', '8.2%'], ['互动总量', '0.42万', '5.6%'], ['新增粉丝', '320', '4.8%'], ['线索', '88', '12.4%']],
      trend: { exp: [1.6, 2.1, 2.8, 3.6, 4.5, 5.6, 6.8], inter: [0.09, 0.13, 0.18, 0.24, 0.30, 0.36, 0.42], expMax: 8, top: '近7天图文阅读增长趋势', days: ['11.24', '11.25', '11.26', '11.27', '11.28', '11.29', '11.30'] },
      tracks: [['深度长文', '2.0万', 30, 100], ['行业干货', '1.6万', 24, 80], ['职场成长', '1.2万', 18, 60], ['商业观察', '0.9万', 14, 46], ['读书笔记', '0.6万', 9, 30], ['方法论', '0.4万', 5, 20]],
      rank: [['1', '深度长文：如何建立专业壁垒', '1.8万', '0.12万'], ['2', '行业干货：一份完整清单', '1.4万', '0.09万'], ['3', '职场成长的底层逻辑', '1.1万', '0.07万'], ['4', '商业观察：三个关键信号', '0.8万', '0.05万'], ['5', '我的读书笔记与方法', '0.6万', '0.04万']],
      core: [['总文章数', '24篇', '+10.4%', '▤'], ['在看率', '3.8%', '+0.4pp', '▣'], ['阅读量', '6.8万', '+8.2%', '◉'], ['在看数', '0.18万', '+7.6%', '▣'], ['分享数', '0.24万', '+11.2%', '↗'], ['留言数', '0.05万', '+6.4%', '▤']],
      source: [['公众号推荐', 44], ['朋友圈分享', 30], ['搜一搜', 18], ['其他来源', 8]],
      kws: ['私域沉淀', '在看转发', '菜单栏', '自动回复', '社群运营', '阅读原文'],
      pending: [['专业壁垒深度长文', '预计 12.01 08:00 发布', '草稿'], ['行业干货清单', '预计 12.03 08:00 发布', '待排期'], ['职场成长系列', '预计 12.05 08:00 发布', '待排期'], ['月度精选合集', '预计 12.08 08:00 发布', '草稿']],
      todo: [['发布「专业壁垒」推文', 1], ['回复精选留言', 1], ['更新菜单栏链接', 1], ['社群同步推文', 0], ['整理下月选题', 0]],
      tear: { title: '如何建立自己的专业壁垒', nums: ['◉ 1.8万', '♡ 0.12万', '▣ 0.18万', '↗ 0.24万'], hl: ['深度内容：系统方法论', '私域导流：文末引导', '在看转发：朋友圈裂变'] },
      fans: [['女性', 54], ['男性', 44], ['其他', 2]], fansTop: '女性', fansMain: '54%',
      age: [['18-24岁', '10%', 24], ['25-34岁', '40%', 100], ['35-44岁', '33%', 82], ['45岁+', '17%', 42]],
      efficiency: [['平均创作时长', '4.6小时', '7.8%', 1], ['平均发布频率', '2篇/周', '9.6%', 0], ['素材复用率', '82%', '4.6pp', 0], ['AI辅助率', '62%', '13.4pp', 0]],
      goals: [['发文 ≥ 8篇', '5/8', 63, '63%'], ['阅读 ≥ 10万', '6.8万', 68, '68%'], ['新增粉丝 ≥ 600', '320', 53, '53%'], ['线索 ≥ 120', '88', 73, '73%']]
    },
    kuaishou: {
      kpis: [['播放量', '126万', '22.6%'], ['互动总量', '7.2万', '17.4%'], ['新增粉丝', '2880', '14.2%'], ['线索', '132', '11.8%']],
      trend: { exp: [32, 44, 56, 72, 90, 108, 126], inter: [1.8, 2.6, 3.5, 4.6, 5.6, 6.4, 7.2], expMax: 150, top: '近7天作品播放增长趋势', days: ['11.24', '11.25', '11.26', '11.27', '11.28', '11.29', '11.30'] },
      tracks: [['日常生活', '37.8万', 30, 100], ['三农记录', '30.2万', 24, 80], ['美食制作', '22.7万', 18, 60], ['情感正能量', '17.6万', 14, 47], ['服装搭配', '10.1万', 8, 27], ['直播带货', '7.6万', 6, 20]],
      rank: [['1', '记录真实的一天生活', '38.6万', '2.8万'], ['2', '家乡的秋天有多美', '30.4万', '2.1万'], ['3', '家常菜做法分享', '24.8万', '1.4万'], ['4', '送给迷茫的人几句话', '18.2万', '0.9万'], ['5', '普通人穿搭技巧', '12.6万', '0.6万']],
      core: [['总作品数', '56条', '+20.6%', '▤'], ['作品完播率', '41%', '+2.2pp', '▶'], ['播放量', '126万', '+22.6%', '◉'], ['点赞量', '7.2万', '+17.4%', '♡'], ['评论量', '1.6万', '+12.8%', '▤'], ['关注量', '1.1万', '+15.6%', '↗']],
      source: [['推荐流量', 62], ['同城流量', 18], ['关注流量', 14], ['其他来源', 6]],
      kws: ['老铁文化', '直播间', '同城流量', '接地气', '真实记录', '直播带货'],
      pending: [['日常生活记录第30集', '预计 12.01 19:30 发布', '草稿'], ['家常菜制作教程', '预计 12.02 19:30 发布', '待排期'], ['家乡秋景实拍', '预计 12.03 19:30 发布', '待排期'], ['直播预告短视频', '预计 12.05 19:30 发布', '草稿']],
      todo: [['发布「真实生活」新作品', 1], ['回复老铁评论', 1], ['直播间预告推送', 1], ['拍摄同城探店素材', 0], ['整理下周选题', 0]],
      tear: { title: '记录真实的一天生活', nums: ['◉ 38.6万', '♡ 2.8万', '▣ 1.1万', '↗ 0.6万'], hl: ['真实接地气：引发共鸣', '同城推荐：本地流量', '老铁互动：评论热情高'] },
      fans: [['男性', 52], ['女性', 46], ['其他', 2]], fansTop: '男性', fansMain: '52%',
      age: [['18-24岁', '16%', 40], ['25-34岁', '34%', 85], ['35-44岁', '30%', 100], ['45岁+', '20%', 50]],
      efficiency: [['平均创作时长', '2.4小时', '9.2%', 1], ['平均发布频率', '8条/周', '26.4%', 0], ['素材复用率', '66%', '7.6pp', 0], ['AI辅助率', '38%', '10.8pp', 0]],
      goals: [['发布作品 ≥ 30条', '21/30', 70, '70%'], ['播放 ≥ 180万', '126万', 70, '70%'], ['新增粉丝 ≥ 4,000', '2880', 72, '72%'], ['线索 ≥ 200', '132', 66, '66%']]
    },
    zhihu: {
      kpis: [['阅读量', '48万', '12.4%'], ['互动总量', '2.8万', '9.6%'], ['新增粉丝', '720', '8.2%'], ['线索', '106', '14.6%']],
      trend: { exp: [12, 16, 21, 27, 33, 40, 48], inter: [0.6, 0.9, 1.2, 1.6, 2.0, 2.4, 2.8], expMax: 55, top: '近7天回答阅读增长趋势', days: ['11.24', '11.25', '11.26', '11.27', '11.28', '11.29', '11.30'] },
      tracks: [['专业知识', '14.4万', 30, 100], ['职场发展', '11.5万', 24, 80], ['商业分析', '8.6万', 18, 60], ['数码家电', '6.7万', 14, 47], ['生活经验', '3.8万', 8, 27], ['读书影音', '2.9万', 6, 20]],
      rank: [['1', '如何快速建立专业影响力', '16.8万', '1.2万'], ['2', '职场中最该警惕的误区', '12.4万', '0.8万'], ['3', '普通人如何做好职业规划', '9.6万', '0.6万'], ['4', '分享几个高效工作方法', '6.8万', '0.4万'], ['5', '值得反复读的几本书', '4.2万', '0.2万']],
      core: [['总回答数', '38条', '+11.8%', '▤'], ['赞同率', '8.6%', '+0.5pp', '♡'], ['阅读量', '48万', '+12.4%', '◉'], ['赞同数', '2.8万', '+9.6%', '♡'], ['收藏数', '1.4万', '+15.2%', '▣'], ['评论数', '0.4万', '+7.4%', '▤']],
      source: [['推荐流量', 48], ['搜索流量', 38], ['关注流量', 8], ['其他来源', 6]],
      kws: ['高赞回答', '盐选内容', '专业背书', '话题运营', '专栏文章', '知乎直答'],
      pending: [['专业影响力回答', '预计 12.01 12:00 发布', '草稿'], ['职场误区解析', '预计 12.02 12:00 发布', '待排期'], ['职业规划长答', '预计 12.04 12:00 发布', '待排期'], ['年度书单整理', '预计 12.07 12:00 发布', '草稿']],
      todo: [['发布「专业影响力」回答', 1], ['回复评论区提问', 1], ['跟进私信咨询', 1], ['完善专栏文章', 0], ['挑选下周话题', 0]],
      tear: { title: '如何快速建立专业影响力', nums: ['◉ 16.8万', '♡ 1.2万', '▣ 1.4万', '↗ 0.3万'], hl: ['专业背书：数据支撑观点', '结构清晰：分点论述', '引导关注：主页承接'] },
      fans: [['男性', 56], ['女性', 42], ['其他', 2]], fansTop: '男性', fansMain: '56%',
      age: [['18-24岁', '16%', 40], ['25-34岁', '46%', 100], ['35-44岁', '30%', 65], ['45岁+', '8%', 18]],
      efficiency: [['平均创作时长', '3.8小时', '8.6%', 1], ['平均发布频率', '5条/周', '16.2%', 0], ['素材复用率', '74%', '6.8pp', 0], ['AI辅助率', '55%', '11.6pp', 0]],
      goals: [['发布回答 ≥ 15条', '10/15', 67, '67%'], ['阅读 ≥ 70万', '48万', 69, '69%'], ['新增粉丝 ≥ 1,200', '720', 60, '60%'], ['线索 ≥ 160', '106', 66, '66%']]
    }
  };

  /* 当前平台键（直接读账户，保证数据与账户同步，不依赖主题事件顺序） */
  function platKey() {
    try {
      var acc = (window.AccountStore && window.AccountStore.active && window.AccountStore.active()) || {};
      var k = acc.platform;
      return DATASETS[k] ? k : 'xhs';
    } catch (e) { return 'xhs'; }
  }
  /* v3.1.0: 优先使用数据源层合并后的快照（演示底 + 真实捕获/手动录入）；
   * dashboard-datasource.js 未加载时自动回退纯演示数据，零侵入可回滚。 */
  function D() {
    var base = DATASETS[platKey()];
    try {
      if (window.DashboardData && typeof window.DashboardData.snapshot === 'function') {
        return window.DashboardData.snapshot(base, platKey());
      }
    } catch (e) {}
    return base;
  }
  function badgeLabel() {
    try {
      if (window.DashboardData && window.DashboardData.badgeText) return window.DashboardData.badgeText(platKey());
    } catch (e) {}
    return '数据概览 · 演示数据';
  }
  function bottomLabel() {
    try {
      if (window.DashboardData && window.DashboardData.bottomText) return window.DashboardData.bottomText(platKey());
    } catch (e) {}
    return '◉ 设计预览 ｜ 部分功能开发中，具体以开放版本为准，此数据仅作演示';
  }

  /* ---------- 通用小工具 ---------- */
  function up(v, txt) { return '<em>▲ ' + txt + '</em>'; }
  function down(v, txt) { return '<em class="od-down">▼ ' + txt + '</em>'; }
  function pos(label, value, delta, icon) {
    return '<div class="od-mini"><span class="od-mini-ico">' + icon + '</span><span class="od-mini-t">' + label +
      '</span><strong>' + value + '</strong>' + up(null, delta) + '</div>';
  }

  /* 环形图：segs=[{pct,color}]，color 为 CSS 颜色或 var() */
  function donut(segs, radius, centerTop, centerMain) {
    var r = radius, c = 2 * Math.PI * r, off = 0, out = '', box = 2 * r + 16;
    segs.forEach(function (s) {
      var len = c * s.pct / 100;
      out += '<circle cx="' + (r + 8) + '" cy="' + (r + 8) + '" r="' + r +
        '" fill="none" style="stroke:' + s.color + '" stroke-width="14" stroke-linecap="butt" ' +
        'stroke-dasharray="' + len + ' ' + (c - len) + '" stroke-dashoffset="' + (-off) +
        '" transform="rotate(-90 ' + (r + 8) + ' ' + (r + 8) + ')"/>';
      off += len;
    });
    return '<svg class="od-donut" viewBox="0 0 ' + box + ' ' + box + '" role="img">' +
      '<circle cx="' + (r + 8) + '" cy="' + (r + 8) + '" r="' + r + '" fill="none" style="stroke:var(--p-brand-soft)" stroke-width="14"/>' +
      out +
      '<text x="' + (r + 8) + '" y="' + (r + 2) + '" text-anchor="middle" style="fill:var(--p-muted)" font-size="11">' + centerTop + '</text>' +
      '<text x="' + (r + 8) + '" y="' + (r + 20) + '" text-anchor="middle" style="fill:var(--p-text)" font-size="17" font-weight="800">' + centerMain + '</text>' +
      '</svg>';
  }
  function legendPairs(pairs, colors, bold) {
    return pairs.map(function (r, i) {
      return '<span><i style="background:' + colors[i % colors.length] + '"></i>' + r[0] + ' ' +
        (bold ? '<b>' + r[1] + '%</b>' : r[1] + '%') + '</span>';
    }).join('');
  }
  function donutSegs(pairs, colors) {
    return pairs.map(function (r, i) {
      return { pct: r[1], color: colors[i % colors.length] };
    });
  }

  /* ---------- 趋势图（按数据集量级动态计算坐标/刻度） ---------- */
  function trendChart(t) {
    var xs = [45, 145, 245, 345, 445, 545, 645];
    var em = t.expMax;
    var exp = t.exp.map(function (v) { return 160 - (v / em) * 136; });       // max→24, 0→160
    var im = Math.max.apply(null, t.inter);
    var inter = t.inter.map(function (v) { return 158 - (v / im) * 30; });     // 底部次线小幅波动
    var expLbl = t.exp.map(function (v) { return String(v) + '万'; });
    var intLbl = t.inter.map(function (v) { return String(v) + '万'; });
    var expPts = xs.map(function (x, i) { return x + ',' + exp[i]; }).join(' ');
    var intPts = xs.map(function (x, i) { return x + ',' + inter[i]; }).join(' ');
    var area = '45,160 ' + expPts + ' 645,160';
    var ticks = [4, 3, 2, 1, 0];
    var grid = ticks.map(function (m, i) {
      var y = 20 + i * 35;
      return '<line x1="45" y1="' + y + '" x2="645" y2="' + y + '" style="stroke:var(--p-border)" stroke-width="1" stroke-dasharray="3 4"/>';
    }).join('');
    var yLbl = ticks.map(function (m, i) {
      var v = Math.round(em * m / 4 * 10) / 10;
      var lbl = m === 0 ? '0' : String(v) + '万';
      return '<text x="8" y="' + (24 + i * 35) + '" style="fill:var(--p-muted)" font-size="11">' + lbl + '</text>';
    }).join('');
    var expDots = xs.map(function (x, i) {
      return '<circle cx="' + x + '" cy="' + exp[i] + '" r="4" style="fill:#fff;stroke:var(--p-brand)" stroke-width="2"/>' +
        '<text x="' + x + '" y="' + (exp[i] - 9) + '" text-anchor="middle" style="fill:var(--p-brand)" font-size="11" font-weight="700">' + expLbl[i] + '</text>';
    }).join('');
    var intDots = xs.map(function (x, i) {
      return '<circle cx="' + x + '" cy="' + inter[i] + '" r="3" style="fill:var(--p-brand2)"/>';
    }).join('');
    var intTexts = xs.map(function (x, i) {
      return '<text x="' + x + '" y="175" text-anchor="middle" style="fill:var(--p-muted)" font-size="9">' + intLbl[i] + '</text>';
    }).join('');
    var xTexts = xs.map(function (x, i) {
      return '<text x="' + x + '" y="198" text-anchor="middle" style="fill:var(--p-muted)" font-size="11">' + t.days[i] + '</text>';
    }).join('');
    return '<svg class="od-trend" viewBox="0 0 660 210" role="img" aria-label="' + t.top + '">' +
      '<defs><linearGradient id="odArea" x1="0" y1="0" x2="0" y2="1">' +
      '<stop offset="0" style="stop-color:var(--p-brand);stop-opacity:.28"/>' +
      '<stop offset="1" style="stop-color:var(--p-brand);stop-opacity:0"/></linearGradient></defs>' +
      grid + yLbl +
      '<polygon points="' + area + '" fill="url(#odArea)"/>' +
      '<polyline points="' + expPts + '" fill="none" style="stroke:var(--p-brand)" stroke-width="2.5" stroke-linejoin="round"/>' +
      '<polyline points="' + intPts + '" fill="none" style="stroke:var(--p-brand2)" stroke-width="2" stroke-linejoin="round"/>' +
      expDots + intDots + intTexts + xTexts + '</svg>';
  }

  /* ---------- 赛道分布 ---------- */
  function trackBars(rows) {
    return rows.map(function (r) {
      return '<div class="od-track"><span class="od-track-name">' + r[0] + '</span>' +
        '<span class="od-track-bar"><i style="width:' + r[3] + '%"></i></span>' +
        '<span class="od-track-val">' + r[1] + '</span><span class="od-track-pct">' + r[2] + '%</span></div>';
    }).join('');
  }

  /* ---------- 主 HTML ---------- */
  function dashboardHTML() {
    var d = D();
    var rank = d.rank.map(function (r) {
      return '<div class="od-rank"><span class="od-rank-n">' + r[0] + '</span>' +
        '<span class="od-rank-cover od-c' + r[0] + '">✦</span>' +
        '<span class="od-rank-t">' + r[1] + '</span>' +
        '<span class="od-rank-v">' + r[2] + '</span><span class="od-rank-v">' + r[3] + '</span></div>';
    }).join('');

    var core = d.core.map(function (r) { return pos(r[0], r[1], r[2], r[3]); }).join('');

    var source = donut(donutSegs(d.source, SRC_COLORS), 42, '总流量', d.kpis[0][1]);
    var sourceLegend = legendPairs(d.source, SRC_COLORS, false);

    var kws = d.kws.map(function (k) { return '<span class="od-kw">' + k + '</span>'; }).join('');

    var pending = d.pending.map(function (r) {
      return '<div class="od-pending"><span class="od-pending-t">' + r[0] + '</span>' +
        '<small>' + r[1] + '</small><span class="od-chip">' + r[2] + '</span></div>';
    }).join('');

    var todo = d.todo.map(function (r) {
      return '<div class="od-todo"><span class="od-todo-box ' + (r[1] ? 'done' : '') + '">' + (r[1] ? '✓' : '') + '</span>' +
        '<span class="' + (r[1] ? 'od-todo-done' : '') + '">' + r[0] + '</span>' +
        '<small class="' + (r[1] ? 'od-todo-state' : '') + '">' + (r[1] ? '已完成' : '待完成') + '</small></div>';
    }).join('');

    var fans = donut(donutSegs(d.fans, FAN_COLORS), 40, d.fansTop, d.fansMain);
    var fansLegend = legendPairs(d.fans, FAN_COLORS, true);
    var age = d.age.map(function (r) {
      return '<div class="od-age"><span>' + r[0] + '</span><i><b style="width:' + r[2] + '%"></b></i><em>' + r[1] + '</em></div>';
    }).join('');

    var efficiency = d.efficiency.map(function (r) {
      return '<div class="od-eff"><span>' + r[0] + '</span><strong>' + r[1] + '</strong>' +
        (r[3] ? down(null, r[2]) : up(null, r[2])) + '</div>';
    }).join('');

    var goals = d.goals.map(function (r) {
      return '<div class="od-goal"><span class="od-goal-t">' + r[0] + '</span>' +
        '<span class="od-goal-bar"><i style="width:' + r[2] + '%"></i></span>' +
        '<span class="od-goal-v">' + r[1] + ' <em>(' + r[3] + ')</em></span></div>';
    }).join('');

    var tearNums = d.tear.nums.map(function (n) { return '<span>' + n + '</span>'; }).join('');
    var tearHl = d.tear.hl.map(function (h) { return '<span>✓ ' + h + '</span>'; }).join('');

    return '<div class="ops-dash" data-plat="' + platKey() + '">' +
      /* 顶部条（内容区内，不动全局 header） */
      '<div class="od-meta">' +
        '<div><div class="od-title"><span class="od-badge">' + badgeLabel() + '</span></div>' +
        '<div class="od-crumb">内容运营 <b>›</b> 数据分析 <b>›</b> 选题创作 <b>›</b> 增长转化</div></div>' +
        '<div class="od-meta-r"><span class="od-date">◷ 2026.11.30 周一</span><span class="od-bell">♢</span>' +
        '<button type="button" data-go="我的创作">✎ 发布笔记</button></div>' +
      '</div>' +

      /* 4 大指标 */
      '<div class="stats od-kpis">' +
        d.kpis.map(function (k) {
          return '<article class="card metric od-kpi"><span>' + k[0] + '</span><strong>' + k[1] + '</strong>' + up(null, k[2]) + '<small>较上7日</small></article>';
        }).join('') +
      '</div>' +

      /* 趋势 + 赛道 */
      '<div class="od-row od-row-2">' +
        '<article class="card od-card"><div class="od-hd"><h3>' + d.trend.top + '</h3>' +
          '<div class="od-legend"><span><i style="background:var(--p-brand)"></i>主指标</span><span><i style="background:var(--p-brand2)"></i>互动量</span></div></div>' +
          trendChart(d.trend) + '</article>' +
        '<article class="card od-card"><div class="od-hd"><h3>热门赛道分布</h3><small>近7天</small></div>' + trackBars(d.tracks) + '</article>' +
      '</div>' +

      /* 爆款榜 + 核心数据 + 关键词/流量 */
      '<div class="od-row od-row-3">' +
        '<article class="card od-card"><div class="od-hd"><h3>本周爆款榜 TOP5</h3><small>全部榜单 ›</small></div>' +
          '<div class="od-rank-head"><span>排名</span><span>内容标题</span><span>曝光</span><span>互动</span></div>' + rank + '</article>' +
        '<article class="card od-card"><div class="od-hd"><h3>账号核心数据</h3><small>近7天</small></div>' +
          '<div class="od-core">' + core + '</div></article>' +
        '<div class="od-stack">' +
          '<article class="card od-card"><div class="od-hd"><h3>运营关键词</h3><small>换一批 ⟳</small></div>' +
            '<div class="od-kws">' + kws + '</div></article>' +
          '<article class="card od-card"><div class="od-hd"><h3>流量来源结构</h3></div>' +
            '<div class="od-source"><div class="od-source-donut">' + source + '</div>' +
            '<div class="od-source-legend">' + sourceLegend + '</div></div></article>' +
        '</div>' +
      '</div>' +

      /* 待发布 + 执行清单 + 爆款拆解 */
      '<div class="od-row od-row-4">' +
        '<article class="card od-card"><div class="od-hd"><h3>待发布内容</h3><small>' + d.pending.length + '条 · 全部 ›</small></div>' + pending + '</article>' +
        '<article class="card od-card"><div class="od-hd"><h3>今日执行清单</h3><small>' + d.todo.length + '项</small></div>' + todo + '</article>' +
        '<article class="card od-card"><div class="od-hd"><h3>爆款内容拆解</h3><small>更多 ›</small></div>' +
          '<div class="od-tear"><div class="od-tear-cover">爆款<br>案例</div>' +
          '<div class="od-tear-main"><b>' + d.tear.title + '</b>' +
          '<div class="od-tear-nums">' + tearNums + '</div>' +
          '<div class="od-tear-hl"><b>核心亮点</b>' + tearHl + '</div></div></div></article>' +
      '</div>' +

      /* 粉丝画像 + 创作效率 + 目标 */
      '<div class="od-row od-row-5">' +
        '<article class="card od-card"><div class="od-hd"><h3>粉丝画像</h3><small>近30天</small></div>' +
          '<div class="od-fans"><div class="od-fans-donut">' + fans + '</div>' +
          '<div class="od-fans-legend">' + fansLegend + '</div></div>' +
          '<div class="od-age-title">年龄分布</div>' + age + '</article>' +
        '<article class="card od-card"><div class="od-hd"><h3>创作效率</h3><small>近7天</small></div>' +
          '<div class="od-eff-grid">' + efficiency + '</div></article>' +
        '<article class="card od-card"><div class="od-hd"><h3>本周运营目标</h3><small>进度总览 · 进行中</small></div>' +
          '<div class="od-goals">' + goals + '</div></article>' +
      '</div>' +

      '<div class="od-bottom">' + bottomLabel() + '</div>' +
      '</div>';
  }

  /* ---------- 样式（作用域 .ops-dash，全部走主题变量） ---------- */
  var css = [
    '.ops-dash{margin:-4px 0 24px;font-size:13px}',
    '.od-meta{display:flex;justify-content:space-between;align-items:flex-start;gap:16px;flex-wrap:wrap;margin-bottom:16px}',
    '.od-title{font-size:19px;font-weight:800;color:var(--p-text);display:flex;align-items:center;gap:10px}',
    '.od-badge{font-size:11px;font-weight:600;color:var(--p-on-brand);background:var(--p-brand);padding:3px 10px;border-radius:999px;white-space:nowrap}',
    '.od-crumb{font-size:12px;color:var(--p-muted);margin-top:6px}.od-crumb b{color:var(--p-brand);margin:0 3px}',
    '.od-meta-r{display:flex;align-items:center;gap:12px;font-size:12px;color:var(--p-muted)}',
    '.od-date{white-space:nowrap}.od-bell{font-size:18px;color:var(--p-brand)}',
    '.od-meta-r button{padding:8px 16px;font-size:13px;font-weight:600}',
    '.od-kpis{display:grid;grid-template-columns:repeat(4,minmax(0,1fr));gap:12px}',
    '.od-kpi{padding:14px 16px!important;position:relative;overflow:hidden}',
    '.od-kpi>span{display:block;font-size:12px;color:var(--p-muted);font-weight:600}',
    '.od-kpi>strong{display:block;font-size:30px!important;line-height:1.45;margin:2px 0 0}',
    '.od-kpi em{font-style:normal;font-size:12px;color:var(--p-accent)!important;font-weight:700}',
    '.od-kpi>small{display:block;font-size:11px;color:var(--p-muted);margin-top:2px}',
    '.od-kpi:after{content:"▂▃▅▆█";position:absolute;right:12px;bottom:10px;letter-spacing:2px;font-size:20px;color:var(--p-brand-soft);opacity:.9}',
    '.od-row{display:grid;gap:12px;margin-top:12px}',
    '.od-row-2{grid-template-columns:1.9fr 1fr}',
    '.od-row-3,.od-row-4,.od-row-5{grid-template-columns:1.2fr 1fr 1.05fr}',
    '.od-card{padding:14px 16px!important;min-width:0;overflow:hidden}',
    '.od-hd{display:flex;justify-content:space-between;align-items:center;gap:8px;margin-bottom:12px}',
    '.od-hd h3{font-size:14px;font-weight:700;color:var(--p-text);margin:0;display:flex;align-items:center;gap:7px}',
    '.od-hd h3:before{content:"";width:4px;height:14px;border-radius:3px;background:var(--p-brand);display:inline-block}',
    '.od-hd small{font-size:11px;color:var(--p-muted);white-space:nowrap}',
    '.od-legend{display:flex;gap:12px;font-size:11px;color:var(--p-muted)}',
    '.od-legend i,.od-source-legend i,.od-fans-legend i{display:inline-block;width:9px;height:9px;border-radius:50%;margin-right:4px;vertical-align:middle}',
    '.od-trend{width:100%;height:auto;display:block}',
    '.od-track{display:grid;grid-template-columns:64px 1fr 52px 34px;align-items:center;gap:8px;margin:9px 0;font-size:12px}',
    '.od-track-name{color:var(--p-text);white-space:nowrap}',
    '.od-track-bar{height:8px;background:var(--p-brand-soft);border-radius:5px;overflow:hidden}',
    '.od-track-bar i{display:block;height:100%;border-radius:5px;background:linear-gradient(90deg,var(--p-brand),var(--p-brand2))}',
    '.od-track-val{color:var(--p-text);font-weight:700;text-align:right}',
    '.od-track-pct{color:var(--p-muted);text-align:right}',
    '.od-rank-head{display:grid;grid-template-columns:34px 1fr 50px 50px;gap:6px;font-size:11px;color:var(--p-muted);padding-bottom:6px;border-bottom:1px solid var(--p-border)}',
    '.od-rank{display:grid;grid-template-columns:34px 34px 1fr 50px 50px;align-items:center;gap:6px;padding:8px 0;border-bottom:1px solid var(--p-border);font-size:12px}',
    '.od-rank-n{font-weight:800;color:var(--p-accent);font-size:14px}',
    '.od-rank-cover{width:32px;height:32px;border-radius:6px;display:grid;place-items:center;color:#fff;font-size:14px;background:linear-gradient(135deg,var(--p-brand-soft),var(--p-brand))}',
    '.od-c2{background:linear-gradient(135deg,var(--p-brand2),var(--p-accent))}',
    '.od-c3{background:linear-gradient(135deg,var(--p-accent),var(--p-brand))}',
    '.od-rank-t{color:var(--p-text);line-height:1.35;overflow:hidden;text-overflow:ellipsis;white-space:nowrap}',
    '.od-rank-v{color:var(--p-muted);text-align:right;font-size:11px}',
    '.od-core{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
    '.od-mini{background:var(--p-brand-soft);border-radius:9px;padding:9px 11px;position:relative;min-width:0}',
    '.od-mini-ico{position:absolute;right:9px;top:7px;font-size:16px;color:var(--p-brand);opacity:.55}',
    '.od-mini-t{display:block;font-size:11px;color:var(--p-muted)}',
    '.od-mini strong{display:block;font-size:20px;color:var(--p-text);line-height:1.4}',
    '.od-mini em,.od-eff em{font-style:normal;font-size:11px;color:var(--p-accent)!important;font-weight:700}',
    '.od-mini em.od-down,.od-eff em.od-down{color:#5aa673!important}',
    '.od-stack{display:flex;flex-direction:column;gap:12px;min-width:0}',
    '.od-kws{display:flex;flex-wrap:wrap;gap:7px}',
    '.od-kw{background:var(--p-brand-soft);color:var(--p-brand);border-radius:999px;padding:5px 11px;font-size:12px;font-weight:600}',
    '.od-source{display:flex;align-items:center;gap:12px;flex-wrap:wrap}',
    '.od-donut{width:112px;height:112px;flex:0 0 auto;display:block}',
    '.od-source-legend,.od-fans-legend{display:flex;flex-direction:column;gap:5px;font-size:11px;color:var(--p-muted);flex:1;min-width:92px}',
    '.od-source-legend span,.od-fans-legend span{white-space:nowrap}',
    '.od-pending{display:grid;grid-template-columns:1fr auto;gap:2px 8px;padding:8px 0;border-bottom:1px solid var(--p-border)}',
    '.od-pending-t{color:var(--p-text);font-weight:600;line-height:1.35}',
    '.od-pending small{grid-column:1;font-size:11px;color:var(--p-muted)}',
    '.od-chip{grid-column:2;grid-row:1/3;align-self:center;background:var(--p-brand-soft);color:var(--p-brand);border-radius:6px;padding:3px 8px;font-size:11px;white-space:nowrap}',
    '.od-todo{display:grid;grid-template-columns:18px 1fr auto;align-items:center;gap:8px;padding:8px 0;font-size:12px;color:var(--p-text)}',
    '.od-todo-box{width:16px;height:16px;border:1.5px solid var(--p-border);border-radius:4px;display:grid;place-items:center;font-size:11px;color:#fff}',
    '.od-todo-box.done{background:var(--p-brand);border-color:var(--p-brand)}',
    '.od-todo-done{text-decoration:line-through;color:var(--p-muted)}',
    '.od-todo small{font-size:11px;color:var(--p-brand)}.od-todo small.od-todo-state{color:var(--p-muted)}',
    '.od-tear{display:flex;gap:12px;align-items:flex-start}',
    '.od-tear-cover{width:76px;height:96px;flex:0 0 auto;border-radius:8px;display:grid;place-items:center;text-align:center;line-height:1.5;color:#fff;font-size:12px;font-weight:700;background:linear-gradient(150deg,var(--p-brand2),var(--p-brand))}',
    '.od-tear-main{min-width:0;flex:1}',
    '.od-tear-main>b{display:block;color:var(--p-text);font-size:13px;line-height:1.4;margin-bottom:6px}',
    '.od-tear-nums{display:flex;flex-wrap:wrap;gap:8px;font-size:11px;color:var(--p-muted);margin-bottom:8px}',
    '.od-tear-hl{background:var(--p-brand-soft);border-radius:8px;padding:8px 10px;display:flex;flex-direction:column;gap:3px;font-size:11px;color:var(--p-text)}',
    '.od-tear-hl b{color:var(--p-brand)}',
    '.od-fans{display:flex;align-items:center;gap:10px;flex-wrap:wrap}',
    '.od-fans-legend b{color:var(--p-text)}',
    '.od-age-title{font-size:11px;color:var(--p-muted);margin:10px 0 4px}',
    '.od-age{display:grid;grid-template-columns:52px 1fr 32px;align-items:center;gap:7px;margin:5px 0;font-size:11px;color:var(--p-text)}',
    '.od-age i{height:6px;background:var(--p-brand-soft);border-radius:4px;overflow:hidden;display:block}',
    '.od-age i b{display:block;height:100%;background:var(--p-brand);border-radius:4px}',
    '.od-age em{font-style:normal;color:var(--p-muted);text-align:right}',
    '.od-eff-grid{display:grid;grid-template-columns:1fr 1fr;gap:8px}',
    '.od-eff{background:var(--p-brand-soft);border-radius:9px;padding:9px 11px}',
    '.od-eff>span{display:block;font-size:11px;color:var(--p-muted)}',
    '.od-eff strong{display:block;font-size:20px;color:var(--p-text);line-height:1.4}',
    '.od-goals{display:flex;flex-direction:column;gap:11px}',
    '.od-goal{display:grid;grid-template-columns:96px 1fr 78px;align-items:center;gap:8px;font-size:11px}',
    '.od-goal-t{color:var(--p-text);white-space:nowrap}',
    '.od-goal-bar{height:8px;background:var(--p-brand-soft);border-radius:5px;overflow:hidden}',
    '.od-goal-bar i{display:block;height:100%;border-radius:5px;background:linear-gradient(90deg,var(--p-brand),var(--p-brand2))}',
    '.od-goal-v{color:var(--p-text);font-weight:700;text-align:right;white-space:nowrap}',
    '.od-goal-v em{font-style:normal;color:var(--p-muted);font-weight:400}',
    '.od-bottom{margin-top:16px;text-align:center;font-size:12px;color:var(--p-on-brand);background:var(--p-brand);border-radius:10px;padding:10px}',
    '@media(max-width:1180px){.od-row-2{grid-template-columns:1fr}.od-row-3,.od-row-4,.od-row-5{grid-template-columns:1fr 1fr}.od-stack{grid-column:1/-1;flex-direction:row}.od-stack>article{flex:1}}',
    '@media(max-width:820px){.od-kpis{grid-template-columns:repeat(2,minmax(0,1fr))}.od-row-3,.od-row-4,.od-row-5{grid-template-columns:1fr}.od-stack{flex-direction:column}}'
  ].join('\n');
  var st = document.createElement('style');
  st.id = 'ops-dashboard-style';
  st.textContent = css;
  (document.head || document.documentElement).appendChild(st);

  /* ---------- render 劫持：只在数据看板视图注入一次；平台变了则重建 ---------- */
  var previous = render;
  render = function () {
    previous();
    if (view === '数据看板') {
      var page = document.querySelector('#page');
      if (!page) return;
      var old = page.querySelector('.ops-dash');
      var key = platKey();
      if (old) {
        if (old.getAttribute('data-plat') === key) return; // 已是当前平台数据，跳过重复注入
        old.remove();                                       // 平台已变，移除旧数据重建
      }
      page.insertAdjacentHTML('afterbegin', dashboardHTML());
    }
  };

  window.OpsDashboard = { installed: true, version: 'v2.9.0', demo: true, platforms: Object.keys(DATASETS) };
})();
