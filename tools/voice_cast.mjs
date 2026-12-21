#!/usr/bin/env node
/* ============================================================
   tools/voice_cast.mjs —— MiMo 配音「选角 + 导演」表生成器
   读取 assets/voice/script.json（游戏里所有会进入语音系统的台词快照），
   为每一句配上：音色（MiMo 预置音色 / voicedesign 样本克隆）、
   导演提示（user 消息：角色 · 场景 · 指导）、朗读文本（assistant 消息：含表演标签）。

   产出：
     assets/voice/lines.json     供 tools/mimo_tts.py 批量合成
     assets/voice/samples.json   voicedesign 音色样本（克隆声线用的母本）

   用法：node tools/voice_cast.mjs
   ============================================================ */
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const VD = path.join(ROOT, 'game', 'assets', 'voice');
const script = JSON.parse(fs.readFileSync(path.join(VD, 'script.json'), 'utf8'));

/* ---------------- 1. 角色（声线 + 人设） ---------------- */
// voice：MiMo 预置音色（mimo-v2.5-tts）；design：用 voicedesign 生成样本、再以 voiceclone 定声
const CREW = {
  echo: {
    label: '回响', voice: '白桦',
    persona: '物件里残留的回响——不是活人在说话，是旧声音被留在了东西上。三十多岁的男声，音色发凉、略扁，没有对谁说话的口气，吐字匀速，尾音往下沉，像隔着一层旧收音机飘出来。'
  },
  narrator: {
    label: '旁白 / 韩非视角', voice: '白桦',
    persona: '说书人式的旁白，也是韩非心里的声音。三十多岁的男人，音色低沉、有磁性，气息稳，咬字清楚，语速偏慢；冷静、克制，不夸张也不煽情，把害怕和心软都压在语气底下。'
  },
  system: {
    label: '完美人生系统', voice: '冰糖',
    persona: '游戏《完美人生》的系统提示音。标准普通话女声，音色干净、平直，没有情绪起伏，也没有呼吸感，像自动语音播报，节奏均匀，字字清楚，句尾利落。'
  },
  meng: {
    label: '孟诗', design: 'meng',
    persona: '孟诗，七十岁上下的老太太，1031 的阿婆。寡居十年，儿子和孙子的事压在她心里。声音苍老、沙哑、气息不足，语速慢，尾音常散开；慈祥里裹着化不开的疲惫和小心，说到晨晨时会发紧、发抖。',
    plain: '用阿婆的调子：慢、软、带点喘，像一边忙活一边跟你说话，句尾轻轻落下。'
  },
  xuqin: {
    label: '徐琴', design: 'xuqin',
    persona: '徐琴，五楼 1052 的女人。三十岁上下，漂亮，也疯得温柔。声音甜、软、黏，慢慢地说，像在哄小孩；越亲热越危险，甜里透着冷和血腥气，笑起来让人脊背发凉。',
    plain: '用徐琴惯常的调子：慢、软、带笑，尾音微微上挑；像在闲聊，却每句话都留着一点让人发冷的余味。'
  },
  lixue: {
    label: '厉雪', voice: '茉莉',
    persona: '厉雪，幸福路派出所的年轻女刑警。二十四五岁，声音清亮、干净、干脆，语速偏快，公事公办；关心人的话总说得别扭，会突然放低声音、别开脸。',
    plain: '用厉雪惯常的调子：干脆、利落、语速偏快，不带拖音；说到韩非的事会不自觉放软。'
  },
  huang: {
    label: '黄赢', design: 'huang',
    persona: '黄赢，二十多岁的富家公子，新沪男科医院副院长，《完美人生》第六次内测的特邀测试员。话多、自来熟、爱显摆，声音清亮年轻，语速快，带着笑意；说到兴头上会凑近压低声音故作神秘。',
    plain: '用黄赢的调子：热络、得意、语速快、带笑，像有说不完的话。'
  },
  jiang: {
    label: '姜义', design: 'jiang',
    persona: '姜义，五十岁的导演，脾气冲，说一不二。中年男声，嗓子厚、略带沙哑，音量足，语速快，句尾常带压迫感；骂人时糙，谈到戏时认真得近乎偏执。',
    plain: '用姜义的调子：粗声、语速快、带点不耐烦，动作干脆，句尾压重。'
  },
  changshou: {
    label: '孟长寿', voice: '苏打',
    persona: '孟长寿，四十五岁的孟家长子，跑快递的。声音沙哑、发闷、底气不足，语速慢，像常年抽烟；一提到弟弟和妈就愧疚、躲闪，句子里有长长的停顿。',
    plain: '用孟长寿的调子：闷、慢、躲闪，句间停顿多，像在斟酌。'
  },
  wei: {
    label: '魏有福的父亲', design: 'wei',
    persona: '魏有福的父亲，六十多岁的老人，儿子遇害十年。声音苍老、干哑、气息弱，语速慢，尾音发颤，克制的哭腔堵在喉咙里；说到「有福」两个字时会轻下去。',
    plain: '用老人的调子：慢、轻、气息短，说几句就要停一下接着喘。'
  }
};

