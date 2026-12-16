/* 時間偵探：地層解謎 3D
 * 用 Three.js 建一塊可以旋轉的 3D 地層岩塊，學生調查岩層、岩脈、斷層、侵蝕面，
 * 把「事件卡」依發生先後排好（疊置定律、截切定律、包含定律、不整合）。
 * 岩塊是用「地質歷史模擬」產生的：依正確順序執行沉積、侵入、傾斜、褶皺、斷層、侵蝕，
 * 所以每一關的 3D 模型、時光機重播都來自同一份事件資料。 */
import * as THREE from './vendor/three.module.min.js';
import { OrbitControls } from './vendor/OrbitControls.js';

(function () {
  'use strict';

  var root = document.getElementById('strata-game');
  if (!root) return;

  /* ===== 岩石資料 ===== */
  var ROCKS = {
    sandstone: { name: '砂岩', kind: '沉積岩', color: '#d6b27a', desc: '沙粒膠結而成，摸起來粗粗的。' },
    shale: { name: '頁岩', kind: '沉積岩', color: '#7c838b', desc: '細泥一層層壓緊形成，容易剝成薄片。' },
    limestone: { name: '石灰岩', kind: '沉積岩', color: '#c9cfc3', desc: '常含貝殼、珊瑚化石，滴稀鹽酸會冒泡。' },
    mudstone: { name: '泥岩', kind: '沉積岩', color: '#a28d73', desc: '細泥形成，質地細緻，不容易剝成薄片。' },
    conglomerate: { name: '礫岩', kind: '沉積岩', color: '#b9a37f', desc: '圓圓的礫石和沙膠結而成；礫石來自更早被侵蝕的岩石。' },
    lava: { name: '玄武岩（熔岩流）', kind: '火成岩', color: '#3c3f45', desc: '火山噴出的熔岩流在當時的地表冷卻，像一層「被子」蓋在下面的岩層上。' },
    basalt: { name: '玄武岩', kind: '火成岩', color: '#30333a', desc: '黑色、顆粒很細的火成岩。岩漿沿著裂縫往上擠，冷卻後形成「岩脈」。' },
    granite: { name: '花崗岩', kind: '火成岩', color: '#e4cdc4', desc: '有粉紅、白、黑色晶體的火成岩。岩漿沿著裂縫侵入後慢慢冷卻。' },
    gneiss: { name: '片麻岩（基盤）', kind: '變質岩', color: '#8d8478', desc: '深色與淺色礦物排成條紋的變質岩，是工坊一開始就有的「基盤」。' },
    halo: { name: '接觸變質帶', kind: '變質岩', color: '#8e9ab4', desc: '高溫岩漿把旁邊的岩石「烤」過，變成變質岩（石灰岩→大理岩、頁岩→角頁岩）。' },
    fault: { name: '斷層帶', kind: '地質構造', color: '#7a2e20', desc: '岩層在這裡斷開、沿著斷面滑動錯開。' },
    unconf: { name: '侵蝕面（不整合面）', kind: '地質構造', color: '#2a1f15', desc: '下面的岩層曾經露出地表，被風化侵蝕削平，之後才又被新的沉積物蓋住。' }
  };

  /* ===== 關卡資料：events 依「真正發生的順序」排列 ===== */
  var LEVELS = [
    {
      id: 1, title: '一層疊一層', law: '疊置定律',
      brief: '工地挖出一塊岩塊，標籤全掉了！點一點每一層，查出它是什麼岩石，再把事件卡依「最早 → 最晚」排好。',
      events: [
        { type: 'deposit', rock: 'sandstone', top: 0.6, title: '沉積：砂岩', icon: '🟫', why: '在最底下，最早沉積。' },
        { type: 'deposit', rock: 'shale', top: 1.2, title: '沉積：頁岩', icon: '⬛', why: '壓在砂岩上面，比砂岩晚。' },
        { type: 'deposit', rock: 'lava', top: 1.7, title: '火山熔岩流覆蓋', icon: '🌋', why: '熔岩流蓋在當時的地表（頁岩）上，所以也遵守疊置定律。' },
        { type: 'deposit', rock: 'limestone', top: 2.4, title: '沉積：石灰岩', icon: '🐚', why: '在熔岩流上面，比熔岩流晚。' },
        { type: 'deposit', rock: 'mudstone', top: 3.0, title: '沉積：泥岩', icon: '🟤', why: '在最上面，最晚形成。' }
      ],
      hints: [
        { text: '疊置定律：沒有被翻轉的岩層，下面的先沉積、上面的後沉積。' },
        { text: '先點最底下那一層，看看它是什麼岩石，它就是第 1 張卡。', show: [0] }
      ],
      explain: '疊置定律：岩層沒有被翻轉時，越下面越老、越上面越年輕。火山熔岩流蓋在地表上，也一樣遵守。'
    },
    {
      id: 2, title: '切過去的岩脈', law: '截切定律',
      brief: '有一條斜斜的岩脈穿過岩層。它是什麼時候出現的？切過誰、又被誰蓋住，是破案關鍵。',
      events: [
        { type: 'deposit', rock: 'sandstone', top: 0.9, title: '沉積：砂岩', icon: '🟫', why: '最底層，最早。' },
        { type: 'deposit', rock: 'shale', top: 1.6, title: '沉積：頁岩', icon: '⬛', why: '在砂岩上面。' },
        { type: 'deposit', rock: 'limestone', top: 2.3, title: '沉積：石灰岩', icon: '🐚', why: '在頁岩上面。' },
        { type: 'intrude', rock: 'granite', x0: -0.9, x1: 0.2, top: 2.3, w: 0.32, title: '花崗岩岩脈侵入', icon: '🔥', why: '岩脈切過砂岩、頁岩、石灰岩，一定比它們晚（截切定律）；但它沒有切進泥岩。' },
        { type: 'deposit', rock: 'mudstone', top: 3.0, title: '沉積：泥岩', icon: '🟤', why: '泥岩把岩脈蓋住、沒有被切到，所以比岩脈晚。' }
      ],
      hints: [
        { text: '截切定律：切過別人的，比被切的更年輕。', show: [3] },
        { text: '從上方或正面看：岩脈有沒有穿進最上面那一層？沒穿進去，代表那一層是後來才蓋上的。', show: [4], view: 'front' }
      ],
      explain: '截切定律：切過其他岩層的岩脈或斷層，比被切的岩層年輕。岩脈頂端被泥岩蓋住，所以泥岩又比岩脈更晚。'
    },
    {
      id: 3, title: '錯開的大地', law: '截切定律＋斷層',
      brief: '岩層斷開了，右邊整塊往下滑！地震、斷層和岩脈，誰先誰後？記得看看岩塊頂端的「斷崖」。',
      events: [
        { type: 'deposit', rock: 'sandstone', top: 0.8, title: '沉積：砂岩', icon: '🟫', why: '最底層，最早。' },
        { type: 'deposit', rock: 'shale', top: 1.4, title: '沉積：頁岩', icon: '⬛', why: '在砂岩上面。' },
        { type: 'deposit', rock: 'limestone', top: 2.1, title: '沉積：石灰岩', icon: '🐚', why: '在頁岩上面。' },
        { type: 'intrude', rock: 'basalt', x0: -0.3, x1: 0.5, top: 2.1, w: 0.26, title: '玄武岩岩脈侵入', icon: '🔥', why: '切過下面三層，但被泥岩蓋住。' },
        { type: 'deposit', rock: 'mudstone', top: 3.0, title: '沉積：泥岩', icon: '🟤', why: '蓋住岩脈，比岩脈晚。' },
        { type: 'fault', p1: [-0.2, 3.6], p2: [1.0, -0.6], d: 0.55, title: '正斷層錯動（地震）', icon: '⚡', why: '斷層把所有岩層「連同岩脈」都切斷錯開，連最上面的泥岩也被切到，所以是最後發生的。' }
      ],
      hints: [
        { text: '斷層也是一種「切過去」的構造，截切定律一樣適用。', show: [5] },
        { text: '比一比：岩脈被斷層切斷了嗎？最上面的泥岩有沒有被斷層錯開？', show: [3, 4], view: 'front' }
      ],
      explain: '斷層錯開了所有岩層和岩脈，所以斷層最年輕。岩塊頂端還留著斷崖，表示斷層之後還沒有被侵蝕削平。台灣位在板塊交界，斷層活動就是地震的來源。'
    },
    {
      id: 4, title: '被削平的山', law: '不整合',
      brief: '下面的岩層被擠成拱形，上面的岩層卻平平的。中間那條深色的線，藏著一段「消失的時間」。',
      events: [
        { type: 'deposit', rock: 'sandstone', top: 1.0, title: '沉積：砂岩', icon: '🟫', why: '拱形核心最深處，最早。' },
        { type: 'deposit', rock: 'shale', top: 1.7, title: '沉積：頁岩', icon: '⬛', why: '在砂岩上面。' },
        { type: 'deposit', rock: 'limestone', top: 2.5, title: '沉積：石灰岩', icon: '🐚', why: '在頁岩上面（現在只剩兩側）。' },
        { type: 'fold', amp: 0.45, wl: 4.4, title: '板塊擠壓，岩層褶皺', icon: '〰️', why: '下面三層都一起彎成拱形（背斜），所以褶皺發生在三層都沉積之後。' },
        { type: 'erode', y: 1.9, title: '抬升後被侵蝕削平', icon: '🌬️', why: '拱形頂端被削平，露出中間較老的頁岩，形成侵蝕面。' },
        { type: 'deposit', rock: 'conglomerate', top: 2.4, title: '沉積：礫岩', icon: '🪨', why: '平平地蓋在侵蝕面上，沒有被彎曲。' },
        { type: 'deposit', rock: 'mudstone', top: 3.0, title: '沉積：泥岩', icon: '🟤', why: '最上面，最晚。' }
      ],
      hints: [
        { text: '彎曲的岩層要先「存在」才會被彎：褶皺一定比被彎曲的岩層晚。', show: [3] },
        { text: '點那條深色的侵蝕面：上面平平的岩層，有沒有被彎曲？', show: [4], view: 'front' }
      ],
      explain: '不整合：下面的岩層被褶皺、抬升、侵蝕削平後，又被新的岩層覆蓋。侵蝕面代表一段沒有留下岩層的「消失時間」。背斜被削平後，中間會露出比較老的岩層。'
    },
    {
      id: 5, title: '背面的祕密', law: '角度不整合＋截切',
      brief: '卡片裡有一條岩脈，可是正面怎麼找都找不到……真正的偵探會從每一個角度觀察。',
      events: [
        { type: 'deposit', rock: 'sandstone', top: 0.9, title: '沉積：砂岩', icon: '🟫', why: '傾斜岩層的最底層，最早。' },
        { type: 'deposit', rock: 'shale', top: 1.8, title: '沉積：頁岩', icon: '⬛', why: '在砂岩上面。' },
        { type: 'deposit', rock: 'limestone', top: 2.9, title: '沉積：石灰岩', icon: '🐚', why: '在頁岩上面。' },
        { type: 'tilt', deg: 15, cx: 0, cy: 1.2, title: '地殼變動，岩層傾斜', icon: '↗️', why: '原本水平沉積的三層一起變斜（原始水平定律）。' },
        { type: 'erode', y: 1.9, title: '侵蝕削平', icon: '🌬️', why: '斜斜的岩層被削平，上面的岩層卻是水平的：角度不整合。' },
        { type: 'deposit', rock: 'conglomerate', top: 2.45, title: '沉積：礫岩', icon: '🪨', why: '水平地蓋在侵蝕面上。' },
        { type: 'intrude', rock: 'basalt', x0: 0.5, x1: 0.75, top: 2.45, w: 0.24, z: [-1, -0.12], title: '玄武岩岩脈侵入', icon: '🔥', why: '只出現在背面！它切過礫岩，卻被泥岩蓋住。' },
        { type: 'deposit', rock: 'mudstone', top: 3.0, title: '沉積：泥岩', icon: '🟤', why: '蓋住岩脈，最晚。' }
      ],
      hints: [
        { text: '原始水平定律：岩層剛沉積時是水平的，看到斜的就代表後來被「弄斜」。', show: [3] },
        { text: '按「背面」看看，岩脈就藏在那裡。它切到哪幾層？', show: [6], view: 'back' }
      ],
      explain: '原始水平定律：岩層沉積時是水平的，傾斜代表後來發生了地殼變動。傾斜岩層被削平、再被水平岩層覆蓋，稱為角度不整合。岩脈只在背面露出，必須轉動岩塊才看得到。'
    },
    {
      id: 6, title: '烤過的痕跡', law: '包含定律＋接觸變質',
      brief: '兩條岩脈，一條被「埋」了，一條直達地表。注意岩脈旁邊被烤過的痕跡，還有礫岩裡的小石頭！',
      events: [
        { type: 'deposit', rock: 'limestone', top: 1.0, title: '沉積：石灰岩', icon: '🐚', why: '最底層，最早。' },
        { type: 'deposit', rock: 'shale', top: 1.9, title: '沉積：頁岩', icon: '⬛', why: '在石灰岩上面。' },
        { type: 'intrude', rock: 'basalt', x0: -1.15, x1: -0.55, top: 1.9, w: 0.3, halo: 0.8, title: '玄武岩岩脈侵入', icon: '🔥', why: '切過石灰岩、頁岩，還把兩旁烤出接觸變質帶。' },
        { type: 'erode', y: 1.6, title: '侵蝕削平', icon: '🌬️', why: '玄武岩岩脈和變質帶的頂端都被削平。' },
        { type: 'deposit', rock: 'conglomerate', top: 2.2, pebbles: [[-1.7, 1.78, 0.09], [-1.15, 1.95, 0.07], [-0.4, 1.8, 0.1], [0.3, 2.02, 0.07], [0.85, 1.76, 0.08], [1.75, 1.92, 0.09]], title: '沉積：礫岩', icon: '🪨', why: '礫岩裡有玄武岩礫石：玄武岩一定比礫岩早（包含定律）。' },
        { type: 'deposit', rock: 'sandstone', top: 3.0, title: '沉積：砂岩', icon: '🟫', why: '在礫岩上面。' },
        { type: 'intrude', rock: 'granite', x0: 1.05, x1: 1.3, top: 3.0, w: 0.2, halo: 0.48, title: '花崗岩岩脈侵入', icon: '🔥', why: '從最底下一路切到地表，切過所有岩層，所以最晚。' }
      ],
      hints: [
        { text: '包含定律：岩石裡的「碎塊」一定比包住它的岩石更老。點點看礫岩裡的黑色小石頭。', show: [4] },
        { text: '接觸變質帶只會出現在「已經存在」的岩石旁邊。哪條岩脈旁邊的每一層都被烤過？', show: [2, 6], view: 'front' }
      ],
      explain: '包含定律：被包在岩石裡的碎塊比包住它的岩石老，所以礫岩裡的玄武岩礫石證明玄武岩岩脈較早。接觸變質帶只出現在岩漿侵入時已存在的岩層旁，花崗岩岩脈旁每一層都被烤過，所以它最年輕。'
    }
  ];

  /* ===== 幾何：2D 剖面多邊形 ===== */
  var X_EXT = 4.2;       // 模擬時岩層往兩側延伸，避免傾斜、斷層後出現空洞
  var BASE_Y = -2.6;     // 最底層的底部
  var BOX = { x0: -2, x1: 2, z0: -1, z1: 1 };

  // 保留 a*x + b*y + c >= 0 的部分（Sutherland–Hodgman 半平面裁切）
  function clipHalf(poly, a, b, c) {
    var out = [];
    var n = poly.length;
    if (!n) return out;
    for (var i = 0; i < n; i++) {
      var p = poly[i], q = poly[(i + 1) % n];
      var dp = a * p[0] + b * p[1] + c;
      var dq = a * q[0] + b * q[1] + c;
      if (dp >= 0) out.push(p);
      if ((dp >= 0) !== (dq >= 0)) {
        var t = dp / (dp - dq);
        out.push([p[0] + (q[0] - p[0]) * t, p[1] + (q[1] - p[1]) * t]);
      }
    }
    return out;
  }

  function area(poly) {
    var s = 0;
    for (var i = 0; i < poly.length; i++) {
      var p = poly[i], q = poly[(i + 1) % poly.length];
      s += p[0] * q[1] - q[0] * p[1];
    }
    return s / 2;
  }

  function cleanPoly(poly) {
    var out = [];
    for (var i = 0; i < poly.length; i++) {
      var p = poly[i], last = out[out.length - 1];
      if (!last || Math.abs(last[0] - p[0]) > 1e-5 || Math.abs(last[1] - p[1]) > 1e-5) out.push(p);
    }
    if (out.length > 1) {
      var f = out[0], l = out[out.length - 1];
      if (Math.abs(f[0] - l[0]) < 1e-5 && Math.abs(f[1] - l[1]) < 1e-5) out.pop();
    }
    return out;
  }

  // 水平帶狀岩層，上下邊密集取樣，褶皺時才會圓滑
  function band(y0, y1) {
    var n = 72, pts = [], i, x;
    for (i = 0; i <= n; i++) { x = -X_EXT + (2 * X_EXT * i) / n; pts.push([x, y0]); }
    for (i = n; i >= 0; i--) { x = -X_EXT + (2 * X_EXT * i) / n; pts.push([x, y1]); }
    return pts;
  }

  function slab(x0, x1, top, w, bottom) {
    // 斜斜的岩脈：底部中心 x0、頂部中心 x1；沿高度取樣，褶皺/傾斜才不會變形失真
    var n = 12, left = [], right = [], i, t, y, xc;
    for (i = 0; i <= n; i++) {
      t = i / n; y = bottom + (top - bottom) * t; xc = x0 + (x1 - x0) * t;
      left.push([xc - w / 2, y]); right.push([xc + w / 2, y]);
    }
    return right.concat(left.reverse());
  }

  function circle(cx, cy, r) {
    var pts = [];
    for (var i = 0; i < 14; i++) {
      var a = (i / 14) * Math.PI * 2;
      pts.push([cx + Math.cos(a) * r, cy + Math.sin(a) * r * 0.8]);
    }
    return pts;
  }

  /* ===== 地質歷史模擬 ===== */
  // 依序執行事件；t < 1 代表「事件進行到一半」，用來做動畫
  function simulate(events, upto) {
    var st = { units: [], surface: BASE_Y };
    var n = upto == null ? events.length : upto;
    for (var i = 0; i < n; i++) applyEvent(st, events[i], i, 1);
    return st;
  }

  function mapUnits(st, fn) {
    st.units.forEach(function (u) { u.poly = u.poly.map(fn); });
  }

  function clipToBox(poly, top) {
    poly = clipHalf(poly, 1, 0, -BOX.x0);
    poly = clipHalf(poly, -1, 0, BOX.x1);
    poly = clipHalf(poly, 0, 1, 0);
    poly = clipHalf(poly, 0, -1, top);
    return cleanPoly(poly);
  }

  // 垂直線 x 穿過多邊形的區段 [[y0, y1], ...]
  function vIntervals(poly, x) {
    var ys = [];
    for (var i = 0; i < poly.length; i++) {
      var p = poly[i], q = poly[(i + 1) % poly.length];
      if ((p[0] <= x && q[0] > x) || (q[0] <= x && p[0] > x)) {
        ys.push(p[1] + ((x - p[0]) / (q[0] - p[0])) * (q[1] - p[1]));
      }
    }
    ys.sort(function (a, b) { return a - b; });
    var out = [];
    for (var k = 0; k + 1 < ys.length; k += 2) out.push([ys[k], ys[k + 1]]);
    return out;
  }

  // 岩塊頂面高度（取樣），用來決定侵蝕要削到哪裡
  function surfaceProfile(units) {
    var prof = [];
    for (var x = BOX.x0 + 0.02; x <= BOX.x1; x += 0.1) {
      var top = 0;
      units.forEach(function (u) {
        vIntervals(u.poly, x).forEach(function (iv) { if (iv[1] > top) top = iv[1]; });
      });
      prof.push(Math.min(top, 3.5));
    }
    return prof;
  }
  function surfaceMin(units) { return Math.min.apply(null, surfaceProfile(units)); }
  function surfaceMax(units) { return Math.max.apply(null, surfaceProfile(units)); }

  function applyEvent(st, ev, idx, t) {
    if (t == null) t = 1;
    var units = st.units;
    if (ev.type === 'deposit') {
      var bottom = typeof st.surface === 'number' ? st.surface : BASE_Y;
      var top = bottom + (ev.top - bottom) * t;
      if (top - bottom > 0.002) {
        units.push({ poly: band(bottom, top), rock: ev.rock, ev: idx, pri: 0, kind: 'layer', rot: 0, tags: [] });
      }
      (ev.pebbles || []).forEach(function (p) {
        var c = cleanPoly(clipHalf(circle(p[0], p[1], p[2]), 0, -1, top));
        if (c.length > 2 && Math.abs(area(c)) > 1e-4) {
          units.push({ poly: c, rock: 'basalt', ev: idx, pri: 2, kind: 'pebble', rot: 0, tags: [] });
        }
      });
      st.surface = top;
    } else if (ev.type === 'intrude') {
      var full = typeof st.surface === 'number' ? Math.min(ev.top, st.surface) : ev.top;
      var dtop = -3.2 + (full + 3.2) * t;
      if (ev.halo && t > 0.35) {
        var hw = ev.w + (ev.halo - ev.w) * Math.min(1, (t - 0.35) / 0.65);
        units.push({ poly: slab(ev.x0, ev.x1, dtop, hw, -3.2), rock: 'halo', ev: idx, pri: 1, kind: 'halo', rot: 0, tags: [] });
      }
      units.push({ poly: slab(ev.x0, ev.x1, dtop, ev.w, -3.2), rock: ev.rock, ev: idx, pri: 2, kind: 'dike', z: ev.z, rot: 0, tags: [] });
    } else if (ev.type === 'tilt') {
      var a = (ev.deg * t * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
      mapUnits(st, function (p) {
        var x = p[0] - ev.cx, y = p[1] - ev.cy;
        return [ev.cx + x * ca - y * sa, ev.cy + x * sa + y * ca];
      });
      units.forEach(function (u) { u.rot += a; tag(u, '被傾斜'); });
      st.surface = null;
    } else if (ev.type === 'fold') {
      var amp = ev.amp * t;
      mapUnits(st, function (p) {
        return [p[0], p[1] + amp * Math.cos((2 * Math.PI * p[0]) / ev.wl)];
      });
      units.forEach(function (u) { tag(u, '被褶皺彎曲'); });
      st.surface = null;
    } else if (ev.type === 'fault') {
      var dx = ev.p2[0] - ev.p1[0], dy = ev.p2[1] - ev.p1[1];
      var len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
      var nx = -uy, ny = ux;
      if (nx * (2 - ev.p1[0]) + ny * (2 - ev.p1[1]) < 0) { nx = -nx; ny = -ny; }
      var c = -(nx * ev.p1[0] + ny * ev.p1[1]);
      var d = ev.d * t;
      var surf = typeof st.surface === 'number' ? st.surface : surfaceMin(units);
      var next = [];
      units.forEach(function (u) {
        var foot = cleanPoly(clipHalf(u.poly, -nx, -ny, -c));
        var hang = cleanPoly(clipHalf(u.poly, nx, ny, c));
        var both = foot.length > 2 && hang.length > 2 && Math.abs(area(foot)) > 1e-4 && Math.abs(area(hang)) > 1e-4;
        if (both) tag(u, '被斷層錯開');
        if (foot.length > 2) next.push(Object.assign({}, u, { poly: foot, tags: u.tags.slice() }));
        if (hang.length > 2) next.push(Object.assign({}, u, {
          poly: hang.map(function (p) { return [p[0] + ux * d, p[1] + uy * d]; }),
          tags: u.tags.slice()
        }));
      });
      var bw = 0.03;
      var fp = [
        [ev.p1[0] + nx * bw, ev.p1[1] + ny * bw], [ev.p2[0] + nx * bw, ev.p2[1] + ny * bw],
        [ev.p2[0] - nx * bw, ev.p2[1] - ny * bw], [ev.p1[0] - nx * bw, ev.p1[1] - ny * bw]
      ];
      // 斷層帶只留到下陷那一側的地表高度，斷崖面露出的是上升側的岩層
      fp = clipHalf(fp, 0, -1, surf + uy * ev.d);
      next.push({ poly: fp, rock: 'fault', ev: idx, pri: 4, kind: 'fault', rot: 0, tags: [] });
      st.units = next;
      st.surface = null;
    } else if (ev.type === 'erode') {
      var start = typeof st.surface === 'number' ? st.surface : surfaceMax(units);
      var y = start + (ev.y - start) * t;
      st.units = units.map(function (u) {
        var maxY = Math.max.apply(null, u.poly.map(function (p) { return p[1]; }));
        var poly = cleanPoly(clipHalf(u.poly, 0, -1, y));
        if (maxY > y + 1e-3 && poly.length > 2) tag(u, '頂部被侵蝕削平');
        u.poly = poly;
        return u;
      }).filter(function (u) { return u.poly.length > 2 && Math.abs(area(u.poly)) > 1e-4; });
      if (t >= 1) st.units.push({ poly: band(ev.y - 0.028, ev.y + 0.028), rock: 'unconf', ev: idx, pri: 3, kind: 'unconf', rot: 0, tags: [] });
      st.surface = t >= 1 ? ev.y : null;
    }
  }

  function tag(u, t) { if (u.tags.indexOf(t) < 0) u.tags.push(t); }

  // 某一點 (x, z) 往下鑽的岩芯：由下到上的 [{y0, y1, unit}]
  function columnAt(units, x, z, top) {
    var segs = [];
    units.forEach(function (u) {
      var zr = u.z || [BOX.z0, BOX.z1];
      if (z < zr[0] || z > zr[1]) return;
      vIntervals(clipToBox(u.poly, top), x).forEach(function (iv) {
        if (iv[1] - iv[0] > 1e-3) segs.push({ y0: iv[0], y1: iv[1], unit: u });
      });
    });
    var ys = [];
    segs.forEach(function (s) { ys.push(s.y0, s.y1); });
    ys.sort(function (a, b) { return a - b; });
    var out = [];
    for (var i = 0; i + 1 < ys.length; i++) {
      var a = ys[i], b = ys[i + 1];
      if (b - a < 1e-3) continue;
      var mid = (a + b) / 2, best = null;
      segs.forEach(function (s) {
        if (s.y0 <= mid && s.y1 >= mid && (!best || s.unit.pri > best.unit.pri)) best = s;
      });
      if (!best) continue;
      var last = out[out.length - 1];
      if (last && last.unit === best.unit && Math.abs(last.y1 - a) < 1e-3) last.y1 = b;
      else out.push({ y0: a, y1: b, unit: best.unit });
    }
    return out;
  }

  /* ===== 岩石材質（程式繪製的紋理） ===== */
  function rng(seed) {
    var s = seed >>> 0;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = s;
      t = Math.imul(t ^ (t >>> 15), t | 1);
      t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function shade(hex, amt) {
    var n = parseInt(hex.slice(1), 16);
    var r = Math.max(0, Math.min(255, ((n >> 16) & 255) + amt));
    var g = Math.max(0, Math.min(255, ((n >> 8) & 255) + amt));
    var b = Math.max(0, Math.min(255, (n & 255) + amt));
    return 'rgb(' + r + ',' + g + ',' + b + ')';
  }

  var texCache = {};
  function rockCanvas(type) {
    if (texCache[type]) return texCache[type];
    var S = 256;
    var cv = document.createElement('canvas');
    cv.width = cv.height = S;
    var g = cv.getContext('2d');
    var info = ROCKS[type];
    var r = rng(type.length * 977 + type.charCodeAt(0) * 31);
    var i, x, y;
    g.fillStyle = info.color;
    g.fillRect(0, 0, S, S);
    // 基本顆粒
    var grains = { sandstone: 2600, shale: 900, limestone: 900, mudstone: 1200, conglomerate: 1600, lava: 1400, basalt: 1400, granite: 0, halo: 1500, fault: 900, unconf: 500 }[type] || 800;
    for (i = 0; i < grains; i++) {
      x = r() * S; y = r() * S;
      g.fillStyle = shade(info.color, (r() - 0.5) * 60);
      g.fillRect(x, y, 1.6, 1.6);
    }
    if (type === 'shale' || type === 'mudstone' || type === 'sandstone') {
      var gap = type === 'shale' ? 7 : type === 'sandstone' ? 22 : 30;
      g.lineWidth = type === 'shale' ? 1.2 : 1;
      for (y = r() * gap; y < S; y += gap * (0.7 + r() * 0.6)) {
        g.strokeStyle = shade(info.color, -30 - r() * 20);
        g.globalAlpha = type === 'shale' ? 0.7 : 0.35;
        g.beginPath();
        g.moveTo(0, y);
        for (x = 0; x <= S; x += 16) g.lineTo(x, y + Math.sin(x / 40 + y) * 1.2);
        g.stroke();
      }
      g.globalAlpha = 1;
    }
    if (type === 'limestone') {
      g.lineWidth = 2;
      for (i = 0; i < 14; i++) {
        x = r() * S; y = r() * S;
        g.strokeStyle = shade(info.color, -55);
        g.beginPath();
        g.arc(x, y, 5 + r() * 5, Math.PI * (1 + r() * 0.2), Math.PI * 2);
        g.stroke();
        g.beginPath();
        g.moveTo(x, y); g.lineTo(x, y - 6);
        g.stroke();
      }
    }
    if (type === 'conglomerate') {
      var pc = ['#8a7a66', '#d9cdb8', '#6f6a63', '#a8876a', '#cfc2a8', '#7d6e5d'];
      for (i = 0; i < 70; i++) {
        x = r() * S; y = r() * S;
        var rr = 4 + r() * 11;
        g.fillStyle = pc[(r() * pc.length) | 0];
        g.beginPath();
        g.ellipse(x, y, rr, rr * (0.6 + r() * 0.3), r() * Math.PI, 0, Math.PI * 2);
        g.fill();
        g.strokeStyle = 'rgba(40,30,20,0.35)';
        g.lineWidth = 1;
        g.stroke();
      }
    }
    if (type === 'granite') {
      var gc = ['#f3e8e2', '#d6a99b', '#2b2a2a', '#c48f82', '#ffffff', '#3d3a38'];
      for (i = 0; i < 900; i++) {
        x = r() * S; y = r() * S;
        g.fillStyle = gc[(r() * gc.length) | 0];
        g.fillRect(x, y, 3 + r() * 5, 3 + r() * 4);
      }
    }
    if (type === 'lava' || type === 'basalt') {
      for (i = 0; i < 60; i++) {
        x = r() * S; y = r() * S;
        g.fillStyle = 'rgba(200,200,200,0.25)';
        g.fillRect(x, y, 1.5, 1.5);
      }
      if (type === 'lava') {
        for (i = 0; i < 30; i++) {
          x = r() * S; y = r() * S;
          g.fillStyle = 'rgba(10,10,12,0.8)';
          g.beginPath(); g.arc(x, y, 1.5 + r() * 3, 0, Math.PI * 2); g.fill();
        }
      }
    }
    if (type === 'gneiss') {
      for (y = 0; y < S; y += 9 + r() * 10) {
        g.fillStyle = r() < 0.5 ? 'rgba(235,228,215,0.55)' : 'rgba(40,36,32,0.5)';
        g.beginPath();
        g.moveTo(0, y);
        for (x = 0; x <= S; x += 16) g.lineTo(x, y + Math.sin(x / 30 + y) * 4);
        for (x = S; x >= 0; x -= 16) g.lineTo(x, y + 4 + Math.sin(x / 30 + y) * 4);
        g.fill();
      }
    }
    if (type === 'halo') {
      for (i = 0; i < 260; i++) {
        x = r() * S; y = r() * S;
        g.fillStyle = r() < 0.5 ? 'rgba(255,255,255,0.55)' : 'rgba(40,50,80,0.35)';
        g.fillRect(x, y, 2 + r() * 2, 1.5);
      }
    }
    if (type === 'fault') {
      for (i = 0; i < 40; i++) {
        g.strokeStyle = 'rgba(30,10,5,0.5)';
        g.beginPath(); x = r() * S; g.moveTo(x, 0); g.lineTo(x + (r() - 0.5) * 30, S); g.stroke();
      }
    }
    texCache[type] = cv;
    return cv;
  }

  /* ===== 造地層工坊：動作與任務 ===== */
  var WS_BASE = { type: 'deposit', rock: 'gneiss', top: 0.4, title: '基盤：片麻岩', icon: '🪨', base: true };
  var DIKE_POS = { L: [-1.5, -1.0], C: [-0.3, 0.2], R: [0.9, 1.3] };
  var POS_NAME = { L: '左', C: '中', R: '右' };
  var ROCK_ICON = { sandstone: '🟫', shale: '⬛', limestone: '🐚', mudstone: '🟤', conglomerate: '🪨', lava: '🌋', basalt: '🔥', granite: '🔥' };
  var MAX_STEPS = 12;

  var MISSIONS = [
    {
      id: 1, title: '岩脈切過誰？',
      brief: '複製左上角的目標岩塊：三層沉積岩，中間有一條岩脈切過下面兩層。想一想岩脈要在什麼時候侵入？',
      actions: [{ kind: 'deposit', rock: 'sandstone' }, { kind: 'deposit', rock: 'shale' }, { kind: 'dike', rock: 'basalt', pos: 'C' }, { kind: 'deposit', rock: 'limestone' }]
    },
    {
      id: 2, title: '斜的與平的',
      brief: '目標岩塊下面的岩層是斜的，上面卻是平的。要讓岩層變斜、再蓋上平的新岩層，中間少了哪一步？',
      actions: [{ kind: 'deposit', rock: 'sandstone' }, { kind: 'deposit', rock: 'limestone' }, { kind: 'deposit', rock: 'shale' }, { kind: 'tilt' }, { kind: 'erode' }, { kind: 'deposit', rock: 'conglomerate' }]
    },
    {
      id: 3, title: '拱起來又被削平',
      brief: '拱形的岩層、被削平的頂部，還有一條直達地表的花崗岩岩脈。照順序把它做出來！',
      actions: [{ kind: 'deposit', rock: 'shale' }, { kind: 'deposit', rock: 'sandstone' }, { kind: 'deposit', rock: 'limestone' }, { kind: 'fold' }, { kind: 'erode' }, { kind: 'deposit', rock: 'mudstone' }, { kind: 'dike', rock: 'granite', pos: 'R' }]
    },
    {
      id: 4, title: '斷層的祕密',
      brief: '岩脈被斷層切斷了，可是最上面的礫岩沒有被錯開。斷層、侵蝕、岩脈的先後，要想清楚！',
      actions: [{ kind: 'deposit', rock: 'limestone' }, { kind: 'deposit', rock: 'shale' }, { kind: 'dike', rock: 'basalt', pos: 'C' }, { kind: 'deposit', rock: 'sandstone' }, { kind: 'fault' }, { kind: 'erode' }, { kind: 'deposit', rock: 'conglomerate' }]
    }
  ];

  function actionKey(a) { return [a.kind, a.rock || '', a.pos || ''].join(':'); }

  // 依照目前的岩塊狀態，把「動作」變成實際的地質事件
  function buildAction(a, st) {
    if (a.kind === 'deposit') {
      if (typeof st.surface !== 'number') {
        return { error: '地表現在不平（被傾斜、褶皺或斷層過），要先「侵蝕」削平，才能沉積新的岩層。' };
      }
      var thick = a.rock === 'lava' ? 0.4 : 0.6;
      var top = st.surface + thick;
      if (top > 3.41) return { error: '岩塊已經太高了，先「侵蝕」削掉一些吧！' };
      return { ev: {
        type: 'deposit', rock: a.rock, top: top, icon: ROCK_ICON[a.rock],
        title: a.rock === 'lava' ? '火山熔岩流覆蓋' : '沉積：' + ROCKS[a.rock].name
      } };
    }
    if (a.kind === 'dike') {
      var dt = typeof st.surface === 'number' ? st.surface : surfaceMin(st.units) - 0.05;
      return { ev: {
        type: 'intrude', rock: a.rock, x0: DIKE_POS[a.pos][0], x1: DIKE_POS[a.pos][1], top: dt, w: 0.26, halo: 0.6,
        icon: '🔥', title: ROCKS[a.rock].name + '岩脈侵入（' + POS_NAME[a.pos] + '）'
      } };
    }
    if (a.kind === 'tilt') {
      return { ev: { type: 'tilt', deg: 15, cx: 0, cy: typeof st.surface === 'number' ? Math.max(0.6, st.surface / 2) : 1.2, icon: '↗️', title: '地殼變動，岩層傾斜' } };
    }
    if (a.kind === 'fold') return { ev: { type: 'fold', amp: 0.4, wl: 4.4, icon: '〰️', title: '板塊擠壓，岩層褶皺' } };
    if (a.kind === 'fault') return { ev: { type: 'fault', p1: [-0.6, 4.0], p2: [0.8, -1.0], d: 0.5, icon: '⚡', title: '正斷層錯動（地震）' } };
    if (a.kind === 'erode') {
      var y = typeof st.surface === 'number' ? st.surface - 0.3 : surfaceMin(st.units) - 0.05;
      if (y < 0.5) return { error: '已經削到太低了，再削下去基盤都不見了！' };
      return { ev: { type: 'erode', y: Math.round(y * 1000) / 1000, icon: '🌬️', title: '抬升後被侵蝕削平' } };
    }
    return { error: '不認得這個動作' };
  }

  function buildMission(m) {
    var events = [WS_BASE];
    var st = simulate(events);
    m.actions.forEach(function (a) {
      var r = buildAction(a, st);
      events.push(r.ev);
      applyEvent(st, r.ev, events.length - 1, 1);
    });
    return { events: events, units: st.units, keys: m.actions.map(actionKey) };
  }

  /* ===== Three.js 場景 ===== */
  var stage = root.querySelector('.strata-stage');
  var canvasWrap = root.querySelector('.strata-canvas');
  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
  } catch (e) {
    renderer = null;
  }
  if (!renderer || !renderer.getContext()) {
    root.querySelector('.strata-nogl').hidden = false;
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  renderer.localClippingEnabled = true;
  canvasWrap.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-label', '可以旋轉的 3D 地層岩塊');
  renderer.domElement.setAttribute('role', 'img');

  function addLights(sc) {
    sc.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 1.35));
    var sun = new THREE.DirectionalLight(0xffffff, 1.6);
    sun.position.set(4, 8, 6);
    sc.add(sun);
    var fill = new THREE.DirectionalLight(0xdfe8ff, 0.6);
    fill.position.set(-6, 3, -5);
    sc.add(fill);
  }
  function addPlinth(sc) {
    var plinth = new THREE.Mesh(
      new THREE.BoxGeometry(4.7, 0.14, 2.7),
      new THREE.MeshStandardMaterial({ color: 0x4a4f57, roughness: 0.8 })
    );
    plinth.position.y = -0.075;
    sc.add(plinth);
  }

  var scene = new THREE.Scene();
  var camera = new THREE.PerspectiveCamera(36, 1, 0.1, 100);
  var TARGET = new THREE.Vector3(0, 1.35, 0);
  var HOME = new THREE.Vector3(5.2, 3.9, 7.4);
  camera.position.copy(HOME);

  var controls = new OrbitControls(camera, renderer.domElement);
  controls.target.copy(TARGET);
  controls.enableDamping = true;
  controls.dampingFactor = 0.09;
  controls.enablePan = false;
  controls.minDistance = 4.2;
  controls.maxDistance = 19;
  controls.update();

  addLights(scene);
  addPlinth(scene);

  // 目標岩塊（工坊的子母畫面）
  var targetScene = new THREE.Scene();
  addLights(targetScene);
  addPlinth(targetScene);
  var targetGroup = new THREE.Group();
  targetScene.add(targetGroup);
  var showTarget = false;
  var pipFrame = root.querySelector('.pip-frame');

  function textSprite(text, color) {
    var cv = document.createElement('canvas');
    cv.width = 128; cv.height = 64;
    var g = cv.getContext('2d');
    g.fillStyle = color;
    g.beginPath();
    if (g.roundRect) g.roundRect(4, 6, 120, 52, 26); else g.rect(4, 6, 120, 52);
    g.fill();
    g.fillStyle = '#fff';
    g.font = 'bold 34px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    g.fillText(text, 64, 33);
    var tex = new THREE.CanvasTexture(cv);
    tex.colorSpace = THREE.SRGBColorSpace;
    var sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, depthTest: true }));
    sp.scale.set(0.6, 0.3, 1);
    return sp;
  }
  var frontTag = textSprite('正面', '#c0392b');
  frontTag.position.set(0, -0.32, 1.55);
  scene.add(frontTag);
  var backTag = textSprite('背面', '#2c6e9b');
  backTag.position.set(0, -0.32, -1.55);
  scene.add(backTag);

  var blockGroup = new THREE.Group();
  scene.add(blockGroup);
  var fxGroup = new THREE.Group();
  scene.add(fxGroup);
  var coreGroup = new THREE.Group();
  scene.add(coreGroup);
  var pickables = [];

  var texObjs = {};
  function texFor(rock, rot) {
    var key = rock + ':' + rot.toFixed(3);
    if (texObjs[key]) return texObjs[key];
    var t = new THREE.CanvasTexture(rockCanvas(rock));
    t.colorSpace = THREE.SRGBColorSpace;
    t.wrapS = t.wrapT = THREE.RepeatWrapping;
    t.repeat.set(0.62, 0.62);
    t.rotation = rot;
    t.anisotropy = Math.min(4, renderer.capabilities.getMaxAnisotropy());
    texObjs[key] = t;
    return t;
  }

  /* ===== 切片刀：剪裁平面（保留 z ≤ 切片位置） ===== */
  var slicePlane = new THREE.Plane(new THREE.Vector3(0, 0, -1), 1.01);
  var sliceOn = false;
  var sliceZ = 1.01;

  function disposeGroup(group) {
    while (group.children.length) {
      var o = group.children.pop();
      o.traverse(function (c) {
        if (c.geometry) c.geometry.dispose();
        if (c.material) c.material.dispose();
      });
    }
  }

  function rockMaterial(u, clip) {
    return new THREE.MeshStandardMaterial({
      map: texFor(u.rock, u.rot || 0),
      roughness: u.rock === 'halo' ? 0.55 : 0.88,
      metalness: 0,
      polygonOffset: u.pri > 0,
      polygonOffsetFactor: -1.2 * u.pri,
      polygonOffsetUnits: -4 * u.pri,
      clippingPlanes: clip ? [slicePlane] : null
    });
  }

  // 把模擬結果做成 3D 網格。opts: top, edges, pick, clip, glowEv, glow
  function buildInto(group, units, opts) {
    disposeGroup(group);
    if (opts.pick) pickables = [];
    var made = [];
    units.forEach(function (u) {
      var poly = clipToBox(u.poly, opts.top);
      if (poly.length < 3 || Math.abs(area(poly)) < 2e-4) return;
      if (area(poly) < 0) poly = poly.slice().reverse();
      var shape = new THREE.Shape(poly.map(function (p) { return new THREE.Vector2(p[0], p[1]); }));
      var z = u.z || [BOX.z0, BOX.z1];
      var geo = new THREE.ExtrudeGeometry(shape, { depth: z[1] - z[0], bevelEnabled: false, curveSegments: 1 });
      geo.translate(0, 0, z[0]);
      var mat = rockMaterial(u, opts.clip);
      if (opts.glowEv === u.ev && opts.glow > 0) {
        if (u.kind === 'dike' || u.kind === 'layer') mat.emissive.setRGB(1.0 * opts.glow, 0.32 * opts.glow, 0.04 * opts.glow);
        if (u.kind === 'fault') mat.emissive.setRGB(0.9 * opts.glow, 0.1 * opts.glow, 0);
      }
      var mesh = new THREE.Mesh(geo, mat);
      mesh.userData.unit = u;
      mesh.renderOrder = u.pri;
      if (opts.edges) {
        mesh.add(new THREE.LineSegments(
          new THREE.EdgesGeometry(geo, 28),
          new THREE.LineBasicMaterial({ color: 0x1b1410, transparent: true, opacity: u.pri ? 0.45 : 0.32, clippingPlanes: opts.clip ? [slicePlane] : null })
        ));
      }
      group.add(mesh);
      made.push(mesh);
      if (opts.pick) pickables.push(mesh);
      // 切片時的剖面：同一個多邊形放在切片位置
      if (opts.pick && sliceOn) {
        var cap = new THREE.Mesh(new THREE.ShapeGeometry(shape), rockMaterial(u, false));
        cap.position.z = sliceZ;
        cap.visible = sliceZ >= z[0] && sliceZ <= z[1];
        cap.renderOrder = u.pri;
        cap.userData = { unit: u, cap: true, zr: z };
        group.add(cap);
        pickables.push(cap);
      }
    });
    dirty = true;
    return made;
  }

  /* ===== 繪製迴圈（只在需要時重畫） ===== */
  var dirty = true;
  var tweens = [];
  var shake = 0;
  controls.addEventListener('change', function () { dirty = true; });

  function resize() {
    var w = canvasWrap.clientWidth, h = canvasWrap.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    dirty = true;
  }
  if (window.ResizeObserver) new ResizeObserver(resize).observe(canvasWrap);
  window.addEventListener('resize', resize);
  resize();

  var lastNow = 0;
  renderer.setAnimationLoop(function (now) {
    var dt = Math.min(0.05, (now - (lastNow || now)) / 1000);
    lastNow = now;
    if (tweens.length) {
      var list = tweens.slice();
      tweens = tweens.filter(function (t) { return !t.done; });
      list.forEach(function (t) {
        if (t.done) return;
        var k = Math.min(1, (now - t.start) / t.dur);
        if (k < 0) k = 0;
        if (k >= 1) t.done = true;
        t.step(k, dt);
      });
      tweens = tweens.filter(function (t) { return !t.done; });
      dirty = true;
    }
    controls.update();
    if (dirty || shake > 0) {
      var off = null;
      if (shake > 0) {
        off = new THREE.Vector3((Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake, (Math.random() - 0.5) * shake);
        camera.position.add(off);
      }
      renderer.setScissorTest(false);
      renderer.setViewport(0, 0, canvasWrap.clientWidth, canvasWrap.clientHeight);
      renderer.render(scene, camera);
      if (showTarget) renderTarget();
      if (off) camera.position.sub(off);
      dirty = false;
    }
  });

  function renderTarget() {
    var w = canvasWrap.clientWidth, h = canvasWrap.clientHeight;
    var size = Math.round(Math.min(w * 0.36, h * 0.42, 220));
    var x = 10, y = h - 10 - size;
    pipFrame.style.width = size + 'px';
    pipFrame.style.height = size + 'px';
    renderer.setScissorTest(true);
    renderer.setScissor(x, y, size, size);
    renderer.setViewport(x, y, size, size);
    var keep = camera.aspect;
    camera.aspect = 1;
    camera.updateProjectionMatrix();
    renderer.setClearColor(0xfdf8ef, 0.9);
    renderer.clear();
    renderer.render(targetScene, camera);
    renderer.setClearColor(0x000000, 0);
    camera.aspect = keep;
    camera.updateProjectionMatrix();
    renderer.setScissorTest(false);
  }

  function ease(k) { return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }

  function tween(dur, step) {
    var t = { start: performance.now(), dur: dur, step: step, done: false };
    tweens.push(t);
    dirty = true;
    return t;
  }

  var VIEWS = {
    home: HOME,
    front: new THREE.Vector3(0, 1.5, 8.6),
    back: new THREE.Vector3(0, 1.5, -8.6),
    top: new THREE.Vector3(0, 9.6, 0.6),
    side: new THREE.Vector3(8.6, 1.6, 0.4)
  };

  function flyTo(name) {
    var to = VIEWS[name].clone();
    if (name !== 'top') {
      // 直式手機畫面比較窄，拉遠一點才放得下整塊岩塊
      var fit = Math.max(1, Math.min(1.9, 1.32 / (camera.aspect || 1)));
      to.sub(TARGET).multiplyScalar(fit).add(TARGET);
    }
    var from = camera.position.clone();
    tween(750, function (k) {
      camera.position.lerpVectors(from, to, ease(k));
      camera.lookAt(TARGET);
    });
  }

  /* ===== 音效（WebAudio 即時合成） ===== */
  var STORE_KEY = 'strata-3d-v1';
  var saved = { stars: {} };
  try { saved = JSON.parse(localStorage.getItem(STORE_KEY)) || saved; } catch (e) { /* 無法讀取就從頭開始 */ }
  if (!saved.stars) saved.stars = {};
  if (!saved.ws) saved.ws = {};
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(saved)); } catch (e) { /* 忽略 */ }
  }

  var audio = null, noiseBuf = null;
  var muted = !!saved.muted;
  function ac() {
    if (muted) return null;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      if (audio.state === 'suspended') audio.resume();
      return audio;
    } catch (e) { return null; }
  }
  function beep(freqs, dur, type) {
    var a = ac();
    if (!a) return;
    var t = a.currentTime;
    freqs.forEach(function (f, i) {
      var o = a.createOscillator(), gn = a.createGain();
      o.type = type || 'sine';
      o.frequency.value = f;
      gn.gain.setValueAtTime(0.0001, t + i * dur);
      gn.gain.exponentialRampToValueAtTime(0.18, t + i * dur + 0.02);
      gn.gain.exponentialRampToValueAtTime(0.0001, t + (i + 1) * dur);
      o.connect(gn); gn.connect(a.destination);
      o.start(t + i * dur); o.stop(t + (i + 1) * dur + 0.02);
    });
  }
  function noise(dur, ftype, freq, gain, attack) {
    var a = ac();
    if (!a) return;
    if (!noiseBuf) {
      noiseBuf = a.createBuffer(1, a.sampleRate * 2, a.sampleRate);
      var d = noiseBuf.getChannelData(0);
      for (var i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;
    }
    var src = a.createBufferSource();
    src.buffer = noiseBuf;
    src.loop = true;
    var f = a.createBiquadFilter();
    f.type = ftype;
    f.frequency.value = freq;
    var g = a.createGain();
    var t = a.currentTime;
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + (attack || 0.15));
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    src.connect(f); f.connect(g); g.connect(a.destination);
    src.start(t); src.stop(t + dur + 0.05);
  }
  function tone(f0, f1, dur, type, gain) {
    var a = ac();
    if (!a) return;
    var o = a.createOscillator(), g = a.createGain(), t = a.currentTime;
    o.type = type;
    o.frequency.setValueAtTime(f0, t);
    o.frequency.exponentialRampToValueAtTime(f1, t + dur);
    g.gain.setValueAtTime(0.0001, t);
    g.gain.exponentialRampToValueAtTime(gain, t + 0.1);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    o.connect(g); g.connect(a.destination);
    o.start(t); o.stop(t + dur + 0.05);
  }
  function eventSound(ev, dur) {
    var s = dur / 1000;
    if (ev.type === 'deposit' && ev.rock === 'lava') { noise(s, 'lowpass', 320, 0.2); tone(90, 50, s, 'sawtooth', 0.05); }
    else if (ev.type === 'deposit') noise(s, 'bandpass', 1100, 0.09, 0.3);
    else if (ev.type === 'intrude') { tone(50, 120, s, 'sawtooth', 0.06); noise(s, 'lowpass', 220, 0.16); }
    else if (ev.type === 'tilt') noise(s, 'lowpass', 160, 0.22, 0.3);
    else if (ev.type === 'fold') { tone(48, 32, s, 'triangle', 0.2); noise(s, 'lowpass', 260, 0.12, 0.4); }
    else if (ev.type === 'fault') {
      noise(0.18, 'highpass', 1800, 0.35, 0.005);
      noise(1.5, 'lowpass', 110, 0.55, 0.02);
      tone(60, 30, 1.2, 'sine', 0.25);
      if (navigator.vibrate && !muted) navigator.vibrate([90, 40, 160]);
    } else if (ev.type === 'erode') { noise(s, 'bandpass', 3800, 0.07, 0.3); noise(s, 'lowpass', 500, 0.05, 0.3); }
  }

  /* ===== 地質事件動畫：沉積落下、岩漿發光上升、斷層震動、雨水侵蝕 ===== */
  var DUR = { deposit: 1500, intrude: 1500, tilt: 1500, fold: 1800, fault: 1000, erode: 1800 };
  var busy = false;

  function particles(count, color, size) {
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 3), 3));
    var pts = new THREE.Points(geo, new THREE.PointsMaterial({ color: color, size: size, transparent: true, opacity: 0.9, depthWrite: false }));
    fxGroup.add(pts);
    return pts;
  }

  function rainLines(count) {
    var geo = new THREE.BufferGeometry();
    geo.setAttribute('position', new THREE.BufferAttribute(new Float32Array(count * 6), 3));
    var lines = new THREE.LineSegments(geo, new THREE.LineBasicMaterial({ color: 0x5a8fd6, transparent: true, opacity: 0.75 }));
    fxGroup.add(lines);
    return lines;
  }

  function arrow(from, dir, color) {
    var a = new THREE.ArrowHelper(dir.clone().normalize(), from, 0.9, color, 0.35, 0.25);
    fxGroup.add(a);
    return a;
  }

  // 為某個事件做特效，回傳 update(t)
  function makeEffect(ev, st0) {
    if (ev.type === 'deposit') {
      var bottom = typeof st0.surface === 'number' ? st0.surface : 0;
      var lava = ev.rock === 'lava';
      var n = lava ? 160 : 320;
      var pts = particles(n, lava ? 0xff5a1f : new THREE.Color(ROCKS[ev.rock].color).offsetHSL(0, 0, -0.08), lava ? 0.11 : 0.06);
      var pos = pts.geometry.attributes.position.array;
      var speed = [];
      for (var i = 0; i < n; i++) {
        pos[i * 3] = BOX.x0 + Math.random() * 4;
        pos[i * 3 + 1] = 3.6 + Math.random() * 3;
        pos[i * 3 + 2] = BOX.z0 + Math.random() * 2;
        speed.push(2.5 + Math.random() * 2.5);
      }
      return function (t, dt) {
        var floor = bottom + (ev.top - bottom) * t;
        for (var j = 0; j < n; j++) {
          pos[j * 3 + 1] -= speed[j] * dt;
          if (pos[j * 3 + 1] < floor) {
            pos[j * 3 + 1] = t < 0.85 ? 3.6 + Math.random() * 1.5 : -50;
          }
        }
        pts.geometry.attributes.position.needsUpdate = true;
        pts.material.opacity = t < 0.85 ? 0.9 : (1 - t) * 6;
      };
    }
    if (ev.type === 'erode') {
      var m = 140;
      var rain = rainLines(m);
      var rp = rain.geometry.attributes.position.array;
      var seed = [];
      for (var r = 0; r < m; r++) seed.push([BOX.x0 - 0.3 + Math.random() * 4.6, Math.random() * 4, BOX.z0 - 0.3 + Math.random() * 2.6]);
      return function (t, dt) {
        for (var q = 0; q < m; q++) {
          var s = seed[q];
          s[1] -= 7 * dt;
          if (s[1] < -0.2) s[1] = 4 + Math.random();
          rp[q * 6] = s[0]; rp[q * 6 + 1] = s[1] + 0.6; rp[q * 6 + 2] = s[2];
          rp[q * 6 + 3] = s[0] - 0.05; rp[q * 6 + 4] = s[1] + 0.25; rp[q * 6 + 5] = s[2];
        }
        rain.geometry.attributes.position.needsUpdate = true;
        rain.material.opacity = t < 0.85 ? 0.75 : (1 - t) * 5;
      };
    }
    if (ev.type === 'fold') {
      var l = arrow(new THREE.Vector3(-3.6, 1.1, 0), new THREE.Vector3(1, 0, 0), 0xe67e22);
      var rr = arrow(new THREE.Vector3(3.6, 1.1, 0), new THREE.Vector3(-1, 0, 0), 0xe67e22);
      return function (t) {
        var push = Math.sin(t * Math.PI * 3) * 0.15 + t * 0.5;
        l.position.x = -3.6 + push;
        rr.position.x = 3.6 - push;
      };
    }
    if (ev.type === 'tilt') {
      var up = arrow(new THREE.Vector3(2.7, 0.4, 0), new THREE.Vector3(0, 1, 0), 0xe67e22);
      var dn = arrow(new THREE.Vector3(-2.7, 2.4, 0), new THREE.Vector3(0, -1, 0), 0xe67e22);
      return function (t) {
        up.position.y = 0.4 + t * 0.5;
        dn.position.y = 2.4 - t * 0.5;
      };
    }
    if (ev.type === 'fault') {
      return function (t) { shake = t < 1 ? 0.16 * (1 - t) : 0; };
    }
    return function () {};
  }

  // 播放 events[k] 的動畫：每一格都重新模擬「進行到 t 的地質歷史」
  function playEvent(events, k, top, done) {
    var ev = events[k];
    var dur = DUR[ev.type] || 1200;
    var st0 = simulate(events, k);
    var fx = makeEffect(ev, st0);
    eventSound(ev, dur);
    clearCores();
    tween(dur, function (t, dt) {
      var st = simulate(events, k);
      applyEvent(st, ev, k, ease(t));
      var glow = ev.type === 'intrude' || (ev.type === 'deposit' && ev.rock === 'lava') ? 1 : ev.type === 'fault' ? 1 - t * 0.5 : 0;
      buildInto(blockGroup, st.units, { top: top, edges: t >= 1, pick: true, clip: true, glowEv: k, glow: glow });
      fx(t, dt || 0.016);
      if (t >= 1) {
        shake = 0;
        disposeGroup(fxGroup);
        if (glow > 0) {
          // 岩漿慢慢冷卻：發光漸漸消失
          var meshes = pickables.filter(function (m) { return m.userData.unit.ev === k; });
          tween(900, function (c) {
            var g = glow * (1 - c);
            meshes.forEach(function (m) {
              var u = m.userData.unit;
              if (u.kind === 'fault') m.material.emissive.setRGB(0.9 * g, 0.1 * g, 0);
              else if (u.kind === 'dike' || u.kind === 'layer') m.material.emissive.setRGB(g, 0.32 * g, 0.04 * g);
            });
            if (c >= 1 && done) done();
          });
        } else if (done) {
          done();
        }
      }
    });
  }

  /* ===== 目前顯示的岩塊（解謎關卡或工坊） ===== */
  var model = { events: [], units: [], top: 3.05, link: function () { return ''; } };

  function setModel(events, top, link) {
    model.events = events;
    model.top = top;
    model.link = link;
    model.units = simulate(events).units;
    clearCores();
    refreshModel();
  }

  function refreshModel() {
    buildInto(blockGroup, model.units, { top: model.top, edges: true, pick: true, clip: true });
    coreGroup.children.forEach(function (c) {
      if (c.userData.hole) blockGroup.add(c.userData.hole);
      c.children.forEach(function (s) { if (s.userData.unit) pickables.push(s); });
    });
    refreshSelection();
  }

  /* ===== 共用元素 ===== */
  var el = {
    levels: root.querySelector('.strata-levels'),
    missions: root.querySelector('.ws-missions'),
    title: root.querySelector('.strata-title'),
    law: root.querySelector('.strata-law'),
    brief: root.querySelector('.strata-brief'),
    info: root.querySelector('.strata-info'),
    infoName: root.querySelector('.info-name'),
    infoText: root.querySelector('.info-text'),
    infoTags: root.querySelector('.info-tags'),
    caption: root.querySelector('.strata-caption'),
    tip: root.querySelector('.strata-tip'),
    toast: root.querySelector('.strata-toast'),
    pool: root.querySelector('.card-pool'),
    timeline: root.querySelector('.timeline'),
    check: root.querySelector('#strata-check'),
    hint: root.querySelector('#strata-hint'),
    clear: root.querySelector('#strata-clear'),
    feedback: root.querySelector('.strata-feedback'),
    result: root.querySelector('.strata-result'),
    resultStars: root.querySelector('.result-stars'),
    resultTitle: root.querySelector('.result-title'),
    resultExplain: root.querySelector('.result-explain'),
    resultList: root.querySelector('.result-list'),
    replay: root.querySelector('#strata-replay'),
    next: root.querySelector('#strata-next'),
    again: root.querySelector('#strata-again'),
    resultClose: root.querySelector('#strata-result-close'),
    found: root.querySelector('.strata-found'),
    sound: root.querySelector('#strata-sound'),
    history: root.querySelector('.ws-history'),
    wsFeedback: root.querySelector('.ws-feedback'),
    slice: root.querySelector('#strata-slice'),
    sliceRow: root.querySelector('.slice-row')
  };

  var toastTimer = null;
  function toast(msg, ms) {
    el.toast.textContent = msg;
    el.toast.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { el.toast.hidden = true; }, ms || 3200);
  }

  function renderSound() {
    el.sound.textContent = muted ? '🔇' : '🔊';
    el.sound.setAttribute('aria-label', muted ? '開啟聲音' : '關閉聲音');
  }
  el.sound.addEventListener('click', function () {
    muted = !muted; saved.muted = muted; save(); renderSound();
  });
  renderSound();

  /* ===== 模式切換 ===== */
  var mode = 'puzzle';
  root.querySelectorAll('[data-mode]').forEach(function (b) {
    b.addEventListener('click', function () { setMode(b.dataset.mode); });
  });

  function setMode(m) {
    if (busy) return;
    stopReplay();
    mode = m;
    root.dataset.mode = m;
    root.querySelectorAll('[data-mode]').forEach(function (b) {
      b.setAttribute('aria-selected', b.dataset.mode === m ? 'true' : 'false');
    });
    select(null);
    if (m === 'puzzle') {
      showTarget = false;
      pipFrame.hidden = true;
      startLevel(cur ? cur.index : firstLevel());
    } else {
      startMission(ws ? ws.missionIndex : firstMission());
    }
  }

  /* ===== 解謎關卡 ===== */
  var cur = null;

  function unlocked(i) { return i === 0 || !!saved.stars[LEVELS[i - 1].id]; }

  function renderLevels() {
    el.levels.innerHTML = '';
    LEVELS.forEach(function (lv, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'level-chip' + (cur && cur.level === lv ? ' is-current' : '');
      var st = saved.stars[lv.id] || 0;
      var open = unlocked(i);
      b.disabled = !open;
      b.innerHTML = '<span class="chip-num">' + (open ? lv.id : '🔒') + '</span>' +
        '<span class="chip-name">' + lv.title + '</span>' +
        '<span class="chip-stars" aria-hidden="true">' + (st ? '⭐'.repeat(st) : '・・・') + '</span>';
      b.setAttribute('aria-label', '第 ' + lv.id + ' 關 ' + lv.title + (open ? '' : '（尚未解鎖）') + (st ? '，' + st + ' 顆星' : ''));
      b.addEventListener('click', function () { if (!busy) startLevel(i); });
      el.levels.appendChild(b);
    });
  }

  function shuffle(a) {
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }

  function startLevel(i) {
    stopReplay();
    var lv = LEVELS[i];
    var idx = lv.events.map(function (_, k) { return k; });
    // 打亂後再發字母，字母順序不會洩漏答案
    var order = shuffle(idx.slice());
    if (order.every(function (v, k) { return v === k; }) && order.length > 1) { var t = order[0]; order[0] = order[1]; order[1] = t; }
    var letters = {};
    order.forEach(function (evIdx, k) { letters[evIdx] = String.fromCharCode(65 + k); });
    cur = {
      index: i, level: lv, letters: letters, pool: order.slice(),
      slots: new Array(lv.events.length).fill(null),
      attempts: 0, hints: 0, solved: false, found: {}
    };
    el.title.textContent = '第 ' + lv.id + ' 關｜' + lv.title;
    el.law.textContent = lv.law;
    el.brief.textContent = lv.brief;
    el.feedback.textContent = '';
    el.feedback.className = 'strata-feedback';
    el.result.hidden = true;
    select(null);
    setModel(lv.events, 3.05, function (u) {
      var ev = lv.events[u.ev];
      return u.kind === 'pebble' ? '礫岩所屬的卡片 ' + letters[u.ev] : '相關事件卡 ' + letters[u.ev] + '：' + ev.title;
    });
    renderLevels();
    renderCards();
    renderFound();
    flyTo('home');
  }

  function cardButton(evIdx, where, slotIndex) {
    var ev = cur.level.events[evIdx];
    var b = document.createElement('button');
    b.type = 'button';
    b.className = 'event-card';
    b.dataset.ev = evIdx;
    b.innerHTML = '<span class="card-letter">' + cur.letters[evIdx] + '</span>' +
      '<span class="card-icon" aria-hidden="true">' + ev.icon + '</span>' +
      '<span class="card-title">' + ev.title + '</span>';
    if (where === 'pool') {
      b.setAttribute('aria-label', '事件卡 ' + cur.letters[evIdx] + '：' + ev.title + '，放到時間軸');
      b.addEventListener('click', function () {
        if (cur.solved) return;
        var k = cur.slots.indexOf(null);
        if (k < 0) return;
        cur.slots[k] = evIdx;
        cur.pool.splice(cur.pool.indexOf(evIdx), 1);
        beep([520], 0.06, 'triangle');
        renderCards();
      });
    } else {
      b.setAttribute('aria-label', '第 ' + (slotIndex + 1) + ' 格：' + ev.title + '，點一下拿回卡片區');
      b.addEventListener('click', function () {
        if (cur.solved) return;
        cur.slots[slotIndex] = null;
        cur.pool.push(evIdx);
        beep([380], 0.06, 'triangle');
        renderCards();
      });
    }
    return b;
  }

  function renderCards() {
    el.pool.innerHTML = '';
    cur.pool.forEach(function (evIdx) { el.pool.appendChild(cardButton(evIdx, 'pool')); });
    if (!cur.pool.length) {
      var p = document.createElement('p');
      p.className = 'pool-empty';
      p.textContent = cur.solved ? '破案！' : '卡片都放好了，按「檢查順序」！';
      el.pool.appendChild(p);
    }
    el.timeline.innerHTML = '';
    var n = cur.slots.length;
    cur.slots.forEach(function (evIdx, k) {
      var li = document.createElement('li');
      li.className = 'slot';
      var lab = document.createElement('span');
      lab.className = 'slot-num';
      lab.textContent = k === 0 ? '1 最早' : k === n - 1 ? n + ' 最晚' : String(k + 1);
      li.appendChild(lab);
      if (evIdx == null) {
        var em = document.createElement('span');
        em.className = 'slot-empty';
        em.textContent = '？';
        li.appendChild(em);
      } else {
        li.appendChild(cardButton(evIdx, 'slot', k));
      }
      el.timeline.appendChild(li);
    });
    el.check.disabled = cur.solved || cur.slots.indexOf(null) >= 0;
    el.clear.disabled = cur.solved || cur.slots.every(function (s) { return s == null; });
    el.hint.disabled = cur.solved;
    highlightCards();
  }

  function highlightCards(evIdxs) {
    var set = evIdxs || (selected ? [selected.userData.unit.ev] : []);
    root.querySelectorAll('.event-card').forEach(function (c) {
      c.classList.toggle('is-linked', set.indexOf(+c.dataset.ev) >= 0);
    });
    root.querySelectorAll('.ws-history li').forEach(function (li) {
      li.classList.toggle('is-linked', set.indexOf(+li.dataset.ev) >= 0);
    });
  }

  el.clear.addEventListener('click', function () {
    cur.slots.forEach(function (s) { if (s != null) cur.pool.push(s); });
    cur.slots = cur.slots.map(function () { return null; });
    el.feedback.textContent = '';
    renderCards();
  });

  el.check.addEventListener('click', function () {
    if (cur.solved) return;
    var right = 0;
    cur.slots.forEach(function (evIdx, k) { if (evIdx === k) right++; });
    var n = cur.slots.length;
    if (right === n) {
      cur.solved = true;
      var stars = cur.attempts === 0 && cur.hints === 0 ? 3 : (cur.attempts + cur.hints <= 2 ? 2 : 1);
      var id = cur.level.id;
      saved.stars[id] = Math.max(saved.stars[id] || 0, stars);
      save();
      beep([523, 659, 784, 1047], 0.12);
      el.feedback.textContent = '';
      renderCards();
      renderLevels();
      showResult(stars);
    } else {
      cur.attempts++;
      beep([300, 220], 0.14, 'sawtooth');
      el.feedback.className = 'strata-feedback is-wrong';
      void el.feedback.offsetWidth;
      el.feedback.classList.add('shake');
      el.feedback.textContent = '還不對！' + n + ' 張卡片中，有 ' + right + ' 張放在正確的位置。' +
        (cur.attempts >= 2 && cur.hints < cur.level.hints.length ? '試試看「💡 提示」？' : '再回到岩塊找找證據，也可以用鑽井或切片刀。');
    }
  });

  el.hint.addEventListener('click', function () {
    if (cur.solved) return;
    var hs = cur.level.hints;
    var h = hs[Math.min(cur.hints, hs.length - 1)];
    if (cur.hints < hs.length) cur.hints++;
    el.feedback.className = 'strata-feedback is-hint';
    el.feedback.textContent = '💡 提示 ' + Math.min(cur.hints, hs.length) + '/' + hs.length + '：' + h.text;
    if (h.view) flyTo(h.view);
    if (h.show) flashUnits(h.show);
  });

  function flashUnits(evIdxs) {
    var meshes = pickables.filter(function (m) { return evIdxs.indexOf(m.userData.unit.ev) >= 0; });
    highlightCards(evIdxs);
    tween(2400, function (k) {
      var v = Math.sin(k * Math.PI * 6) * 0.5 + 0.5;
      var on = k < 1 ? v * 0.45 : 0;
      meshes.forEach(function (m) { m.material.emissive.setRGB(on, on * 0.75, 0); });
      if (k >= 1) { highlightCards(); refreshSelection(); }
    });
  }

  function renderFound() {
    if (mode !== 'puzzle' || !cur) return;
    var kinds = {};
    model.units.forEach(function (u) { kinds[u.kind + ':' + u.ev] = true; });
    var total = Object.keys(kinds).length;
    var got = Object.keys(cur.found).filter(function (k) { return kinds[k]; }).length;
    el.found.textContent = '🔍 已調查 ' + got + '/' + total;
  }

  function showResult(stars) {
    var lv = cur.level;
    el.resultStars.textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
    el.resultStars.setAttribute('aria-label', stars + ' 顆星');
    el.resultTitle.textContent = '破案！第 ' + lv.id + ' 關「' + lv.title + '」';
    el.resultExplain.textContent = lv.explain;
    el.resultList.innerHTML = '';
    lv.events.forEach(function (ev) {
      var li = document.createElement('li');
      li.innerHTML = '<strong>' + ev.icon + ' ' + ev.title + '</strong><span>' + ev.why + '</span>';
      el.resultList.appendChild(li);
    });
    var last = cur.index === LEVELS.length - 1;
    el.next.hidden = last;
    el.result.querySelector('.result-final').hidden = !last;
    el.result.hidden = false;
    el.result.scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  }

  /* ===== 時光機重播（解謎與工坊共用） ===== */
  var replayToken = 0;
  function stopReplay() {
    replayToken++;
    controls.autoRotate = false;
    el.caption.hidden = true;
    stage.classList.remove('is-replaying');
    busy = false;
  }

  function replayEvents(events, from, onEnd) {
    stopReplay();
    select(null);
    var token = replayToken;
    busy = true;
    stage.classList.add('is-replaying');
    controls.autoRotate = true;
    controls.autoRotateSpeed = 0.9;
    stage.scrollIntoView({ behavior: 'smooth', block: 'center' });
    flyTo('home');
    var k = from;
    function next() {
      if (token !== replayToken) return;
      if (k >= events.length) {
        setTimeout(function () {
          if (token !== replayToken) return;
          stopReplay();
          refreshModel();
          if (onEnd) onEnd();
        }, 1200);
        return;
      }
      var ev = events[k];
      el.caption.hidden = false;
      el.caption.innerHTML = '<span class="cap-step">' + (k + 1) + ' / ' + events.length + '</span> ' + ev.icon + ' ' + ev.title;
      var top = k === events.length - 1 ? model.top : 3.5;
      playEvent(events, k, top, function () {
        k++;
        setTimeout(next, 450);
      });
    }
    if (from > 0) buildInto(blockGroup, simulate(events, from).units, { top: 3.5, edges: true, pick: true, clip: true });
    else buildInto(blockGroup, [], { top: 3.5, pick: true });
    setTimeout(next, 500);
  }

  el.replay.addEventListener('click', function () { replayEvents(cur.level.events, 0); });
  el.next.addEventListener('click', function () {
    if (cur.index < LEVELS.length - 1) {
      startLevel(cur.index + 1);
      root.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
  el.again.addEventListener('click', function () { startLevel(cur.index); });
  el.resultClose.addEventListener('click', function () { el.result.hidden = true; });

  /* ===== 造地層工坊 ===== */
  var ws = null;
  var dikePos = 'C';

  function firstMission() {
    for (var i = 0; i < MISSIONS.length; i++) if (!saved.ws[MISSIONS[i].id]) return i;
    return MISSIONS.length; // 自由創作
  }

  function renderMissions() {
    el.missions.innerHTML = '';
    MISSIONS.concat([{ id: 0, title: '自由創作', free: true }]).forEach(function (m, i) {
      var b = document.createElement('button');
      b.type = 'button';
      b.className = 'level-chip' + (ws && ws.missionIndex === i ? ' is-current' : '');
      var done = saved.ws[m.id];
      b.innerHTML = '<span class="chip-num">' + (m.free ? '🎨' : m.id) + '</span>' +
        '<span class="chip-name">' + m.title + '</span>' +
        '<span class="chip-stars" aria-hidden="true">' + (m.free ? '想做什麼都可以' : done ? '✅ 完成' : '複製任務') + '</span>';
      b.addEventListener('click', function () { if (!busy) startMission(i); });
      el.missions.appendChild(b);
    });
  }

  function startMission(i) {
    stopReplay();
    var m = MISSIONS[i];
    ws = { missionIndex: i, actions: [], events: [WS_BASE], target: m ? buildMission(m) : null, done: false };
    el.title.textContent = m ? '造地層工坊｜任務 ' + m.id + '：' + m.title : '造地層工坊｜自由創作';
    el.law.textContent = m ? '複製任務' : '自由創作';
    el.brief.textContent = m ? m.brief : '自己當大地！用下面的按鈕沉積岩層、讓岩漿侵入、擠壓、斷層、侵蝕，再按「重播我的歷史」看看你創造的地層故事。';
    el.wsFeedback.textContent = '';
    el.wsFeedback.className = 'ws-feedback';
    showTarget = !!ws.target;
    pipFrame.hidden = !showTarget;
    if (ws.target) buildInto(targetGroup, ws.target.units, { top: 3.45, edges: true, pick: false, clip: false });
    wsModel();
    renderMissions();
    renderHistory();
    flyTo('home');
  }

  function wsModel() {
    setModel(ws.events.slice(), 3.45, function (u) {
      return u.ev === 0 ? '一開始就有的基盤' : '第 ' + u.ev + ' 步：' + ws.events[u.ev].title;
    });
  }

  function renderHistory() {
    el.history.innerHTML = '';
    ws.events.forEach(function (ev, i) {
      var li = document.createElement('li');
      li.dataset.ev = i;
      li.innerHTML = '<span class="hist-num">' + (i === 0 ? '基盤' : i) + '</span> ' + ev.icon + ' ' + ev.title;
      el.history.appendChild(li);
    });
    root.querySelector('#ws-undo').disabled = ws.actions.length === 0;
    root.querySelector('#ws-reset').disabled = ws.actions.length === 0;
    root.querySelector('#ws-replay').disabled = ws.actions.length === 0;
    root.querySelector('#ws-compare').hidden = !ws.target;
    var stepsLeft = root.querySelector('.ws-steps');
    stepsLeft.textContent = '已用 ' + ws.actions.length + ' / ' + MAX_STEPS + ' 步' + (ws.target ? '（目標共 ' + ws.target.keys.length + ' 步）' : '');
  }

  function doAction(a) {
    if (busy) return;
    if (ws.done) { toast('任務完成了！可以按「重播我的歷史」，或選下一個任務。'); return; }
    if (ws.actions.length >= MAX_STEPS) { toast('最多 ' + MAX_STEPS + ' 步，先「復原」幾步吧！'); return; }
    var st = simulate(ws.events);
    var r = buildAction(a, st);
    if (r.error) {
      toast('⚠️ ' + r.error, 4200);
      beep([260, 200], 0.12, 'square');
      return;
    }
    ws.actions.push(a);
    ws.events.push(r.ev);
    select(null);
    busy = true;
    stage.classList.add('is-animating');
    renderHistory();
    el.caption.hidden = false;
    el.caption.innerHTML = '<span class="cap-step">第 ' + ws.actions.length + ' 步</span> ' + r.ev.icon + ' ' + r.ev.title;
    playEvent(ws.events, ws.events.length - 1, 3.45, function () {
      busy = false;
      stage.classList.remove('is-animating');
      el.caption.hidden = true;
      model.events = ws.events.slice();
      model.units = simulate(ws.events).units;
      refreshModel();
      checkMission(false);
    });
  }

  function checkMission(explicit) {
    if (!ws.target) return;
    var mine = ws.actions.map(actionKey);
    var goal = ws.target.keys;
    var same = 0;
    while (same < mine.length && same < goal.length && mine[same] === goal[same]) same++;
    if (same === goal.length && mine.length === goal.length) {
      ws.done = true;
      var m = MISSIONS[ws.missionIndex];
      saved.ws[m.id] = true;
      save();
      beep([523, 659, 784, 1047], 0.12);
      el.wsFeedback.className = 'ws-feedback is-done';
      el.wsFeedback.textContent = '🎉 完全一樣！你用正確的順序重現了這段地質歷史。' + (ws.missionIndex < MISSIONS.length - 1 ? '挑戰下一個任務吧！' : '四個任務全破！試試「自由創作」。');
      renderMissions();
      return;
    }
    if (!explicit) { el.wsFeedback.textContent = ''; return; }
    el.wsFeedback.className = 'ws-feedback is-hint';
    if (same === mine.length) {
      el.wsFeedback.textContent = '🔍 到目前為止都對！目標還有 ' + (goal.length - mine.length) + ' 步。';
    } else {
      el.wsFeedback.textContent = '🔍 你的前 ' + same + ' 步和目標一樣，第 ' + (same + 1) + ' 步開始不一樣了。轉一轉目標岩塊，比較看看！';
    }
  }

  root.querySelectorAll('[data-act]').forEach(function (b) {
    b.addEventListener('click', function () {
      var kind = b.dataset.act;
      var a = { kind: kind };
      if (b.dataset.rock) a.rock = b.dataset.rock;
      if (kind === 'dike') a.pos = dikePos;
      doAction(a);
    });
  });
  root.querySelectorAll('[data-pos]').forEach(function (b) {
    b.addEventListener('click', function () {
      dikePos = b.dataset.pos;
      root.querySelectorAll('[data-pos]').forEach(function (x) { x.setAttribute('aria-pressed', x === b ? 'true' : 'false'); });
    });
  });
  root.querySelector('#ws-undo').addEventListener('click', function () {
    if (busy || !ws.actions.length) return;
    ws.actions.pop();
    ws.events.pop();
    ws.done = false;
    el.wsFeedback.textContent = '';
    wsModel();
    renderHistory();
  });
  root.querySelector('#ws-reset').addEventListener('click', function () { if (!busy) startMission(ws.missionIndex); });
  root.querySelector('#ws-compare').addEventListener('click', function () { checkMission(true); });
  root.querySelector('#ws-replay').addEventListener('click', function () {
    if (busy) return;
    replayEvents(ws.events.slice(), 1);
  });

  /* ===== 點擊岩塊：調查或鑽井 ===== */
  var raycaster = new THREE.Raycaster();
  var pointer = new THREE.Vector2();
  var downAt = null;
  var selected = null;
  var tool = 'inspect';

  renderer.domElement.addEventListener('pointerdown', function (e) {
    downAt = { x: e.clientX, y: e.clientY, t: performance.now() };
    el.tip.hidden = true;
  });
  renderer.domElement.addEventListener('pointerup', function (e) {
    if (!downAt) return;
    var moved = Math.hypot(e.clientX - downAt.x, e.clientY - downAt.y);
    var quick = performance.now() - downAt.t < 450;
    downAt = null;
    if (moved > 7 || !quick) return;
    pick(e.clientX, e.clientY);
  });

  function hitTest(cx, cy) {
    var rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((cx - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((cy - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    var hits = raycaster.intersectObjects(pickables, false).filter(function (h) {
      if (!h.object.visible) return false;
      // 切片後，被切掉的那一半看不見，也不能點
      if (sliceOn && !h.object.userData.cap && !h.object.userData.core && h.point.z > sliceZ + 1e-3) return false;
      return true;
    });
    if (!hits.length) return null;
    // 同一位置重疊時（岩脈貼在岩層上），優先選「疊在上面」的構造
    var d0 = hits[0].distance, best = hits[0];
    hits.forEach(function (h) {
      if (h.distance - d0 < 0.02 && h.object.userData.unit.pri > best.object.userData.unit.pri) best = h;
    });
    return best;
  }

  function pick(cx, cy) {
    if (busy) return;
    var hit = hitTest(cx, cy);
    if (tool === 'drill') {
      if (!hit || hit.object.userData.cap || hit.object.userData.core || !hit.face || hit.face.normal.y < 0.5) {
        toast('🔩 鑽井要從岩塊的「頂面」往下鑽，點岩塊最上面的那一面。');
        return;
      }
      drillAt(hit.point.x, hit.point.z);
      return;
    }
    select(hit ? hit.object : null);
  }

  function refreshSelection() {
    pickables.forEach(function (m) {
      var on = selected && m.userData.unit.ev === selected.userData.unit.ev && m.userData.unit.kind === selected.userData.unit.kind;
      m.material.emissive.setRGB(on ? 0.32 : 0, on ? 0.2 : 0, 0);
    });
    dirty = true;
  }

  function select(mesh) {
    selected = mesh;
    refreshSelection();
    highlightCards();
    if (!mesh) { el.info.hidden = true; return; }
    var u = mesh.userData.unit;
    var info = ROCKS[u.rock];
    var name, text;
    if (u.kind === 'pebble') {
      name = '礫岩裡的黑色礫石';
      text = '放大一看，這顆礫石是玄武岩！它是從更早就存在的玄武岩被侵蝕下來、再被包進礫岩的。';
    } else if (u.kind === 'dike') {
      name = info.name + '岩脈（' + info.kind + '）';
      text = info.desc + ' 看看它切過哪些岩層、又被誰蓋住。';
    } else if (u.kind === 'halo') {
      name = info.name + '（' + info.kind + '）';
      text = info.desc + ' 這是岩漿侵入時順便留下的痕跡。';
    } else if (u.kind === 'fault' || u.kind === 'unconf') {
      name = info.name;
      text = info.desc;
    } else {
      name = info.name + '（' + info.kind + '）';
      text = info.desc;
    }
    if (mesh.userData.core) name = '岩芯：' + name;
    if (mode === 'puzzle' && cur) {
      var key = u.kind + ':' + u.ev;
      if (!cur.found[key]) { cur.found[key] = true; renderFound(); beep([880], 0.05); }
    }
    showInfo(name, text, [model.link(u)].concat(u.tags || []));
  }

  function showInfo(name, text, tags) {
    el.infoName.textContent = name;
    el.infoText.textContent = text;
    el.infoTags.innerHTML = '';
    tags.forEach(function (t, i) {
      if (!t) return;
      var s = document.createElement('span');
      s.className = 'info-tag' + (i === 0 ? ' info-link' : '');
      s.textContent = i === 0 ? '🃏 ' + t : t;
      el.infoTags.appendChild(s);
    });
    el.info.hidden = false;
  }
  root.querySelector('.info-close').addEventListener('click', function () { select(null); });

  /* ===== 鑽井：鑽頭往下鑽、拉出 3D 岩芯 ===== */
  var coreCount = 0;
  function clearCores() {
    disposeGroup(coreGroup);
    coreCount = 0;
  }

  function drillAt(x, z) {
    var segs = columnAt(model.units, x, z, model.top);
    if (!segs.length) return;
    busy = true;
    var topY = segs[segs.length - 1].y1;
    var bit = new THREE.Group();
    var shaft = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.4, 12), new THREE.MeshStandardMaterial({ color: 0x9aa3ad, metalness: 0.7, roughness: 0.3 }));
    shaft.position.y = 0.9;
    var tip = new THREE.Mesh(new THREE.ConeGeometry(0.1, 0.25, 12), new THREE.MeshStandardMaterial({ color: 0xe0a526, metalness: 0.6, roughness: 0.35 }));
    tip.rotation.x = Math.PI;
    tip.position.y = 0.06;
    bit.add(shaft, tip);
    bit.position.set(x, topY + 1.6, z);
    fxGroup.add(bit);
    noise(1.3, 'bandpass', 700, 0.12, 0.05);
    tone(180, 140, 1.3, 'square', 0.025);
    tween(1100, function (t) {
      bit.position.y = topY + 1.6 - (1.6 + 0.12) * ease(Math.min(1, t * 1.3));
      bit.rotation.y += 0.5;
      shake = t > 0.6 && t < 1 ? 0.02 : 0;
      if (t >= 1) {
        shake = 0;
        fxGroup.remove(bit);
        bit.traverse(function (c) { if (c.geometry) c.geometry.dispose(); if (c.material) c.material.dispose(); });
        extractCore(x, z, segs, topY);
      }
    });
  }

  function extractCore(x, z, segs, topY) {
    if (coreCount >= 3) {
      var old = coreGroup.children[0];
      coreGroup.remove(old);
      old.traverse(function (c) { if (c.geometry) c.geometry.dispose(); if (c.material) c.material.dispose(); });
      coreGroup.children.forEach(function (c, i) { c.position.x = 2.75 + i * 0.32; });
      coreCount--;
    }
    var core = new THREE.Group();
    segs.forEach(function (s) {
      var h = s.y1 - s.y0;
      var m = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, h, 20), rockMaterial({ rock: s.unit.rock, rot: 0, pri: 0 }, false));
      m.position.y = (s.y0 + s.y1) / 2;
      m.userData = { unit: s.unit, core: true };
      core.add(m);
    });
    // 鑽孔
    var hole = new THREE.Mesh(new THREE.CircleGeometry(0.1, 20), new THREE.MeshBasicMaterial({ color: 0x111111, polygonOffset: true, polygonOffsetFactor: -8, polygonOffsetUnits: -20 }));
    hole.rotation.x = -Math.PI / 2;
    hole.position.set(x, topY + 0.002, z);
    core.userData.hole = hole;
    blockGroup.add(hole);
    core.position.set(x, 0, z);
    coreGroup.add(core);
    coreCount++;
    var slot = new THREE.Vector3(2.75 + (coreCount - 1) * 0.32, 0, 0.9);
    beep([300, 450, 600], 0.08, 'triangle');
    tween(1700, function (t) {
      if (t < 0.5) {
        core.position.y = (topY + 0.15) * ease(t * 2);
      } else {
        var k = ease((t - 0.5) * 2);
        core.position.x = x + (slot.x - x) * k;
        core.position.z = z + (slot.z - z) * k;
        core.position.y = (topY + 0.15) * (1 - k);
        core.scale.setScalar(1 - 0.35 * k);
      }
      if (t >= 1) {
        busy = false;
        core.children.forEach(function (m) { pickables.push(m); });
        var list = segs.slice().reverse().map(function (s) {
          var u = s.unit;
          if (u.kind === 'unconf') return '〰 侵蝕面';
          var nm = u.kind === 'dike' ? ROCKS[u.rock].name + '岩脈' : u.kind === 'pebble' ? '玄武岩礫石' : ROCKS[u.rock].name;
          return nm + ' ' + Math.max(1, Math.round((s.y1 - s.y0) * 10)) + ' m';
        });
        showInfo('🔩 岩芯取出來了！（由上到下）', list.join(' → '), ['點旁邊的岩芯可以調查每一段']);
      }
    });
  }

  /* ===== 工具列：調查、鑽井、切片、體感、全螢幕 ===== */
  var toolBtns = root.querySelectorAll('[data-tool]');
  function setTool(t) {
    tool = t;
    toolBtns.forEach(function (b) { b.setAttribute('aria-pressed', b.dataset.tool === t ? 'true' : 'false'); });
    stage.classList.toggle('is-drill', t === 'drill');
    if (t === 'drill') toast('🔩 點岩塊的頂面，往下鑽一根岩芯（最多同時 3 根）');
  }
  toolBtns.forEach(function (b) { b.addEventListener('click', function () { setTool(b.dataset.tool); }); });

  var sliceBtn = root.querySelector('#tool-slice');
  sliceBtn.addEventListener('click', function () {
    sliceOn = !sliceOn;
    sliceBtn.setAttribute('aria-pressed', sliceOn ? 'true' : 'false');
    el.sliceRow.hidden = !sliceOn;
    if (sliceOn) {
      el.slice.value = 35;
      updateSlice();
      flyTo('home');
      toast('🔪 拖動拉桿，把岩塊從正面往背面切開，看看裡面藏了什麼');
    } else {
      sliceZ = 1.01;
      slicePlane.constant = sliceZ;
    }
    refreshModel();
  });
  function updateSlice() {
    sliceZ = 1 - (2 * el.slice.value) / 100;
    if (sliceZ > 0.999) sliceZ = 1.01;
    slicePlane.constant = sliceZ;
    blockGroup.children.forEach(function (c) {
      if (c.userData.cap) {
        c.position.z = sliceZ;
        c.visible = sliceZ >= c.userData.zr[0] && sliceZ <= c.userData.zr[1];
      }
    });
    dirty = true;
  }
  el.slice.addEventListener('input', updateSlice);

  // 體感：傾斜手機，岩塊跟著轉
  var tiltBtn = root.querySelector('#tool-tilt');
  var tiltOn = false, tiltBase = null, gotOrientation = false;
  var sph = new THREE.Spherical();
  function onOrient(e) {
    if (e.beta == null || e.gamma == null) return;
    gotOrientation = true;
    if (!tiltBase) {
      sph.setFromVector3(camera.position.clone().sub(TARGET));
      tiltBase = { beta: e.beta, gamma: e.gamma, theta: sph.theta, phi: sph.phi, r: sph.radius };
      return;
    }
    var th = tiltBase.theta - ((e.gamma - tiltBase.gamma) * Math.PI / 180) * 1.8;
    var ph = tiltBase.phi - ((e.beta - tiltBase.beta) * Math.PI / 180) * 1.3;
    ph = Math.max(0.12, Math.min(1.55, ph));
    sph.set(tiltBase.r, ph, th);
    camera.position.setFromSpherical(sph).add(TARGET);
    camera.lookAt(TARGET);
    dirty = true;
  }
  function setTilt(on) {
    tiltOn = on;
    tiltBase = null;
    tiltBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    controls.enableRotate = !on;
    if (on) {
      gotOrientation = false;
      window.addEventListener('deviceorientation', onOrient);
      toast('📱 拿著手機慢慢左右、前後傾斜，岩塊會跟著轉！再按一次關閉');
      setTimeout(function () {
        if (tiltOn && !gotOrientation) {
          setTilt(false);
          toast('這台裝置沒有偵測到陀螺儀，請用手指拖曳旋轉。');
        }
      }, 2000);
    } else {
      window.removeEventListener('deviceorientation', onOrient);
    }
  }
  tiltBtn.addEventListener('click', function () {
    if (tiltOn) { setTilt(false); return; }
    var DOE = window.DeviceOrientationEvent;
    if (DOE && typeof DOE.requestPermission === 'function') {
      DOE.requestPermission().then(function (state) {
        if (state === 'granted') setTilt(true);
        else toast('沒有取得動作感測權限，請用手指拖曳旋轉。');
      }).catch(function () { toast('沒有取得動作感測權限，請用手指拖曳旋轉。'); });
    } else if (DOE) {
      setTilt(true);
    } else {
      toast('這台裝置不支援體感，請用手指拖曳旋轉。');
    }
  });
  if (!(window.matchMedia && window.matchMedia('(pointer: coarse)').matches)) tiltBtn.hidden = true;

  // 全螢幕：支援的瀏覽器用真正的全螢幕，iPhone 用鋪滿畫面的方式
  var fullBtn = root.querySelector('#tool-full');
  function setFull(on) {
    stage.classList.toggle('is-full', on);
    document.documentElement.classList.toggle('strata-noscroll', on);
    fullBtn.setAttribute('aria-pressed', on ? 'true' : 'false');
    fullBtn.setAttribute('aria-label', on ? '離開全螢幕' : '全螢幕');
    fullBtn.textContent = on ? '✕' : '⛶';
    setTimeout(resize, 60);
  }
  fullBtn.addEventListener('click', function () {
    var on = !stage.classList.contains('is-full');
    if (on) {
      setFull(true);
      if (stage.requestFullscreen) stage.requestFullscreen().catch(function () { /* 保留鋪滿畫面 */ });
    } else {
      if (document.fullscreenElement && document.exitFullscreen) document.exitFullscreen();
      setFull(false);
    }
  });
  document.addEventListener('fullscreenchange', function () {
    if (!document.fullscreenElement && stage.classList.contains('is-full')) setFull(false);
  });
  document.addEventListener('keydown', function (e) {
    if (e.key === 'Escape' && stage.classList.contains('is-full')) setFull(false);
  });

  /* ===== 視角按鈕 ===== */
  root.querySelectorAll('[data-view]').forEach(function (b) {
    b.addEventListener('click', function () {
      if (tiltOn) setTilt(false);
      flyTo(b.dataset.view);
      el.tip.hidden = true;
    });
  });

  /* ===== 開始 ===== */
  function firstLevel() {
    for (var k = 0; k < LEVELS.length; k++) { if (unlocked(k) && !saved.stars[LEVELS[k].id]) return k; }
    return 0;
  }
  var start = firstLevel();
  var hashLv = /^#lv([1-6])$/.exec(location.hash);
  if (hashLv && unlocked(+hashLv[1] - 1)) start = +hashLv[1] - 1;
  root.dataset.mode = 'puzzle';
  startLevel(start);
  if (location.hash === '#workshop') setMode('workshop');

  document.getElementById('strata-reset').addEventListener('click', function () {
    if (!window.confirm('要清除所有關卡的星星和工坊任務紀錄，從頭開始嗎？')) return;
    saved.stars = {};
    saved.ws = {};
    save();
    if (mode === 'puzzle') startLevel(0); else startMission(0);
  });

  // 給測試與老師除錯用
  window.StrataGame = {
    levels: LEVELS,
    missions: MISSIONS,
    state: function () { return cur; },
    ws: function () { return ws; },
    busy: function () { return busy; },
    start: startLevel,
    mode: setMode,
    mission: startMission,
    act: doAction,
    drill: function (x, z) { drillAt(x, z); },
    solveOrder: function () { return cur.level.events.map(function (_, i) { return cur.letters[i]; }); }
  };
})();
