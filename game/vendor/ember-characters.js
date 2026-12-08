/* =========================================================================
 * Ember Cup — 纯 canvas 人物渲染模块  (characters.js)  v1.0
 * -------------------------------------------------------------------------
 * 5 人制 HTML5 足球游戏：红队 Ember Reds / 蓝队 Tide Blues
 * 每队 6 人：1(门将) 2 3 7 8 9。全部用 canvas 代码绘制，无图片 / 无网络 / 无视频。
 *
 * ---------------------------------------------------------------- API ------
 *   EmberCharacters.draw(ctx, opts)   // 主入口（别名 drawCharacter）
 *   opts = {
 *     team    : 'red' | 'blue',        // 默认 'red'
 *     number  : 1|2|3|7|8|9,          // 决定造型 + 专属庆祝动作
 *     action  : 'idle'|'run'|'pass'|'shoot'|'kick'|'celebrate'|'cheer',
 *     t       : 秒，动画时间（传 performance.now()/1000 或累计时间）
 *     x, y    : 脚下落点（世界像素，y 为地面）
 *     height  : 目标身高像素，约 40=全局视角 / 80=个人视角
 *     facing  : 1 向右 | -1 向左（决定跑动方向、踢球脚、靴尖、眼睛默认朝向）
 *     look    : -1|0|1 眼睛朝向覆盖（默认跟随 facing）
 *   }
 *   辅助：EmberCharacters.NUMBERS / TEAMS / LOOKS / CELEBRATION /
 *         CELEBRATION_DURATION(3.5) / KICK_DURATION(0.4) / getCelebration(n)
 *
 * ------------------------------------------------ 接入现有 render.js --------
 *   <script src="characters.js"></script>  // 放在 render.js 之前
 *   const EC = window.EmberCharacters;
 *   // 在 render 循环里，替换原来画圆点+身体的那段：
 *   for (const p of players) {
 *     EC.draw(ctx, {
 *       team:   p.team,                     // 'red' | 'blue'
 *       number: p.number,                  // 球衣号
 *       action: p.action,                  // 由游戏状态映射，见下
 *       t:      clock - p.actionStart,     // 动作已经进行了多少秒
 *       x:      p.x, y: p.y,
 *       height: 40,                        // 全局视角；特写镜头传 80
 *       facing: p.vx >= 0 ? 1 : -1,
 *       look:   p.looking                  // 可选：朝向球的水平方向
 *     });
 *   }
 *   状态映射建议：
 *     p.speed > 0                 -> 'run'
 *     传球 / 射门触发            -> 'pass' / 'shoot'（内置 0.4s 踢腿摆动）
 *     静止                       -> 'idle'
 *     进球瞬间记录 scorer + goalTime：
 *       进球者                   -> action='celebrate', t = clock-goalTime (3.5s)
 *       其余队友                 -> action='cheer'
 *   同一进球者恒做同一动作：庆祝类型只由 number 决定（CELEBRATION 表），
 *   与随机、时间、队伍无关，因此永远一致。
 * ========================================================================= */