// voicedesign 音色样本：写清性别年龄、音色质感、情绪语气、语速节奏（模型据此定出专属声线，再用于该角色全部台词）
const DESIGNS = {
  xuqin: {
    voice: '徐琴', desc: '三十岁上下的女人，甜得发腻又带血腥气的御姐音；中低音区，共鸣松软，咬字黏、尾音上挑，语速偏慢，笑起来像在哄小孩，温柔的壳子底下压着占有欲和冷意。',
    text: '宝宝，吃饭了。姐姐今天做了你最爱吃的，要一口一口，全部吃完哦。'
  },
  meng: {
    voice: '孟诗', desc: '七十岁上下的老太太，苍老沙哑的嗓音，气息短、略带喘息；语速慢，句间停顿长，尾音散开，慈祥、疲惫、小心翼翼，像守着一件怕碰碎的东西。',
    text: '孩子，外头凉。阿婆给你包了饺子，趁热吃一口，啊。'
  },
  huang: {
    voice: '黄赢', desc: '二十多岁的年轻男人，清亮、圆润、带着笑意的公子哥嗓音；语速偏快，说话有点飘、有点得意，爱凑近压低声音故作神秘，句尾常常上扬。',
    text: '哎，你也玩《完美人生》？我跟你说，这游戏可好玩了，我第六次内测就进了。'
  },
  jiang: {
    voice: '姜义', desc: '五十岁上下的中年男人，粗糙厚重、略带沙哑的导演嗓；胸腔共鸣足、音量大，语速快而急，句尾压得重，不耐烦里带着拍板的权威，说戏时认真得发狠。',
    text: '灯光，别晃。演员，站那儿别动。记住，我们要拍的是人，不是血浆。'
  },
  wei: {
    voice: '魏有福的父亲', desc: '六十多岁的老父亲，干哑、低沉、气息不足的嗓音；语速很慢，尾音发颤，想起儿子时声音会轻下去，克制的哭腔堵在喉咙里，不嚎，只是咽。',
    text: '十年了。我每天都在等，等有人来敲敲门，告诉我抓到凶手了。'
  }
};

/* ---------------- 2. 说话人 → 角色 ---------------- */
function roleOf(sp, text) {
  if (/^回响/.test(sp)) return 'echo';
  if (/^人体拼图/.test(sp)) return 'narrator';
  if (/系统提示(音)?(在|响|亮)/.test(text)) return 'narrator';
  if (/^姜义 \/ 剧组/.test(sp)) return 'narrator';
  if (/^孟诗/.test(sp)) return 'meng';
  if (/^厉雪/.test(sp)) return 'lixue';
  if (/^徐琴/.test(sp)) return 'xuqin';
  if (/^黄赢/.test(sp)) return 'huang';
  if (/^姜义/.test(sp)) return 'jiang';
  if (/^孟长寿/.test(sp)) return 'changshou';
  if (/^魏有福的父亲/.test(sp)) return 'wei';
  if (/系统|44台|游戏头盔/.test(sp)) return isPureSystem(text) ? 'system' : 'narrator';
  // 旁白位置上的纯引号句子，如果是一句系统播报，就交给系统音色
  if (isPureSystem(text) && /任务|完成|奖励|经验|技能点|友善度|等级|玩家|编号|称号|天赋|被动|招魂|解锁|激活|上传成功|系统|结算|认可|定义为|获得|祝福/.test(text)) return 'system';
  return 'narrator';
}
// 整句都是引号里的系统播报（引号外没有叙述文字）时，交给系统音色
function isPureSystem(text) {
  const t = String(text).trim();
  const rest = t.replace(/“[^”]*”/g, '').replace(/[\s。，、；：！？…—\n]/g, '');
  return /^“/.test(t) && rest.length === 0;
}

/* ---------------- 3. 朗读文本规范化（数字 / 符号 → 可读中文） ---------------- */
const CN = ['零', '一', '二', '三', '四', '五', '六', '七', '八', '九'];
function cnNum(n) {
  n = Number(n);
  if (!isFinite(n)) return String(n);
  if (n < 10) return CN[n];
  if (n < 20) return '十' + (n % 10 ? CN[n % 10] : '');
  if (n < 100) return CN[Math.floor(n / 10)] + '十' + (n % 10 ? CN[n % 10] : '');
  if (n < 1000) {
    const h = Math.floor(n / 100), r = n % 100;
    let tail = '';
    if (r) tail = r < 10 ? '零' + CN[r] : (r < 20 ? '一' + cnNum(r) : cnNum(r));
    return CN[h] + '百' + tail;
  }
  return String(n);
}
function digitCn(s) { return String(s).split('').map(c => CN[+c] || c).join(''); }

