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
  function simulate(level, upto) {
    var st = { units: [], surface: BASE_Y };
    var evs = level.events;
    var n = upto == null ? evs.length : upto;
    for (var i = 0; i < n; i++) applyEvent(st, evs[i], i);
    return st;
  }

  function mapUnits(st, fn) {
    st.units.forEach(function (u) { u.poly = u.poly.map(fn); });
  }

  function applyEvent(st, ev, idx) {
    var units = st.units;
    if (ev.type === 'deposit') {
      var bottom = typeof st.surface === 'number' ? st.surface : BASE_Y;
      units.push({ poly: band(bottom, ev.top), rock: ev.rock, ev: idx, pri: 0, kind: 'layer', rot: 0, tags: [] });
      (ev.pebbles || []).forEach(function (p) {
        units.push({ poly: circle(p[0], p[1], p[2]), rock: 'basalt', ev: idx, pri: 2, kind: 'pebble', rot: 0, tags: [] });
      });
      st.surface = ev.top;
    } else if (ev.type === 'intrude') {
      var top = typeof st.surface === 'number' ? Math.min(ev.top, st.surface) : ev.top;
      if (ev.halo) {
        units.push({ poly: slab(ev.x0, ev.x1, top, ev.halo, -3.2), rock: 'halo', ev: idx, pri: 1, kind: 'halo', rot: 0, tags: [] });
      }
      units.push({ poly: slab(ev.x0, ev.x1, top, ev.w, -3.2), rock: ev.rock, ev: idx, pri: 2, kind: 'dike', z: ev.z, rot: 0, tags: [] });
    } else if (ev.type === 'tilt') {
      var a = (ev.deg * Math.PI) / 180, ca = Math.cos(a), sa = Math.sin(a);
      mapUnits(st, function (p) {
        var x = p[0] - ev.cx, y = p[1] - ev.cy;
        return [ev.cx + x * ca - y * sa, ev.cy + x * sa + y * ca];
      });
      units.forEach(function (u) { u.rot += a; tag(u, '被傾斜'); });
      st.surface = null;
    } else if (ev.type === 'fold') {
      mapUnits(st, function (p) {
        return [p[0], p[1] + ev.amp * Math.cos((2 * Math.PI * p[0]) / ev.wl)];
      });
      units.forEach(function (u) { tag(u, '被褶皺彎曲'); });
      st.surface = null;
    } else if (ev.type === 'fault') {
      var dx = ev.p2[0] - ev.p1[0], dy = ev.p2[1] - ev.p1[1];
      var len = Math.hypot(dx, dy), ux = dx / len, uy = dy / len;
      // 法向量（指向上盤一側）
      var nx = -uy, ny = ux;
      var test = nx * (2 - ev.p1[0]) + ny * (2 - ev.p1[1]);
      if (test < 0) { nx = -nx; ny = -ny; }
      var c = -(nx * ev.p1[0] + ny * ev.p1[1]);
      var next = [];
      units.forEach(function (u) {
        var foot = cleanPoly(clipHalf(u.poly, -nx, -ny, -c));
        var hang = cleanPoly(clipHalf(u.poly, nx, ny, c));
        var both = foot.length > 2 && hang.length > 2 && Math.abs(area(foot)) > 1e-4 && Math.abs(area(hang)) > 1e-4;
        if (both) tag(u, '被斷層錯開');
        if (foot.length > 2) next.push(Object.assign({}, u, { poly: foot, tags: u.tags.slice() }));
        if (hang.length > 2) next.push(Object.assign({}, u, {
          poly: hang.map(function (p) { return [p[0] + ux * ev.d, p[1] + uy * ev.d]; }),
          tags: u.tags.slice()
        }));
      });
      // 斷層帶：沿斷面的細長帶，只留在原本的地表以下
      var hw = 0.03;
      var fp = [
        [ev.p1[0] + nx * hw, ev.p1[1] + ny * hw], [ev.p2[0] + nx * hw, ev.p2[1] + ny * hw],
        [ev.p2[0] - nx * hw, ev.p2[1] - ny * hw], [ev.p1[0] - nx * hw, ev.p1[1] - ny * hw]
      ];
      // 斷層帶只留到下陷那一側的地表高度，斷崖面露出的是上升側的岩層
      if (typeof st.surface === 'number') fp = clipHalf(fp, 0, -1, st.surface + uy * ev.d);
      next.push({ poly: fp, rock: 'fault', ev: idx, pri: 4, kind: 'fault', rot: 0, tags: [] });
      st.units = next;
      st.surface = null;
    } else if (ev.type === 'erode') {
      st.units = units.map(function (u) {
        var maxY = Math.max.apply(null, u.poly.map(function (p) { return p[1]; }));
        var poly = cleanPoly(clipHalf(u.poly, 0, -1, ev.y));
        if (maxY > ev.y + 1e-3 && poly.length > 2) tag(u, '頂部被侵蝕削平');
        u.poly = poly;
        return u;
      }).filter(function (u) { return u.poly.length > 2 && Math.abs(area(u.poly)) > 1e-4; });
      st.units.push({ poly: band(ev.y - 0.028, ev.y + 0.028), rock: 'unconf', ev: idx, pri: 3, kind: 'unconf', rot: 0, tags: [] });
      st.surface = ev.y;
    }
  }

  function tag(u, t) { if (u.tags.indexOf(t) < 0) u.tags.push(t); }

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

  /* ===== Three.js 場景 ===== */
  var stage = root.querySelector('.strata-stage');
  var canvasWrap = root.querySelector('.strata-canvas');
  var renderer;
  try {
    renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true, preserveDrawingBuffer: false });
  } catch (e) {
    renderer = null;
  }
  if (!renderer || !renderer.getContext()) {
    root.querySelector('.strata-nogl').hidden = false;
    return;
  }
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;
  canvasWrap.appendChild(renderer.domElement);
  renderer.domElement.setAttribute('aria-label', '可以旋轉的 3D 地層岩塊');
  renderer.domElement.setAttribute('role', 'img');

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

  scene.add(new THREE.HemisphereLight(0xffffff, 0x8a7a66, 1.35));
  var sun = new THREE.DirectionalLight(0xffffff, 1.6);
  sun.position.set(4, 8, 6);
  scene.add(sun);
  var fill = new THREE.DirectionalLight(0xdfe8ff, 0.6);
  fill.position.set(-6, 3, -5);
  scene.add(fill);

  // 底座與方向標示
  var plinth = new THREE.Mesh(
    new THREE.BoxGeometry(4.7, 0.14, 2.7),
    new THREE.MeshStandardMaterial({ color: 0x4a4f57, roughness: 0.8 })
  );
  plinth.position.y = -0.075;
  scene.add(plinth);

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

  function clearBlock() {
    while (blockGroup.children.length) {
      var o = blockGroup.children.pop();
      o.traverse(function (c) {
        if (c.geometry) c.geometry.dispose();
        if (c.material) c.material.dispose();
      });
    }
    pickables = [];
  }

  function buildBlock(units, topClip, fadeEv) {
    clearBlock();
    var made = [];
    units.forEach(function (u, ui) {
      var poly = u.poly;
      poly = clipHalf(poly, 1, 0, -BOX.x0);
      poly = clipHalf(poly, -1, 0, BOX.x1);
      poly = clipHalf(poly, 0, 1, 0);
      poly = clipHalf(poly, 0, -1, topClip);
      poly = cleanPoly(poly);
      if (poly.length < 3 || Math.abs(area(poly)) < 2e-4) return;
      if (area(poly) < 0) poly = poly.slice().reverse();
      var shape = new THREE.Shape(poly.map(function (p) { return new THREE.Vector2(p[0], p[1]); }));
      var z = u.z || [BOX.z0, BOX.z1];
      var geo = new THREE.ExtrudeGeometry(shape, { depth: z[1] - z[0], bevelEnabled: false, curveSegments: 1 });
      geo.translate(0, 0, z[0]);
      var mat = new THREE.MeshStandardMaterial({
        map: texFor(u.rock, u.rot || 0),
        roughness: u.rock === 'halo' ? 0.55 : 0.88,
        metalness: 0,
        polygonOffset: u.pri > 0,
        polygonOffsetFactor: -1.2 * u.pri,
        polygonOffsetUnits: -4 * u.pri
      });
      var mesh = new THREE.Mesh(geo, mat);
      mesh.userData.unit = u;
      mesh.userData.index = ui;
      mesh.renderOrder = u.pri;
      var edges = new THREE.LineSegments(
        new THREE.EdgesGeometry(geo, 28),
        new THREE.LineBasicMaterial({ color: 0x1b1410, transparent: true, opacity: u.pri ? 0.45 : 0.32 })
      );
      mesh.add(edges);
      blockGroup.add(mesh);
      pickables.push(mesh);
      if (fadeEv != null && u.ev === fadeEv) made.push(mesh);
    });
    return made;
  }

  /* ===== 繪製迴圈（只在需要時重畫） ===== */
  var dirty = true;
  var tweens = [];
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

  renderer.setAnimationLoop(function (now) {
    if (tweens.length) {
      tweens = tweens.filter(function (t) {
        var k = Math.min(1, (now - t.start) / t.dur);
        t.step(k < 0 ? 0 : k);
        return k < 1;
      });
      dirty = true;
    }
    controls.update();
    if (dirty) {
      renderer.render(scene, camera);
      dirty = false;
    }
  });

  function ease(k) { return k < 0.5 ? 2 * k * k : 1 - Math.pow(-2 * k + 2, 2) / 2; }

  function tween(dur, step) {
    tweens.push({ start: performance.now(), dur: dur, step: step });
    dirty = true;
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
      var aspect = camera.aspect || 1;
      var fit = Math.max(1, Math.min(1.9, 1.32 / aspect));
      to.sub(TARGET).multiplyScalar(fit).add(TARGET);
    }
    var from = camera.position.clone();
    tween(750, function (k) {
      camera.position.lerpVectors(from, to, ease(k));
      camera.lookAt(TARGET);
    });
  }

  /* ===== 遊戲狀態 ===== */
  var STORE_KEY = 'strata-3d-v1';
  var saved = { stars: {} };
  try { saved = JSON.parse(localStorage.getItem(STORE_KEY)) || saved; } catch (e) { /* 無法讀取就從頭開始 */ }
  if (!saved.stars) saved.stars = {};
  function save() {
    try { localStorage.setItem(STORE_KEY, JSON.stringify(saved)); } catch (e) { /* 忽略 */ }
  }

  var el = {
    levels: root.querySelector('.strata-levels'),
    title: root.querySelector('.strata-title'),
    law: root.querySelector('.strata-law'),
    brief: root.querySelector('.strata-brief'),
    info: root.querySelector('.strata-info'),
    infoName: root.querySelector('.info-name'),
    infoText: root.querySelector('.info-text'),
    infoTags: root.querySelector('.info-tags'),
    caption: root.querySelector('.strata-caption'),
    tip: root.querySelector('.strata-tip'),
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
    sound: root.querySelector('#strata-sound')
  };

  var cur = null; // { level, letters, order(pool), slots, attempts, hints, solved, found }

  /* ===== 音效 ===== */
  var audio = null;
  var muted = !!saved.muted;
  function beep(freqs, dur, type) {
    if (muted) return;
    try {
      audio = audio || new (window.AudioContext || window.webkitAudioContext)();
      var t = audio.currentTime;
      freqs.forEach(function (f, i) {
        var o = audio.createOscillator(), gn = audio.createGain();
        o.type = type || 'sine';
        o.frequency.value = f;
        gn.gain.setValueAtTime(0.0001, t + i * dur);
        gn.gain.exponentialRampToValueAtTime(0.18, t + i * dur + 0.02);
        gn.gain.exponentialRampToValueAtTime(0.0001, t + (i + 1) * dur);
        o.connect(gn); gn.connect(audio.destination);
        o.start(t + i * dur); o.stop(t + (i + 1) * dur + 0.02);
      });
    } catch (e) { /* 沒有音效也沒關係 */ }
  }
  function renderSound() {
    el.sound.textContent = muted ? '🔇' : '🔊';
    el.sound.setAttribute('aria-label', muted ? '開啟聲音' : '關閉聲音');
  }
  el.sound.addEventListener('click', function () {
    muted = !muted; saved.muted = muted; save(); renderSound();
  });
  renderSound();

  /* ===== 關卡選單 ===== */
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
      b.addEventListener('click', function () { startLevel(i); });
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

  var finalUnits = [];

  function startLevel(i) {
    stopReplay();
    var lv = LEVELS[i];
    var idx = lv.events.map(function (_, k) { return k; });
    // 打亂後再發字母，字母順序不會洩漏答案
    var order = shuffle(idx.slice());
    var isSorted = order.every(function (v, k) { return v === k; });
    if (isSorted && order.length > 1) { var t = order[0]; order[0] = order[1]; order[1] = t; }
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
    hideInfo();
    finalUnits = simulate(lv).units;
    buildBlock(finalUnits, 3.05);
    renderLevels();
    renderCards();
    renderFound();
    flyTo('home');
    dirty = true;
  }

  /* ===== 事件卡 ===== */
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
  }

  el.clear.addEventListener('click', function () {
    cur.slots.forEach(function (s) { if (s != null) cur.pool.push(s); });
    cur.slots = cur.slots.map(function () { return null; });
    el.feedback.textContent = '';
    renderCards();
  });

  /* ===== 檢查答案 ===== */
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
        (cur.attempts >= 2 && cur.hints < cur.level.hints.length ? '試試看「💡 提示」？' : '再回到岩塊找找證據。');
    }
  });

  /* ===== 提示 ===== */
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

  /* ===== 點擊岩塊調查 ===== */
  var raycaster = new THREE.Raycaster();
  var pointer = new THREE.Vector2();
  var downAt = null;
  var selected = null;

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

  function pick(cx, cy) {
    var rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((cx - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((cy - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    var hits = raycaster.intersectObjects(pickables, false);
    if (!hits.length) { select(null); return; }
    // 同一位置重疊時（岩脈貼在岩層上），優先選「疊在上面」的構造
    var d0 = hits[0].distance;
    var best = hits[0];
    hits.forEach(function (h) {
      if (h.distance - d0 < 0.02 && h.object.userData.unit.pri > best.object.userData.unit.pri) best = h;
    });
    select(best.object);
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
    if (!mesh) { hideInfo(); return; }
    var u = mesh.userData.unit;
    var info = ROCKS[u.rock];
    var ev = cur.level.events[u.ev];
    var letter = cur.letters[u.ev];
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
    var key = u.kind + ':' + u.ev;
    if (!cur.found[key]) { cur.found[key] = true; renderFound(); beep([880], 0.05); }
    el.infoName.textContent = name;
    el.infoText.textContent = text;
    var tags = (u.tags || []).slice();
    var linkText = u.kind === 'pebble' ? '礫岩所屬的卡片 ' + letter : '相關事件卡 ' + letter + '：' + ev.title;
    el.infoTags.innerHTML = '';
    var link = document.createElement('span');
    link.className = 'info-tag info-link';
    link.textContent = '🃏 ' + linkText;
    el.infoTags.appendChild(link);
    tags.forEach(function (t) {
      var s = document.createElement('span');
      s.className = 'info-tag';
      s.textContent = t;
      el.infoTags.appendChild(s);
    });
    el.info.hidden = false;
  }

  function hideInfo() {
    el.info.hidden = true;
  }
  root.querySelector('.info-close').addEventListener('click', function () { select(null); });

  function renderFound() {
    var kinds = {};
    finalUnits.forEach(function (u) {
      var key = u.kind + ':' + u.ev;
      kinds[key] = true;
    });
    var total = Object.keys(kinds).length;
    var got = Object.keys(cur.found).filter(function (k) { return kinds[k]; }).length;
    el.found.textContent = '🔍 已調查 ' + got + '/' + total;
  }

  /* ===== 視角按鈕 ===== */
  root.querySelectorAll('[data-view]').forEach(function (b) {
    b.addEventListener('click', function () { flyTo(b.dataset.view); el.tip.hidden = true; });
  });

  /* ===== 結果與時光機 ===== */
  function showResult(stars) {
    var lv = cur.level;
    el.resultStars.textContent = '⭐'.repeat(stars) + '☆'.repeat(3 - stars);
    el.resultStars.setAttribute('aria-label', stars + ' 顆星');
    el.resultTitle.textContent = '破案！第 ' + lv.id + ' 關「' + lv.title + '」';
    el.resultExplain.textContent = lv.explain;
    el.resultList.innerHTML = '';
    lv.events.forEach(function (ev, k) {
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

  var replayTimer = null;
  function stopReplay() {
    if (replayTimer) { clearTimeout(replayTimer); replayTimer = null; }
    controls.autoRotate = false;
    el.caption.hidden = true;
    stage.classList.remove('is-replaying');
  }

  function replay() {
    stopReplay();
    select(null);
    var lv = cur.level;
    var step = 0;
    stage.classList.add('is-replaying');
    controls.autoRotate = true;
    controls.autoRotateSpeed = 1.2;
    stage.scrollIntoView({ behavior: 'smooth', block: 'center' });
    flyTo('home');
    function next() {
      step++;
      var st = simulate(lv, step);
      var top = step === lv.events.length ? 3.05 : 3.5;
      var fresh = buildBlock(st.units, top, step - 1);
      fresh.forEach(function (m) {
        m.material.transparent = true;
        m.material.opacity = 0;
        m.children.forEach(function (c) { c.material.opacity = 0; });
      });
      tween(600, function (k) {
        fresh.forEach(function (m) {
          m.material.opacity = k;
          m.children.forEach(function (c) { c.material.opacity = k * 0.35; });
          if (k >= 1) m.material.transparent = false;
        });
      });
      var ev = lv.events[step - 1];
      el.caption.hidden = false;
      el.caption.innerHTML = '<span class="cap-step">' + step + ' / ' + lv.events.length + '</span> ' + ev.icon + ' ' + ev.title;
      beep([440 + step * 60], 0.08, 'triangle');
      if (step < lv.events.length) {
        replayTimer = setTimeout(next, 1700);
      } else {
        replayTimer = setTimeout(function () {
          stopReplay();
          finalUnits = simulate(lv).units;
          buildBlock(finalUnits, 3.05);
        }, 2200);
      }
    }
    next();
  }

  el.replay.addEventListener('click', replay);
  el.next.addEventListener('click', function () {
    if (cur.index < LEVELS.length - 1) {
      startLevel(cur.index + 1);
      root.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  });
  el.again.addEventListener('click', function () { startLevel(cur.index); });
  el.resultClose.addEventListener('click', function () { el.result.hidden = true; });

  /* ===== 開始 ===== */
  var firstOpen = 0;
  for (var k = 0; k < LEVELS.length; k++) { if (unlocked(k) && !saved.stars[LEVELS[k].id]) { firstOpen = k; break; } }
  var hashLv = /^#lv([1-6])$/.exec(location.hash);
  if (hashLv && unlocked(+hashLv[1] - 1)) firstOpen = +hashLv[1] - 1;
  startLevel(firstOpen);

  document.getElementById('strata-reset').addEventListener('click', function () {
    if (!window.confirm('要清除所有關卡的星星，從第 1 關重新開始嗎？')) return;
    saved.stars = {};
    save();
    startLevel(0);
  });

  // 給測試與老師除錯用
  window.StrataGame = {
    levels: LEVELS,
    state: function () { return cur; },
    start: startLevel,
    solveOrder: function () { return cur.level.events.map(function (_, i) { return cur.letters[i]; }); }
  };
})();