(function (root) {
  'use strict';

  var rootObj = typeof window !== 'undefined' ? window
              : (typeof globalThis !== 'undefined' ? globalThis : this);

  /* ------------------------------ 常量表 ---------------------------------- */
  var NUMBERS = [1, 2, 3, 7, 8, 9];
  var CELEBRATION_DURATION = 3.5;   // 秒
  var KICK_DURATION = 0.4;         // 秒

  var TEAMS = {
    red:  { name: 'Ember Reds', jersey: '#d43a2c', jerseyDark: '#9e2318',
            shorts: '#f5f1e8', sock: '#c22f22', accent: '#ffd54a',
            number: '#ffffff', numOutline: '#5a140d' },
    blue: { name: 'Tide Blues', jersey: '#1f6fd0', jerseyDark: '#124a92',
            shorts: '#f5f1e8', sock: '#1857a6', accent: '#8ed2ff',
            number: '#ffffff', numOutline: '#0b2d5c' }
  };

  // 门将：亮黄球衣 + 白手套；shorts/sock 用队伍色区分所属队
  var GK = {
    jersey: '#ffd21a', jerseyDark: '#d9a400', shorts: '#23262e',
    sock: '#ffd21a', accent: '#fff2a8', number: '#23262e',
    numOutline: 'rgba(255,255,255,0.85)', glove: '#ffffff'
  };

  /* 每个号码独立造型：肤色 / 发色 / 发型 / 头带，队内互不相同、两队也互不相同
     style: buzz | shave | bangs | curly | spikes | headband | ponytail | band   */
  var LOOKS = {
    red: {
      1: { skin: '#4a2c1a', hair: '#141414', style: 'buzz',     gk: true }, // 深肤色短发
      2: { skin: '#f1cba2', hair: '#e9c65c', style: 'bangs' },              // 金发刘海
      3: { skin: '#a86e3c', hair: '#432a18', style: 'curly' },              // 卷发
      7: { skin: '#c99056', hair: '#171717', style: 'headband', band: '#ffd54a' }, // 黑发发带
      8: { skin: '#f5dabd', hair: '#c53c19', style: 'spikes' },              // 红发尖刺
      9: { skin: '#8a5834', hair: '#151515', style: 'band', band: '#d43a2c' } // 黑发+球队色头带
    },
    blue: {
      1: { skin: '#6b4327', hair: '#2b2b2b', style: 'shave',    gk: true },  // 短发/寸头
      2: { skin: '#f4d8bc', hair: '#4a3018', style: 'bangs' },               // 深棕刘海
      3: { skin: '#3d2416', hair: '#101010', style: 'curly' },               // 黑色卷发
      7: { skin: '#d9ab78', hair: '#c9a34e', style: 'ponytail', band: '#1f6fd0' }, // 金棕马尾+队色发带
      8: { skin: '#c68f5c', hair: '#151515', style: 'spikes' },               // 黑发尖刺
      9: { skin: '#573821', hair: '#1b1b1b', style: 'band', band: '#1f6fd0' } // 寸头+蓝色头带
    }
  };

  // 球衣号 -> 专属庆祝（确定性）
  var CELEBRATION = {
    1: 'starjump',      // 星星跳
    2: 'armsupjump',    // 举臂跳
    3: 'kneeslide',     // 跪滑
    7: 'backflip',      // 后空翻
    8: 'spin',          // 旋转
    9: 'shirtpoint'     // 指球衣
  };

  /* ------------------------------ 几何常量 -------------------------------- */
  // 规范坐标系：脚底 y=0，头顶 y≈-100，全身高 100 单位；绘制时按 height/100 缩放
  var HEAD_CY = -86, HEAD_R = 10.5;
  var SHOULDER_Y = -70, JERSEY_HEM = -44, SHORTS_HEM = -33, HIP_Y = -36;
  var THIGH = 14, SHIN = 14, UPPER_ARM = 13, FOREARM = 12;
  var HIP_X = 6, SHOULDER_X = 12;
  var OUT = '#23180f';        // 统一深色描边
  var LW = 1.5;               // 描边宽度（规范单位）

  /* ------------------------------ 小工具 ---------------------------------- */
  function clamp(v, a, b) { return v < a ? a : (v > b ? b : v); }
  function lerp(a, b, u) { return a + (b - a) * u; }
  function easeInOut(u) { return u < 0.5 ? 2 * u * u : 1 - Math.pow(-2 * u + 2, 2) / 2; }

  // 角度从「竖直向下」量起；正角度把末端甩向 +x（前/右）
  function seg(px, py, ang, len) {
    return { x: px + Math.sin(ang) * len, y: py + Math.cos(ang) * len };
  }
  function tone(hex, amt) {
    var n = parseInt(hex.slice(1), 16);
    var r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255;
    if (amt >= 0) { r += (255 - r) * amt; g += (255 - g) * amt; b += (255 - b) * amt; }
    else { r *= (1 + amt); g *= (1 + amt); b *= (1 + amt); }
    return 'rgb(' + (r | 0) + ',' + (g | 0) + ',' + (b | 0) + ')';
  }
  function keyframe(p, keys) {
    if (p <= keys[0][0]) return keys[0][1];
    for (var i = 1; i < keys.length; i++) {
      if (p <= keys[i][0]) {
        var u = (p - keys[i - 1][0]) / (keys[i][0] - keys[i - 1][0]);
        return lerp(keys[i - 1][1], keys[i][1], u);
      }
    }
    return keys[keys.length - 1][1];
  }
  function roundedRect(ctx, x, y, w, h, r) {
    r = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + r, y);
    ctx.arcTo(x + w, y, x + w, y + h, r);
    ctx.arcTo(x + w, y + h, x, y + h, r);
    ctx.arcTo(x, y + h, x, y, r);
    ctx.arcTo(x, y, x + w, y, r);
    ctx.closePath();
  }
  function fillStroke(ctx, fill, stroke, lw) {
    if (stroke) { ctx.lineWidth = lw; ctx.strokeStyle = stroke; ctx.stroke(); }
    if (fill) { ctx.fillStyle = fill; ctx.fill(); }
  }
  // 带描边的胶囊（肢体）
  function capsule(ctx, ax, ay, bx, by, w, fill, stroke, lw) {
    ctx.lineCap = 'round'; ctx.lineJoin = 'round';
    if (stroke) {
      ctx.strokeStyle = stroke; ctx.lineWidth = w + lw;
      ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
    }
    ctx.strokeStyle = fill; ctx.lineWidth = w;
    ctx.beginPath(); ctx.moveTo(ax, ay); ctx.lineTo(bx, by); ctx.stroke();
  }

  /* ------------------------------ 动作姿态 -------------------------------- */
  function normalizeAction(a) {
    a = String(a == null ? 'idle' : a).toLowerCase();
    if (a === 'walk' || a === 'sprint') return 'run';
    if (a === 'kick' || a === 'pass' || a === 'shoot') return a;
    if (a === 'celebrate' || a === 'celebration' || a === 'goal') return 'celebrate';
    if (a === 'cheer' || a === 'teammate') return 'cheer';
    if (a === 'run') return 'run';
    return 'idle';
  }

  // 返回姿态：四肢角度 + 身体位移/旋转 + 特效开关
  function computePose(action, t, number, f) {
    var P = {
      legR: 0.06, legL: -0.06, kneeR: 0.16, kneeL: 0.16,
      armR: 0.14, armL: -0.14, elbowR: 0.10, elbowL: 0.10,
      hipDrop: 0, lift: 0, sway: 0, spin: 0, flip: 0, scale: 1,
      dust: 0, sparkle: 0, kneel: false, pointChest: false, headTilt: 0
    };
    var a = normalizeAction(action);

    if (a === 'run') {
      var ph = t * 11;
      var sw = Math.sin(ph) * 0.62 * f;               // 腿前后摆动
      P.legR = sw; P.legL = -sw;                      // 两腿反向
      P.kneeR = 0.20 + Math.max(0, -sw) * 0.9;
      P.kneeL = 0.20 + Math.max(0, sw) * 0.9;
      P.armR = -sw * 0.85 + 0.12;                     // 手臂与同侧腿反向摆动
      P.armL = sw * 0.85 - 0.12;
      P.elbowR = 0.45 + Math.abs(sw) * 0.45;
      P.elbowL = 0.45 + Math.abs(sw) * 0.45;
      P.hipDrop = 0.8 + Math.abs(Math.sin(ph)) * 1.8;
      P.sway = -sw * 0.06;

    } else if (a === 'pass' || a === 'shoot' || a === 'kick') {
      // 0.4 秒踢腿摆动：后摆 -> 前踢 -> 收腿
      var p = clamp(t / KICK_DURATION, 0, 1);
      var amp = (a === 'shoot') ? 1.45 : 1.05;        // 射门幅度更大
      var k = keyframe(p, [[0, 0], [0.28, -0.5], [0.62, amp], [1, 0]]);
      if (f > 0) { P.legR = k;  P.kneeR = 0.25 + Math.max(0, k) * 0.45; }
      else       { P.legL = -k; P.kneeL = 0.25 + Math.max(0, k) * 0.45; }
      P.armR = 0.72; P.armL = -0.72;                  // 张臂保持平衡
      P.elbowR = -0.22; P.elbowL = -0.22;
      P.sway = -0.10 * f;
      P.headTilt = 0.08;
      P.lift = 1;

    } else if (a === 'cheer') {
      // 队友：简单举臂庆祝 + 轻跳
      P.armR = 2.6; P.armL = -2.6; P.elbowR = -0.12; P.elbowL = -0.12;
      P.legR = 0.14; P.legL = -0.14;
      P.lift = Math.abs(Math.sin(t * 7)) * 3.2;
      P.sway = Math.sin(t * 3) * 0.04;
      P.headTilt = -0.08;

    } else if (a === 'idle') {
      // 站立轻轻摇摆
      P.sway = Math.sin(t * 1.6) * 0.035;
      P.armR = 0.13 + Math.sin(t * 1.4) * 0.05;
      P.armL = -0.13 - Math.sin(t * 1.4) * 0.05;
      P.hipDrop = Math.sin(t * 1.6) * 0.6;
      P.headTilt = Math.sin(t * 1.1) * 0.04;

    } else if (a === 'celebrate') {
      var cp = clamp(t / CELEBRATION_DURATION, 0, 1);   // 3.5s；之后保持收势
      var type = CELEBRATION[number] || 'cheer';
      var b = Math.abs(Math.sin(cp * Math.PI * 3));      // 弹跳节拍

      if (type === 'starjump') {                 // 1 号 星星跳：双腿大劈叉 + 双臂 V 字 + 弹跳
        P.lift = 6 + b * 24;
        P.legR = 1.30; P.legL = -1.30; P.kneeR = 0.12; P.kneeL = 0.12;
        P.armR = 2.45; P.armL = -2.45; P.elbowR = -0.10; P.elbowL = -0.10;
        P.sparkle = 1; P.headTilt = -0.12;

      } else if (type === 'armsupjump') {        // 2 号 举臂跳：双臂笔直上举 + 跳跃
        P.lift = 5 + b * 21;
        P.armR = 3.05; P.armL = -3.05; P.elbowR = 0; P.elbowL = 0;
        P.legR = 0.20; P.legL = -0.20; P.kneeR = 0.30; P.kneeL = 0.30;
        P.headTilt = -0.16;

      } else if (type === 'kneeslide') {         // 3 号 跪滑：低蹲、膝着地、双臂平展、扬尘、画大
        P.scale = 1.24;                         // 动作画大一点
        P.hipDrop = 22;
        P.legR = 1.15; P.kneeR = 0.05;          // 前腿前伸撑地
        P.legL = -0.15; P.kneeL = 2.30;         // 后腿折叠，膝盖触地
        P.armR = 1.50; P.armL = -1.50; P.elbowR = 0.05; P.elbowL = 0.05; // 双臂平展
        P.kneel = true; P.dust = 1; P.headTilt = -0.06;
        P.sway = 0.06;

      } else if (type === 'backflip') {          // 7 号 后空翻：后翻一周 -> 落地站稳
        var fp = clamp(cp / 0.55, 0, 1);
        P.flip = -Math.PI * 2 * easeInOut(fp);   // 绕身体中心后翻 360°
        P.lift = Math.sin(fp * Math.PI) * 27;
        if (fp < 1) {                            // 空中收身
          P.legR = 1.00; P.legL = -1.00; P.kneeR = 0.95; P.kneeL = 0.95;
          P.armR = 1.10; P.armL = -1.10; P.elbowR = 0.85; P.elbowL = 0.85;
        } else {                                 // 落地站稳、双臂微张
          P.legR = 0.14; P.legL = -0.14;
          P.armR = 1.30; P.armL = -1.30; P.elbowR = 0.10; P.elbowL = 0.10;
        }

      } else if (type === 'spin') {              // 8 号 旋转：绕身体中心整圈旋转、双臂张开
        var sp = clamp(cp / 0.88, 0, 1);
        P.spin = Math.PI * 4 * sp;               // 两整圈
        P.armR = 1.50; P.armL = -1.50; P.elbowR = 0.08; P.elbowL = 0.08; // 双臂张开
        P.legR = 0.22; P.legL = -0.22;
        P.lift = Math.sin(cp * Math.PI) * 3;
        P.headTilt = 0.10;

      } else if (type === 'shirtpoint') {        // 9 号 指球衣：单膝跪地、一手指向胸前号码、一臂上举
        P.hipDrop = 20;
        P.legR = 1.00; P.kneeR = 0.20;           // 前腿撑地
        P.legL = -0.20; P.kneeL = 2.30;          // 后膝跪地
        P.armL = -3.02; P.elbowL = 0;            // 一臂笔直上举
        P.pointChest = true;                     // 另一手指向胸前号码
        P.kneel = true; P.headTilt = 0.05;
      }
    }
    return P;
  }

  /* ------------------------------ 部件绘制 -------------------------------- */
  function drawBoot(ctx, ax, ay, f, back, accent) {
    var toe = 8 * f * (back ? 0.85 : 1);
    // 鞋底始终相对脚踝；跳跃/摆腿时靴子跟着腿走，不能固定贴地
    var sole = ay + 8;
    ctx.beginPath();
    ctx.moveTo(ax - 3.4, ay - 3);
    ctx.lineTo(ax + 3.4, ay - 3);
    ctx.lineTo(ax + 3.4 + toe * 0.55, sole - 3);
    ctx.lineTo(ax + 3.4 + toe, sole);
    ctx.lineTo(ax - 4.2, sole);
    ctx.closePath();
    ctx.fillStyle = back ? '#1a1c22' : '#23262e'; ctx.fill();
    ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(ax - 4.2, sole); ctx.lineTo(ax + 3.4 + toe, sole);
    ctx.strokeStyle = '#0c0d10'; ctx.lineWidth = 1.8; ctx.stroke();
    // 鞋头撞色
    ctx.beginPath();
    ctx.moveTo(ax - 1, ay - 2.4);
    ctx.lineTo(ax + 2.6 + toe * 0.45, ay - 0.6);
    ctx.strokeStyle = back ? tone(accent, -0.25) : accent;
    ctx.lineWidth = 2; ctx.lineCap = 'round'; ctx.stroke();
  }

  function drawLeg(ctx, hip, knee, ankle, skin, sock, f, back, accent) {
    var sk = back ? tone(skin, -0.12) : skin;
    var so = back ? tone(sock, -0.12) : sock;
    capsule(ctx, hip.x, hip.y, knee.x, knee.y, 7.4, sk, OUT, LW);   // 大腿（肤色）
    capsule(ctx, knee.x, knee.y, ankle.x, ankle.y, 6.2, so, OUT, LW); // 球袜
    // 袜口横纹
    var dx = ankle.x - knee.x, dy2 = ankle.y - knee.y;
    var len = Math.hypot(dx, dy2) || 1;
    var px = -dy2 / len, py = dx / len;
    var cx = knee.x + dx * 0.20, cy = knee.y + dy2 * 0.20;
    capsule(ctx, cx - px * 3.1, cy - py * 3.1, cx + px * 3.1, cy + py * 3.1,
            2.6, back ? tone(accent, -0.2) : accent, OUT, LW * 0.6);
    drawBoot(ctx, ankle.x, ankle.y, f, back, accent);                  // 球靴
  }

  function drawHand(ctx, hx, hy, glove, skin) {
    ctx.beginPath(); ctx.arc(hx, hy, glove ? 3.4 : 3.0, 0, Math.PI * 2);
    ctx.fillStyle = glove ? '#ffffff' : skin; ctx.fill();
    ctx.lineWidth = LW * 0.8; ctx.strokeStyle = OUT; ctx.stroke();
    if (glove) {                                   // 白手套指缝
      ctx.beginPath();
      ctx.moveTo(hx - 1.8, hy - 1.2); ctx.lineTo(hx + 1.8, hy - 1.2);
      ctx.strokeStyle = '#c9ced6'; ctx.lineWidth = 0.8; ctx.stroke();
    }
  }

  function drawArm(ctx, sh, el, hd, skin, jersey, glove, accent) {
    capsule(ctx, sh.x, sh.y, el.x, el.y, 5.6, skin, OUT, LW);        // 上臂（肤色）
    capsule(ctx, el.x, el.y, hd.x, hd.y, 4.9, skin, OUT, LW);        // 前臂
    // 短袖（覆盖上臂靠肩一段）
    var sx = lerp(sh.x, el.x, 0.42), sy = lerp(sh.y, el.y, 0.42);
    capsule(ctx, sh.x, sh.y, sx, sy, 7.0, jersey, OUT, LW);
    capsule(ctx, sh.x - 0.4, sh.y - 0.4, sx - 0.4, sy - 0.4, 2.0, accent, null, 0); // 袖口细条
    drawHand(ctx, hd.x, hd.y, glove, skin);
  }

  function drawHairBack(ctx, cfg, kit, hy, f) {
    var c = cfg.hair, band = cfg.band || kit.accent;
    if (cfg.style === 'curly') {
      var pts = [[-9, -6], [-6, -11], [0, -13], [6, -11], [9, -6], [-10, -1], [10, -1]];
      for (var i = 0; i < pts.length; i++) {
        ctx.beginPath(); ctx.arc(pts[i][0], hy + pts[i][1], 4.6, 0, Math.PI * 2);
        ctx.fillStyle = tone(c, i % 2 ? 0.06 : -0.08); ctx.fill();
        ctx.lineWidth = LW * 0.8; ctx.strokeStyle = OUT; ctx.stroke();
      }
    } else if (cfg.style === 'ponytail') {
      ctx.beginPath();
      ctx.ellipse(-13 * f, hy + 2, 5.2, 8.5, 0.5 * f, 0, Math.PI * 2);
      ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
      ctx.beginPath(); ctx.arc(-9 * f, hy - 3, 2.6, 0, Math.PI * 2);
      ctx.fillStyle = band; ctx.fill();
    } else if (cfg.style === 'band') {
      ctx.beginPath();
      ctx.moveTo(-9 * f, hy - 5); ctx.lineTo(-16 * f, hy - 9);
      ctx.lineTo(-15 * f, hy - 3); ctx.lineTo(-9 * f, hy + 1); ctx.closePath();
      ctx.fillStyle = tone(band, -0.12); ctx.fill();
      ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
    }
  }

  function drawHairFront(ctx, cfg, kit, hy, f) {
    var c = cfg.hair, band = cfg.band || kit.accent;
    var s = cfg.style;
    if (s === 'buzz' || s === 'shave' || s === 'headband' || s === 'band' || s === 'ponytail') {
      // 贴头短发 / 头带底：上半部发帽
      ctx.beginPath();
      ctx.moveTo(-10.2, hy - 1);
      ctx.quadraticCurveTo(-11, hy - 12, 0, hy - 12.5);
      ctx.quadraticCurveTo(11, hy - 12, 10.2, hy - 1);
      ctx.quadraticCurveTo(0, hy - 5, -10.2, hy - 1);
      ctx.closePath();
      ctx.fillStyle = (s === 'shave') ? tone(c, -0.25) : c; ctx.fill();
      ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
      // 高光
      ctx.beginPath(); ctx.moveTo(-6, hy - 9); ctx.quadraticCurveTo(0, hy - 12, 6, hy - 9);
      ctx.strokeStyle = tone(c, 0.28); ctx.lineWidth = 1.6; ctx.stroke();
    }
    if (s === 'bangs') {                          // 金发/深棕刘海
      ctx.beginPath();
      ctx.moveTo(-10.4, hy - 1);
      ctx.quadraticCurveTo(-11.5, hy - 13, 0, hy - 13.5);
      ctx.quadraticCurveTo(11.5, hy - 13, 10.4, hy - 1);
      ctx.lineTo(10.4, hy - 3.5);
      ctx.lineTo(7, hy - 7.5); ctx.lineTo(4, hy - 3.2);
      ctx.lineTo(1, hy - 8);   ctx.lineTo(-2, hy - 3.2);
      ctx.lineTo(-5, hy - 7.5);ctx.lineTo(-8, hy - 3.0);
      ctx.lineTo(-10.4, hy - 2);
      ctx.closePath();
      ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
      ctx.beginPath(); ctx.moveTo(-7, hy - 10); ctx.quadraticCurveTo(-2, hy - 12.5, 2, hy - 11);
      ctx.strokeStyle = tone(c, 0.35); ctx.lineWidth = 1.8; ctx.stroke();
    } else if (s === 'curly') {                   // 前额卷发
      var pts = [[-8, -7], [-4, -10.5], [0, -12], [4, -10.5], [8, -7], [-9.5, -2], [9.5, -2]];
      for (var i = 0; i < pts.length; i++) {
        ctx.beginPath(); ctx.arc(pts[i][0], hy + pts[i][1], 4.2, 0, Math.PI * 2);
        ctx.fillStyle = tone(c, i % 2 ? 0.08 : -0.06); ctx.fill();
        ctx.lineWidth = LW * 0.8; ctx.strokeStyle = OUT; ctx.stroke();
      }
    } else if (s === 'spikes') {                  // 尖刺发
      ctx.beginPath();
      ctx.moveTo(-10, hy - 1); ctx.lineTo(-10, hy - 7);
      for (var x = -9; x <= 9; x += 3) {
        var baseY = hy - 7 + Math.abs(x) * 0.12;
        ctx.lineTo(x + 0.4, baseY - (7.5 + (x % 2 ? 2 : 0)));
        ctx.lineTo(x + 3, baseY);
      }
      ctx.lineTo(10, hy - 1);
      ctx.quadraticCurveTo(0, hy - 5, -10, hy - 1);
      ctx.closePath();
      ctx.fillStyle = c; ctx.fill(); ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
      ctx.beginPath();
      for (var x2 = -8; x2 <= 8; x2 += 3) ctx.moveTo(x2, hy - 9), ctx.lineTo(x2 - 1, hy - 14);
      ctx.strokeStyle = tone(c, 0.35); ctx.lineWidth = 1.2; ctx.stroke();
    } else if (s === 'headband') {                // 黑发 + 细发带（含飘带）
      ctx.beginPath(); roundedRect(ctx, -10.6, hy - 8.2, 21.2, 3.8, 1.6);
      ctx.fillStyle = band; ctx.fill(); ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
      ctx.beginPath();
      ctx.moveTo(-10 * f, hy - 7); ctx.lineTo(-17 * f, hy - 10);
      ctx.lineTo(-15 * f, hy - 4.5); ctx.lineTo(-10 * f, hy - 4.5); ctx.closePath();
      ctx.fillStyle = tone(band, -0.1); ctx.fill();
      ctx.lineWidth = LW * 0.8; ctx.strokeStyle = OUT; ctx.stroke();
    } else if (s === 'band') {                    // 球队色头带 / 包头巾
      ctx.beginPath();
      ctx.moveTo(-10.4, hy - 2);
      ctx.quadraticCurveTo(-11, hy - 12.5, 0, hy - 13);
      ctx.quadraticCurveTo(11, hy - 12.5, 10.4, hy - 2);
      ctx.lineTo(10.4, hy - 5);
      ctx.quadraticCurveTo(0, hy - 8, -10.4, hy - 5);
      ctx.closePath();
      ctx.fillStyle = band; ctx.fill(); ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
      // 结
      ctx.beginPath(); ctx.arc(-9 * f, hy - 5, 2.4, 0, Math.PI * 2);
      ctx.fillStyle = tone(band, -0.2); ctx.fill();
      ctx.lineWidth = LW * 0.8; ctx.strokeStyle = OUT; ctx.stroke();
    } else if (s === 'ponytail') {                // 后梳 + 队色发带
      ctx.beginPath(); roundedRect(ctx, -10.4, hy - 8, 20.8, 3.2, 1.4);
      ctx.fillStyle = band; ctx.fill(); ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
    }
  }

  function drawHead(ctx, cfg, kit, P, f, look) {
    var hy = HEAD_CY + (P.hipDrop || 0);
    var skin = cfg.skin, hair = cfg.hair;

    drawHairBack(ctx, cfg, kit, hy, f);
    // 脖子
    roundedRect(ctx, -3.4, hy + 7, 6.8, 8, 2);
    ctx.fillStyle = tone(skin, -0.12); ctx.fill();
    ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
    // 耳朵
    for (var e = -1; e <= 1; e += 2) {
      ctx.beginPath(); ctx.arc(e * HEAD_R, hy + 1, 2.7, 0, Math.PI * 2);
      ctx.fillStyle = tone(skin, -0.04); ctx.fill();
      ctx.lineWidth = LW * 0.8; ctx.strokeStyle = OUT; ctx.stroke();
    }
    // 脸
    ctx.beginPath(); ctx.arc(0, hy, HEAD_R, 0, Math.PI * 2);
    ctx.fillStyle = skin; ctx.fill();
    ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
    // 脸颊高光
    ctx.beginPath(); ctx.ellipse(-4.5, hy + 3, 3.2, 2.0, -0.3, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.16)'; ctx.fill();

    // 眼睛（白色 + 瞳孔按 look 偏移 => 眼睛朝向）
    var eyeY = hy + 1.2, ex = 4.2;
    for (var s2 = -1; s2 <= 1; s2 += 2) {
      ctx.beginPath(); ctx.ellipse(s2 * ex, eyeY, 2.7, 3.0, 0, 0, Math.PI * 2);
      ctx.fillStyle = '#fdfdfd'; ctx.fill();
      ctx.lineWidth = 0.7; ctx.strokeStyle = OUT; ctx.stroke();
      var px = s2 * ex + look * 1.05;
      ctx.beginPath(); ctx.arc(px, eyeY + 0.2, 1.4, 0, Math.PI * 2);
      ctx.fillStyle = '#20242c'; ctx.fill();
      ctx.beginPath(); ctx.arc(px - 0.45, eyeY - 0.55, 0.5, 0, Math.PI * 2);
      ctx.fillStyle = '#fff'; ctx.fill();
    }
    // 眉毛
    ctx.strokeStyle = tone(hair, -0.05); ctx.lineWidth = 1.2; ctx.lineCap = 'round';
    ctx.beginPath(); ctx.moveTo(-6.4, eyeY - 4.4); ctx.lineTo(-2.2, eyeY - 5.0); ctx.stroke();
    ctx.beginPath(); ctx.moveTo(2.2, eyeY - 5.0); ctx.lineTo(6.4, eyeY - 4.4); ctx.stroke();
    // 鼻子 + 嘴
    ctx.beginPath(); ctx.moveTo(0, eyeY + 2); ctx.lineTo(0.6, eyeY + 4);
    ctx.strokeStyle = tone(skin, -0.3); ctx.lineWidth = 0.9; ctx.stroke();
    ctx.beginPath(); ctx.arc(0, hy + 5.6, 2.8, 0.16 * Math.PI, 0.84 * Math.PI);
    ctx.strokeStyle = tone(skin, -0.45); ctx.lineWidth = 1.1; ctx.stroke();

    drawHairFront(ctx, cfg, kit, hy, f);          // 发型盖在额前
    if (P.headTilt) { /* 头部倾斜由整体 sway 近似，保持简洁 */ }
  }

  function drawTorso(ctx, cfg, kit, P, number) {
    var dy = P.hipDrop || 0;
    var JY = SHOULDER_Y + dy, JH = JERSEY_HEM + dy;
    var SY = JERSEY_HEM + dy, SH = SHORTS_HEM + dy;

    /* --- 球衣 --- */
    ctx.beginPath();
    ctx.moveTo(-12.5, JY + 2);
    ctx.quadraticCurveTo(-13.6, JY - 2.5, -9, JY - 3);
    ctx.lineTo(9, JY - 3);
    ctx.quadraticCurveTo(13.6, JY - 2.5, 12.5, JY + 2);
    ctx.lineTo(11.5, JH);
    ctx.lineTo(-11.5, JH);
    ctx.closePath();
    ctx.fillStyle = kit.jersey; ctx.fill();
    ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
    // 明暗高光，让小人也好看
    ctx.globalAlpha = 0.12; ctx.fillStyle = '#ffffff';
    roundedRect(ctx, -10.8, JY + 0.5, 10, 12, 3); ctx.fill();
    ctx.globalAlpha = 0.10; ctx.fillStyle = '#000000';
    roundedRect(ctx, 2, JY + 10, 9, 14, 3); ctx.fill();
    ctx.globalAlpha = 1;
    // 下摆撞色条
    roundedRect(ctx, -11.4, JH - 3.6, 22.8, 3.2, 1.2);
    ctx.fillStyle = kit.accent; ctx.fill();
    // 领口
    ctx.beginPath(); ctx.moveTo(-5, JY - 3); ctx.quadraticCurveTo(0, JY + 1.5, 5, JY - 3);
    ctx.strokeStyle = kit.jerseyDark; ctx.lineWidth = 2.2; ctx.stroke();
    // 门将：加一条所属队色竖纹，便于分辨红/蓝门将
    if (cfg.gk) {
      roundedRect(ctx, -1.3, JY + 3, 2.6, 18, 1);
      ctx.fillStyle = kit.team; ctx.fill();
    }

    /* --- 号码（全局 40px 也清晰：描边 + 高对比） --- */
    var numY = JY + 15;
    ctx.font = '900 21px "Arial Black", "Segoe UI", Arial, sans-serif';
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle'; ctx.lineJoin = 'round';
    ctx.lineWidth = 3.2; ctx.strokeStyle = kit.numOutline;
    ctx.strokeText(String(number), 0, numY);
    ctx.fillStyle = kit.number; ctx.fillText(String(number), 0, numY);

    /* --- 短裤 --- */
    ctx.beginPath();
    ctx.moveTo(-12, SY); ctx.lineTo(12, SY);
    ctx.lineTo(12.5, SH); ctx.lineTo(1.5, SH);
    ctx.lineTo(0, SH - 3.2); ctx.lineTo(-1.5, SH); ctx.lineTo(-12.5, SH);
    ctx.closePath();
    ctx.fillStyle = kit.shorts; ctx.fill();
    ctx.lineWidth = LW; ctx.strokeStyle = OUT; ctx.stroke();
    ctx.beginPath(); ctx.moveTo(0, SY + 2); ctx.lineTo(0, SH - 2);
    ctx.strokeStyle = tone(kit.shorts, -0.25); ctx.lineWidth = 1; ctx.stroke();
    ctx.globalAlpha = 0.08; ctx.fillStyle = '#000';
    roundedRect(ctx, -11.5, SY + 1, 23, 4, 1.5); ctx.fill(); ctx.globalAlpha = 1;
  }

  function drawKneePad(ctx, kx, ky) {
    ctx.beginPath(); ctx.ellipse(kx, ky, 4.2, 2.6, 0, 0, Math.PI * 2);
    ctx.fillStyle = 'rgba(255,255,255,0.85)'; ctx.fill();
    ctx.lineWidth = LW * 0.8; ctx.strokeStyle = OUT; ctx.stroke();
  }

  function drawDust(ctx, f, t) {
    var dir = -f;                                // 身后
    for (var i = 0; i < 6; i++) {
      var u = i / 5;
      var x = dir * (10 + u * 42);
      var y = -1 - Math.sin(t * 9 + i) * 2.2;
      var r = 3 + u * 6;
      ctx.beginPath(); ctx.arc(x, y, r, 0, Math.PI * 2);
      ctx.fillStyle = 'rgba(226,214,190,' + (0.5 - u * 0.42) + ')'; ctx.fill();
    }
  }

  function drawStar(ctx, x, y, r, rot) {
    ctx.beginPath();
    for (var i = 0; i < 8; i++) {
      var a = rot + i * Math.PI / 4;
      var rr = (i % 2 === 0) ? r : r * 0.42;
      var px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr;
      if (i === 0) ctx.moveTo(px, py); else ctx.lineTo(px, py);
    }
    ctx.closePath();
    ctx.fillStyle = '#ffe36b'; ctx.fill();
    ctx.lineWidth = 0.9; ctx.strokeStyle = '#c8901a'; ctx.stroke();
  }

  function drawSparkles(ctx, t) {
    var pts = [[-24, -74], [24, -78], [-18, -100], [20, -102], [0, -112]];
    for (var i = 0; i < pts.length; i++) {
      drawStar(ctx, pts[i][0], pts[i][1], 3 + (i % 2), t * 2 + i);
    }
  }

  /* ------------------------------ 身体总装 -------------------------------- */
  function drawBody(ctx, cfg, kit, P, f, look, number, t) {
    var dy = P.hipDrop || 0;
    var hipY = HIP_Y + dy, shY = SHOULDER_Y + dy;
    var skin = cfg.skin, sock = kit.sock;
    var glove = !!cfg.gk;

    // 双腿（外侧腿先画，略压暗形成层次）
    var hipL = { x: -HIP_X, y: hipY }, hipR = { x: HIP_X, y: hipY };
    var kneeL = seg(hipL.x, hipL.y, P.legL, THIGH);
    var ankleL = seg(kneeL.x, kneeL.y, P.legL + P.kneeL, SHIN);
    var kneeR = seg(hipR.x, hipR.y, P.legR, THIGH);
    var ankleR = seg(kneeR.x, kneeR.y, P.legR + P.kneeR, SHIN);

    drawLeg(ctx, hipL, kneeL, ankleL, skin, sock, f, true, kit.accent);
    if (P.kneel) drawKneePad(ctx, kneeL.x, kneeL.y + 1.5);   // 膝盖着地
    drawLeg(ctx, hipR, kneeR, ankleR, skin, sock, f, false, kit.accent);

    // 躯干 / 短裤 / 号码
    drawTorso(ctx, cfg, kit, P, number);

    // 手臂
    var shL = { x: -SHOULDER_X, y: shY }, shR = { x: SHOULDER_X, y: shY };
    var elL = seg(shL.x, shL.y, P.armL, UPPER_ARM);
    var hdL = seg(elL.x, elL.y, P.armL + P.elbowL, FOREARM);
    var elR, hdR;
    if (P.pointChest) {                            // 9 号：右手指向胸前号码
      elR = { x: 20, y: shY + 12 };
      hdR = { x: 3.2, y: shY + 15 };
    } else {
      elR = seg(shR.x, shR.y, P.armR, UPPER_ARM);
      hdR = seg(elR.x, elR.y, P.armR + P.elbowR, FOREARM);
    }
    drawArm(ctx, shL, elL, hdL, skin, kit.jersey, glove, kit.accent);  // 后臂
    drawArm(ctx, shR, elR, hdR, skin, kit.jersey, glove, kit.accent);  // 前臂
    if (P.pointChest) {                           // 指向号码的食指
      ctx.beginPath(); ctx.moveTo(hdR.x, hdR.y); ctx.lineTo(0.5, hdR.y + 0.8);
      ctx.strokeStyle = glove ? '#ffffff' : skin; ctx.lineWidth = 2.4; ctx.lineCap = 'round'; ctx.stroke();
      ctx.beginPath(); ctx.arc(0.2, hdR.y + 0.8, 1.1, 0, Math.PI * 2);
      ctx.fillStyle = glove ? '#ffffff' : skin; ctx.fill();
    }

    // 头 / 发型 / 五官
    drawHead(ctx, cfg, kit, P, f, look);

    // 特效
    if (P.dust > 0) drawDust(ctx, f, t);
    if (P.sparkle > 0) drawSparkles(ctx, t);
  }

  /* ------------------------------ 主入口 ---------------------------------- */
  function drawCharacter(ctx, opts) {
    opts = opts || {};
    var team = (opts.team === 'blue' || opts.team === 2 || opts.team === 'tide') ? 'blue' : 'red';
    var number = Number(opts.number);
    if (NUMBERS.indexOf(number) < 0) number = 2;
    var action = opts.action || 'idle';
    var t = Number(opts.t) || 0;
    var height = Number(opts.height) || 80;
    var f = (opts.facing === -1 || opts.facing === 'left') ? -1 : 1;
    var look = (opts.look == null) ? f : (Number(opts.look) < 0 ? -1 : (Number(opts.look) > 0 ? 1 : 0));
    var x = Number(opts.x) || 0, y = Number(opts.y) || 0;

    var cfg = (LOOKS[team][number] || LOOKS[team][2]);
    var kit = Object.assign({}, TEAMS[team]);
    kit.team = TEAMS[team].jersey;
    if (cfg.gk) {
      kit.jersey = GK.jersey; kit.jerseyDark = GK.jerseyDark;
      kit.shorts = GK.shorts; kit.sock = GK.sock;
      kit.accent = GK.accent; kit.number = GK.number;
      kit.numOutline = GK.numOutline;
    }

    var P = computePose(action, t, number, f);
    var s = (height / 100) * (P.scale || 1);

    // 地面阴影（跳跃时变淡缩小）
    ctx.save();
    ctx.globalAlpha = 0.22 * (1 - Math.min(P.lift, 30) / 45);
    ctx.fillStyle = '#0c2a14';
    ctx.beginPath();
    ctx.ellipse(x, y, 15 * s * 1.15, 4.6 * s, 0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();

    ctx.save();
    ctx.translate(x, y - P.lift * s);
    ctx.rotate(P.sway || 0);                     // 以脚为轴的摇摆
    ctx.scale(s, s);
    var rot = (P.spin || 0) + (P.flip || 0);
    if (rot) {                                   // 以身体中心为轴旋转/空翻
      ctx.translate(0, -50); ctx.rotate(rot); ctx.translate(0, 50);
    }
    drawBody(ctx, cfg, kit, P, f, look, number, t);
    ctx.restore();
  }

  /* ------------------------------ 导出 ------------------------------------ */
  var API = {
    draw: drawCharacter,
    drawCharacter: drawCharacter,
    NUMBERS: NUMBERS,
    TEAMS: TEAMS,
    LOOKS: LOOKS,
    CELEBRATION: CELEBRATION,
    CELEBRATION_DURATION: CELEBRATION_DURATION,
    KICK_DURATION: KICK_DURATION,
    getCelebration: function (n) { return CELEBRATION[n] || null; },
    version: '1.0.0'
  };
  rootObj.EmberCharacters = API;
  if (typeof module !== 'undefined' && module.exports) module.exports = API;
})(typeof window !== 'undefined' ? window : (typeof globalThis !== 'undefined' ? globalThis : this));