function speakable(t) {
  let s = String(t);
  // 房号：1044 / 1052 / 1101 … → 逐位读成「一零四四」
  s = s.replace(/(?<![0-9])(1[01]\d\d)(?![0-9])/g, m => digitCn(m));
  // 百分比：超过100% → 超过百分之百
  s = s.replace(/超过\s*(\d+)%/g, (m, d) => '超过百分之' + cnNum(d));
  // 工号 / 编号：0000、00000、0999、06
  s = s.replace(/0{4,}/g, m => '零'.repeat(m.length));
  s = s.replace(/编号\s*0(\d)(?!\d)/g, (m, d) => '编号零' + CN[+d]);
  // 444 号聊天室 / 44 台
  s = s.replace(/(?<![0-9])444(?![0-9])/g, '四四四');
  s = s.replace(/44\s*台/g, '四十四台');
  // 15 号院 / 21 号院
  s = s.replace(/(?<![0-9])(\d{1,2})\s*号院/g, (m, d) => cnNum(d) + '号院');
  // 属性加减：+2 → 加二
  s = s.replace(/[ \t]*\+[ \t]*(\d+)/g, (m, d) => '加' + cnNum(d));
  // 拼图计数「拼图 3 / 7」→「拼图三块，一共七块」
  s = s.replace(/拼图(只有)?\s*(\d+)\s*\/\s*7/g, (m, only, d) => {
    const n = Number(d);
    const head = only ? '拼图只有' : '拼图';
    if (n === 0) return '拼图一块也没有，一共七块';
    return head + (only ? '只有' : '') + cnNum(n) + '块，一共七块';
  });
  s = s.replace(/(\d+)\s*\/\s*7/g, (m, d) => cnNum(d) + '，一共七块');
  // 还没被处理的 4 位以上数字（如工号 0999）→ 逐位读
  s = s.replace(/(?<![0-9])(\d{4,})(?![0-9])/g, m => digitCn(m));
  // 阶段提示
  s = s.replace(/Lv\.(\d+)/g, (m, d) => '等级' + cnNum(d));
  // 剩下的独立小数字（等级、人数、次数、岁数等）
  s = s.replace(/(?<![0-9])(\d{1,3})(?![0-9])/g, (m, d) => cnNum(d));
  // 括号 / 间隔号 / 方头括号 / 破折号 → 停顿（「」是强调引号，保留给模型读停顿）
  s = s.replace(/\s*·\s*/g, '，');
  s = s.replace(/[（）【】]/g, '');
  s = s.replace(/「/g, '‘').replace(/」/g, '’');
  s = s.replace(/——/g, '，');
  s = s.replace(/\s*\n\s*/g, '\n').replace(/[ \t]{2,}/g, ' ').trim();
  return s;
}

/* ---------------- 4. 情绪 → 表演标签 / 指导 ---------------- */
const MOODS = {
  hush: { tag: '（压低声音，气声，语速放慢）', guide: '像怕惊动什么似的压着嗓子，气声多、实音少，句与句之间留半拍空白；不要把恐怖演成喊叫，越轻越让人发毛。' },
  dread: { tag: '（压低声音，语速放慢，气息发抖）', guide: '心里发毛、强撑着不跑。气短，尾音发抖，音量压得很低；到最吓人的地方反而更轻、更慢。' },
  urgent: { tag: '（语速加快，气息急促）', guide: '语速陡然加快、气息急促，字句往前赶，像被人撵着后脖子；不要拖腔。' },
  warm: { tag: '（放慢，温柔）', guide: '音色放暖，语速放慢，带一点不易察觉的笑，句尾轻而软；克制，不要甜腻。' },
  grief: { tag: '（压低声音，哽咽，缓慢）', guide: '喉头收紧，气息不稳，有停顿；悲伤是压着的，可以有哽咽的毛边，但不要号啕大哭。' },
  flat: { tag: '', guide: '平稳地叙述，语气克制，节奏清楚，不煽情。' },
  echo: { tag: '（低缓，空洞，几乎没有起伏）', guide: '像一段被留在物件里的旧声音在回放：音色发凉、略扁，没有对谁说话的口气，字句匀速地吐出来，尾音往下沉。' }
};

// 默认情绪：按文字线索猜（后面还有逐句人工指定，优先级更高）
// 角色自己的台词默认用“本色”（flat → 该角色的 plain 指导），只有明显的情绪线索才换调；旁白则按线索分悲/暖/慌/冷。
const CHAR_ROLES = ['meng', 'xuqin', 'lixue', 'huang', 'jiang', 'changshou', 'wei'];
function guessMood(text, sp, role) {
  const t = String(text);
  if (/^回响/.test(sp)) return 'echo';
  const urgent = /追着|追杀|追来|快跑|跑快点|快走|逃|别回头|别开门|来不及|脚步声越来越近|猛地|一把拽|屏住呼吸|藏好/.test(t);
  const grief = /哭|泪|哽咽|遗照|十年|再也|尸体|尸首|杀人|凶手|对不起|白来这世上|别死|死了|死去|遗物/.test(t);
  const warm = /饺子|趁热|家人|团圆|热腾腾|谢谢你|笑了|笑意|温暖|回来吃饭|一起看|明天还会来|不嫌弃|护身符|玉坠|别怕/.test(t);
  const dread = /无面|鬼|镜中人|镜子里|血|腐|猩红|尖刀|无头|咒|恶臭|针筒|心脏|面具|人蛹|黑线|惨白|发毛|阴冷|鬼楼|死寂|冰柜|烂书|停尸房|骨/.test(t);
  if (CHAR_ROLES.includes(role)) {
    if (urgent) return 'urgent';
    if (grief) return 'grief';
    if (warm) return 'warm';
    if (dread && /发抖|发毛|不敢|退后|害怕/.test(t)) return 'dread';
    return 'flat';
  }
  if (urgent) return 'urgent';
  if (grief) return 'grief';
  if (warm) return 'warm';
  if (dread) return 'dread';
  if (/打量|环顾|推门|电视|楼道|楼梯|房间|墙|门缝|走近|低头|抬头|窗/.test(t)) return 'hush';
  return 'hush';
}

