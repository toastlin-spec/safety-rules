/* ============================================================
   安全衛生工作守則 PWA — 主程式（無框架、可離線）
   ============================================================ */
window.__startSafetyApp = function () {
  'use strict';

  var DATA = window.SAFETY_DATA;
  var CFG = window.SAFETY_CONFIG || {};
  var APP_VERSION = '1.1.1';
  var STORE_KEY = 'sh-app-v1';
  var $view = document.getElementById('view');
  var $title = document.getElementById('appbar-title');
  var $actions = document.getElementById('appbar-actions');
  var $back = document.getElementById('btn-back');
  var $appbar = document.getElementById('appbar');

  /* ---------------- 儲存 ---------------- */
  var state = load();
  function load() {
    var s = {};
    try { s = JSON.parse(localStorage.getItem(STORE_KEY) || '{}'); } catch (e) {}
    return Object.assign({
      fontScale: 1, theme: 'auto', highlight: true, role: null, onboarded: false,
      bookmarks: [], recent: [], searches: [], myContacts: [], installDismissed: false
    }, s);
  }
  function save() { try { localStorage.setItem(STORE_KEY, JSON.stringify(state)); } catch (e) {} }

  /* ---------------- 工具 ---------------- */
  function esc(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }
  /* 單檔預覽版會以 window.SAFETY_IMG 內嵌圖片 */
  function imgSrc(n) { return (window.SAFETY_IMG && window.SAFETY_IMG[n]) || 'img/' + n; }
  function icon(name, cls) { return '<svg' + (cls ? ' class="' + cls + '"' : '') + ' aria-hidden="true"><use href="#i-' + name + '"/></svg>'; }
  function telHref(n) { return 'tel:' + String(n).replace(/[^\d+#*]/g, ''); }
  function norm(s) {
    return String(s).replace(/\s+/g, '').replace(/[Ａ-Ｚａ-ｚ０-９]/g, function (c) {
      return String.fromCharCode(c.charCodeAt(0) - 0xFEE0);
    }).toLowerCase();
  }
  function toast(msg, actionLabel, onAction, ms) {
    var t = document.getElementById('toast');
    t.innerHTML = '<span>' + esc(msg) + '</span>' + (actionLabel ? '<button type="button">' + esc(actionLabel) + '</button>' : '');
    t.hidden = false;
    if (actionLabel) t.querySelector('button').onclick = function () { t.hidden = true; onAction(); };
    clearTimeout(toast._t);
    if (!actionLabel || ms) toast._t = setTimeout(function () { t.hidden = true; }, ms || 2600);
  }

  /* ---------------- 內容索引 ---------------- */
  var NODES = {};   // id -> info
  var UNITS = [];   // 可閱讀單元（項，或沒有項的節），依順序
  DATA.chapters.forEach(function (c) {
    NODES[c.id] = { kind: 'chapter', node: c, ch: c };
    c.sections.forEach(function (s) {
      var sInfo = { kind: 'section', node: s, ch: c, sec: s };
      NODES[s.id] = sInfo;
      if (!s.items.length) { sInfo.unit = true; UNITS.push(s.id); }
      s.items.forEach(function (it) {
        NODES[it.id] = { kind: 'item', node: it, ch: c, sec: s, unit: true };
        UNITS.push(it.id);
      });
    });
  });
  UNITS.forEach(function (id, i) { NODES[id].index = i; });

  /* 2026 法令修訂：條文 -> 修訂項目 */
  var REV = DATA.revisions || null;
  var REV_BY_UNIT = {}, REV_MAP = {};
  var REV_N = REV ? REV.items.filter(function (r) { return r.kind !== 'co'; }).length : 0;
  if (REV) REV.items.forEach(function (r) {
    REV_MAP[r.id] = r;
    r.units.forEach(function (u) { (REV_BY_UNIT[u] = REV_BY_UNIT[u] || []).push(r); });
  });
  var REV_MARK = /^@rev:(?:(\d{4})-(\d{2})-(\d{2}):)?/;
  function plain(t) { return String(t).replace(REV_MARK, ''); }
  function unitIsNew(id) { var n = NODES[id]; return !!(n && n.node.new); }

  function unitLabel(id) {
    var n = NODES[id]; if (!n) return '';
    if (n.kind === 'item') return n.node.title;
    return n.node.title;
  }
  function unitPath(id) {
    var n = NODES[id]; if (!n) return '';
    var p = n.ch.short + '・' + n.sec.no;
    if (n.kind === 'item') p += n.node.no;
    return p;
  }

  /* ---------------- 職務 ---------------- */
  var ROLES = [
    { id: 'driver', name: '運務員／司機', icon: 'truck', ids: ['c3', 'c1-s12', 'c1-s6-i3', 'c1-s3-i7', 'c1-s10-i2', 'c1-s4-i24'] },
    { id: 'station', name: '加油站人員', icon: 'fuel', ids: ['c2', 'c1-s8', 'c1-s7', 'c1-s4-i24', 'c1-s1-i4'] },
    { id: 'mechanic', name: '修護／檢驗技工', icon: 'wrench', ids: ['c1-s4-i2', 'c1-s4-i3', 'c1-s4-i4', 'c1-s4-i5', 'c1-s4-i6', 'c1-s4-i7', 'c1-s4-i8', 'c1-s4-i9', 'c1-s4-i10', 'c1-s4-i11', 'c1-s4-i12', 'c1-s4-i13', 'c1-s4-i16', 'c1-s3-i3', 'c1-s3-i4', 'c1-s9', 'c1-s4-i25'] },
    { id: 'warehouse', name: '倉儲物流', icon: 'box', ids: ['c1-s4-i1', 'c1-s4-i11', 'c1-s4-i14', 'c1-s4-i15', 'c1-s4-i18', 'c1-s4-i19', 'c1-s4-i20', 'c1-s11-i4', 'c1-s3-i5', 'c1-s4-i24', 'c1-s4-i25'] },
    { id: 'office', name: '行政／辦公室', icon: 'office', ids: ['c1-s3-i1', 'c1-s4-i21', 'c1-s4-i22', 'c1-s4-i23', 'c1-s6', 'c1-s11', 'c1-s13'] },
    { id: 'manager', name: '主管／安衛人員', icon: 'badge', ids: ['c1-s0', 'c1-s1', 'c1-s2', 'c1-s5', 'c1-s10', 'c1-s11-i2', 'c1-s14', 'c1-s11-i1', 'c1-s6-i2'] }
  ];
  function roleById(id) { for (var i = 0; i < ROLES.length; i++) if (ROLES[i].id === id) return ROLES[i]; return null; }
  function expandUnits(ids) {
    var out = [];
    ids.forEach(function (id) {
      UNITS.forEach(function (u) { if ((u === id || u.indexOf(id + '-') === 0) && out.indexOf(u) < 0) out.push(u); });
    });
    return out;
  }

  /* ---------------- 區塊渲染 ---------------- */
  var KW = /(嚴禁|禁止|不得|切勿|絕不可|絕對禁止|絕不|千萬不要|千萬不可|不可)/g;
  var NUM = /(\d+(?:\.\d+)?(?:[~～-]\d+(?:\.\d+)?)?\s?(?:公里\/小時|公里|公尺|公分|毫米|mm|分鐘|小時|秒|分貝|℃|%|﹪|公升|磅|kg|km|次|人|週|個月|年))/g;

  function inline(text, q) {
    var h = esc(text).replace(/〔待確認([^〕]*)〕/g, '<span class="tbd">待確認$1</span>');
    if (state.highlight) {
      h = h.replace(KW, '<span class="kw">$1</span>').replace(NUM, '<span class="num">$1</span>');
    }
    if (q) h = markQuery(h, q);
    return h;
  }
  function markQuery(html, q) {
    // 只標示文字節點，避免破壞標籤
    var terms = q.split(/\s+/).filter(Boolean).map(function (t) { return t.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'); });
    if (!terms.length) return html;
    var re = new RegExp('(' + terms.join('|') + ')', 'gi');
    return html.split(/(<[^>]+>)/).map(function (part) {
      return part.charAt(0) === '<' ? part : part.replace(re, '<mark>$1</mark>');
    }).join('');
  }

  function parseBlock(t) {
    var rm = String(t).match(REV_MARK);
    if (rm) {
      var b = parseBlock(t.slice(rm[0].length));
      b.rev = true;
      if (rm[1]) b.eff = rm[1] + '/' + (+rm[2]) + '/' + (+rm[3]);
      return b;
    }
    var m;
    if (t.indexOf('@img:') === 0) { var p = t.slice(5).split('|'); return { type: 'img', src: p[0], cap: p[1] || '' }; }
    if (t.indexOf('@flow:') === 0) return { type: 'flow', key: t.slice(6) };
    if ((m = t.match(/^〔(.+)〕$/))) return { type: 'sub2', text: m[1] };
    if ((m = t.match(/^(\d+)\s*\.\s*([\s\S]*)$/))) {
      var body = m[2].trim();
      var isHead = body.length <= 16 && !/[。，；]/.test(body.replace(/[：:]$/, ''));
      return { type: isHead ? 'sub' : 'l1', n: m[1] + '.', text: body };
    }
    if ((m = t.match(/^[（(](\d+)[）)]\s*([\s\S]*)$/))) return { type: 'l2', n: '(' + m[1] + ')', text: m[2].trim() };
    if ((m = t.match(/^([a-z])\.\s*([\s\S]*)$/))) return { type: 'l3', n: m[1] + '.', text: m[2].trim() };
    return { type: 'p', text: t };
  }

  function renderBlocks(blocks, opts) {
    opts = opts || {};
    var q = opts.q;
    return blocks.map(function (raw, i) {
      var b = parseBlock(raw);
      var rvc = b.rev ? ' rv' : '';
      var eff = b.eff ? ' <span class="eff">' + b.eff + ' 起施行</span>' : '';
      switch (b.type) {
        case 'img':
          var src = imgSrc(b.src);
          return '<figure class="fig"><button type="button" data-zoom="' + esc(src) + '" data-cap="' + esc(b.cap) + '" aria-label="放大圖片：' + esc(b.cap) + '">' +
            '<img src="' + esc(src) + '" alt="' + esc(b.cap) + '" loading="lazy"><span class="zoom">' + icon('zoom') + '</span></button>' +
            '<figcaption>' + esc(b.cap) + '</figcaption></figure>';
        case 'flow':
          return renderFlow(b.key, { inline: true });
        case 'sub':
          return '<div class="sub' + rvc + '" id="b' + i + '"><span class="n">' + esc(b.n) + '</span><span>' + inline(b.text, q) + eff + '</span></div>';
        case 'sub2':
          return '<div class="sub2' + rvc + '">' + esc(b.text) + '</div>';
        case 'l1': case 'l2': case 'l3':
          return '<div class="b ' + b.type + rvc + '" id="b' + i + '"><span class="n">' + esc(b.n) + '</span><span class="x">' + inline(b.text, q) + eff + '</span></div>';
        default:
          return '<p class="p' + (i === 0 ? ' lead' : '') + rvc + '" id="b' + i + '">' + inline(b.text, q) + eff + '</p>';
      }
    }).join('');
  }

  /* 取出某條（含其下各款）——供緊急頁使用 */
  function excerpt(id, fromPrefix, opts) {
    var blocks = NODES[id].node.blocks;
    if (!fromPrefix) return blocks.slice();
    var start = -1;
    for (var i = 0; i < blocks.length; i++) if (plain(blocks[i]).indexOf(fromPrefix) === 0) { start = i; break; }
    if (start < 0) return [];
    var out = [blocks[start]];
    for (var j = start + 1; j < blocks.length; j++) {
      if (/^\d+\s*\./.test(plain(blocks[j])) && !(opts && opts.through && plain(blocks[j]).indexOf(opts.through) === 0)) break;
      out.push(blocks[j]);
    }
    return out;
  }

  /* ---------------- 流程 ---------------- */
  var FLOW_ICON = { tire: 'tire', wrench: 'wrench', fire: 'fire', flip: 'flip', crash: 'crash', hazard: 'hazard' };
  var flowDone = {}; // 本次開啟期間的勾選狀態

  function flowStepsHtml(key, f) {
    var n = 0;
    var done = flowDone[key] || {};
    var html = '<div class="f-start">' + icon('flag2') + esc(f.start) + '</div><ol class="f-steps">';
    f.steps.forEach(function (s) {
      n++;
      var isDone = done[n];
      html += '<li class="f-step' + (isDone ? ' done' : '') + '">' +
        '<button type="button" class="f-num" data-flow="' + key + '" data-step="' + n + '" aria-pressed="' + (isDone ? 'true' : 'false') + '" aria-label="第 ' + n + ' 步，點一下標記完成">' + (isDone ? '✓' : n) + '</button>';
      if (s.type === 'decision') {
        html += '<div class="f-dec"><div class="q">' + esc(s.q) + '</div><div class="f-opts">' +
          s.options.map(function (o) {
            return '<div class="f-opt ' + (o.tone === 'bad' ? 'bad' : '') + '"><div class="lab">' + esc(o.label) + '</div><ol>' +
              o.steps.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol></div>';
          }).join('') + '</div></div>';
      } else if (s.items.length > 1) {
        html += '<div class="f-par-label">' + icon('list') + '同時進行</div><div class="f-par">' +
          s.items.map(function (x) { return '<div class="f-box">' + arrows(x) + '</div>'; }).join('') + '</div>';
      } else {
        html += '<div class="f-box">' + arrows(s.items[0]) + '</div>';
      }
      if (s.note) html += '<div class="f-note">' + esc(s.note) + '</div>';
      html += '</li>';
    });
    html += '</ol>';
    if (f.remedy) html += '<div class="f-remedy"><h4>補救措施</h4>' + f.remedy.map(function (r) { return '<p>' + esc(r) + '</p>'; }).join('') + '</div>';
    return html;
  }
  function arrows(s) { return esc(s).replace(/ → /g, ' <span class="f-arrow">→</span> '); }

  function renderFlow(key, opts) {
    var f = DATA.flows[key];
    if (!f) return '';
    opts = opts || {};
    var ico = FLOW_ICON[f.icon] || 'sos';
    var head = '<div class="flow-head"><span class="ico">' + icon(ico) + '</span><div><h3>' + esc(f.title) + '</h3>' +
      '<div class="s">點步驟編號可標記「已完成」</div></div>' +
      '<button type="button" class="btn ghost sm reset" data-reset="' + key + '">重設</button></div>';
    var src = '';
    if (!opts.inline && f.src) src = '<a class="f-src" href="#/r/' + f.src + '">' + icon('book') + '查看守則原文（' + esc(unitPath(f.src)) + '）</a>';
    return '<section class="card flow" data-flowbox="' + key + '">' + head + '<div class="f-body">' + flowStepsHtml(key, f) + '</div>' + src + '</section>';
  }

  document.addEventListener('click', function (e) {
    var b = e.target.closest('.f-num');
    if (b) {
      var key = b.dataset.flow, step = +b.dataset.step;
      flowDone[key] = flowDone[key] || {};
      flowDone[key][step] = !flowDone[key][step];
      refreshFlow(key);
      if (navigator.vibrate) navigator.vibrate(15);
      return;
    }
    var r = e.target.closest('[data-reset]');
    if (r) { flowDone[r.dataset.reset] = {}; refreshFlow(r.dataset.reset); return; }
    var z = e.target.closest('[data-zoom]');
    if (z) { openLightbox(z.dataset.zoom, z.dataset.cap); return; }
  });
  function refreshFlow(key) {
    document.querySelectorAll('[data-flowbox="' + key + '"] .f-body').forEach(function (el) {
      el.innerHTML = flowStepsHtml(key, DATA.flows[key]);
    });
  }

  /* ---------------- 緊急專區設定 ---------------- */
  var SOS = [
    { group: '運輸事故處理流程', items: [
      { key: 'traffic', title: '交通事故現場處理', sub: '停車、警示、報警、拍照', icon: 'crash', src: 'c1-s10-i2', from: '4. 交通事故' },
      { key: 't1', flow: 't1', sub: '車輛事故流程 1' },
      { key: 't2', flow: 't2', sub: '車輛事故流程 2' },
      { key: 't3', flow: 't3', sub: '車輛事故流程 3' },
      { key: 't4', flow: 't4', sub: '車輛事故流程 4' },
      { key: 't5', flow: 't5', sub: '車輛事故流程 5' },
      { key: 't6', flow: 't6', sub: '車輛事故流程 6' },
      { key: 't7', flow: 't7', sub: '車輛事故流程 7' },
      { key: 'transport-rule', title: '運輸事故通報原則', sub: '先確認自身安全再通報', icon: 'phone', src: 'c3-s6-i1' }
    ] },
    { group: '急救', tone: 'red', items: [
      { key: 'cpr', title: '心肺復甦術 CPR', sub: '叫叫CD・不需口對口', icon: 'heart', src: 'c1-s7-i9' },
      { key: 'aid', title: '急救一般原則', sub: '撥 119、確認環境安全', icon: 'aid', src: 'c1-s7-i1' },
      { key: 'burn', title: '灼傷急救', sub: '沖、脫、泡、蓋、送', icon: 'fire', src: 'c1-s7-i2' },
      { key: 'shock-e', title: '觸電急救', sub: '先斷電、勿直接碰觸', icon: 'bolt', src: 'c1-s7-i3' },
      { key: 'bone', title: '脫臼及骨折', sub: '固定、勿推回原位', icon: 'bone', src: 'c1-s7-i4' },
      { key: 'sprain', title: '扭傷及拉傷', sub: '冰敷、墊高', icon: 'bandage', src: 'c1-s7-i5' },
      { key: 'bleed', title: '止血急救', sub: '直接加壓 10 分鐘', icon: 'drop', src: 'c1-s7-i6' },
      { key: 'shock', title: '休克急救', sub: '躺下、保暖、送醫', icon: 'heart', src: 'c1-s7-i7' },
      { key: 'heat', title: '中暑急救', sub: '移離熱源、降溫', icon: 'therm', src: 'c1-s7-i8' },
      { key: 'chem-aid', title: '化學品急救', sub: '大量清水沖洗', icon: 'hazard', src: 'c3-s4-i4', from: '6. 急救注意事項' },
      { key: 'solvent', title: '有機溶劑中毒', sub: '移至通風處', icon: 'gas', src: 'c1-s4-i16', from: '3. 如果勞工發生中毒時' }
    ] },
    { group: '火災', tone: 'amber', items: [
      { key: 'ext', title: '滅火器使用方法', sub: '拉插銷、握皮管、壓把手', icon: 'fire', src: 'c1-s8-i3', from: '1. 乾粉滅火器', upto: '4. 保養及管理' },
      { key: 'fire-rule', title: '消防一般原則', sub: '站上風處、衣服著火', icon: 'shield', src: 'c1-s8-i1' },
      { key: 'st-car', title: '客戶汽機車在站內起火', sub: '加油站', icon: 'fuel', src: 'c2-s2-i1' },
      { key: 'st-pump', title: '加油機起火燃燒', sub: '加油站', icon: 'fuel', src: 'c2-s2-i2' },
      { key: 'st-tank', title: '卸油時溢油起火', sub: '加油站', icon: 'fuel', src: 'c2-s2-i4' },
      { key: 'st-store', title: '油品儲藏室起火', sub: '加油站', icon: 'fuel', src: 'c2-s2-i6' }
    ] },
    { group: '危險品洩漏', tone: 'amber', items: [
      { key: 'gas-leak', title: '氣體洩漏處理', sub: '勿站下風處', icon: 'gas', src: 'c3-s4-i6' },
      { key: 'liquid-leak', title: '液體洩漏處理', sub: '移除火源、圍堵', icon: 'drop', src: 'c3-s4-i7' },
      { key: 'chem-spill', title: '化學品洩漏及濺出', sub: '位於上風處', icon: 'hazard', src: 'c3-s4-i4', from: '5. 緊急處理程序' },
      { key: 'st-leak', title: '加油站油料洩漏', sub: '加油站', icon: 'fuel', src: 'c2-s2-i3' },
      { key: 'load-leak', title: '裝卸料管線破裂', sub: '關泵浦、緊急遮斷閥', icon: 'wrench', src: 'c3-s4-i2', from: '4. 其他' }
    ] },
    { group: '加油站其他狀況', tone: 'blue', items: [
      { key: 'st-near', title: '加油站毗鄰發生火災', icon: 'fire', src: 'c2-s2-i5' },
      { key: 'st-out', title: '加油站外車輛起火', icon: 'fire', src: 'c2-s2-i7' },
      { key: 'st-mob', title: '暴民進襲', icon: 'sos', src: 'c2-s2-i8' },
      { key: 'st-rob', title: '持械搶劫', icon: 'sos', src: 'c2-s2-i9' },
      { key: 'st-flood', title: '山洪爆發', icon: 'drop', src: 'c2-s2-i10' },
      { key: 'st-bomb', title: '發現爆炸物', icon: 'hazard', src: 'c2-s2-i11' },
      { key: 'st-air', title: '空襲警報', icon: 'sos', src: 'c2-s2-i12' },
      { key: 'st-typhoon', title: '中度或強烈颱風', icon: 'gas', src: 'c2-s2-i13' },
      { key: 'st-hit', title: '加油設備被車撞損', icon: 'crash', src: 'c2-s2-i14' }
    ] },
    { group: '職業災害通報', tone: 'green', items: [
      { key: 'report', title: '災害通報（8 小時內）', sub: '事故通報程序', icon: 'phone', src: 'c1-s10-i1' },
      { key: 'response', title: '事故之處理', sub: '緊急應變處置程序', icon: 'list', src: 'c1-s10-i2', from: '1. 先期處理作業流程' },
      { key: 'injury', title: '人員受傷時的處理', sub: '停機、搶救、拍照、通知', icon: 'aid', src: 'c1-s10-i2', from: '2. 各部門發生事故' }
    ] }
  ];
  var SOS_MAP = {};
  SOS.forEach(function (g) { g.items.forEach(function (it) { it.tone = it.tone || g.tone; SOS_MAP[it.key] = it; }); });
  function sosTitle(it) { return it.title || (it.flow && DATA.flows[it.flow].title); }
  function sosIcon(it) { return it.icon || (it.flow && FLOW_ICON[DATA.flows[it.flow].icon]) || 'sos'; }
  function sosBlocks(it) {
    if (!it.from) return NODES[it.src].node.blocks.slice();
    var b = excerpt(it.src, it.from);
    if (it.upto) {
      var all = NODES[it.src].node.blocks, s = all.indexOf(b[0]), e = -1;
      for (var i = s; i < all.length; i++) if (plain(all[i]).indexOf(it.upto) === 0) { e = i; break; }
      b = all.slice(s, e < 0 ? undefined : e);
    }
    return b;
  }

  /* ---------------- 每日提醒 ---------------- */
  var tipOffset = 0;
  function tipPool() {
    var units = state.role ? expandUnits(roleById(state.role).ids) : expandUnits(['c1-s3', 'c1-s4', 'c1-s12', 'c2-s1', 'c3-s1', 'c3-s2', 'c1-s7', 'c1-s8']);
    var pool = [];
    units.forEach(function (u) {
      NODES[u].node.blocks.forEach(function (t) {
        var b = parseBlock(t);
        if ((b.type === 'l1' || b.type === 'l2') && b.text.length >= 14 && b.text.length <= 90 && !/請依|請參照|依照「|如下|下列|如第|待確認|：$/.test(b.text)) pool.push({ u: u, t: b.text });
      });
    });
    return pool;
  }
  function todayTip() {
    var pool = tipPool();
    if (!pool.length) return null;
    var day = Math.floor((Date.now() - new Date().getTimezoneOffset() * 60000) / 86400000);
    var i = ((day * 7919 + tipOffset) % pool.length + pool.length) % pool.length;
    return pool[i];
  }

  /* ---------------- 版面框架 ---------------- */
  function setBar(opts) {
    $title.textContent = opts.title || CFG.appName || '安全衛生工作守則';
    $back.hidden = !opts.back;
    $actions.innerHTML = opts.actions || '';
    $appbar.classList.toggle('is-sos', !!opts.sos);
    document.querySelectorAll('.tabbar a').forEach(function (a) {
      var on = a.dataset.tab === opts.tab;
      a.classList.toggle('active', on);
      if (on) a.setAttribute('aria-current', 'page'); else a.removeAttribute('aria-current');
    });
    document.title = (opts.title && opts.title !== CFG.appName ? opts.title + '｜' : '') + (CFG.appName || '安全衛生工作守則');
  }
  $back.addEventListener('click', function () {
    if (history.length > 1 && sessionStorage.getItem('sh-nav')) history.back();
    else location.hash = '#/';
  });

  function paint(html, keepScroll) {
    $view.classList.remove('enter');
    $view.innerHTML = html;
    void $view.offsetWidth;
    $view.classList.add('enter');
    if (!keepScroll) window.scrollTo(0, 0);
  }

  /* ---------------- 頁面：首頁 ---------------- */
  function pageHome() {
    setBar({ tab: 'home' });
    var tip = todayTip();
    var role = state.role && roleById(state.role);
    var h = '<div class="stack">';
    h += '<section class="hero"><div class="hero-in"><div class="kicker">' + esc(DATA.meta.company) + '</div>' +
      '<h1>' + esc(DATA.meta.docTitle) + '</h1><span class="slogan">全員參與・安全至上・災害歸零</span></div></section>';

    h += '<a class="sos-banner" href="#/sos"><span class="ring">' + icon('sos') + '</span><span><span class="big">發生緊急狀況？</span><br><span class="sub">一鍵撥號、事故流程、急救步驟</span></span>' + icon('chev-r') + '</a>';

    if (!isStandalone() && !state.installDismissed) {
      h += '<div class="card install-card"><span class="ico">' + icon('download') + '</span><div class="txt"><div class="t">安裝到手機主畫面</div><div class="s">安裝後沒有網路也能查閱</div></div>' +
        '<button class="btn sm" type="button" data-act="install">安裝</button><button class="icon-btn" type="button" data-act="install-x" aria-label="不再顯示" style="color:var(--text-3)">' + icon('close') + '</button></div>';
    }

    if (REV) {
      h += '<a class="card rev-banner" href="#/rev"><span class="ico">' + icon('flag2') + '</span><span class="txt"><span class="t">2026 法令修訂：' + REV_N + ' 項＋公司補充 ' + (REV.items.length - REV_N) + ' 項</span><span class="s">霸凌防治、職災 8 小時通報、CPR 叫叫CD 等</span></span>' + icon('chev-r') + '</a>';
    }

    if (tip) {
      h += '<section class="card tip"><div class="label">' + icon('bulb') + '今日安全提醒</div>' +
        '<p class="body">' + inline(tip.t) + '</p><div class="foot"><a href="#/r/' + tip.u + '">出處：' + esc(unitPath(tip.u)) + ' ' + esc(unitLabel(tip.u)) + '</a>' +
        '<button class="chip-btn" type="button" data-act="tip-next">' + icon('refresh') + '換一則</button></div></section>';
    }

    if (role) {
      var units = expandUnits(role.ids);
      h += '<div class="section-title"><span>' + esc(role.name) + '・職務重點</span><a href="#/role">全部 ' + units.length + ' 項</a></div><div class="role-strip">';
      units.slice(0, 8).forEach(function (u) {
        h += '<a class="card mini" href="#/r/' + u + '"><span class="no">' + esc(unitPath(u)) + '</span><span class="t">' + esc(unitLabel(u)) + '</span><span class="c">' + countRules(u) + ' 條規定</span></a>';
      });
      h += '</div>';
    } else {
      h += '<button type="button" class="card card-pad row" data-act="role" style="border:1px solid var(--line)"><span class="ico">' + icon('badge') + '</span><span class="txt"><span class="t1">選擇您的職務</span><span class="t2" style="display:block">首頁會優先顯示與您工作相關的守則</span></span>' + icon('chev-r', 'go') + '</button>';
    }

    h += '<div class="section-title"><span>守則章節</span><a href="#/toc">完整目錄</a></div><div class="ch-grid">';
    DATA.chapters.forEach(function (c) {
      var n = c.sections.reduce(function (a, s) { return a + Math.max(1, s.items.length); }, 0);
      h += '<a class="card ch-card ' + c.id + '" href="#/toc/' + c.id + '"><span class="ico">' + icon(c.icon) + '</span><span><span class="no">' + c.no + '</span><br><span class="t">' + esc(c.short) + '</span><br><span class="n">' + c.sections.length + ' 節・' + n + ' 個主題</span></span>' + icon('chev-r') + '</a>';
    });
    h += '</div>';

    var rec = state.recent.filter(function (id) { return NODES[id]; }).slice(0, 4);
    if (rec.length) {
      h += '<div class="section-title"><span>最近閱讀</span></div><div class="card"><div class="list">';
      rec.forEach(function (id) { h += rowLink('#/r/' + id, unitLabel(id), unitPath(id), 'clock'); });
      h += '</div></div>';
    }
    h += '<div class="section-title"><span>公司政策</span></div><div class="card">' +
      rowLink('#/policy', '經營理念與各項政策', '指導原則十二條、安全衛生政策等', 'flag') + '</div>';
    h += '<p class="muted small" style="text-align:center;margin-top:18px">' + esc(DATA.meta.versionLabel) + (DATA.meta.baseVersion ? '（原 ' + esc(DATA.meta.baseVersion) + '）' : '') + '<br>' + esc(DATA.meta.filing) + '</p>';
    h += '</div>';
    paint(h);
  }
  function countRules(u) {
    return NODES[u].node.blocks.filter(function (t) { var b = parseBlock(t); return b.type === 'l1' || b.type === 'l2'; }).length || NODES[u].node.blocks.length;
  }
  function rowLink(href, t1, t2, ico, tone) {
    return '<a class="row" href="' + href + '"><span class="ico ' + (tone || '') + '">' + icon(ico) + '</span><span class="txt"><span class="t1" style="display:block">' + esc(t1) + '</span>' + (t2 ? '<span class="t2" style="display:block">' + esc(t2) + '</span>' : '') + '</span>' + icon('chev-r', 'go') + '</a>';
  }

  /* ---------------- 頁面：目錄 ---------------- */
  function pageToc() {
    setBar({ tab: 'toc', title: '守則目錄' });
    var h = '<div class="stack"><div class="card">' + rowLink('#/policy', '經營理念與各項政策', '前言・指導原則・七大政策', 'flag') +
      (REV ? rowLink('#/rev', REV.title, REV_N + ' 項修訂・對照基準日 ' + REV.basis, 'flag2', 'blue') : '') + '</div>';
    DATA.chapters.forEach(function (c) {
      h += '<a class="card ch-card ' + c.id + '" href="#/toc/' + c.id + '"><span class="ico">' + icon(c.icon) + '</span><span><span class="no">' + c.no + '</span><br><span class="t">' + esc(c.title) + '</span><br><span class="n">' + c.sections.length + ' 節</span></span>' + icon('chev-r') + '</a>';
    });
    h += '<div class="card">' + rowLink('#/about', '關於本守則', DATA.meta.versionLabel + '・備查資訊・數位化說明', 'info', 'blue') + '</div></div>';
    paint(h);
  }

  function pageChapter(cid, openSec) {
    var c = NODES[cid] && NODES[cid].node;
    if (!c) return pageNotFound();
    setBar({ tab: 'toc', title: c.no + ' ' + c.short, back: true });
    var h = '<div class="ch-head ' + c.id + '"><div class="no">' + c.no + '</div><h1>' + esc(c.title) + '</h1><div class="meta">共 ' + c.sections.length + ' 節・原守則第 ' + c.page + ' 頁起</div></div>';
    c.sections.forEach(function (s) {
      if (!s.items.length) {
        h += '<a class="card sec-link" href="#/r/' + s.id + '"><span class="no">' + s.no + '</span><span class="t">' + esc(s.title) + (s.new ? ' <span class="new-tag">新增</span>' : REV_BY_UNIT[s.id] ? ' <span class="new-tag rv">修訂</span>' : '') + '</span>' + icon('chev-r') + '</a>';
        return;
      }
      var secRev = s.items.some(function (it) { return it.new || REV_BY_UNIT[it.id]; });
      h += '<details class="sec" id="' + s.id + '"' + (openSec === s.id || c.sections.length <= 2 ? ' open' : '') + '><summary><span class="no">' + s.no + '</span><span class="t">' + esc(s.title) + (secRev ? ' <i class="dot-rv" title="含修訂條文"></i>' : '') + '</span><span class="cnt">' + s.items.length + ' 項</span>' + icon('chev-d') + '</summary><div class="list">';
      if (s.blocks.length) h += rowLink('#/r/' + s.id + '?intro', '本節說明', '', 'info');
      s.items.forEach(function (it) {
        h += '<a class="row" href="#/r/' + it.id + '"><span class="no">' + it.no + '</span><span class="txt"><span class="t1" style="display:block">' + esc(it.title) + (it.new ? ' <span class="new-tag">新增</span>' : REV_BY_UNIT[it.id] ? ' <span class="new-tag rv">修訂</span>' : '') + '</span></span>' + icon('chev-r', 'go') + '</a>';
      });
      h += '</div></details>';
    });
    paint(h);
    if (openSec) { var el = document.getElementById(openSec); if (el) el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); }
  }

  /* ---------------- 頁面：閱讀 ---------------- */
  function pageReader(id, q) {
    var info = NODES[id];
    if (!info) return pageNotFound();
    if (info.kind === 'chapter') return pageChapter(id);
    if (info.kind === 'section' && !info.unit && q !== '__intro') return pageChapter(info.ch.id, id);
    var n = info.node;
    var marked = state.bookmarks.indexOf(id) >= 0;
    setBar({
      tab: 'toc', title: n.title, back: true,
      actions: '<button class="icon-btn' + (marked ? ' on' : '') + '" type="button" data-act="bookmark" data-id="' + id + '" aria-pressed="' + marked + '" aria-label="' + (marked ? '取消書籤' : '加入書籤') + '">' + icon('star') + '</button>' +
        (navigator.share ? '<button class="icon-btn" type="button" data-act="share" data-id="' + id + '" aria-label="分享">' + icon('share') + '</button>' : '')
    });
    var crumbs = '<nav class="crumbs" aria-label="位置"><a href="#/toc/' + info.ch.id + '">' + info.ch.no + ' ' + esc(info.ch.short) + '</a>';
    if (info.kind === 'item') crumbs += icon('chev-r') + '<a href="#/toc/' + info.ch.id + '/' + info.sec.id + '">' + info.sec.no + ' ' + esc(info.sec.title) + '</a>';
    crumbs += '</nav>';
    var h = crumbs + '<header class="doc-head"><span class="no">' + (info.kind === 'item' ? info.sec.no + ' ' + n.no : n.no) + '</span><h1>' + esc(n.title) + '</h1><div class="page">' + (n.page ? '原守則第 ' + n.page + ' 頁' : '2026 年法令修訂新增') + '</div></header>';
    h += revNote(id);
    h += '<article class="card doc">' + renderBlocks(n.blocks, { q: q && q !== '__intro' ? q : '' }) + '</article>';

    if (info.unit) {
      var prev = UNITS[info.index - 1], next = UNITS[info.index + 1];
      h += '<nav class="pager" aria-label="上一則與下一則">' +
        (prev ? '<a class="card prev" href="#/r/' + prev + '"><span class="d">' + icon('chev-l') + '上一則</span><span class="t">' + esc(unitLabel(prev)) + '</span></a>' : '<span class="empty"></span>') +
        (next ? '<a class="card next" href="#/r/' + next + '"><span class="d">下一則' + icon('chev-r') + '</span><span class="t">' + esc(unitLabel(next)) + '</span></a>' : '<span class="empty"></span>') +
        '</nav>';
      // 最近閱讀
      state.recent = [id].concat(state.recent.filter(function (x) { return x !== id; })).slice(0, 12);
      save();
    }
    paint(h);
    if (q && q !== '__intro') {
      var m = $view.querySelector('mark');
      if (m) setTimeout(function () { m.scrollIntoView({ block: 'center' }); }, 60);
    }
  }

  function revNote(id) {
    var rs = REV_BY_UNIT[id];
    if (!rs) return '';
    return '<aside class="rev-note"><div class="rn-h">' + icon('info') + '2026 法令修訂</div>' +
      '<p>本則依現行法令修訂，<span class="rv-key">藍色標記</span>為修訂或新增之條文。</p><ul>' +
      rs.map(function (r) { return '<li><a href="#/rev/' + r.id + '">' + esc(r.title) + '</a></li>'; }).join('') + '</ul></aside>';
  }

  /* ---------------- 頁面：法令修訂說明 ---------------- */
  function pageRev(openId) {
    if (!REV) return pageNotFound();
    setBar({ tab: 'toc', title: '法令修訂說明', back: true });
    var h = '<header class="doc-head"><span class="no">' + esc(DATA.meta.versionLabel) + '</span><h1>' + esc(REV.title) + '</h1><div class="page">對照基準日：' + esc(REV.basis) + '・原版本：' + esc(DATA.meta.baseVersion || '') + '</div></header>';
    h += '<div class="card card-pad rev-intro"><p>' + esc(REV.summary) + '</p><p class="rev-status">' + icon('info') + '<span>' + esc(REV.status) + '</span></p>' +
      '<div class="rev-legend"><span><i class="lg-rv"></i>修訂或新增條文</span><span><span class="eff">2027/1/1 起施行</span>尚未施行</span><span><span class="tbd">待確認</span>定稿前填入</span></div></div>';
    REV.groups.forEach(function (g) {
      var items = REV.items.filter(function (r) { return r.kind === g.kind; });
      if (!items.length) return;
      h += '<div class="section-title"><span>' + esc(g.title) + '</span><span class="cnt">' + items.length + ' 項</span></div>';
      items.forEach(function (r) {
        h += '<details class="card rev-item k-' + r.kind + '" id="' + r.id + '"' + (openId === r.id ? ' open' : '') + '><summary>' +
          '<span class="ri-no">' + r.no + '</span><span class="ri-t"><span class="t">' + esc(r.title) + '</span><span class="tags"><span class="tag">' + esc(r.status) + '</span><span class="tag p-' + (r.priority === '最高' ? 'hi' : r.priority === '高' ? 'md' : 'lo') + '">優先：' + esc(r.priority) + '</span></span></span>' + icon('chev-d') + '</summary>' +
          '<dl class="ri-body"><dt>原守則</dt><dd>' + esc(r.old) + '</dd><dt>法令依據</dt><dd>' + esc(r.law) + '</dd><dt>本次修訂</dt><dd>' + esc(r.change) + '</dd>' +
          (r.note ? '<dt>注意</dt><dd>' + esc(r.note) + '</dd>' : '') + '</dl><div class="list">' +
          r.units.map(function (u) { return rowLink('#/r/' + u, unitLabel(u), unitPath(u), NODES[u].ch.icon); }).join('') + '</div></details>';
      });
    });
    // 待確認：自動彙整
    var tbd = [];
    UNITS.forEach(function (u) {
      NODES[u].node.blocks.forEach(function (t) {
        var m = plain(t).match(/〔待確認：?([^〕]*)〕/g);
        if (m) m.forEach(function (x) { tbd.push({ u: u, t: x.replace(/^〔待確認：?|〕$/g, '') }); });
      });
    });
    h += '<div class="section-title"><span>定稿前待確認事項</span></div><div class="card card-pad"><ol class="fixes">' +
      REV.pending.map(function (x) { return '<li><b>' + esc(x.t) + '</b>：' + esc(x.d) + '</li>'; }).join('') + '</ol></div>';
    if (tbd.length) {
      h += '<div class="section-title"><span>條文中的待確認欄位</span><span class="cnt">' + tbd.length + ' 處</span></div><div class="card"><div class="list">' +
        tbd.map(function (x) { return rowLink('#/r/' + x.u, x.t, unitPath(x.u) + ' ' + unitLabel(x.u), 'info', 'amber'); }).join('') + '</div></div>';
    }
    h += '<div class="section-title"><span>修訂與報備程序</span></div><div class="card card-pad"><ol class="fixes">' +
      REV.process.map(function (x) { return '<li>' + esc(x) + '</li>'; }).join('') + '</ol></div>';
    paint(h);
    if (openId) { var el = document.getElementById(openId); if (el) { el.scrollIntoView({ block: 'start' }); window.scrollBy(0, -70); } }
  }

  /* ---------------- 頁面：政策 ---------------- */
  function pagePolicy() {
    setBar({ tab: 'toc', title: '經營理念與政策', back: true });
    var f = DATA.front;
    var h = '<header class="doc-head"><span class="no">前言</span><h1>' + esc(DATA.meta.company) + '</h1></header>';
    h += '<article class="card doc"><p class="p">' + esc(f.intro) + '</p><p class="p" style="font-weight:700">' + esc(f.principlesLead) + '</p>' +
      f.principles.map(function (p, i) { return '<div class="b l1"><span class="n">' + (i + 1) + '.</span><span class="x">' + esc(p) + '</span></div>'; }).join('') + '</article>';
    f.policies.forEach(function (p) {
      h += '<div class="section-title"><span>' + p.no + '、' + esc(p.name) + '</span></div><article class="card doc"><div class="sub"><span>『' + esc(p.motto) + '』</span></div>' +
        p.blocks.map(function (b) { return '<p class="p">' + esc(b) + '</p>'; }).join('') + '</article>';
    });
    paint(h);
  }

  /* ---------------- 頁面：職務 ---------------- */
  function pageRole() {
    var role = state.role && roleById(state.role);
    if (!role) { openRolePicker(); location.hash = '#/'; return; }
    setBar({ tab: 'home', title: role.name + '・職務重點', back: true });
    var units = expandUnits(role.ids);
    var h = '<p class="muted small" style="margin:0 2px 12px">依職務整理的相關守則，共 ' + units.length + ' 項。<button class="chip-btn" type="button" data-act="role" style="margin-left:6px">更換職務</button></p><div class="card"><div class="list">';
    units.forEach(function (u) { h += rowLink('#/r/' + u, unitLabel(u), unitPath(u), NODES[u].ch.icon); });
    h += '</div></div>';
    paint(h);
  }

  /* ---------------- 頁面：緊急 ---------------- */
  function allContacts() {
    return (CFG.emergencyContacts || []).concat(state.myContacts.map(function (c) { return Object.assign({ mine: true, tone: 'green' }, c); }));
  }
  function pageSos() {
    setBar({ tab: 'sos', title: '緊急應變', sos: true });
    var h = '<div class="stack"><div class="call-grid">';
    var list = allContacts();
    list.forEach(function (c, i) {
      var wide = (list.length % 2 === 1 && i === list.length - 1) ? ' wide' : '';
      var long = String(c.number).length > 6 ? ' long' : '';
      h += '<a class="call ' + esc(c.tone || 'green') + wide + '" href="' + telHref(c.number) + '"><span class="lab">' + icon('phone') + esc(c.label) + '</span><span class="num' + long + '">' + esc(c.number) + '</span>' + (c.note ? '<span class="note">' + esc(c.note) + '</span>' : '') + '</a>';
    });
    h += '<button type="button" class="call add" data-act="add-contact">' + icon('plus') + '新增我的緊急電話（如值班調度）</button></div>';
    h += '<div class="card first-rule">' + icon('info') + '<div><b>事故發生時</b>運務員應先確認自身安全無虞時，再以電話通報所屬值班調度人員。<a href="#/r/c3-s6-i1" class="small" style="display:block;margin-top:2px">出處：第三章第六節第一項</a></div></div>';
    h += aedCard();
    SOS.forEach(function (g) {
      h += '<div class="section-title"><span>' + esc(g.group) + '</span></div><div class="sos-grid">';
      g.items.forEach(function (it) {
        h += '<a class="card sos-tile ' + (it.tone || '') + '" href="#/sos/' + it.key + '"><span class="ico">' + icon(sosIcon(it)) + '</span><span class="t">' + esc(sosTitle(it)) + '</span>' + (it.sub ? '<span class="s">' + esc(it.sub) + '</span>' : '') + '</a>';
      });
      h += '</div>';
    });
    h += '</div>';
    paint(h);
  }

  function pageSosDetail(key) {
    var it = SOS_MAP[key];
    if (!it && DATA.flows[key]) it = { key: key, flow: key };
    if (!it) return pageNotFound();
    var title = sosTitle(it);
    setBar({ tab: 'sos', title: title, back: true, sos: true });
    var h = '<div class="big-text">';
    if (it.flow) {
      h += renderFlow(it.flow);
    } else {
      var src = NODES[it.src];
      h += '<div class="sos-detail-head"><span class="ico">' + icon(sosIcon(it)) + '</span><div><h1>' + esc(title) + '</h1><div class="muted small">' + esc(unitPath(it.src)) + '</div></div></div>';
      if (it.key === 'cpr') h += aedCard();
      h += '<article class="card doc">' + renderBlocks(sosBlocks(it)) + '</article>';
      h += '<a class="f-src" href="#/r/' + it.src + '">' + icon('book') + '查看完整原文：' + esc(src.node.title) + '</a>';
    }
    var c = CFG.emergencyContacts || [];
    h += '<div class="sticky-call">' + c.slice(0, 2).map(function (x) {
      return '<a class="btn ' + (x.tone === 'red' ? 'red' : '') + '" href="' + telHref(x.number) + '">' + icon('phone') + esc(x.label.split('・')[0]) + ' ' + esc(x.number) + '</a>';
    }).join('') + '</div></div>';
    paint(h);
  }

  var AED_URL = 'https://tw-aed.mohw.gov.tw/';
  function aedCard() {
    return '<a class="card aed-link" href="' + AED_URL + '" target="_blank" rel="noopener"><span class="ico">' + icon('heart') + '</span><span class="txt"><span class="t">查詢附近 AED</span><span class="s">衛福部公共場所 AED 急救資訊網・需連網</span></span>' + icon('chev-r') + '</a>';
  }

  /* ---------------- 頁面：搜尋 ---------------- */
  var SEARCH_INDEX = null;
  function buildIndex() {
    SEARCH_INDEX = [];
    UNITS.forEach(function (u) {
      var n = NODES[u];
      SEARCH_INDEX.push({ u: u, t: n.node.title, n: norm(n.node.title), title: true });
      n.node.blocks.forEach(function (t, i) {
        t = plain(t);
        if (t.charAt(0) === '@') {
          if (t.indexOf('@img:') === 0) { var cap = t.split('|')[1] || ''; SEARCH_INDEX.push({ u: u, t: cap, n: norm(cap), i: i }); }
          return;
        }
        SEARCH_INDEX.push({ u: u, t: t, n: norm(t), i: i });
      });
    });
    Object.keys(DATA.flows).forEach(function (k) {
      var f = DATA.flows[k];
      var text = f.title + '：' + f.steps.map(function (s) { return s.items ? s.items.join('、') : s.q + ' ' + s.options.map(function (o) { return o.label + ' ' + o.steps.join('、'); }).join(' '); }).join(' → ');
      SEARCH_INDEX.push({ flow: k, t: text, n: norm(text) });
    });
  }
  var SUGGEST = ['酒測', '血壓', '滅火器', '堆高機', 'CPR', '中暑', '霸凌', '承攬', '局限空間', '危險品', '颱風', '安全帽'];

  function pageSearch(q) {
    setBar({ tab: 'search', title: '搜尋守則' });
    var h = '<div class="search-box"><label class="search-field">' + icon('search') + '<span class="sr-only">搜尋關鍵字</span><input id="q" type="search" enterkeyhint="search" autocomplete="off" placeholder="輸入關鍵字，例如：酒測、滅火器" value="' + esc(q || '') + '"></label></div><div id="results"></div>';
    paint(h);
    var input = document.getElementById('q');
    var timer;
    input.addEventListener('input', function () {
      clearTimeout(timer);
      timer = setTimeout(function () {
        history.replaceState(null, '', '#/search' + (input.value ? '?q=' + encodeURIComponent(input.value) : ''));
        showResults(input.value);
      }, 160);
    });
    input.addEventListener('keydown', function (e) { if (e.key === 'Enter') { input.blur(); rememberSearch(input.value); } });
    showResults(q || '');
    if (!q) setTimeout(function () { input.focus(); }, 50);
  }
  function rememberSearch(q) {
    q = (q || '').trim(); if (!q) return;
    state.searches = [q].concat(state.searches.filter(function (x) { return x !== q; })).slice(0, 8); save();
  }
  function showResults(q) {
    var box = document.getElementById('results');
    q = (q || '').trim();
    if (!q) {
      var h = '';
      if (state.searches.length) h += '<div class="section-title" style="margin-top:6px"><span>最近搜尋</span><a href="javascript:void 0" data-act="clear-searches">清除</a></div><div class="chips">' + state.searches.map(chip).join('') + '</div>';
      h += '<div class="section-title"><span>常用關鍵字</span></div><div class="chips">' + SUGGEST.map(chip).join('') + '</div>';
      box.innerHTML = h;
      return;
    }
    if (!SEARCH_INDEX) buildIndex();
    var terms = norm(q).split(/[,，、]/).filter(Boolean);
    var groups = {}, order = [], flows = [];
    SEARCH_INDEX.forEach(function (e) {
      for (var i = 0; i < terms.length; i++) if (e.n.indexOf(terms[i]) < 0) return;
      if (e.flow) { flows.push(e); return; }
      if (!groups[e.u]) { groups[e.u] = { title: false, hits: [] }; order.push(e.u); }
      if (e.title) groups[e.u].title = true; else groups[e.u].hits.push(e);
    });
    order.sort(function (a, b) { return (groups[b].title - groups[a].title) || (groups[b].hits.length - groups[a].hits.length) || (NODES[a].index - NODES[b].index); });
    var total = order.reduce(function (s, u) { return s + Math.max(1, groups[u].hits.length); }, 0) + flows.length;
    if (!total) {
      box.innerHTML = '<div class="empty-state">' + icon('search') + '找不到「' + esc(q) + '」<br><span class="small">試試較短的關鍵字，或改用同義詞</span></div>';
      return;
    }
    var hl = q.replace(/[,，、]/g, ' ');
    var h = '<div class="result-meta">共 ' + total + ' 筆結果，分布在 ' + (order.length + flows.length) + ' 個主題</div>';
    if (flows.length) {
      h += '<div class="card" style="margin-bottom:12px">' + flows.map(function (f) {
        return '<a class="hit" href="#/sos/' + f.flow + '"><div class="h">緊急流程</div><div class="s">' + markQuery(esc(snip(f.t, terms[0])), hl) + '</div></a>';
      }).join('') + '</div>';
    }
    order.slice(0, 80).forEach(function (u) {
      var g = groups[u];
      var href = '#/r/' + u + '?q=' + encodeURIComponent(hl);
      h += '<div class="card" style="margin-bottom:12px"><a class="hit" href="' + href + '"><div class="h">' + esc(unitPath(u)) + '</div><div class="s" style="font-weight:750">' + markQuery(esc(unitLabel(u)), hl) + '</div></a>';
      g.hits.slice(0, 3).forEach(function (e) {
        h += '<a class="hit" href="' + href + '"><div class="s">' + markQuery(esc(snip(e.t, terms[0])), hl) + '</div></a>';
      });
      if (g.hits.length > 3) h += '<a class="hit small muted" href="' + href + '">還有 ' + (g.hits.length - 3) + ' 筆相符內容…</a>';
      h += '</div>';
    });
    box.innerHTML = h;
  }
  function chip(t) { return '<button class="chip" type="button" data-q="' + esc(t) + '">' + esc(t) + '</button>'; }
  function snip(text, term) {
    var n = text.replace(/\s+/g, '');
    var i = norm(n).indexOf(term);
    if (n.length <= 70 || i < 0) return n.length > 90 ? n.slice(0, 88) + '…' : n;
    var s = Math.max(0, i - 24);
    return (s > 0 ? '…' : '') + n.slice(s, s + 70) + (s + 70 < n.length ? '…' : '');
  }
  document.addEventListener('click', function (e) {
    var c = e.target.closest('[data-q]');
    if (c) { var inp = document.getElementById('q'); inp.value = c.dataset.q; rememberSearch(c.dataset.q); inp.dispatchEvent(new Event('input')); }
  });

  /* ---------------- 頁面：我的 ---------------- */
  function pageMe() {
    setBar({ tab: 'me', title: '我的' });
    var role = state.role && roleById(state.role);
    var h = '<div class="card">';
    h += '<div class="setting"><div class="lab">' + icon('badge') + '我的職務</div><div class="desc">首頁會依職務顯示相關守則與每日提醒</div><div class="role-pick">' +
      ROLES.map(function (r) { return '<button type="button" data-role="' + r.id + '" aria-pressed="' + (state.role === r.id) + '">' + icon(r.icon) + esc(r.name) + '</button>'; }).join('') + '</div></div>';
    h += '<div class="setting"><div class="lab">' + icon('text') + '字體大小</div><div class="seg" role="group" aria-label="字體大小">' +
      ['小', '標準', '大', '特大'].map(function (l, i) { return '<button type="button" data-font="' + i + '" aria-pressed="' + (state.fontScale === i) + '" style="font-size:' + (0.85 + i * 0.12) + 'rem">' + l + '</button>'; }).join('') + '</div></div>';
    h += '<div class="setting"><div class="lab">' + icon('moon') + '外觀</div><div class="desc">夜間行車時建議使用深色模式</div><div class="seg" role="group" aria-label="外觀">' +
      [['auto', '跟隨系統'], ['light', '淺色'], ['dark', '深色']].map(function (t) { return '<button type="button" data-theme="' + t[0] + '" aria-pressed="' + (state.theme === t[0]) + '">' + t[1] + '</button>'; }).join('') + '</div></div>';
    h += '<div class="setting switch-row"><div class="txt"><div class="lab">' + icon('flag') + '標示重點字詞</div><div class="desc">以<span class="kw">紅字</span>標示「禁止、不得」等字詞，<span class="num">粗體</span>標示數值</div></div><label class="switch"><input type="checkbox" data-act="hl"' + (state.highlight ? ' checked' : '') + ' aria-label="標示重點字詞"><span></span></label></div>';
    h += '</div>';

    // 書籤
    var bm = state.bookmarks.filter(function (id) { return NODES[id]; });
    h += '<div class="section-title"><span>我的書籤</span></div><div class="card">';
    if (bm.length) h += '<div class="list">' + bm.map(function (id) { return rowLink('#/r/' + id, unitLabel(id), unitPath(id), 'star', 'amber'); }).join('') + '</div>';
    else h += '<p class="card-pad muted small">在閱讀頁右上角點「☆」即可加入書籤。</p>';
    h += '</div>';

    // 我的緊急電話
    h += '<div class="section-title"><span>我的緊急電話</span><a href="javascript:void 0" data-act="add-contact">＋新增</a></div><div class="card">';
    if (state.myContacts.length) {
      h += '<div class="list">' + state.myContacts.map(function (c, i) {
        return '<div class="row" style="cursor:default"><span class="ico">' + icon('phone') + '</span><span class="txt"><span class="t1" style="display:block">' + esc(c.label) + '</span><span class="t2" style="display:block">' + esc(c.number) + '</span></span><button class="icon-btn" type="button" data-act="del-contact" data-i="' + i + '" aria-label="刪除 ' + esc(c.label) + '" style="color:var(--text-3)">' + icon('trash') + '</button></div>';
      }).join('') + '</div>';
    } else h += '<p class="card-pad muted small">可加入值班調度、單位主管等電話，會顯示在「緊急」頁的一鍵撥號區。資料只存在這支手機。</p>';
    h += '</div>';

    // 其他
    h += '<div class="section-title"><span>其他</span></div><div class="card"><div class="list">';
    if (!isStandalone()) h += '<button class="row" type="button" data-act="install"><span class="ico">' + icon('download') + '</span><span class="txt"><span class="t1" style="display:block">安裝到手機主畫面</span><span class="t2" style="display:block">安裝後可離線使用</span></span>' + icon('chev-r', 'go') + '</button>';
    h += rowLink('#/contacts', '申訴與聯絡管道', '職場暴力申訴專線、公司聯絡資訊', 'phone', 'blue');
    h += rowLink('#/about', '關於本守則', DATA.meta.versionLabel + '・App 版本 ' + APP_VERSION, 'info', 'blue');
    h += '</div></div>';
    paint(h);
  }

  function pageContacts() {
    setBar({ tab: 'me', title: '申訴與聯絡管道', back: true });
    var h = '<div class="card"><div class="list">';
    (CFG.otherContacts || []).forEach(function (c) {
      if (c.email) h += '<a class="row" href="mailto:' + esc(c.email) + '"><span class="ico blue">' + icon('info') + '</span><span class="txt"><span class="t1" style="display:block">' + esc(c.label) + '</span><span class="t2" style="display:block">' + esc(c.email) + '</span></span></a>';
      else if (c.fax) h += '<div class="row" style="cursor:default"><span class="ico blue">' + icon('info') + '</span><span class="txt"><span class="t1" style="display:block">' + esc(c.label) + '</span><span class="t2" style="display:block">' + esc(c.number) + '</span></span></div>';
      else h += '<a class="row" href="' + telHref(c.number) + '"><span class="ico blue">' + icon('phone') + '</span><span class="txt"><span class="t1" style="display:block">' + esc(c.label) + '</span><span class="t2" style="display:block">' + esc(c.number) + '</span></span></a>';
    });
    h += '</div></div><div class="section-title"><span>公司資訊</span></div><div class="card card-pad"><dl class="kv"><dt>公司</dt><dd>' + esc(DATA.meta.company) + '</dd><dt>地址</dt><dd>' + esc(DATA.meta.address) + '</dd><dt>電話</dt><dd><a href="' + telHref(DATA.meta.tel) + '">' + esc(DATA.meta.tel) + '</a></dd><dt>傳真</dt><dd>' + esc(DATA.meta.fax) + '</dd></dl></div>';
    h += '<p class="muted small" style="margin:12px 2px">申訴管道出處：<a href="#/r/c1-s11-i2">第一章第十一節第二項 執行職務遭受不法侵害預防管理</a></p>';
    paint(h);
  }

  function pageAbout() {
    setBar({ tab: 'me', title: '關於本守則', back: true });
    var m = DATA.meta;
    var h = '<div class="card card-pad"><h2 style="font-size:1.2rem">' + esc(m.docTitle) + '</h2><p class="muted small" style="margin-top:2px">' + esc(m.company) + '</p>' +
      '<dl class="kv" style="margin-top:12px"><dt>版本</dt><dd>' + esc(m.versionLabel) + '</dd>' + (m.baseVersion ? '<dt>原版本</dt><dd>' + esc(m.baseVersion) + '</dd>' : '') + '<dt>備查</dt><dd>' + esc(m.filing) + '（' + esc(m.filedDate) + '）</dd>' +
      (m.revisedBasis ? '<dt>法令基準</dt><dd>' + esc(m.revisedBasis) + '</dd>' : '') + '<dt>App</dt><dd>' + APP_VERSION + '</dd></dl></div>';
    h += '<div class="section-title"><span>使用須知</span></div><div class="card card-pad small" style="color:var(--text-2)">' +
      (REV ? '<p>本 App 內容依公司《安全衛生工作守則》' + esc(m.baseVersion) + '原文數位化，並依 ' + esc(m.revisedBasis) + ' 之現行法令修訂 ' + REV_N + ' 項（<a href="#/rev">查看修訂說明</a>）；修訂條文以藍色標記。' + esc(REV.status) + '如與公司正式公告之版本不一致，以公司正式公告為準。</p>'
        : '<p>本 App 內容依公司《安全衛生工作守則》原文數位化，條文未經改寫。如與公司正式公告之紙本或最新版本不一致，以公司正式公告為準。</p>') +
      '<p style="margin-top:8px">流程圖已改繪為手機易讀的步驟式流程，內容與原流程圖相同；「重點字詞標示」僅為閱讀輔助。</p>' +
      '<p style="margin-top:8px">「我的職務」、書籤、我的緊急電話等設定只儲存在本手機，不會上傳。</p></div>';
    h += '<div class="section-title"><span>數位化校訂說明</span></div><div class="card card-pad"><p class="small muted">以下為轉檔時修正的排版問題（不涉及法令修訂）：</p><ol class="fixes">' +
      DATA.fixes.map(function (f) { return '<li>' + esc(f) + '</li>'; }).join('') + '<li>各處跨頁斷行已接回原句；流程圖改為互動式步驟。</li></ol></div>';
    h += '<div class="section-title"><span>維護</span></div><div class="card"><div class="list">' +
      '<button class="row" type="button" data-act="check-update"><span class="ico">' + icon('refresh') + '</span><span class="txt"><span class="t1" style="display:block">檢查更新</span><span class="t2" style="display:block">連網時會自動檢查新版本</span></span></button>' +
      '<button class="row" type="button" data-act="reset"><span class="ico red">' + icon('trash') + '</span><span class="txt"><span class="t1" style="display:block">清除本機資料</span><span class="t2" style="display:block">書籤、設定、最近閱讀將被清除</span></span></button>' +
      '</div></div>';
    paint(h);
  }

  function pageNotFound() {
    setBar({ tab: '', title: '找不到頁面', back: true });
    paint('<div class="empty-state">' + icon('info') + '找不到這個頁面<br><a class="btn" style="margin-top:14px" href="#/">回首頁</a></div>');
  }

  /* ---------------- 底部選單（sheet） ---------------- */
  function sheet(html, onMount) {
    var root = document.getElementById('sheet-root');
    root.innerHTML = '<div class="sheet-back"><div class="sheet" role="dialog" aria-modal="true"><div class="grab"></div>' + html + '</div></div>';
    var back = root.firstChild;
    function close() { root.innerHTML = ''; document.removeEventListener('keydown', esc_); }
    function esc_(e) { if (e.key === 'Escape') close(); }
    back.addEventListener('click', function (e) { if (e.target === back || e.target.closest('[data-close]')) close(); });
    document.addEventListener('keydown', esc_);
    if (onMount) onMount(back.querySelector('.sheet'), close);
    var f = back.querySelector('input,button'); if (f) setTimeout(function () { f.focus(); }, 30);
    return close;
  }

  function openRolePicker(first) {
    sheet('<h2>' + (first ? '歡迎使用安全衛生工作守則' : '選擇您的職務') + '</h2><p class="lead">選擇職務後，首頁會優先顯示與您工作相關的守則。之後可在「我的」頁面更改。</p>' +
      '<div class="role-pick">' + ROLES.map(function (r) { return '<button type="button" data-pick="' + r.id + '" aria-pressed="' + (state.role === r.id) + '">' + icon(r.icon) + esc(r.name) + '</button>'; }).join('') + '</div>' +
      '<div class="actions"><button class="btn ghost" type="button" data-close>' + (first ? '先略過' : '取消') + '</button></div>',
      function (el, close) {
        el.addEventListener('click', function (e) {
          var b = e.target.closest('[data-pick]');
          if (!b) return;
          state.role = b.dataset.pick; save(); close(); route();
          toast('已設定職務：' + roleById(state.role).name);
        });
      });
    state.onboarded = true; save();
  }

  function openAddContact() {
    sheet('<h2>新增緊急電話</h2><p class="lead">例如：值班調度、單位主管。只會存在這支手機。</p>' +
      '<form id="cform"><label class="field"><span>名稱</span><input name="label" required maxlength="20" placeholder="例如：值班調度"></label>' +
      '<label class="field"><span>電話號碼</span><input name="number" required inputmode="tel" maxlength="20" pattern="[0-9+\\-# ()]{3,20}" placeholder="例如：02-2959-9611"></label>' +
      '<div class="actions"><button class="btn ghost" type="button" data-close>取消</button><button class="btn" type="submit">儲存</button></div></form>',
      function (el, close) {
        el.querySelector('#cform').addEventListener('submit', function (e) {
          e.preventDefault();
          var fd = new FormData(e.target);
          state.myContacts.push({ label: String(fd.get('label')).trim(), number: String(fd.get('number')).trim() });
          save(); close(); route(true); toast('已新增緊急電話');
        });
      });
  }

  /* ---------------- 安裝 ---------------- */
  var deferredPrompt = null;
  window.addEventListener('beforeinstallprompt', function (e) { e.preventDefault(); deferredPrompt = e; });
  window.addEventListener('appinstalled', function () { deferredPrompt = null; toast('已安裝到主畫面'); });
  function isStandalone() { return (window.matchMedia && matchMedia('(display-mode: standalone)').matches) || navigator.standalone === true; }
  function isIOS() { return /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1); }
  function doInstall() {
    if (deferredPrompt) {
      deferredPrompt.prompt();
      deferredPrompt.userChoice.finally(function () { deferredPrompt = null; });
      return;
    }
    var ios = isIOS();
    sheet('<h2>安裝到手機主畫面</h2>' + (ios ?
      '<p class="lead">iPhone／iPad 請使用 Safari 開啟本頁，然後：</p><ol class="ios-steps"><li>點畫面下方的「分享」按鈕 ' + icon('share') + '</li><li>向下捲動，選擇「加入主畫面」</li><li>按右上角「加入」完成</li></ol>' :
      '<p class="lead">Android 請使用 Chrome 開啟本頁，然後：</p><ol class="ios-steps"><li>點右上角「⋮」選單</li><li>選擇「安裝應用程式」或「加到主畫面」</li><li>依畫面指示完成安裝</li></ol>') +
      '<p class="small muted" style="margin-top:12px">安裝後，第一次開啟會自動下載全部內容，之後沒有網路也能使用。</p><div class="actions"><button class="btn" type="button" data-close>知道了</button></div>');
  }

  /* ---------------- 圖片放大 ---------------- */
  function openLightbox(src, cap) {
    var el = document.createElement('div');
    el.className = 'lightbox';
    el.setAttribute('role', 'dialog');
    el.setAttribute('aria-label', cap);
    el.innerHTML = '<div class="bar"><span>' + esc(cap) + '</span><span><button class="icon-btn" type="button" data-lb="zoom" aria-label="放大縮小">' + icon('zoom') + '</button><button class="icon-btn" type="button" data-lb="close" aria-label="關閉">' + icon('close') + '</button></span></div><div class="stage"><img src="' + esc(src) + '" alt="' + esc(cap) + '"></div>';
    document.body.appendChild(el);
    function close() { el.remove(); document.removeEventListener('keydown', k); }
    function k(e) { if (e.key === 'Escape') close(); }
    document.addEventListener('keydown', k);
    el.addEventListener('click', function (e) {
      var b = e.target.closest('[data-lb]');
      if (b && b.dataset.lb === 'close') return close();
      if ((b && b.dataset.lb === 'zoom') || e.target.tagName === 'IMG') { el.classList.toggle('zoomed'); return; }
      if (e.target.classList.contains('stage')) close();
    });
    el.querySelector('[data-lb="close"]').focus();
  }

  /* ---------------- 共用點擊 ---------------- */
  document.addEventListener('click', function (e) {
    var a = e.target.closest('[data-act]');
    if (a) {
      var act = a.dataset.act;
      if (act === 'bookmark') {
        var id = a.dataset.id, i = state.bookmarks.indexOf(id);
        if (i >= 0) state.bookmarks.splice(i, 1); else state.bookmarks.unshift(id);
        save();
        var on = i < 0;
        a.classList.toggle('on', on); a.setAttribute('aria-pressed', on); a.setAttribute('aria-label', on ? '取消書籤' : '加入書籤');
        toast(on ? '已加入書籤' : '已移除書籤');
      } else if (act === 'share') {
        navigator.share({ title: unitLabel(a.dataset.id), text: '安全衛生工作守則：' + unitPath(a.dataset.id) + ' ' + unitLabel(a.dataset.id), url: location.href }).catch(function () {});
      } else if (act === 'tip-next') { tipOffset++; pageHome(); }
      else if (act === 'role') openRolePicker();
      else if (act === 'install') doInstall();
      else if (act === 'install-x') { state.installDismissed = true; save(); route(true); }
      else if (act === 'add-contact') openAddContact();
      else if (act === 'del-contact') {
        var c = state.myContacts[+a.dataset.i];
        if (c && confirm('刪除「' + c.label + '」？')) { state.myContacts.splice(+a.dataset.i, 1); save(); route(true); }
      } else if (act === 'clear-searches') { state.searches = []; save(); showResults(''); }
      else if (act === 'check-update') checkUpdate(true);
      else if (act === 'reset') {
        if (confirm('確定清除本機的書籤與設定？')) { localStorage.removeItem(STORE_KEY); location.hash = '#/'; location.reload(); }
      }
      return;
    }
    var r = e.target.closest('[data-role]');
    if (r) { state.role = r.dataset.role; save(); route(true); toast('已設定職務：' + roleById(state.role).name); return; }
    var f = e.target.closest('[data-font]');
    if (f && f.tagName === 'BUTTON') { state.fontScale = +f.dataset.font; save(); applyPrefs(); route(true); return; }
    var t = e.target.closest('button[data-theme]');
    if (t) { state.theme = t.dataset.theme; save(); applyPrefs(); route(true); return; }
  });
  document.addEventListener('change', function (e) {
    if (e.target.matches('[data-act="hl"]')) { state.highlight = e.target.checked; save(); applyPrefs(); }
  });

  function applyPrefs() {
    var d = document.documentElement;
    d.dataset.font = String(state.fontScale);
    d.dataset.theme = state.theme;
    d.dataset.hl = state.highlight ? '1' : '0';
  }
  if (window.matchMedia) {
    var mq = matchMedia('(prefers-color-scheme: dark)');
    var onMq = function () { document.documentElement.classList.toggle('sys-dark', mq.matches); };
    if (mq.addEventListener) mq.addEventListener('change', onMq); else if (mq.addListener) mq.addListener(onMq);
  }

  /* ---------------- 路由 ---------------- */
  function route(keepScroll) {
    var hash = location.hash.replace(/^#/, '') || '/';
    var qi = hash.indexOf('?');
    var path = qi >= 0 ? hash.slice(0, qi) : hash;
    var params = {};
    if (qi >= 0) hash.slice(qi + 1).split('&').forEach(function (kv) { var p = kv.split('='); params[decodeURIComponent(p[0])] = p[1] != null ? decodeURIComponent(p[1]) : ''; });
    var seg = path.split('/').filter(Boolean);
    var scrollY = window.scrollY;
    switch (seg[0]) {
      case undefined: pageHome(); break;
      case 'toc': seg[1] ? pageChapter(seg[1], seg[2]) : pageToc(); break;
      case 'r': pageReader(seg[1], 'intro' in params ? '__intro' : params.q); break;
      case 'policy': pagePolicy(); break;
      case 'role': pageRole(); break;
      case 'sos': seg[1] ? pageSosDetail(seg[1]) : pageSos(); break;
      case 'search': pageSearch(params.q); break;
      case 'me': pageMe(); break;
      case 'contacts': pageContacts(); break;
      case 'about': pageAbout(); break;
      case 'rev': pageRev(seg[1]); break;
      default: pageNotFound();
    }
    if (keepScroll === true) window.scrollTo(0, scrollY);
  }
  window.addEventListener('hashchange', function () { sessionStorage.setItem('sh-nav', '1'); route(); $view.focus({ preventScroll: true }); });

  /* ---------------- Service Worker ---------------- */
  var swReg = null;
  function onReady(fn) { if (document.readyState === 'complete') fn(); else window.addEventListener('load', fn); }
  function checkUpdate(manual) {
    if (!swReg) { if (manual) toast(location.protocol === 'file:' ? '本機預覽模式不支援更新' : '目前無法檢查更新'); return; }
    swReg.update().then(function () {
      if (manual && !swReg.waiting && !swReg.installing) toast('目前已是最新版本');
    }).catch(function () { if (manual) toast('目前離線，稍後再試'); });
  }
  function promptUpdate(worker) {
    toast('守則內容已更新', '立即套用', function () { worker.postMessage('SKIP_WAITING'); }, 600000);
  }
  if ('serviceWorker' in navigator && location.protocol !== 'file:') {
    onReady(function () {
      navigator.serviceWorker.register('sw.js').then(function (reg) {
        swReg = reg;
        if (reg.waiting && navigator.serviceWorker.controller) promptUpdate(reg.waiting);
        reg.addEventListener('updatefound', function () {
          var w = reg.installing;
          w.addEventListener('statechange', function () {
            if (w.state === 'installed') {
              if (navigator.serviceWorker.controller) promptUpdate(w);
              else toast('已完成離線下載，沒有網路也能使用');
            }
          });
        });
      }).catch(function () {});
      var reloading = false;
      navigator.serviceWorker.addEventListener('controllerchange', function () { if (!reloading) { reloading = true; location.reload(); } });
    });
  }

  /* ---------------- 啟動 ---------------- */
  if (window.SAFETY_IMG && window.SAFETY_IMG['cover.jpg']) document.documentElement.style.setProperty('--cover', 'url("' + window.SAFETY_IMG['cover.jpg'] + '")');
  applyPrefs();
  route();
  if (!state.onboarded) setTimeout(function () { openRolePicker(true); }, 400);
};
/* 未加密版本：資料已載入，直接啟動；加密版本由 js/boot.js 解鎖後啟動 */
if (window.SAFETY_DATA) window.__startSafetyApp();