// 逐句人工指定（按前缀匹配，先写更长的）：把最有戏的几处单独拿捏
const OVERRIDES = [
  // —— 旁白 · 开场与名场面 ——
  { p: '“欢迎来到完美人生，现在你可以选择属于自己的完美人生了。”', role: 'system', mood: 'flat' },
  { p: '“生物文件、记忆文件上传成功。', role: 'system', mood: 'flat' },
  { p: '你在1044的客厅里睁开眼睛。', mood: 'hush', tag: '（压低声音，气声，缓慢，像刚睁开眼）', guide: '像刚从一场很长的梦里睁眼：有点恍惚，声音发虚，慢慢把眼前的东西一件件看清。' },
  { p: '“新手任务已发布：看电视。', role: 'system', mood: 'flat' },
  { p: '你想起魏有福父亲那双手。', mood: 'warm', guide: '低声、笃定，心里一软；像是刚下定决心要做一件温柔的事。' },
  { p: '“拆解、化蛹、解脱、美', mood: 'echo', tag: '（断断续续的男声，飘忽，像从雪花噪点里挤出来）', guide: '像老旧电视机里一个信号很差的男声，断断续续、时远时近，机械地念词，不带语气。' },
  { p: '“那个孩子马上就要出现了。帮帮她。”', mood: 'echo', guide: '倒着写的字从水汽里浮出来，声音飘忽、发凉、断续，像有人在很远的地方求你。' },
  { p: '她不会说话，只看着电视里的画面，断断续续地哼起一首短歌：', mood: 'grief', tag: '（放慢，声音发空，像替那个孩子哼唱）', guide: '先压低叙述，到短歌部分放慢、放空，一字一字地替一个不会说话的孩子唱完，不要唱得响。' },
  // 徐琴
  { p: '“宝宝，吃吧。看看姐姐的手艺。”', role: 'xuqin', mood: 'warm', tag: '（甜腻，慢，笑着说）', guide: '像哄小孩吃饭，声音软得能滴出水来，尾音上挑；越甜越让人发冷。' },
  { p: '“进来吧。先吃饭。”', role: 'xuqin', mood: 'warm', tag: '（笑意，轻）', guide: '轻描淡写的一句邀请，带着不容拒绝的甜，像什么都没发生过。' },
  { p: '“吓着你了吗？……做得不错。姐姐很满意。”', role: 'xuqin', tag: '（歪着头笑，语气轻软）', guide: '先是一点戏谑的笑意，再慢慢放下，像真的在夸一个孩子。' },
  { p: '“宝宝，该吃饭了。”', role: 'xuqin', tag: '（抱着孩子似的，轻轻拍着，语气温柔发甜）', guide: '轻轻拍着、哄着，甜得发腻，却让人后颈发凉。' },
  { p: '“跑什么？”', role: 'xuqin', tag: '（拖长尾音，带笑，漫不经心）', guide: '一点都不急，像问小孩跑什么，尾音懒懒地挑起来。' },
  { p: '“你要是死在上面，我就把你的那份也吃了。”她顿了顿，“……别死。”', role: 'xuqin', tag: '（先狠后软）', guide: '前半句带笑、刻意凶；停顿之后极轻极快地补上一句，声音软下去，像不肯让人听清。' },
  { p: '“别在这儿发呆。”徐琴甩了甩刀上的血', role: 'xuqin', tag: '（轻慢，带笑，甩刀）', guide: '甩着刀上的血，语气像催小孩写作业；后面半句压低一点，带着提醒。' },
  { p: '“徐琴。”她舔掉指尖的血珠', role: 'xuqin', tag: '（略感意外，随口应着）', guide: '名字只是随口一说，不在意；后面的柔软一闪而过，很快冷下去。' },
  { p: '“楼长以前也常来吃饭。', role: 'xuqin', tag: '（慢条斯理，带笑，边拨弄人偶边聊）', guide: '像闲话家常，尾音拖一点；说到外来者时语气冷下来。' },
  { p: '“八楼是禁区，九楼别靠近。', role: 'xuqin', tag: '（懒懒地，随后轻笑）', guide: '前半句像随口叮嘱，停顿后那句「送死」是带着笑说出来的，轻飘飘的威胁。' },
  // 孟诗
  { p: '“好孩子，先别开灯。”', role: 'meng', tag: '（慈祥，带笑，慢）', guide: '从厨房探出头，笑着招呼，尾音软下来。' },
  { p: '“新搬来的？住 1044 吧', role: 'meng', tag: '（小心地搭话，慢）', guide: '试探着开口，客气、有点不好意思；说到别总开着灯时压低了声音。' },
  { p: '“晨晨是阿婆的孙子。', role: 'meng', tag: '（说到孙子，声音发紧）', guide: '前面还稳，一说到晨晨就哽住，气息乱一下，尾音发抖。' },
  { p: '她从贴身的衣袋里取出那枚斑驳的玉坠', role: 'meng', tag: '（郑重，缓慢，带着托付）', guide: '很郑重，一字一字地交代；说到「就一下」时几乎是叹出来的。' },
  { p: '“晨晨还在 1034', role: 'meng', tag: '（着急，又压着）', guide: '心里急，腿脚不行，话里带着为难；后面理衣领那句放软，像送孩子出门。' },
  { p: '“孩子，你认识信得过的警察吗？', role: 'meng', tag: '（压低，犹豫，怕被听见）', guide: '说出口前先咽了一下，声音发虚、发颤；最后那句「阿婆只是怕」是坦白，也是求。' },
  { p: '“老三的事……阿婆已经告诉你了。', role: 'meng', tag: '（疲惫，认命）', guide: '守了十年的秘密已经说尽，声音空下来；最后几句像嘱托，也像放过自己。' },
  { p: '“那间屋子的事，你已经知道了。', role: 'meng', tag: '（平静，眼睛里没有波澜）', guide: '哭过了，反倒平静；说到最后一句时轻轻地、慢慢地，像送客。' },
  // 厉雪
  { p: '“你是说……孟诗家冰柜里藏着一具男尸？', role: 'lixue', tag: '（语速快，笔尖不停）', guide: '一边飞快记录一边追问，语气利落、带点不敢相信的锐利。' },
  { p: '“八号？那个身份查不到的女孩？”', role: 'lixue', tag: '（表情一下严肃）', guide: '先是一顿，随即沉下去；念线索时清晰平稳，像在念卷宗。' },
  { p: '“……别紧张。”她把水递给你', role: 'lixue', tag: '（先停顿，放软）', guide: '前面顿一下，把语气放缓放轻，别扭地安慰人。' },
  { p: '“你回到游戏里，再帮我问问孟诗', role: 'lixue', tag: '（认真交代）', guide: '公事口吻，交代得干脆；最后一句像自言自语。' },
  { p: '“应月的父母去世前签了器官捐献', role: 'lixue', tag: '（声音有点哑）', guide: '压着情绪，声音发哑，说得慢；到后面几乎说不下去。' },
  { p: '“你是第一个让我觉得，演员也能救人的人。”', role: 'lixue', tag: '（放轻，别开脸）', guide: '声音放低、有点别扭，像不是很习惯说这种话；尾音轻轻收住。' },
  { p: '“有事就给我打电话。”', role: 'lixue', tag: '（别过头，声音低了一点）', guide: '前半句还端着，后半句压低、加快，像怕被人听见。' },
  // 魏父
  { p: '“你是……韩非？', role: 'wei', tag: '（慢慢抬头，嗓子发干）', guide: '先认出人、再开口，声音发虚；说到有福的照片时轻下去。' },
  { p: '“十年了。有福最大的心愿', role: 'wei', tag: '（压着，慢慢说）', guide: '像在数日子，一寸一寸地说；说到戒指、说想抓住凶手时气息乱一下。' },
  { p: '“昨天晚上，我梦见有福了。”', role: 'wei', tag: '（贴近胸口的照片，声音发颤）', guide: '说梦的时候有点笑，随即哽住；最后那句谢谢是真心实意的轻。' },
  { p: '“我知道是梦。可那孩子笑得真高兴啊。”', role: 'wei', tag: '（哽咽，轻轻地）', guide: '哽在喉咙里，几乎是在自言自语；「真高兴啊」拖一点尾音。' },
  { p: '他抬头看你，眼睛红红的：“韩非，谢谢你。”', role: 'wei', tag: '（红着眼，郑重）', guide: '抬起头，认真地、慢慢地说这三个字。' },
  { p: '“有福爱拼乐高，也爱拼图。', role: 'wei', tag: '（回忆，语气温软下来）', guide: '想起儿子的小爱好，声音软下来带点笑；后半句沉下去，像自言自语。' },
  // 姜义
  { p: '“好。”姜义把卷成筒的剧本在手心一拍', role: 'jiang', tag: '（一拍剧本，干脆）', guide: '一个字拍板，果断、带点欣赏；后面那句是压低了嗓子的叮嘱。' },
  { p: '“别怪我把话说在前头：', role: 'jiang', tag: '（严肃，直视）', guide: '说戏的时候不含糊，语速慢一点，字字压重。' },
  { p: '“剧本我看了，现实你比我会查。”', role: 'jiang', tag: '（压着火，拍到桌上）', guide: '先压着火气，越说越冲；最后「听见没有」是命令。' },
  { p: '“孟家三兄弟都控制住了。', role: 'lixue', tag: '（疲惫，掩不住激动）', guide: '熬夜后的沙哑和疲惫，语气却亮着，像终于松了半口气。' },
  // 黄赢
  { p: '“你也在玩《完美人生》？”', role: 'huang', tag: '（自来熟，笑出声）', guide: '一拍肩膀就聊上了，热络、得意；自我介绍时带一点炫耀。' },
  { p: '“对了，”他忽然想起来似的', role: 'huang', tag: '（忽然想起，压低声音，故作神秘）', guide: '前半句随口，后半句凑近、压低，尾音带笑，「嘘」要轻。' },
  { p: '“三条提示：它在世界的最深处', role: 'huang', tag: '（压低声音，一字一句，卖关子）', guide: '像分享秘密，语速放慢、顿出层次；最后摊手那句又松回来。' },
  // 孟长寿
  { p: '“老三不是一开始就坏的。', role: 'changshou', tag: '（低头，闷闷地，慢慢说）', guide: '低着头，说得又慢又闷，像在替弟弟辩解；到最后「那真的不是我」急了，声音发颤。' },
  { p: '“你找我妈？她早就不在了。”', role: 'changshou', tag: '（掐灭烟头，语气发闷）', guide: '先懒懒地反问，随即沉下去；说到「很出息」时手指发抖，语气猛地变硬。' },
  // 楼长 / 血丝房间
  { p: '“你还记得自己叫什么吗？”', mood: 'grief', tag: '（苍老，气若游丝，一字一顿）', guide: '老人问得很慢，像在考一个怕忘字的孩子；问「死了多少次」时极平静，平静得可怕。答话的「韩非」要短促、笃定。' },
  { p: '“你刚才经历的，是我小时候的记忆。', mood: 'grief', tag: '（苍老，疲惫，缓慢）', guide: '像把一辈子的话压到最后才说完，语速慢，句间有喘息。' },
  { p: '“打开反面的盖子，可以彻底毁掉这', mood: 'flat', tag: '（苍老，平静地交代）', guide: '平静地陈述一条自己走过又失败的路，最后「失败了」轻而淡。' },
  { p: '“我想救赎这个世界。但我也觉得，有些东西应该被毁掉。”', mood: 'grief', tag: '（很轻，很慢）', guide: '这一句是留给韩非的遗言，极轻、极慢，克制里全是遗憾。' },
  { p: '盒子里没有异变——里面还是黑盒。', mood: 'hush', tag: '（错愕，压低）', guide: '先愣一下；后面老人那句放慢，带着一点看透的意味。' },
  { p: '刀尖转向自己的一刻，整间屋子安静了。', mood: 'grief', tag: '（很慢，很轻，压着）', guide: '这一刻安静下来，叙述要慢，字与字之间留出空白。' },
  { p: '病床上的男孩走下来。', mood: 'grief', tag: '（缓慢，带着不忍）', guide: '看着一个人一步步老去，语气沉、慢，带着不忍。' },
  { p: '徐琴就坐在你身边，餐刀上的血越擦越多。', mood: 'grief', tag: '（低声，疲惫）', guide: '低声交代，像喝了酒之后的实话；她的那声「嗯」要轻得几乎听不见。' },
  { p: '她告诉你，1094那个戴着面具的木偶', mood: 'hush', guide: '徐琴的转述，平缓地交代线索；最后一句放慢，留一点分量。' },
  // 应月 / 晨晨（夹在旁白里的孩子的话，旁白带过）
  { p: '她抬起头，小声问：“你明天还会来吗？”', mood: 'warm', tag: '（放得很轻，学小女孩的怯）', guide: '孩子的声音要又小又怯，尾音发虚；「会」答得干净、肯定。' },
  { p: '你在翻倒的床铺旁找到了晨晨', mood: 'warm', guide: '劫后余生的松弛，声音放软；晨晨那句「它今天没有赢」要学得像孩子。' },
  // 镜屋 / 楼长 / 终章
  { p: '你做出“怜悯”的表情。', mood: 'hush', guide: '压低、缓慢，带一点屏住呼吸的专注。' },
  { p: '小八赤脚走过去，张开短短的手臂', mood: 'warm', tag: '（放慢，声音里发酸）', guide: '看着一个孩子去抱一个怪物，声音发酸、发软；到「谢谢」时哽一下。' },
  { p: '客厅的电视还开着。今晚的44台没有雪花', mood: 'warm', tag: '（很轻，带着笑意，鼻音）', guide: '这是全书最暖的一刻：声音放轻，带一点鼻音的笑；最后一句像叹出来的。' },
  { p: '你转过头，擦了擦脸。', mood: 'grief', tag: '（笑起来，带哭腔）', guide: '笑着，眼泪却没忍住；「原来这就是有家人的感觉」要轻、要慢，像对自己说。' },
  // —— 逐句校正：避免关键词误伤——
  { p: '她领你进了那间上锁的卧室', role: 'meng', mood: 'dread', tag: '（声音低下去，怕惊动什么）', guide: '说到冰柜和那张脸时，声音不自觉低下去、发紧，停顿变长。' },
  { p: '“他们喜欢有血的蛹。', role: 'xuqin', mood: 'warm', tag: '（眯起眼睛笑，慢悠悠）', guide: '像分享一个好玩的小秘密，笑着说，尾音上挑；「别跑错门」带着一点逗弄。' },
  { p: '“《双生花》定下来了。', role: 'jiang', mood: 'flat', tag: '（先是干脆的得意，后半句沉下来）', guide: '前半句甩得很干脆、得意；到「别让那两个孩子白来这世上一回」时压低了嗓子，字字砸实。' },
  { p: '“孟长安，永生制药临床研究高管。', role: 'lixue', mood: 'flat', tag: '（一边念一边记，语气沉下去）', guide: '照着本子一条条念，清楚、平稳；念到「蝴蝶」时顿了一下。' },
  { p: '“十年前案子刚发的时候', role: 'lixue', mood: 'flat', tag: '（稳着嗓子，慢慢交代）', guide: '把压了很久的旧案一字一句说出来，语气沉、稳，不要哭腔；最后介绍到韩非的身世时陡然放轻。' },
  { p: '“应青梅母女已被批捕', role: 'lixue', mood: 'flat', tag: '（说得又快又重）', guide: '语速快、字字咬实，像在宜布结果；最后一句放慢、放重，像立誓。' },
  { p: '“至于‘蝴蝶’……还没有下落。', role: 'lixue', mood: 'grief', tag: '（停了停，声音低下去，很稳）', guide: '先停一拍，声音压低；最后一句咬得很稳、很重。' },
  { p: '“你最近怎么总往老城区跑？', role: 'lixue', mood: 'flat', tag: '（皱着眉，半是数落半是担心）', guide: '像数落人，但尾音软；递水那一下语气缓下来。' },
  { p: '她顿了顿，别开脸：', role: 'lixue', mood: 'warm', tag: '（别开脸，声音低了一点）', guide: '说得很轻，有点不好意思，尾音收住。' },
  { p: '“别再去那些危险的地方一个人扛了。', role: 'lixue', mood: 'warm', tag: '（放低声音，别扭地关心）', guide: '前半句是数落，后半句放软、放低，像别开脸说的；「至少」那下顿得慢一些。' },
  { p: '她不会说话，只看着电视里的画面', mood: 'grief', tag: '（放慢，声音发空，像替那个孩子哼唱）', guide: '先压低叙述，到短歌部分放慢、放空，一字一字地替一个不会说话的孩子唱完，不要唱得响。' },
  { p: '“它十几年前从附近的游乐园逃出来', mood: 'flat', tag: '（转述，像随口提起旧事）', guide: '是徐琴在门口替木偶说话，语气平、带点漫不经心；后半句放慢。' },
  { p: '镜中人比上次更像你了。', mood: 'dread', tag: '（压低声音，慢）', guide: '不安的安静：声音放低、放慢，像一面镜子正安静地看着你。' },
  { p: '粗铁链从里面缠了三圈', mood: 'hush', tag: '（压低声音，平淡地）', guide: '平平地描述眼前的东西，带一点不敢出声的小心。' },
  { p: '后来某个冬天过去', mood: 'grief', tag: '（声音沉下去，慢）', guide: '像在回望一个没人记得的冬天，语气沉、慢，最后一句像自言自语。' },
  { p: '魏有福第一个站起来。', mood: 'grief', tag: '（放慢，声音发沉）', guide: '看着死去的人终于完整地站起来，语气发沉；那句「谢谢」极轻极真。' }
];

/* ---------------- 5. 组句 ---------------- */
// 表演标签只用“安全词汇”：实测夹在句子中间的标签、或写成句描述的括号提示，有被朗读出来的风险，
// 所以标签只保留短词组（压低声音/气声/语速放慢……），其余表演细节一律写进 user 消息【指导】。
const TAG_WORDS = ['语速加快', '语速放慢', '压低声音', '压低嗓音', '一字一顿', '气若游丝', '慢条斯理', '慢悠悠', '语速快', '语速偏快', '带笑', '笑意', '哭腔', '哽咽', '发颤', '颤抖', '发抖', '疲惫', '严肃', '郑重', '犹豫', '停顿', '急促', '温柔', '温软', '发闷', '干哑', '喘息', '低沉', '低缓', '沙哑', '苍老', '缓慢', '轻柔', '轻声', '很轻', '放轻', '放慢', '压低', '气声', '空洞', '平稳'];
function safeTag(tag) {
  if (!tag) return '';
  const picked = [];
  let rest = String(tag);
  for (const w of TAG_WORDS) { if (rest.includes(w)) { picked.push(w); rest = rest.split(w).join(''); } }
  return picked.length ? '（' + picked.join('，') + '）' : '';
}
// 旁白里的系统播报不再插句内标签（会被读出来），改为写进导演提示
const SYS_NOTE = '句中引号里的系统提示（任务完成、奖励、友善度、等级之类），改用平板、机械、没有情绪的播报腔念出，念完立刻回到叙述。';
const SYS_QUOTE_RE = /“([^”]*)”/g;
function hasSystemQuote(say) {
  let m, hit = false;
  SYS_QUOTE_RE.lastIndex = 0;
  while ((m = SYS_QUOTE_RE.exec(say))) {
    if (/任务|完成度|奖励|经验|技能点|友善度|等级|玩家|编号|称号|天赋|被动|招魂|解锁|激活|上传成功|结算|记录|遗物|跟随|祝福|认可|获得/.test(m[1]) && /[，。：]/.test(m[1])) hit = true;
  }
  return hit;
}

function pickOverride(text) {
  let best = null;
  for (const o of OVERRIDES) if (text.startsWith(o.p) && (!best || o.p.length > best.p.length)) best = o;
  return best;
}

const lines = [];
const stat = {};
for (const it of script) {
  const text = it.text;
  const ov = pickOverride(text);
  const role = (ov && ov.role) || roleOf(it.sp, text);
  const crew = CREW[role];
  const mood = role === 'system' ? 'flat' : (role === 'echo' ? 'echo' : ((ov && ov.mood) || guessMood(text, it.sp, role)));
  const M = MOODS[mood] || MOODS.flat;
  let say = speakable(text);
  // 片头情绪标签（系统纯播报不加情绪标签，只用“角色”里的人设）
  const tag = safeTag((ov && ov.tag) || (role === 'system' ? '' : M.tag));
  if (tag) say = tag + say;
  // 指导：系统 → 播报腔；角色本色 → 用该角色的日常调子
  let guide;
  if (role === 'system') guide = '就用系统播报的腔调：平稳、清晰、没有情绪、没有铺垫，像提示音自动读完；不要去演。';
  else if (!(ov && ov.guide) && mood === 'flat' && crew.plain) guide = crew.plain + '收尾干净，不要刻意演出情绪。';
  else guide = (ov && ov.guide) || M.guide;
  if (role === 'narrator' && hasSystemQuote(say)) guide += ' ' + SYS_NOTE;
  // 场景：按角色 / 来源给一句具体的话，帮模型找到“正在发生什么”
  const scene = sceneOf(role, it.sp, text);
  const dir = [
    '【角色】' + crew.persona,
    '【场景】' + scene,
    '【指导】' + guide,
    '【要求】只朗读 assistant 消息里的台词；括号里的是表演提示，不要读出来。给足情绪和气息，不要平平地念。'
  ].join('\n');
  const entry = { id: lines.length, sp: it.sp, role, mood, text, say, dir };
  if (crew.design) { entry.model = 'mimo-v2.5-tts-voiceclone'; entry.sample = crew.design; entry.voice = DESIGNS[crew.design].voice; }
  else { entry.model = 'mimo-v2.5-tts'; entry.voice = crew.voice; }
  lines.push(entry);
  stat[role] = (stat[role] || 0) + 1;
}

function sceneOf(role, sp, text) {
  if (/^回响/.test(sp)) return '里世界或表世界里的一件遗留物前，韩非碰到了它残留的记忆；这段话是物件自己“说”出来的。';
  if (/^人体拼图/.test(sp)) return '韩非低头看着刚捡起的一块人体拼图，指骨、纽扣或皮肤上还带着别人的温度。';
  const WHERE = {
    narrator: '深夜的幸福小区一号公寓（里世界），韩非一个人，四周很静，只有他自己的呼吸声。',
    system: '游戏《完美人生》的系统提示在韩非眼前弹出。',
    meng: '里世界三楼 1031，孟诗家门口，饺子刚出锅。',
    xuqin: '里世界五楼 1052，徐琴的餐桌旁，烛火、餐刀和她。',
    lixue: '表世界，新沪老城区的幸福路派出所门前，天快黑了。',
    huang: '表世界，深空科技体验馆门口，白天人来人往。',
    jiang: '表世界，北街 15 号院的《恶之花》片场，灯很亮，人很多。',
    changshou: '表世界，北街 21 号院的院子里，傍晚，楼下有烟味。',
    wei: '表世界，北街 21 号院，老人坐在台阶上，手里攥着一张旧照片。'
  };
  const who = { narrator: '听的人不存在，像韩非在对自己讲。', system: '对玩家韩非广播。', meng: '对韩非，把他当自家孩子。', xuqin: '对韩非，一口一个弟弟。', lixue: '对韩非，案子和他的安危都放在心上。', huang: '对韩非，像认识很久的哥们。', jiang: '对韩非这个演员。', changshou: '对韩非，一边说一边躲。', wei: '对韩非，一个愿意听他讲儿子的年轻人。' }[role] || '';
  return (WHERE[role] || WHERE.narrator) + who;
}

/* ---------------- 6. 写出 ---------------- */
fs.writeFileSync(path.join(VD, 'lines.json'), JSON.stringify(lines, null, 1) + '\n');
const samples = Object.entries(DESIGNS).map(([k, v]) => ({ role: k, voice: v.voice, desc: v.desc, text: v.text }));
fs.writeFileSync(path.join(VD, 'samples.json'), JSON.stringify(samples, null, 1) + '\n');
const byVoice = {};
for (const l of lines) byVoice[l.voice] = (byVoice[l.voice] || 0) + 1;
console.log('lines.json：' + lines.length + ' 条');
console.log('按角色：', stat);
console.log('按声线：', byVoice);
console.log('情绪分布：', lines.reduce((a, l) => (a[l.mood] = (a[l.mood] || 0) + 1, a), {}));
