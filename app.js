/* ==========================================================================
   LuckyPick Today — 오늘의 사주로또
   Pure client-side app:
     1) 오늘의 일진(60갑자) 계산 → 대박 띠 TOP 3 + 띠별 추천 1게임
     2) 생년월일시 사주(4주) → 오행 분석 → 부족 오행 가중 + 통계 필터 엔진
     3) 결과 카드 이미지(Canvas PNG) 저장 & 공유
   All calculations run in the browser. No network requests, no personal data sent.
   ========================================================================== */
(function () {
  'use strict';

  /* ------------------------------------------------------------------------
     Constants
     ------------------------------------------------------------------------ */
  var STEMS_H = ['甲', '乙', '丙', '丁', '戊', '己', '庚', '辛', '壬', '癸'];
  var STEMS_K = ['갑', '을', '병', '정', '무', '기', '경', '신', '임', '계'];
  var BRANCHES_H = ['子', '丑', '寅', '卯', '辰', '巳', '午', '未', '申', '酉', '戌', '亥'];
  var BRANCHES_K = ['자', '축', '인', '묘', '진', '사', '오', '미', '신', '유', '술', '해'];
  var ZODIAC_K = ['쥐', '소', '호랑이', '토끼', '용', '뱀', '말', '양', '원숭이', '닭', '개', '돼지'];
  var ZODIAC_EMOJI = ['🐭', '🐮', '🐯', '🐰', '🐲', '🐍', '🐴', '🐑', '🐵', '🐔', '🐶', '🐷'];
  var STEM_EL = ['목', '목', '화', '화', '토', '토', '금', '금', '수', '수'];
  var BRANCH_EL = ['수', '토', '목', '목', '토', '화', '화', '토', '금', '금', '토', '수'];
  var ELS = ['목', '화', '토', '금', '수'];
  var EL_CYCLE = ['목', '화', '토', '금', '수']; // each generates the next
  var EL_HANJA = { 목: '木', 화: '火', 토: '土', 금: '金', 수: '水' };
  var EL_CLASS = { 목: 'mok', 화: 'hwa', 토: 'to', 금: 'geum', 수: 'su' };
  var EL_NUMBERS = { 목: [3, 8], 화: [2, 7], 토: [5, 0], 금: [4, 9], 수: [1, 6] };

  var EL_INFO = {
    목: {
      hanja: '木', color: '청록 · 그린', hex: '#5BC49A', dir: '동쪽',
      desc: '성장과 시작', advice: '새로운 시작과 배움에 좋은 기운이에요. 작은 시도 하나가 큰 흐름을 만들어요.'
    },
    화: {
      hanja: '火', color: '레드 · 코랄', hex: '#F0716B', dir: '남쪽',
      desc: '열정과 표현', advice: '열정과 표현력이 살아나는 날이에요. 마음을 드러낼수록 운이 따라요.'
    },
    토: {
      hanja: '土', color: '골드 · 머스터드', hex: '#E3B04B', dir: '중앙 · 남서쪽',
      desc: '안정과 중재', advice: '차분히 중심을 지키면 복이 쌓이는 날이에요. 사람 사이를 잇는 역할이 잘 맞아요.'
    },
    금: {
      hanja: '金', color: '화이트 · 실버', hex: '#C9D2E0', dir: '서쪽',
      desc: '결단과 정리', advice: '미뤄둔 일을 정리하고 결단하기 좋은 날이에요. 맺고 끊는 판단이 빛나요.'
    },
    수: {
      hanja: '水', color: '네이비 · 블랙', hex: '#6C9BFF', dir: '북쪽',
      desc: '지혜와 유연', advice: '흐름을 읽고 유연하게 움직일 때 기회가 와요. 지혜와 직관이 맑아지는 날이에요.'
    }
  };

  // 五虎遁·五鼠遁 등에 쓰는 상생/상극
  function generates(a, b) {
    return (a === '목' && b === '화') || (a === '화' && b === '토') || (a === '토' && b === '금') ||
           (a === '금' && b === '수') || (a === '수' && b === '목');
  }
  function controls(a, b) {
    return (a === '목' && b === '토') || (a === '화' && b === '금') || (a === '토' && b === '수') ||
           (a === '금' && b === '목') || (a === '수' && b === '화');
  }
  function generatorOf(el) { // el을 생(生)해주는 오행
    var i = EL_CYCLE.indexOf(el);
    return EL_CYCLE[(i - 1 + 5) % 5];
  }

  // 六合(육합): 子丑 寅亥 卯戌 辰酉 巳申 午未
  var LIUHE = [1, 0, 11, 10, 9, 8, 7, 6, 5, 4, 3, 2];
  // 三合(삼합): 申子辰 / 亥卯未 / 寅午戌 / 巳酉丑
  var SANHE = [[8, 0, 4], [11, 3, 7], [2, 6, 10], [5, 9, 1]];

  var WEEKDAYS_KO = ['일', '월', '화', '수', '목', '금', '토'];

  var ILGAN_DESC = [
    '갑목(甲木) · 큰 나무처럼 곧고 당당해요. 앞장서서 시작하는 리더의 기운.',
    '을목(乙木) · 덩굴처럼 유연하고 섬세해요. 사람 사이를 부드럽게 잇는 기운.',
    '병화(丙火) · 한낮의 태양처럼 밝고 열정적이에요. 주변을 환하게 비추는 기운.',
    '정화(丁火) · 촛불처럼 따뜻하고 섬세해요. 한곳을 깊이 파고드는 집중력.',
    '무토(戊土) · 큰 산처럼 묵직하고 믿음직해요. 중심을 지켜주는 안정의 기운.',
    '기토(己土) · 기름진 논밭처럼 다정하고 포용력이 있어요. 키워주고 돌보는 기운.',
    '경금(庚金) · 단단한 쇠처럼 결단력이 있고 의리가 있어요. 맺고 끊는 추진력.',
    '신금(辛金) · 보석처럼 섬세하고 감각적이에요. 완성도를 높이는 정교함.',
    '임수(壬水) · 큰 바다처럼 넓고 유연해요. 흐름을 읽고 받아들이는 지혜.',
    '계수(癸水) · 이슬비처럼 차분하고 직관적이에요. 스며들어 꿈을 이루는 기운.'
  ];

  /* ------------------------------------------------------------------------
     Language (KR / EN) — ?lang=en or the KR | EN toggle
     ------------------------------------------------------------------------ */
  var ZODIAC_EN = ['Rat', 'Ox', 'Tiger', 'Rabbit', 'Dragon', 'Snake', 'Horse', 'Goat', 'Monkey', 'Rooster', 'Dog', 'Pig'];
  var EL_EN = { 목: 'Wood', 화: 'Fire', 토: 'Earth', 금: 'Metal', 수: 'Water' };
  var EL_INFO_EN = {
    목: { color: 'Teal · Green', hex: '#5BC49A', dir: 'East', desc: 'growth and new beginnings',
      advice: 'A good day for fresh starts and learning. One small try can set a big flow in motion.' },
    화: { color: 'Red · Coral', hex: '#F0716B', dir: 'South', desc: 'passion and expression',
      advice: 'Passion and expression come alive today. Sharing how you feel brings luck.' },
    토: { color: 'Gold · Mustard', hex: '#E3B04B', dir: 'Center · Southwest', desc: 'stability and balance',
      advice: 'Stay steady and centered and luck builds up. You do well connecting people.' },
    금: { color: 'White · Silver', hex: '#C9D2E0', dir: 'West', desc: 'decisiveness and order',
      advice: 'A good day to clear what you put off and decide cleanly. Sharp judgment shines.' },
    수: { color: 'Navy · Blue', hex: '#6C9BFF', dir: 'North', desc: 'wisdom and flexibility',
      advice: 'Opportunity comes when you read the flow and move with it. Intuition is clear today.' }
  };
  var WEEKDAYS_EN = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];
  var MONTHS_EN = ['Jan', 'Feb', 'Mar', 'Apr', 'May', 'Jun', 'Jul', 'Aug', 'Sep', 'Oct', 'Nov', 'Dec'];
  var ILGAN_DESC_EN = [
    'Jia Wood (甲木) · Straight and confident like a tall tree — a leader who steps up first.',
    'Yi Wood (乙木) · Flexible and delicate like a vine — quietly connecting people.',
    'Bing Fire (丙火) · Bright and passionate like the midday sun — lighting up those around you.',
    'Ding Fire (丁火) · Warm and subtle like candlelight — deep focus on one thing.',
    'Wu Earth (戊土) · Steady and reliable like a great mountain — the energy of stability.',
    'Ji Earth (己土) · Gentle and embracing like rich farmland — the energy that nurtures.',
    'Geng Metal (庚金) · Decisive and loyal like hardened steel — the drive to settle things.',
    'Xin Metal (辛金) · Delicate and refined like a jewel — the precision that polishes.',
    'Ren Water (壬水) · Broad and flexible like the sea — the wisdom to read the flow.',
    'Gui Water (癸水) · Calm and intuitive like fine rain — the quiet force that fulfils dreams.'
  ];
  var MAIN_TAGS_EN = {
    육합: 'Harmony · best match',
    삼합: 'Trine · energy boost',
    상생: 'Support · nourished luck',
    동기: 'Same element · momentum',
    기본: 'Rising luck'
  };
  var MAIN_ADVICE_EN = {
    육합: 'Relationships and connections peak today — reach out first and share how you feel. A small bond can lead to big luck.',
    삼합: 'Joining forces with people on the same wavelength makes everything flow. Luck follows meetings, agreements and promises.',
    상생: 'Supportive energy flows in. Learning, new attempts and smart moves open up today.',
    동기: 'The same energy doubles your drive. A good day to push through what you have postponed.',
    기본: 'Energy flows quietly today. Keep a steady rhythm and good news will come.'
  };

  var STATIC_EN = {
    skip: 'Skip to my numbers',
    navToday: 'Today’s Pick',
    navSaju: 'My Numbers',
    todayGanjiLabel: 'Today',
    dailySaveBtn: 'Save today’s card',
    dailyShareBtn: 'Share',
    summaryToday: 'Today’s fortune details',
    sajuTitle: 'Pick numbers from your birth date',
    calLabel: 'Calendar',
    segSolar: 'Solar',
    segLunar: 'Lunar',
    leapText: 'Born in a leap lunar month',
    birthHourLabel: 'Birth time (2-hour branch)',
    hourUnknown: 'Unknown — use year/month/day only',
    hour0: 'Zi 子 · 23:00–01:00 (Rat)',
    hour1: 'Chou 丑 · 01:00–03:00 (Ox)',
    hour2: 'Yin 寅 · 03:00–05:00 (Tiger)',
    hour3: 'Mao 卯 · 05:00–07:00 (Rabbit)',
    hour4: 'Chen 辰 · 07:00–09:00 (Dragon)',
    hour5: 'Si 巳 · 09:00–11:00 (Snake)',
    hour6: 'Wu 午 · 11:00–13:00 (Horse)',
    hour7: 'Wei 未 · 13:00–15:00 (Goat)',
    hour8: 'Shen 申 · 15:00–17:00 (Monkey)',
    hour9: 'You 酉 · 17:00–19:00 (Rooster)',
    hour10: 'Xu 戌 · 19:00–21:00 (Dog)',
    hour11: 'Hai 亥 · 21:00–23:00 (Pig)',
    genderLabel: 'Gender',
    male: 'Male',
    female: 'Female',
    submitBtn: 'Get my numbers',
    formNote: 'Your input stays in this browser only — nothing is sent to a server. Lunar dates use the KARI conversion table.',
    statsSummary: 'Full-history draw analysis & filter rules',
    freqTitle: 'Draw frequency by number',
    freqTag: 'draws 1–1256',
    mostFreq: 'Most drawn',
    leastFreq: 'Least drawn',
    recentTitle: 'Last 5 draws',
    filterTitle: 'Statistical filters applied',
    footerDisclaimer: 'For entertainment & statistical reference only. Not affiliated with Donghaeng Lottery; no prize guarantee. Lotto 6/45 draws are independent — every combination has the same chance. Gambling support (Korea): 1336.',
    footerAbout: 'About',
    footerPrivacy: 'Privacy Policy',
    footerData: 'Full-history draw analysis · updated 2026-12-26'
  };
  var STATIC_HTML_EN = {
    todayTitle: 'Today’s Lucky Zodiacs <span class="gold">TOP 3</span>',
    sajuSub: 'Enter your birth date to get <strong>today’s 1 pick + 5 picks for this week’s draw</strong>.',
    statsIntro: 'Filters used by the picker and the distribution of <span id="statBasis">draws 1–1256</span>. Each draw is independent, so statistics do not predict the next draw.',
    freqNote: 'Long-run gaps stay within chance (±12 draws), so frequency is only a <strong>±10% micro-weight</strong>.',
    recentNote: 'Basis: <span id="recentBasis">draw #1256 · 2026-12-26</span>. Counted from the 1–1255 dataset cross-checked across three public sources plus the official #1256 result.',
    filter1: '<strong>3–4 of 5 ranges</strong> · numbers spread across 3–4 of 1–10 / 11–20 / 21–30 / 31–40 / 41–45 (actual 84.9%)',
    filter2: '<strong>Odd:even 2:4 to 4:2</strong> · excludes lopsided 5:1 or 6:0 sets (actual 82.5%)',
    filter3: '<strong>Low:high 2:4 to 4:2</strong> · low 1–22 / high 23–45 (actual 80.8%)',
    filter4: '<strong>Sum 100–175</strong> · average 138.3, middle 50% between 117 and 160 (actual 77.6%)',
    filter5: '<strong>No 3-in-a-row</strong> (e.g. 12·13·14) · excludes 3+ consecutive numbers (94.6% of draws)',
    filter6: '<strong>Saju element weighting</strong> · boosts last digits of lacking elements (Water 1·6 / Fire 2·7 / Wood 3·8 / Metal 4·9 / Earth 5·0)'
  };

  var LANG = 'ko';
  function isEn() { return LANG === 'en'; }
  function L(ko, en) { return isEn() ? en : ko; }
  function zodiacName(branch) { return isEn() ? ZODIAC_EN[branch] : ZODIAC_K[branch]; }
  function elName(el) { return isEn() ? EL_EN[el] : el; }
  function elInfo(el) {
    var src = isEn() ? EL_INFO_EN[el] : EL_INFO[el];
    return { hanja: EL_HANJA[el], color: src.color, hex: src.hex, dir: src.dir, desc: src.desc, advice: src.advice };
  }
  function mainTagOf(k) { return isEn() ? MAIN_TAGS_EN[k] : MAIN_TAGS[k]; }
  function mainAdviceOf(k) { return isEn() ? MAIN_ADVICE_EN[k] : MAIN_ADVICE[k]; }

  var DATA = window.LOTTO_DATA || {
    updatedRound: 1256, updatedDate: '2026-12-26', totalDraws: 1256,
    freq: new Array(45).fill(167), lastSeen: new Array(45).fill(1256),
    recent: [],
    stats: { seg34: 84.9, odd24: 82.5, low24: 80.8, sum100: 77.6, no3consec: 94.6, avgSum: 138.3 },
    top: [{ n: 34, c: 188 }], bottom: [{ n: 9, c: 139 }]
  };
  var KLC = window.KoreanLunarCalendar || null;

  /* ------------------------------------------------------------------------
     Small helpers
     ------------------------------------------------------------------------ */
  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function pad2(n) { return (n < 10 ? '0' : '') + n; }
  function dateKeyOf(y, m, d) { return y + '-' + pad2(m) + '-' + pad2(d); }
  function toSeoulYMD(dateObj) {
    var t = dateObj.getTime() + 9 * 3600 * 1000; // KST is UTC+9 (no DST)
    var d = new Date(t);
    return { y: d.getUTCFullYear(), m: d.getUTCMonth() + 1, d: d.getUTCDate(), dow: d.getUTCDay(), hh: d.getUTCHours(), mm: d.getUTCMinutes() };
  }
  // 로또 회차 주(일요일~토요일) 계산 — 띠별 추천 번호는 이 회차 번호에 고정된다.
  // 예: 2026-12-27(일)~2027-01-02(토) → 제1257회. updatedRound(1256, 2026-12-26) 기준으로 역산.
  function drawWeekOf(y, m, d, dow) {
    var addDays = (6 - dow + 7) % 7; // 다음(또는 오늘) 토요일까지
    var sat = new Date(Date.UTC(y, m - 1, d + addDays));
    var sun = new Date(sat.getTime() - 6 * 86400000);
    var u = String(DATA.updatedDate || '2026-12-26').split('-').map(Number);
    var uMs = Date.UTC(u[0], u[1] - 1, u[2]);
    var diff = Math.round((sat.getTime() - uMs) / 86400000);
    var round = DATA.updatedRound + Math.round(diff / 7);
    function md(dt) { return (dt.getUTCMonth() + 1) + '/' + dt.getUTCDate(); }
    return {
      round: round,
      key: 'round-' + round,
      range: md(sun) + '~' + md(sat),
      satLabel: sat.getUTCFullYear() + '-' + pad2(sat.getUTCMonth() + 1) + '-' + pad2(sat.getUTCDate())
    };
  }
  function koreanDateLabel(y, m, d, dow) {
    if (isEn()) return MONTHS_EN[m - 1] + ' ' + d + ', ' + y + ' (' + WEEKDAYS_EN[dow] + ')';
    return y + '년 ' + m + '월 ' + d + '일 (' + WEEKDAYS_KO[dow] + ')';
  }
  function dowName(dow) { return isEn() ? WEEKDAYS_EN[dow] : WEEKDAYS_KO[dow]; }

  // 60갑자 번호 → 한글/한자
  function pillarOf(stem, branch) {
    return {
      stem: stem, branch: branch,
      hanja: STEMS_H[stem] + BRANCHES_H[branch],
      ko: STEMS_K[stem] + BRANCHES_K[branch]
    };
  }

  /* ------------------------------------------------------------------------
     Calendar & saju math
     ------------------------------------------------------------------------ */
  // Julian Day Number (Gregorian calendar)
  function jdn(y, m, d) {
    var a = Math.floor((14 - m) / 12);
    var y2 = y + 4800 - a;
    var m2 = m + 12 * a - 3;
    return d + Math.floor((153 * m2 + 2) / 5) + 365 * y2 + Math.floor(y2 / 4) - Math.floor(y2 / 100) + Math.floor(y2 / 400) - 32045;
  }
  // 일진(日辰) 60갑자 index: 0 = 甲子. Anchor verified: 2000-01-01 = 戊午(54), 2024-01-01 = 甲子(0), 2026-12-28 = 丙子(12)
  function dayIndexOf(y, m, d) {
    return (((jdn(y, m, d) + 49) % 60) + 60) % 60;
  }

  // 입춘(2월 4일경)을 한 해의 경계로 봄
  function sajuYearOf(y, m, d) {
    return (m < 2 || (m === 2 && d < 4)) ? y - 1 : y;
  }
  function yearPillarOf(y, m, d) {
    var sy = sajuYearOf(y, m, d);
    var idx = (((sy - 4) % 60) + 60) % 60;
    return { stem: idx % 10, branch: idx % 12, index: idx, sajuYear: sy };
  }

  // 월지: 절기 입절일(근사) 기준. 寅月=입춘(2/4) 부터 한 달 간격.
  function monthBranchIdx(m, d) {
    var starts = { 1: 6, 2: 4, 3: 6, 4: 5, 5: 6, 6: 6, 7: 7, 8: 8, 9: 8, 10: 8, 11: 7, 12: 7 }; // 소한·입춘·경칩·청명·입하·망종·소서·입추·백로·한로·입동·대설
    var after = d >= starts[m];
    if (m === 1) return after ? 1 : 0; // 丑 or 子
    if (m === 2) return after ? 2 : 1; // 寅 or 丑
    return after ? (m % 12) : ((m - 1) % 12);
  }
  function monthPillarOf(y, m, d) {
    var yp = yearPillarOf(y, m, d);
    var branch = monthBranchIdx(m, d);
    var k = (branch - 2 + 12) % 12; // 寅月 = 0
    var stem = ((yp.stem % 5) * 2 + 2 + k) % 10; // 五虎遁
    return { stem: stem, branch: branch };
  }
  function hourPillarOf(dayStem, hourBranch) {
    var stem = ((dayStem % 5) * 2 + hourBranch) % 10; // 五鼠遁
    return { stem: stem, branch: hourBranch };
  }

  // 4주 계산. hourBranch: 0~11 (子~亥) or null(모름)
  function getSaju(y, m, d, hourBranch) {
    var yp = yearPillarOf(y, m, d);
    var mp = monthPillarOf(y, m, d);
    var di = dayIndexOf(y, m, d);
    var dp = { stem: di % 10, branch: di % 12, index: di };
    var hp = (hourBranch === null || hourBranch === undefined) ? null : hourPillarOf(dp.stem, hourBranch);
    return {
      year: pillarOf(yp.stem, yp.branch),
      month: pillarOf(mp.stem, mp.branch),
      day: pillarOf(dp.stem, dp.branch),
      hour: hp ? pillarOf(hp.stem, hp.branch) : null,
      dayIndex: di
    };
  }

  function countElements(saju) {
    var counts = { 목: 0, 화: 0, 토: 0, 금: 0, 수: 0 };
    var pillars = [saju.year, saju.month, saju.day];
    if (saju.hour) pillars.push(saju.hour);
    pillars.forEach(function (p) {
      counts[STEM_EL[p.stem]] += 1;
      counts[BRANCH_EL[p.branch]] += 1;
    });
    return counts;
  }

  function analyzeElements(counts, total) {
    var min = Math.min.apply(null, ELS.map(function (e) { return counts[e]; }));
    var max = Math.max.apply(null, ELS.map(function (e) { return counts[e]; }));
    var avg = total / 5;
    var primary = (max === min) ? [] : ELS.filter(function (e) { return counts[e] === min; });
    var secondary = (max === min) ? [] : ELS.filter(function (e) { return primary.indexOf(e) === -1 && counts[e] < avg; });
    var excess = (max === min) ? [] : ELS.filter(function (e) { return counts[e] === max; });
    return { min: min, max: max, avg: avg, primary: primary, secondary: secondary, excess: excess };
  }

  // 음력 → 양력 (KARI 기준 변환표, korean-lunar-calendar)
  function lunarToSolar(y, m, d, isLeap) {
    if (!KLC) return null;
    try {
      var cal = new KLC();
      var ok = cal.setLunarDate(y, m, d, !!isLeap);
      if (!ok) return null;
      var s = cal.getSolarCalendar();
      return { y: s.year, m: s.month, d: s.day };
    } catch (e) { return null; }
  }
  function solarToLunar(y, m, d) {
    if (!KLC) return null;
    try {
      var cal = new KLC();
      if (!cal.setSolarDate(y, m, d)) return null;
      return cal.getLunarCalendar();
    } catch (e) { return null; }
  }

  /* ------------------------------------------------------------------------
     Seeded RNG + recommendation engine
     ------------------------------------------------------------------------ */
  function xmur3(str) {
    var h = 1779033703 ^ str.length;
    for (var i = 0; i < str.length; i++) {
      h = Math.imul(h ^ str.charCodeAt(i), 3432918353);
      h = (h << 13) | (h >>> 19);
    }
    return function () {
      h = Math.imul(h ^ (h >>> 16), 2246822507);
      h = Math.imul(h ^ (h >>> 13), 3266489909);
      h ^= h >>> 16;
      return h >>> 0;
    };
  }
  function mulberry32(a) {
    return function () {
      a |= 0; a = (a + 0x6D2B79F5) | 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }
  function rngFrom(seedStr) { return mulberry32(xmur3(String(seedStr))()); }

  // 끝수 → 오행: 1·6 수 / 2·7 화 / 3·8 목 / 4·9 금 / 5·0 토
  function elementOfNumber(n) {
    return ['토', '수', '화', '목', '금'][n % 5];
  }

  // 사주 부족 오행 가중 + 역대 빈도 미세 가중(±10% 이내)
  function buildNumberWeights(primary, secondary, excess) {
    var mean = (DATA.totalDraws * 6) / 45;
    var weights = new Array(45);
    for (var n = 1; n <= 45; n++) {
      var w = 1;
      var el = elementOfNumber(n);
      if (primary.indexOf(el) !== -1) w += 2.4;
      else if (secondary.indexOf(el) !== -1) w += 1.1;
      else if (excess.indexOf(el) !== -1) w *= 0.86;
      var f = DATA.freq[n - 1];
      w *= 1 + ((f - mean) / mean) * 0.32; // 실측 최대 ±4% 수준
      weights[n - 1] = Math.max(0.2, w);
    }
    return weights;
  }

  function weightedSample(rng, weights, k) {
    var pool = [];
    for (var i = 0; i < 45; i++) pool.push({ n: i + 1, w: weights[i] });
    var out = [];
    for (var t = 0; t < k; t++) {
      var total = 0;
      for (var j = 0; j < pool.length; j++) total += pool[j].w;
      var r = rng() * total;
      var idx = 0;
      for (; idx < pool.length - 1; idx++) {
        r -= pool[idx].w;
        if (r <= 0) break;
      }
      out.push(pool[idx].n);
      pool.splice(idx, 1);
    }
    return out.sort(function (a, b) { return a - b; });
  }

  function comboInfo(nums) {
    var segs = {};
    var segCount = 0;
    var odd = 0, low = 0, sum = 0;
    for (var i = 0; i < nums.length; i++) {
      var n = nums[i];
      var sg = Math.floor((n - 1) / 10);
      if (!segs[sg]) { segs[sg] = 1; segCount++; }
      if (n % 2 === 1) odd++;
      if (n <= 22) low++;
      sum += n;
    }
    var three = false;
    for (var j = 0; j < nums.length - 2; j++) {
      if (nums[j + 1] === nums[j] + 1 && nums[j + 2] === nums[j] + 2) { three = true; break; }
    }
    return { segs: segCount, odd: odd, even: nums.length - odd, low: low, high: nums.length - low, sum: sum, three: three };
  }

  // 실제 1~1256회 통계 필터
  function passesFilters(nums) {
    var c = comboInfo(nums);
    return c.segs >= 3 && c.segs <= 4 &&
      c.odd >= 2 && c.odd <= 4 &&
      c.low >= 2 && c.low <= 4 &&
      c.sum >= 100 && c.sum <= 175 &&
      !c.three;
  }

  function generateGame(seedStr, weights) {
    var rng = rngFrom(seedStr);
    for (var i = 0; i < 5000; i++) {
      var c = weightedSample(rng, weights, 6);
      if (passesFilters(c)) return c;
    }
    // 안전망(실제로는 거의 도달하지 않음): 필터를 단계적으로 완화
    for (var j = 0; j < 5000; j++) {
      var c2 = weightedSample(rng, weights, 6);
      var info = comboInfo(c2);
      if (!info.three && info.segs >= 2 && info.odd >= 1 && info.odd <= 5 && info.low >= 1 && info.low <= 5 && info.sum >= 80 && info.sum <= 200) return c2;
    }
    return weightedSample(rng, weights, 6);
  }

  /* ------------------------------------------------------------------------
     Today's info & zodiac ranking
     ------------------------------------------------------------------------ */
  function getTodayInfo(nowDate) {
    var s = toSeoulYMD(nowDate || new Date());
    var di = dayIndexOf(s.y, s.m, s.d);
    var stem = di % 10, branch = di % 12;
    var lunar = solarToLunar(s.y, s.m, s.d);
    var dw = drawWeekOf(s.y, s.m, s.d, s.dow);
    return {
      y: s.y, m: s.m, d: s.d, dow: s.dow,
      dateKey: dateKeyOf(s.y, s.m, s.d),
      weekKey: dw.key,
      weekRound: dw.round,
      weekRange: dw.range,
      weekSat: dw.satLabel,
      day: { stem: stem, branch: branch, index: di, hanja: STEMS_H[stem] + BRANCHES_H[branch], ko: STEMS_K[stem] + BRANCHES_K[branch] + '일' },
      yearPillar: yearPillarOf(s.y, s.m, s.d),
      monthPillar: monthPillarOf(s.y, s.m, s.d),
      lunar: lunar
    };
  }

  function ganjiVibe(stemEl, branchEl) {
    if (isEn()) {
      var a = EL_EN[stemEl], b = EL_EN[branchEl];
      if (generates(branchEl, stemEl)) return 'The ' + b + ' energy of the branch feeds the ' + a + ' energy above — ideas come easily and things flow.';
      if (generates(stemEl, branchEl)) return 'The ' + a + ' energy nurtures the ' + b + ' energy — give first today and it comes back to you.';
      if (controls(branchEl, stemEl)) return 'The ' + b + ' energy presses on the ' + a + ' energy — pause and review instead of rushing.';
      if (controls(stemEl, branchEl)) return 'The ' + a + ' energy steadies the ' + b + ' energy — good for decisions and clearing things up; keep words gentle.';
      return 'The ' + a + ' and ' + b + ' energies move side by side — steady effort brings steady results.';
    }
    if (generates(branchEl, stemEl)) return branchEl + ' 기운이 ' + stemEl + ' 기운을 살려주는 상생 흐름이에요. 아이디어가 잘 떠오르고 일이 부드럽게 풀려요.';
    if (generates(stemEl, branchEl)) return stemEl + ' 기운이 ' + branchEl + ' 기운을 키워주는 흐름이에요. 베풀수록 돌아오는 날이니 먼저 다가가 보세요.';
    if (controls(branchEl, stemEl)) return branchEl + ' 기운이 ' + stemEl + ' 기운을 누르는 날이에요. 서두르기보다 한 박자 쉬어가며 점검하면 좋아요.';
    if (controls(stemEl, branchEl)) return stemEl + ' 기운이 ' + branchEl + ' 기운을 다스리는 날이에요. 결단력이 강해지니 정리·결정에 좋아요. 말은 부드럽게.';
    return stemEl + ' 기운과 ' + branchEl + ' 기운이 나란히 흐르는 날이에요. 중심을 잡으면 꾸준히 좋은 결과가 쌓여요.';
  }

  function scoreZodiac(branch, today) {
    var t = today.day.branch;
    var tBranchEl = BRANCH_EL[t];
    var tStemEl = STEM_EL[today.day.stem];
    var be = BRANCH_EL[branch];
    var score = 0;
    var tags = [];
    var mainKey = '기본';

    if (LIUHE[t] === branch) { score += 42; tags.push('육합(六合)'); mainKey = '육합'; }
    var shGroup = null;
    for (var i = 0; i < SANHE.length; i++) if (SANHE[i].indexOf(t) !== -1) shGroup = SANHE[i];
    if (shGroup && shGroup.indexOf(branch) !== -1 && branch !== t) { score += 30; tags.push('삼합(三合)'); if (mainKey === '기본') mainKey = '삼합'; }

    if ((t + 6) % 12 === branch) { score -= 18; tags.push('충(沖) 주의'); }

    // 지지 오행 관계
    if (generates(tBranchEl, be)) { score += 16; tags.push('일지 상생'); if (mainKey === '기본') mainKey = '상생'; }
    else if (generates(be, tBranchEl)) { score += 8; if (mainKey === '기본') mainKey = '상생'; }
    else if (tBranchEl === be) { score += 10; if (mainKey === '기본') mainKey = '동기'; }
    else if (controls(tBranchEl, be)) { score -= 8; }
    else if (controls(be, tBranchEl)) { score += 2; }

    // 천간 오행 관계
    if (generates(tStemEl, be)) { score += 12; if (mainKey === '기본') mainKey = '상생'; }
    else if (tStemEl === be) { score += 5; }
    else if (generates(be, tStemEl)) { score += 6; }
    else if (controls(tStemEl, be)) { score -= 5; }
    else { score += 1; }

    // 동점 정렬용 결정적 미세 가중
    score += ((xmur3(today.dateKey + ':' + branch)() % 1000) / 1000) * 0.9;
    return { branch: branch, zodiac: ZODIAC_K[branch], emoji: ZODIAC_EMOJI[branch], element: be, elementHanja: EL_HANJA[be], score: score, tags: tags, mainKey: mainKey };
  }

  function rankZodiacs(today) {
    var list = [];
    for (var b = 0; b < 12; b++) list.push(scoreZodiac(b, today));
    list.sort(function (a, b) { return b.score - a.score; });
    return list;
  }

  var MAIN_TAGS = {
    육합: '육합 · 최강의 인연',
    삼합: '삼합 · 기운 합류',
    상생: '상생 · 기운을 받음',
    동기: '동기 · 같은 기운',
    기본: '기운 상승'
  };
  var MAIN_ADVICE = {
    육합: '오늘은 사람과의 인연이 최고조! 먼저 연락하고 마음을 표현해 보세요. 작은 인연이 큰 행운으로 이어져요.',
    삼합: '뜻이 맞는 사람과 힘을 합치면 일이 술술 풀리는 날이에요. 모임·협약·약속에 행운이 따라요.',
    상생: '나를 키워주는 기운이 들어오는 날! 배움·새로운 시도·투자에 좋은 흐름이 열려요.',
    동기: '같은 기운이 겹쳐 추진력이 강해지는 날이에요. 미뤄둔 일을 밀어붙이기 좋아요.',
    기본: '기운이 잔잔하게 흐르는 날이에요. 무리하지 않고 하루의 리듬을 지키면 좋은 소식이 와요.'
  };

  function buildDaily(today) {
    var ranked = rankZodiacs(today);
    var top = ranked.slice(0, 3).map(function (z) {
      var weights = buildNumberWeights([z.element], [generatorOf(z.element)], []);
      // 띠별 번호는 같은 주(같은 회차) 내내 동일 — 회차 번호로 시드 고정
      var nums = generateGame('round:' + today.weekRound + ':' + z.branch, weights);
      var info = elInfo(z.element);
      return {
        branch: z.branch, zodiac: z.zodiac, emoji: z.emoji,
        element: z.element, elementHanja: z.elementHanja,
        mainKey: z.mainKey, mainTag: mainTagOf(z.mainKey),
        tags: z.tags, score: z.score,
        numbers: nums,
        info: comboInfo(nums),
        luckyColor: info.color,
        luckyHex: info.hex,
        luckyDir: info.dir,
        advice: mainAdviceOf(z.mainKey) + ' ' + info.advice
      };
    });
    return { today: today, top: top, round: today.weekRound };
  }

  /* ------------------------------------------------------------------------
     DOM rendering helpers
     ------------------------------------------------------------------------ */
  function ballClass(n) {
    return 'c' + (Math.min(5, Math.floor((n - 1) / 10) + 1));
  }
  function ballHtml(n, size) {
    return '<span class="ball ' + ballClass(n) + (size ? ' ' + size : '') + '">' + n + '</span>';
  }
  function ballsHtml(nums, size) {
    return nums.map(function (n) { return ballHtml(n, size); }).join('');
  }
  function elClass(el) { return 'el-' + EL_CLASS[el]; }

  function toast(msg) {
    var t = $('#toast');
    if (!t) return;
    t.textContent = msg;
    t.classList.add('show');
    clearTimeout(toast._timer);
    toast._timer = setTimeout(function () { t.classList.remove('show'); }, 2600);
  }

  /* ------------------------------------------------------------------------
     Render: Today section
     ------------------------------------------------------------------------ */
  function renderToday() {
    var st = dailyState;
    var t = st.today;
    var day = t.day;
    var stemEl = STEM_EL[day.stem];
    var branchEl = BRANCH_EL[day.branch];

    var dateEl = $('#todayDate');
    if (dateEl) dateEl.textContent = koreanDateLabel(t.y, t.m, t.d, t.dow) + L(' · ' + day.hanja + '일 · 매일 자정(KST) 갱신', ' · ' + day.hanja + ' day · refreshed daily at midnight (KST)');

    var weekNote = $('#weekRuleNote');
    if (weekNote) weekNote.textContent = L('이번 주(제' + t.weekRound + '회) 띠별 고정 번호 · 오늘의 운세는 매일 갱신', 'Draw #' + t.weekRound + ' zodiac numbers fixed all week · today’s fortune refreshed daily');

    $('#ganjiHanja').textContent = day.hanja;
    $('#ganjiKo').textContent = day.ko;
    var inlineGanji = $('#todayGanjiInline');
    if (inlineGanji) inlineGanji.textContent = day.hanja + '日';

    var chipZodiac = $('#todayZodiac');
    if (chipZodiac) chipZodiac.textContent = ZODIAC_EMOJI[day.branch] + ' ' + L(ZODIAC_K[day.branch] + '의 날', ZODIAC_EN[day.branch] + ' day');
    var chipLunar = $('#todayLunar');
    if (chipLunar) {
      if (t.lunar) chipLunar.textContent = L('음력 ' + (t.lunar.intercalation ? '윤' : '') + t.lunar.month + '월 ' + t.lunar.day + '일', 'Lunar ' + (t.lunar.intercalation ? 'leap ' : '') + t.lunar.month + '/' + t.lunar.day);
      else chipLunar.textContent = L('음력 변환 없음', 'No lunar date');
    }
    var chipMonth = $('#todayMonth');
    if (chipMonth) chipMonth.textContent = L(
      STEMS_H[t.yearPillar.stem] + BRANCHES_H[t.yearPillar.branch] + '년 · ' + STEMS_H[t.monthPillar.stem] + BRANCHES_H[t.monthPillar.branch] + '월',
      STEMS_H[t.yearPillar.stem] + BRANCHES_H[t.yearPillar.branch] + ' year · ' + STEMS_H[t.monthPillar.stem] + BRANCHES_H[t.monthPillar.branch] + ' month'
    );
    var desc = $('#ganjiDesc');
    if (desc) desc.textContent = L(
      '오늘은 ' + EL_INFO[stemEl].desc + '의 ' + stemEl + '(' + EL_HANJA[stemEl] + ') 천간과 ' + EL_INFO[branchEl].desc + '의 ' + branchEl + '(' + EL_HANJA[branchEl] + ') 지지가 만난 날이에요. ' + ganjiVibe(stemEl, branchEl),
      'Today pairs ' + elInfo(stemEl).desc + ' ' + EL_EN[stemEl] + ' (' + EL_HANJA[stemEl] + ') in the heavenly stem with ' + elInfo(branchEl).desc + ' ' + EL_EN[branchEl] + ' (' + EL_HANJA[branchEl] + ') in the earthly branch. ' + ganjiVibe(stemEl, branchEl)
    );

    var cardsEl = $('#zodiacCards');
    cardsEl.innerHTML = st.top.map(function (z, i) {
      return '' +
        '<article class="z-card rank-' + (i + 1) + '">' +
          '<span class="z-ribbon">TOP ' + (i + 1) + '</span>' +
          '<div class="z-head">' +
            '<div class="z-emoji" aria-hidden="true">' + z.emoji + '</div>' +
            '<div>' +
              '<h3 class="z-name">' + zodiacName(z.branch) + L('띠', '') + ' <small>' + BRANCHES_H[z.branch] + ' · ' + elName(z.element) + '(' + z.elementHanja + ')</small></h3>' +
              '<div class="z-tags"><span class="z-tag">' + z.mainTag + '</span></div>' +
            '</div>' +
          '</div>' +
          '<p class="z-label">' + L(
            '제' + t.weekRound + '회 추천 번호 · 합계 ' + z.info.sum + ' · 홀짝 ' + z.info.odd + ':' + z.info.even,
            'Draw #' + t.weekRound + ' numbers · sum ' + z.info.sum + ' · odd:even ' + z.info.odd + ':' + z.info.even
          ) + '</p>' +
          '<div class="z-numbers">' + ballsHtml(z.numbers) + '</div>' +
          '<div class="z-meta">' +
            '<div class="z-meta-item"><span>' + L('행운의 색', 'Lucky color') + '</span><strong><i class="swatch" style="background:' + z.luckyHex + '"></i>' + z.luckyColor + '</strong></div>' +
            '<div class="z-meta-item"><span>' + L('행운의 방향', 'Lucky direction') + '</span><strong>' + z.luckyDir + '</strong></div>' +
          '</div>' +
          '<p class="z-advice">' + z.advice + '</p>' +
        '</article>';
    }).join('');
  }

  /* ------------------------------------------------------------------------
     Personal saju result
     ------------------------------------------------------------------------ */
  function computeChemistry(saju, analysis, today) {
    var primary = analysis.primary;
    var tStemEl = STEM_EL[today.day.stem];
    var tBranchEl = BRANCH_EL[today.day.branch];
    var tEls = [tStemEl, tBranchEl];
    var lines = [];
    var score = 0;
    tEls.forEach(function (tEl, idx) {
      var isStem = idx === 0;
      var where = L(isStem ? '천간' : '지지', isStem ? 'heavenly stem' : 'earthly branch');
      var en = elName(tEl), h = EL_HANJA[tEl];
      if (!primary.length) {
        lines.push(L('오늘 ' + where + '의 ' + tEl + '(' + h + ') 기운이 균형 잡힌 내 사주에 활력을 더해요.',
          'Today’s ' + where + ' ' + en + ' (' + h + ') energy adds vitality to your balanced chart.'));
        score += 1; return;
      }
      if (primary.indexOf(tEl) !== -1) {
        lines.push(L('오늘 ' + where + '의 ' + tEl + '(' + h + ') 기운이 부족한 ' + tEl + '를 곧바로 채워주는 날이에요.',
          'Today’s ' + where + ' ' + en + ' (' + h + ') energy directly fills your lacking ' + en + ' energy.'));
        score += 2; return;
      }
      var feeds = primary.filter(function (p) { return generates(tEl, p); })[0];
      if (feeds) {
        lines.push(L('오늘 ' + where + '의 ' + tEl + ' 기운이 부족한 ' + feeds + '를 키워주는 상생 흐름이에요.',
          'Today’s ' + where + ' ' + en + ' energy nurtures your lacking ' + elName(feeds) + ' — a supportive flow.'));
        score += 2; return;
      }
      var drains = primary.filter(function (p) { return generates(p, tEl); })[0];
      if (drains) {
        lines.push(L('부족한 ' + drains + ' 기운이 오늘 ' + tEl + '로 뻗어나가 — 내 장점이 겉으로 드러나기 쉬워요.',
          'Your lacking ' + elName(drains) + ' energy flows out into today’s ' + en + ' — your strengths are likely to show.'));
        score += 1; return;
      }
      var overcomes = primary.filter(function (p) { return controls(p, tEl); })[0];
      if (overcomes) {
        lines.push(L('부족한 ' + overcomes + ' 기운으로 오늘의 ' + tEl + ' 기운을 다스려 — 주도권을 잡기 좋아요.',
          'Your lacking ' + elName(overcomes) + ' energy keeps today’s ' + en + ' in check — a good day to take the lead.'));
        score += 1; return;
      }
      var pressed = primary.filter(function (p) { return controls(tEl, p); })[0];
      if (pressed) {
        lines.push(L('오늘 ' + where + '의 ' + tEl + ' 기운이 부족한 ' + pressed + '를 누르니, 충동적인 소비·결정은 한 번 더 생각해요.',
          'Today’s ' + where + ' ' + en + ' energy presses your lacking ' + elName(pressed) + ' — think twice before impulsive spending or big decisions.'));
        score -= 1; return;
      }
      lines.push(L('오늘 ' + where + '의 ' + tEl + ' 기운과 내 사주가 무난하게 흐르는 날이에요.',
        'Today’s ' + where + ' ' + en + ' energy and your chart flow along smoothly.'));
    });

    // 내 일지 vs 오늘 일지
    var ub = saju.day.branch, tb = today.day.branch;
    var branchLine;
    if (LIUHE[ub] === tb) branchLine = L('내 일지 ' + BRANCHES_H[ub] + '와 오늘 일지 ' + BRANCHES_H[tb] + '가 육합(六合) — 인연·소통운이 특히 밝아요.',
      'Your day branch ' + BRANCHES_H[ub] + ' and today’s ' + BRANCHES_H[tb] + ' form a Harmony (六合) — connection and communication luck shine.');
    else if ((ub + 6) % 12 === tb) branchLine = L('내 일지 ' + BRANCHES_H[ub] + '와 오늘 일지 ' + BRANCHES_H[tb] + '가 충(沖) — 감정이 급해지거나 일정이 흔들리기 쉬우니 한 박자 쉬어가세요.',
      'Your day branch ' + BRANCHES_H[ub] + ' clashes (沖) with today’s ' + BRANCHES_H[tb] + ' — emotions may flare or plans may shift; take one beat to pause.');
    else if (ub === tb) branchLine = L('내 일지와 오늘 일지가 같은 ' + BRANCHES_H[tb] + ' — 자기 뜻대로 밀고 나가기 좋은 날이에요.',
      'Your day branch and today’s are both ' + BRANCHES_H[tb] + ' — a good day to push your own plans forward.');
    else {
      var sameGroup = SANHE.some(function (g) { return g.indexOf(ub) !== -1 && g.indexOf(tb) !== -1; });
      branchLine = sameGroup
        ? L('내 일지 ' + BRANCHES_H[ub] + '와 오늘 일지 ' + BRANCHES_H[tb] + '가 삼합(三合) — 뜻이 맞는 기회가 들어와요.',
            'Your day branch ' + BRANCHES_H[ub] + ' and today’s ' + BRANCHES_H[tb] + ' form a Trine (三合) — a chance with like-minded people arrives.')
        : L('내 일지 ' + BRANCHES_H[ub] + '와 오늘 일지 ' + BRANCHES_H[tb] + '는 무난한 흐름이에요.',
            'Your day branch ' + BRANCHES_H[ub] + ' and today’s ' + BRANCHES_H[tb] + ' flow along smoothly.');
    }

    var rating;
    if (score >= 4) rating = { label: L('오늘 궁합 최고', 'Top match today'), cls: 'good', icon: '✨' };
    else if (score >= 2) rating = { label: L('오늘 궁합 좋음', 'Good match today'), cls: 'good', icon: '🌤' };
    else if (score >= 0) rating = { label: L('오늘 궁합 무난', 'Steady match today'), cls: '', icon: '☁️' };
    else rating = { label: L('오늘 궁합 주의', 'Caution today'), cls: 'warn', icon: '⚠️' };

    return { lines: lines, branchLine: branchLine, rating: rating, score: score };
  }

  function computePersonal(input, solar, nonce) {
    var today = dailyState.today;
    var saju = getSaju(solar.y, solar.m, solar.d, input.hourBranch);
    var counts = countElements(saju);
    var total = saju.hour ? 8 : 6;
    var analysis = analyzeElements(counts, total);
    var chemistry = computeChemistry(saju, analysis, today);
    var weights = buildNumberWeights(analysis.primary, analysis.secondary, analysis.excess);

    var base = solar.y + '-' + solar.m + '-' + solar.d + '|' + (input.hourBranch === null ? 'X' : input.hourBranch) + '|' + input.gender;
    var dailyNums = generateGame('p:' + base + ':' + today.dateKey + ':' + nonce, weights);
    var weekly = [];
    for (var i = 0; i < 5; i++) {
      weekly.push(generateGame('pw:' + base + ':' + today.weekKey + ':' + nonce + ':' + i, weights));
    }
    return {
      input: input, solar: solar, saju: saju, counts: counts, total: total,
      analysis: analysis, chemistry: chemistry, dailyNums: dailyNums, weekly: weekly, nonce: nonce
    };
  }

  function renderPersonal(state) {
    var wrap = $('#sajuResult');
    var saju = state.saju;
    var analysis = state.analysis;
    var counts = state.counts;
    var total = state.total;
    var today = dailyState.today;

    function pillarHtml(label, p) {
      if (!p) {
        return '<div class="pillar empty"><div class="pillar-label">' + label + '</div><div class="pillar-hanja">—</div><div class="pillar-ko">' + L('모름 · 제외', 'n/a') + '</div><div class="pillar-el"><span class="el-dot">' + L('시주 없음', 'no hour') + '</span></div></div>';
      }
      var se = STEM_EL[p.stem], be = BRANCH_EL[p.branch];
      return '<div class="pillar"><div class="pillar-label">' + label + '</div><div class="pillar-hanja">' + p.hanja + '</div>' +
        (isEn() ? '' : '<div class="pillar-ko">' + p.ko + '</div>') +
        '<div class="pillar-el"><span class="el-dot ' + elClass(se) + '">' + elName(se) + '</span><span class="el-dot ' + elClass(be) + '">' + elName(be) + '</span></div></div>';
    }

    var pillarsHtml =
      pillarHtml(L('년주 年柱', 'Year'), saju.year) +
      pillarHtml(L('월주 月柱', 'Month'), saju.month) +
      pillarHtml(L('일주 日柱', 'Day'), saju.day) +
      pillarHtml(L('시주 時柱', 'Hour'), saju.hour);

    var maxCount = Math.max.apply(null, ELS.map(function (e) { return counts[e]; })) || 1;
    var barsHtml = ELS.map(function (e) {
      var c = counts[e];
      var weak = analysis.primary.indexOf(e) !== -1;
      var pct = Math.round((c / total) * 100);
      var width = c === 0 ? 0 : Math.max(4, Math.round((c / maxCount) * 100));
      return '<div class="el-row' + (weak ? ' weak' : '') + '"' + (weak ? ' data-weak="' + L('부족', 'Lacking') + '"' : '') + '>' +
        '<span class="el-name ' + elClass(e) + '">' + elName(e) + ' ' + EL_HANJA[e] + '</span>' +
        '<div class="el-track"><div class="el-fill ' + EL_CLASS[e] + '" style="width:' + width + '%"></div></div>' +
        '<span class="el-count">' + L(c + '개 · ' + pct + '%', c + ' · ' + pct + '%') + '</span>' +
        '</div>';
    }).join('');

    var primaryText = analysis.primary.length
      ? L(analysis.primary.map(function (e) { return e + '(' + EL_HANJA[e] + ')'; }).join(' · '),
          analysis.primary.map(function (e) { return elName(e) + ' (' + EL_HANJA[e] + ')'; }).join(' · '))
      : L('없음 (오행 균형)', 'none (balanced)');
    var primaryNums = analysis.primary.length
      ? L(analysis.primary.map(function (e) { return e + ' ' + EL_NUMBERS[e].join('·'); }).join(' / '),
          analysis.primary.map(function (e) { return elName(e) + ' ' + EL_NUMBERS[e].join('·'); }).join(' / '))
      : L('골고루 균등 가중', 'even weight for all');

    var deficiencyNote = analysis.primary.length
      ? L('가장 적은 <strong>' + primaryText + '</strong> 기운이 지금 나에게 필요한 보완 오행(용신 후보)이에요. 끝수가 ' + primaryNums + '인 번호에 가장 큰 가중치를 줬어요.',
          'Your smallest element — <strong>' + primaryText + '</strong> — is what your chart needs most (candidate yongsin). Numbers ending in ' + primaryNums + ' get the highest weight.')
      : L('다섯 오행이 고르게 균형을 이뤄 부족한 기운이 없어요. 모든 오행을 골고루 가중했어요.',
          'All five elements are balanced, so every element is weighted evenly.');
    var secondaryNote = analysis.secondary.length
      ? L(' 이어서 ' + analysis.secondary.map(function (e) { return e + '(' + EL_HANJA[e] + ')'; }).join(' · ') + '도 평균보다 적어 보조 가중했어요.',
          ' ' + analysis.secondary.map(function (e) { return elName(e) + ' (' + EL_HANJA[e] + ')'; }).join(' · ') + ' is also below average, so it gets a secondary boost.')
      : '';
    var excessNote = analysis.excess.length
      ? L(' 넘치는 ' + analysis.excess.map(function (e) { return e + '(' + EL_HANJA[e] + ')'; }).join(' · ') + '은 가중을 살짝 낮췄어요.',
          ' The abundant ' + analysis.excess.map(function (e) { return elName(e) + ' (' + EL_HANJA[e] + ')'; }).join(' · ') + ' is weighted slightly lower.')
      : '';

    var elTags = analysis.primary.map(function (e) { return '<span class="badge">' + L('부족 오행 · ', 'Lacking · ') + elName(e) + ' ' + EL_HANJA[e] + '</span>'; }).join('');
    if (analysis.secondary.length) elTags += analysis.secondary.map(function (e) { return '<span class="badge">' + L('보조 · ', 'Support · ') + elName(e) + ' ' + EL_HANJA[e] + '</span>'; }).join('');

    var birthLine;
    if (isEn()) {
      if (state.input.cal === 'lunar') {
        birthLine = 'Lunar ' + state.input.y + '.' + pad2(state.input.m) + '.' + pad2(state.input.d) + (state.input.isLeap ? ' (leap)' : '') + ' → Solar ' + state.solar.y + '.' + pad2(state.solar.m) + '.' + pad2(state.solar.d);
      } else {
        birthLine = 'Solar ' + state.solar.y + '.' + pad2(state.solar.m) + '.' + pad2(state.solar.d);
      }
      birthLine += ' · ' + (state.input.hourBranch === null ? 'Hour unknown (3 pillars)' : BRANCHES_H[state.input.hourBranch] + ' hour') + ' · ' + (state.input.gender === 'male' ? 'Male' : 'Female');
    } else {
      if (state.input.cal === 'lunar') {
        birthLine = '음력 ' + state.input.y + '.' + pad2(state.input.m) + '.' + pad2(state.input.d) + (state.input.isLeap ? ' (윤달)' : '') + ' → 양력 ' + state.solar.y + '.' + pad2(state.solar.m) + '.' + pad2(state.solar.d);
      } else {
        birthLine = '양력 ' + state.solar.y + '.' + pad2(state.solar.m) + '.' + pad2(state.solar.d);
      }
      birthLine += ' · ' + (state.input.hourBranch === null ? '시간 모름(3주 계산)' : BRANCHES_K[state.input.hourBranch] + '시(' + BRANCHES_H[state.input.hourBranch] + '時)') + ' · ' + (state.input.gender === 'male' ? '남성' : '여성');
    }

    var chem = state.chemistry;
    var chemLines = chem.lines.map(function (l) { return '<p>' + l + '</p>'; }).join('') + '<p>' + chem.branchLine + '</p>';

    var dailyInfo = comboInfo(state.dailyNums);
    var weeklyHtml = state.weekly.map(function (nums, i) {
      var info = comboInfo(nums);
      return '<div class="weekly-item">' +
        '<span class="weekly-label">' + L(String.fromCharCode(65 + i) + ' 게임', 'Game ' + String.fromCharCode(65 + i)) + '</span>' +
        '<span class="ball-row">' + ballsHtml(nums, 'sm') + '</span>' +
        '<span class="weekly-meta">' + L('합 ' + info.sum + ' · 홀짝 ' + info.odd + ':' + info.even + ' · ' + info.segs + '구간', 'Sum ' + info.sum + ' · odd:even ' + info.odd + ':' + info.even + ' · ' + info.segs + ' ranges') + '</span>' +
        '</div>';
    }).join('');

    wrap.innerHTML = '' +
      '<section class="result-block">' +
        '<div class="result-head"><h3>' + L('내 번호 추천', 'Your numbers') + '</h3><span class="sub">' + L('사주 오행 가중 + 전 회차 당첨번호 분석 필터 통과 조합', 'Weighted by your Saju elements · full-history draw analysis filters passed') + '</span></div>' +
        '<div class="games-grid">' +
          '<div class="game-card">' +
            '<div class="game-title"><h4>' + L('오늘의 픽 · 1게임', 'Today’s Pick · 1 game') + '</h4><span class="when">' + today.m + '/' + today.d + ' (' + dowName(today.dow) + ')' + L(' 일진 반영', ' · today’s day energy') + '</span></div>' +
            '<div class="ball-row">' + ballsHtml(state.dailyNums, 'lg') + '</div>' +
            '<p class="game-foot">' + L('합계 ' + dailyInfo.sum + ' · 홀:짝 ' + dailyInfo.odd + ':' + dailyInfo.even + ' · 고:저 ' + dailyInfo.low + ':' + dailyInfo.high + ' · ' + dailyInfo.segs + '구간', 'Sum ' + dailyInfo.sum + ' · odd:even ' + dailyInfo.odd + ':' + dailyInfo.even + ' · low:high ' + dailyInfo.low + ':' + dailyInfo.high + ' · ' + dailyInfo.segs + ' ranges') + '</p>' +
          '</div>' +
          '<div class="game-card weekly">' +
            '<div class="game-title"><h4>' + L('제' + today.weekRound + '회 추천 · 5게임', 'Draw #' + today.weekRound + ' · 5 games') + '</h4><span class="when">' + today.weekRange + L(' 회차 기준', ' draw week') + '</span></div>' +
            '<div class="weekly-list">' + weeklyHtml + '</div>' +
          '</div>' +
        '</div>' +
        '<p class="micro-note">' + L('오늘의 픽 1게임은 오늘 일진 기준, 이번 주 5게임은 제' + today.weekRound + '회 기준으로 이번 주 내내 같은 번호가 나와요. “다시 뽑기”를 누르면 새 조합으로 바뀝니다.', 'Today’s pick uses today’s day energy; the 5 weekly games stay the same for draw #' + today.weekRound + ' all week. Tap “Reroll” for a fresh set.') + '</p>' +
        '<div class="result-actions">' +
          '<button type="button" class="btn btn-ghost" data-action="reroll">' + L('다시 뽑기', 'Reroll') + '</button>' +
          '<button type="button" class="btn btn-gold" data-action="save">' + L('결과 카드 저장', 'Save result card') + '</button>' +
          '<button type="button" class="btn btn-ghost" data-action="share">' + L('공유하기', 'Share') + '</button>' +
        '</div>' +
      '</section>' +

      '<section class="result-block">' +
        '<div class="result-head"><h3>' + L('내 사주팔자 · ' + state.saju.day.hanja + '일생', 'Your Saju chart · born on a ' + state.saju.day.hanja + ' day') + '</h3><span class="sub">' + birthLine + '</span></div>' +
        '<div class="pillars">' + pillarsHtml + '</div>' +
        '<p class="ilgan-line"><strong>' + L('일간(나) · ', 'Day Master (you) · ') + (isEn() ? ILGAN_DESC_EN[saju.day.stem] : ILGAN_DESC[saju.day.stem]) + '</strong></p>' +
      '</section>' +

      '<section class="result-block">' +
        '<div class="result-head"><h3>' + L('오행(五行) 분포', 'Five Elements (五行)') + '</h3><span class="sub">' + L(total + '글자 기준 · 목·화·토·금·수', 'of ' + total + ' characters · Wood·Fire·Earth·Metal·Water') + '</span></div>' +
        '<div class="insight-grid">' +
          '<div class="insight-card">' +
            '<div class="el-chart">' + barsHtml + '</div>' +
          '</div>' +
          '<div class="insight-card">' +
            '<div class="badge-row">' + elTags + '</div>' +
            '<h4>' + L('부족한 오행(용신 후보)', 'Lacking element (candidate yongsin)') + '</h4>' +
            '<p>' + deficiencyNote + secondaryNote + excessNote + '</p>' +
            '<p>' + L('오행은 끝수로 번호에 매핑해요 — 수 1·6 / 화 2·7 / 목 3·8 / 금 4·9 / 토 5·0.', 'Elements map to numbers by last digit — Water 1·6 / Fire 2·7 / Wood 3·8 / Metal 4·9 / Earth 5·0.') + '</p>' +
          '</div>' +
        '</div>' +
      '</section>' +

      '<section class="result-block">' +
        '<div class="result-head"><h3>' + L('오늘 일진 ' + today.day.hanja + '日과의 궁합', 'Match with today’s ' + today.day.hanja + ' day') + '</h3><span class="sub">' + koreanDateLabel(today.y, today.m, today.d, today.dow) + '</span></div>' +
        '<div class="insight-card">' +
          '<div class="badge-row"><span class="badge ' + chem.rating.cls + '">' + chem.rating.label + '</span><span class="badge">' + L('오늘 일진 ' + today.day.hanja + ' · ' + ZODIAC_K[today.day.branch] + '의 날', 'Today · ' + today.day.hanja + ' · ' + ZODIAC_EN[today.day.branch] + ' day') + '</span></div>' +
          chemLines +
        '</div>' +
        '<p class="micro-note">' + L('시주는 12시진 기준 간이 계산이에요. 23시대(야자시) 출생은 다음 날 일진으로 보는 학파도 있고, 절기 경계일은 하루 정도 차이가 날 수 있어요.', 'Birth hours use 2-hour branches (simplified). Some schools treat 23:00–01:00 births as the next day, and dates near a solar term may differ by about a day.') + '</p>' +
      '</section>';

    wrap.hidden = false;
  }

  /* ------------------------------------------------------------------------
     Stats section
     ------------------------------------------------------------------------ */
  function renderStats() {
    var s = DATA.stats;
    var n = DATA.totalDraws;
    var cards = [
      { v: n.toLocaleString(isEn() ? 'en-US' : 'ko-KR'), u: L('회', 'draws'), l: L('누적 추첨', 'Total draws'), d: L('제1회 ~ 제' + DATA.updatedRound + '회', 'draws 1–' + DATA.updatedRound) },
      { v: s.seg34.toFixed(1), u: '%', l: L('3~4구간 분포', '3–4 ranges'), d: L('5구간 중 3~4개만 채운 조합', '3–4 of 5 number ranges') },
      { v: s.odd24.toFixed(1), u: '%', l: L('홀:짝 2:4 ~ 4:2', 'Odd:even 2:4–4:2'), d: L('한쪽으로 치우친 5:1·6:0 제외', 'excludes 5:1 / 6:0 sets') },
      { v: s.low24.toFixed(1), u: '%', l: L('고:저 2:4 ~ 4:2', 'Low:high 2:4–4:2'), d: L('저 1~22 / 고 23~45', 'low 1–22 / high 23–45') },
      { v: s.sum100.toFixed(1), u: '%', l: L('총합 100~175', 'Sum 100–175'), d: L('평균 ' + s.avgSum + ' · 가운데 50%는 117~160', 'avg ' + s.avgSum + ' · middle 50% 117–160') },
      { v: s.no3consec.toFixed(1), u: '%', l: L('3연번 미포함', 'No 3-in-a-row'), d: L('연속 3개 이상 번호 제외', 'excludes 3+ consecutive') }
    ];
    var grid = $('#statGrid');
    if (grid) grid.innerHTML = cards.map(function (c) {
      return '<div class="stat-card"><div class="stat-value">' + c.v + '<small>' + c.u + '</small></div><div class="stat-label">' + c.l + '</div><div class="stat-desc">' + c.d + '</div></div>';
    }).join('');

    var topList = $('#topList');
    if (topList) topList.innerHTML = DATA.top.map(function (x) {
      return '<li>' + ballHtml(x.n, 'sm') + '<b>' + x.c + L('회', '') + '</b><span>' + L('최근 제' + DATA.lastSeen[x.n - 1] + '회', 'last #' + DATA.lastSeen[x.n - 1]) + '</span></li>';
    }).join('');
    var bottomList = $('#bottomList');
    if (bottomList) bottomList.innerHTML = DATA.bottom.map(function (x) {
      return '<li>' + ballHtml(x.n, 'sm') + '<b>' + x.c + L('회', '') + '</b><span>' + L('최근 제' + DATA.lastSeen[x.n - 1] + '회', 'last #' + DATA.lastSeen[x.n - 1]) + '</span></li>';
    }).join('');

    var recentEl = $('#recentList');
    if (recentEl) recentEl.innerHTML = DATA.recent.slice().reverse().map(function (r) {
      var d = r.date;
      return '<li class="recent-item">' +
        '<span class="recent-round">' + L('제' + r.drwNo + '회', '#' + r.drwNo) + '<small>' + d + '</small></span>' +
        '<span class="ball-row">' + ballsHtml(r.numbers, 'sm') + '<span class="recent-plus">+</span>' + ballHtml(r.bonus, 'sm') + '</span>' +
        '</li>';
    }).join('');

    var basis = $('#recentBasis');
    if (basis) basis.textContent = L('제' + DATA.updatedRound + '회 · ' + DATA.updatedDate, 'draw #' + DATA.updatedRound + ' · ' + DATA.updatedDate);
  }

  /* ------------------------------------------------------------------------
     Canvas result card (1080 × 1920 PNG, Instagram Story / KakaoTalk)
     ------------------------------------------------------------------------ */
  var CARD = {
    W: 1080, H: 1920,
    bg: '#1E2024', bg1: '#2A2D32', bg2: '#1E2024',
    surface: '#2F333A', surfaceHi: '#343840', surfaceLo: '#2A2E35', inset: '#23262B',
    ink: '#F3F4F6', ink2: '#B0B5BD', muted: '#8B929C', faint: '#7A818B',
    line: 'rgba(255,255,255,0.12)', lineSoft: 'rgba(255,255,255,0.07)',
    accent: '#D4B982', accentSoft: 'rgba(212,185,130,0.14)', accentBorder: 'rgba(212,185,130,0.42)'
  };
  // Satin metal 5 colours — identical to the @luckypick0888 Instagram balls
  var BALL_COLORS = {
    c1: ['#F3E5C2', '#D4B982', '#A98C5B', '#2A2110'],
    c2: ['#D0DAE5', '#93A7BC', '#6C8197', '#0E151E'],
    c3: ['#E8B8AD', '#B8806F', '#8C5C50', '#1D0D0A'],
    c4: ['#D8DCE2', '#A1A8B1', '#7A828C', '#13171C'],
    c5: ['#CCD3B8', '#919B7A', '#69735A', '#12160E']
  };

  function roundRectPath(ctx, x, y, w, h, r) {
    var rr = Math.min(r, w / 2, h / 2);
    ctx.beginPath();
    ctx.moveTo(x + rr, y);
    ctx.lineTo(x + w - rr, y);
    ctx.quadraticCurveTo(x + w, y, x + w, y + rr);
    ctx.lineTo(x + w, y + h - rr);
    ctx.quadraticCurveTo(x + w, y + h, x + w - rr, y + h);
    ctx.lineTo(x + rr, y + h);
    ctx.quadraticCurveTo(x, y + h, x, y + h - rr);
    ctx.lineTo(x, y + rr);
    ctx.quadraticCurveTo(x, y, x + rr, y);
    ctx.closePath();
  }

  function drawBall(ctx, cx, cy, r, n) {
    var cols = BALL_COLORS[ballClass(n)];
    var gx = cx - r * 0.32, gy = cy - r * 0.44;
    var g = ctx.createRadialGradient(gx, gy, 0, gx, gy, r * 1.02);
    g.addColorStop(0, cols[0]);
    g.addColorStop(0.56, cols[1]);
    g.addColorStop(1, cols[2]);
    ctx.save();
    ctx.beginPath();
    ctx.arc(cx, cy, r, 0, Math.PI * 2);
    ctx.fillStyle = g;
    ctx.fill();
    ctx.lineWidth = Math.max(1, r * 0.045);
    ctx.strokeStyle = 'rgba(255,255,255,0.22)';
    ctx.stroke();
    ctx.restore();
    ctx.fillStyle = cols[3];
    ctx.font = '800 ' + Math.round(r * 0.86) + 'px "Pretendard Variable", Pretendard, sans-serif';
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillText(String(n), cx, cy + r * 0.05);
  }

  function wrapTextLines(ctx, text, maxWidth) {
    var lines = [];
    String(text).split('\n').forEach(function (para) {
      if (para.indexOf(' ') === -1) {
        // 한글처럼 띄어쓰기가 없는 경우 글자 단위 줄바꿈
        var line = '';
        for (var i = 0; i < para.length; i++) {
          var ch = para[i];
          var test = line + ch;
          if (ctx.measureText(test).width > maxWidth && line) { lines.push(line); line = ch; }
          else line = test;
        }
        if (line) lines.push(line);
      } else {
        // 띄어쓰기가 있는 경우 단어 단위 줄바꿈 (영어 문장이 단어 중간에서 끊기지 않도록)
        var words = para.split(' ');
        var cur = '';
        words.forEach(function (w) {
          var test = cur ? cur + ' ' + w : w;
          if (ctx.measureText(test).width > maxWidth && cur) { lines.push(cur); cur = w; }
          else cur = test;
        });
        if (cur) lines.push(cur);
      }
    });
    return lines;
  }

  function drawWrapped(ctx, text, x, y, maxWidth, lineHeight, align) {
    var lines = wrapTextLines(ctx, text, maxWidth);
    ctx.textAlign = align || 'left';
    ctx.textBaseline = 'top';
    lines.forEach(function (l, i) { ctx.fillText(l, x, y + i * lineHeight); });
    return lines.length;
  }

  function fillSlateCard(ctx, x, y, w, h, r) {
    roundRectPath(ctx, x, y, w, h, r);
    var g = ctx.createLinearGradient(0, y, 0, y + h);
    g.addColorStop(0, CARD.surfaceHi);
    g.addColorStop(1, CARD.surfaceLo);
    ctx.fillStyle = g;
    ctx.fill();
  }

  function drawCardBackground(ctx) {
    var W = CARD.W, H = CARD.H;
    var bg = ctx.createLinearGradient(0, 0, W * 0.35, H);
    bg.addColorStop(0, CARD.bg1);
    bg.addColorStop(1, CARD.bg2);
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);
    roundRectPath(ctx, 40, 40, W - 80, H - 80, 44);
    var cg = ctx.createLinearGradient(0, 40, 0, H - 40);
    cg.addColorStop(0, CARD.surfaceHi);
    cg.addColorStop(1, CARD.surfaceLo);
    ctx.fillStyle = cg;
    ctx.fill();
    ctx.strokeStyle = CARD.line;
    ctx.lineWidth = 2;
    ctx.stroke();
  }

  function drawCardHeader(ctx, title, subtitle) {
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';

    ctx.fillStyle = CARD.accent;
    ctx.font = '800 30px "Pretendard Variable", Pretendard, sans-serif';
    ctx.fillText('LuckyPick Today', CARD.W / 2, 118);

    ctx.fillStyle = CARD.ink;
    var tSize = 72;
    ctx.font = '800 ' + tSize + 'px "Pretendard Variable", Pretendard, sans-serif';
    while (ctx.measureText(title).width > CARD.W - 120 && tSize > 40) {
      tSize -= 3;
      ctx.font = '800 ' + tSize + 'px "Pretendard Variable", Pretendard, sans-serif';
    }
    ctx.fillText(title, CARD.W / 2, 214);

    if (subtitle) {
      ctx.fillStyle = CARD.muted;
      var sSize = 30;
      ctx.font = '600 ' + sSize + 'px "Pretendard Variable", Pretendard, sans-serif';
      while (ctx.measureText(subtitle).width > CARD.W - 120 && sSize > 20) {
        sSize -= 2;
        ctx.font = '600 ' + sSize + 'px "Pretendard Variable", Pretendard, sans-serif';
      }
      ctx.fillText(subtitle, CARD.W / 2, 288);
    }

    ctx.strokeStyle = CARD.line;
    ctx.lineWidth = 2;
    ctx.beginPath(); ctx.moveTo(110, 342); ctx.lineTo(CARD.W - 110, 342); ctx.stroke();
  }

  function drawCardFooter(ctx) {
    var t = dailyState.today;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    ctx.fillStyle = CARD.muted;
    ctx.font = '600 24px "Pretendard Variable", Pretendard, sans-serif';
    ctx.fillText(L('매일 자정(KST) 갱신 · 이번 주(제' + t.weekRound + '회) 띠별 고정 번호', 'Refreshed daily at midnight KST · Draw #' + t.weekRound + ' zodiac numbers fixed all week'), CARD.W / 2, 1700);

    ctx.fillStyle = CARD.accent;
    ctx.font = '700 26px "Pretendard Variable", Pretendard, sans-serif';
    ctx.fillText('luckypick0888.github.io', CARD.W / 2, 1744);

    ctx.fillStyle = CARD.faint;
    ctx.font = '500 21px "Pretendard Variable", Pretendard, sans-serif';
    if (isEn()) {
      ctx.fillText('For entertainment & statistical reference only. Not affiliated with Donghaeng Lottery;', CARD.W / 2, 1800);
      ctx.fillText('no prize guarantee.', CARD.W / 2, 1832);
    } else {
      ctx.fillText('본 서비스는 사주 오행 풀이와 전 회차 당첨번호 분석에 기반한 재미·참고용 번호 생성 도구입니다.', CARD.W / 2, 1800);
      ctx.fillText('복권 판매·대행이나 당첨 보장을 하지 않습니다.', CARD.W / 2, 1832);
    }
  }

  function drawDailyCard(ctx) {
    var t = dailyState.today;
    var sub = isEn()
      ? MONTHS_EN[t.m - 1] + ' ' + t.d + ', ' + t.y + ' (' + WEEKDAYS_EN[t.dow] + ') · ' + t.day.hanja + ' day · ' + ZODIAC_EN[t.day.branch] + ' day'
      : t.y + '. ' + pad2(t.m) + '. ' + pad2(t.d) + '. (' + WEEKDAYS_KO[t.dow] + ') · ' + t.day.hanja + '日 · ' + ZODIAC_K[t.day.branch] + '의 날';
    drawCardBackground(ctx);
    drawCardHeader(ctx, L('오늘의 대박 띠 TOP 3', 'Today’s Lucky Zodiacs TOP 3'), sub);

    var x = 76, w = 928, h = 372, gap = 22, y0 = 388;
    dailyState.top.forEach(function (z, i) {
      var y = y0 + i * (h + gap);
      fillSlateCard(ctx, x, y, w, h, 28);
      ctx.strokeStyle = i === 0 ? CARD.accentBorder : CARD.line;
      ctx.lineWidth = i === 0 ? 3 : 2;
      ctx.stroke();

      // rank
      ctx.fillStyle = i === 0 ? CARD.accent : CARD.ink2;
      ctx.font = '800 27px "Pretendard Variable", Pretendard, sans-serif';
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillText('TOP ' + (i + 1), x + 34, y + 52);

      // emoji + name
      ctx.font = '58px "Apple Color Emoji", "Segoe UI Emoji", sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(z.emoji, x + 72, y + 126);

      ctx.fillStyle = CARD.ink;
      ctx.font = '800 46px "Pretendard Variable", Pretendard, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(zodiacName(z.branch) + L('띠', ''), x + 34, y + 202);

      ctx.fillStyle = CARD.muted;
      ctx.font = '600 24px "Pretendard Variable", Pretendard, sans-serif';
      ctx.fillText(BRANCHES_H[z.branch] + ' · ' + elName(z.element) + '(' + z.elementHanja + ') · ' + L('합 ', 'sum ') + z.info.sum, x + 34, y + 248);

      ctx.fillStyle = i === 0 ? CARD.accent : CARD.ink2;
      ctx.font = '700 24px "Pretendard Variable", Pretendard, sans-serif';
      ctx.fillText(z.mainTag, x + 34, y + 300);

      // balls row (right)
      var bx = 452, by = y + 100;
      for (var k = 0; k < z.numbers.length; k++) drawBall(ctx, bx + k * 92, by, 38, z.numbers[k]);

      // lucky color / dir
      ctx.textAlign = 'left';
      ctx.fillStyle = CARD.ink2;
      ctx.font = '700 ' + (isEn() ? 23 : 25) + 'px "Pretendard Variable", Pretendard, sans-serif';
      ctx.fillText(L('행운의 색 ' + z.luckyColor + '  ·  방향 ' + z.luckyDir, 'Lucky ' + z.luckyColor + ' · ' + z.luckyDir), bx - 20, y + 170);

      // advice
      ctx.fillStyle = CARD.muted;
      ctx.font = '500 23px "Pretendard Variable", Pretendard, sans-serif';
      drawWrapped(ctx, z.advice, bx - 20, y + 206, 520, 34, 'left');
    });

    drawCardFooter(ctx);
  }

  function drawPersonalCard(ctx) {
    var st = personalState;
    var t = dailyState.today;
    var saju = st.saju;
    var counts = st.counts, total = st.total, analysis = st.analysis;

    var sub = isEn()
      ? MONTHS_EN[t.m - 1] + ' ' + t.d + ', ' + t.y + ' (' + WEEKDAYS_EN[t.dow] + ') · ' + t.day.hanja + ' day'
      : t.y + '. ' + pad2(t.m) + '. ' + pad2(t.d) + '. (' + WEEKDAYS_KO[t.dow] + ') · ' + t.day.hanja + '日';
    drawCardBackground(ctx);
    drawCardHeader(ctx, L('내 사주 번호', 'My Saju Numbers'), sub);

    // pillars
    var px = 76, pw = 214, pgap = 22, py = 378, ph = 164;
    var pillarDefs = [
      { label: L('년주', 'Year'), p: saju.year },
      { label: L('월주', 'Month'), p: saju.month },
      { label: L('일주', 'Day'), p: saju.day },
      { label: L('시주', 'Hour'), p: saju.hour }
    ];
    pillarDefs.forEach(function (def, i) {
      var x = px + i * (pw + pgap);
      roundRectPath(ctx, x, py, pw, ph, 20);
      ctx.fillStyle = CARD.inset;
      ctx.fill();
      ctx.strokeStyle = CARD.line;
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
      ctx.fillStyle = CARD.faint;
      ctx.font = '700 22px "Pretendard Variable", Pretendard, sans-serif';
      ctx.fillText(def.label, x + pw / 2, py + 30);
      if (def.p) {
        ctx.fillStyle = CARD.ink;
        ctx.font = '800 54px "Pretendard Variable", Pretendard, sans-serif';
        ctx.fillText(def.p.hanja, x + pw / 2, py + 82);
        ctx.fillStyle = CARD.muted;
        ctx.font = '600 23px "Pretendard Variable", Pretendard, sans-serif';
        ctx.fillText(elName(STEM_EL[def.p.stem]) + ' · ' + elName(BRANCH_EL[def.p.branch]), x + pw / 2, py + 132);
      } else {
        ctx.fillStyle = CARD.faint;
        ctx.font = '700 40px "Pretendard Variable", Pretendard, sans-serif';
        ctx.fillText('—', x + pw / 2, py + 84);
        ctx.font = '600 22px "Pretendard Variable", Pretendard, sans-serif';
        ctx.fillText(L('시간 모름', 'Unknown'), x + pw / 2, py + 132);
      }
    });

    // element bars
    var by = 592;
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = CARD.ink;
    ctx.font = '800 30px "Pretendard Variable", Pretendard, sans-serif';
    var defText = analysis.primary.length
      ? L('부족한 오행: ' + analysis.primary.join(' · '), 'Lacking: ' + analysis.primary.map(elName).join(' · '))
      : L('오행 균형', 'Balanced');
    var elHead = L('오행 분포', 'Five Elements');
    ctx.fillText(elHead, px, by);
    var elHeadW = ctx.measureText(elHead).width;
    ctx.fillStyle = CARD.accent;
    ctx.font = '700 26px "Pretendard Variable", Pretendard, sans-serif';
    ctx.fillText(defText, px + elHeadW + 28, by + 2);

    var maxCount = Math.max.apply(null, ELS.map(function (e) { return counts[e]; })) || 1;
    var barColors = { 목: '#5BC49A', 화: '#E0746C', 토: '#D9AE5C', 금: '#A9B2BE', 수: '#7C9FE0' };
    var rowY = 642;
    ELS.forEach(function (e) {
      var c = counts[e];
      ctx.fillStyle = CARD.ink2;
      ctx.font = '700 25px "Pretendard Variable", Pretendard, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(elName(e) + ' ' + EL_HANJA[e], px, rowY);
      var trackX = px + (isEn() ? 150 : 92);
      var trackW = isEn() ? 600 : 660;
      roundRectPath(ctx, trackX, rowY - 12, trackW, 24, 12);
      ctx.fillStyle = 'rgba(255,255,255,0.08)';
      ctx.fill();
      var fw = c === 0 ? 0 : Math.max(14, Math.round((c / maxCount) * trackW));
      if (fw > 0) {
        roundRectPath(ctx, trackX, rowY - 12, fw, 24, 12);
        ctx.fillStyle = barColors[e];
        ctx.fill();
      }
      ctx.fillStyle = CARD.ink2;
      ctx.font = '600 24px "Pretendard Variable", Pretendard, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(L(c + '개 · ' + Math.round((c / total) * 100) + '%', c + ' · ' + Math.round((c / total) * 100) + '%'), 1004, rowY);
      rowY += 44;
    });

    // today's pick
    var gy = 876, gh = 270;
    roundRectPath(ctx, px, gy, 928, gh, 28);
    ctx.fillStyle = CARD.accentSoft;
    ctx.fill();
    ctx.strokeStyle = CARD.accentBorder;
    ctx.lineWidth = 2.5;
    ctx.stroke();
    ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
    ctx.fillStyle = CARD.accent;
    ctx.font = '800 30px "Pretendard Variable", Pretendard, sans-serif';
    ctx.fillText(L('오늘의 픽 · 1게임', 'Today’s Pick · 1 game'), px + 34, gy + 42);
    ctx.fillStyle = CARD.muted;
    ctx.font = '600 24px "Pretendard Variable", Pretendard, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(t.m + '/' + t.d + ' (' + dowName(t.dow) + ')' + L(' 일진 기준', ' day'), px + 928 - 34, gy + 42);
    for (var k = 0; k < st.dailyNums.length; k++) drawBall(ctx, 188 + k * 140, gy + 142, 54, st.dailyNums[k]);
    var dinfo = comboInfo(st.dailyNums);
    ctx.textAlign = 'center'; ctx.textBaseline = 'middle';
    ctx.fillStyle = CARD.muted;
    ctx.font = '600 25px "Pretendard Variable", Pretendard, sans-serif';
    ctx.fillText(L('합계 ' + dinfo.sum + ' · 홀:짝 ' + dinfo.odd + ':' + dinfo.even + ' · 고:저 ' + dinfo.low + ':' + dinfo.high + ' · ' + dinfo.segs + '구간',
      'Sum ' + dinfo.sum + ' · odd:even ' + dinfo.odd + ':' + dinfo.even + ' · low:high ' + dinfo.low + ':' + dinfo.high + ' · ' + dinfo.segs + ' ranges'), px + 464, gy + 230);

    // weekly 5 games
    var wy = 1188;
    ctx.textAlign = 'left';
    ctx.fillStyle = CARD.ink;
    ctx.font = '800 30px "Pretendard Variable", Pretendard, sans-serif';
    ctx.fillText(L('제' + t.weekRound + '회 추천 · 5게임', 'Draw #' + t.weekRound + ' · 5 games'), px, wy);
    ctx.fillStyle = CARD.muted;
    ctx.font = '600 24px "Pretendard Variable", Pretendard, sans-serif';
    ctx.textAlign = 'right';
    ctx.fillText(t.weekRange + L(' 회차 기준', ' draw week'), 1004, wy);

    st.weekly.forEach(function (nums, i) {
      var ry = wy + 58 + i * 72;
      ctx.textAlign = 'left'; ctx.textBaseline = 'middle';
      ctx.fillStyle = CARD.accent;
      ctx.font = '800 28px "Pretendard Variable", Pretendard, sans-serif';
      ctx.fillText(String.fromCharCode(65 + i), px + 14, ry);
      for (var j = 0; j < nums.length; j++) drawBall(ctx, px + 120 + j * 70, ry, 28, nums[j]);
      var info = comboInfo(nums);
      ctx.fillStyle = CARD.muted;
      ctx.font = '600 23px "Pretendard Variable", Pretendard, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(L('합 ' + info.sum + ' · 홀짝 ' + info.odd + ':' + info.even, 'Sum ' + info.sum + ' · odd:even ' + info.odd + ':' + info.even), 1004, ry);
    });

    drawCardFooter(ctx);
  }

  function makeShareCard(mode) {
    return new Promise(function (resolve, reject) {
      var ready = (document.fonts && document.fonts.ready) ? document.fonts.ready : Promise.resolve();
      var loads = [];
      if (document.fonts && document.fonts.load) {
        ['500 25px "Pretendard Variable"', '600 25px "Pretendard Variable"', '700 25px "Pretendard Variable"', '800 50px "Pretendard Variable"'].forEach(function (f) {
          try { loads.push(document.fonts.load(f, '오늘의 사주로또 0123456789')); } catch (e) {}
        });
      }
      Promise.all([ready].concat(loads)).then(function () {
        try {
          var canvas = document.createElement('canvas');
          canvas.width = CARD.W;
          canvas.height = CARD.H;
          var ctx = canvas.getContext('2d');
          if (mode === 'personal') drawPersonalCard(ctx);
          else drawDailyCard(ctx);
          canvas.toBlob(function (blob) {
            if (blob) resolve(blob);
            else reject(new Error('blob'));
          }, 'image/png');
        } catch (err) { reject(err); }
      }).catch(reject);
    });
  }

  function cardFileName(mode) {
    return 'luckypick-today-' + (mode === 'personal' ? 'saju' : 'daily') + '-' + dailyState.today.dateKey + '.png';
  }

  function shareText(mode) {
    var t = dailyState.today;
    if (isEn()) {
      if (mode === 'personal' && personalState) {
        return 'Lotto numbers from my Saju elements ' + t.m + '/' + t.d + ' today’s pick: ' + personalState.dailyNums.join(', ') + ' · LuckyPick Today';
      }
      return 'Today’s (' + MONTHS_EN[t.m - 1] + ' ' + t.d + ', ' + t.day.hanja + ' day) lucky zodiacs TOP 3: ' +
        dailyState.top.map(function (z) { return ZODIAC_EN[z.branch] + '(' + z.numbers.join(', ') + ')'; }).join(' / ') +
        ' · LuckyPick Today';
    }
    if (mode === 'personal' && personalState) {
      return '내 사주 오행으로 뽑은 로또 번호 🔮 ' + t.m + '월 ' + t.d + '일 오늘의 픽 ' + personalState.dailyNums.join(', ') + ' · LuckyPick Today';
    }
    return '오늘(' + t.m + '월 ' + t.d + '일 ' + t.day.hanja + '日)의 대박 띠 TOP 3: ' +
      dailyState.top.map(function (z) { return z.zodiac + '띠(' + z.numbers.join(', ') + ')'; }).join(' / ') +
      ' 🔮 LuckyPick Today';
  }

  function downloadCard(mode) {
    toast(L('결과 카드를 만드는 중…', 'Creating your card…'));
    return makeShareCard(mode).then(function (blob) {
      var url = URL.createObjectURL(blob);
      var a = document.createElement('a');
      a.href = url;
      a.download = cardFileName(mode);
      document.body.appendChild(a);
      a.click();
      a.remove();
      setTimeout(function () { URL.revokeObjectURL(url); }, 5000);
      toast(L('결과 카드 이미지를 저장했어요 🖼', 'Card image saved 🖼'));
    }).catch(function () {
      toast(L('카드 생성에 실패했어요. 다시 시도해 주세요.', 'Could not create the card. Please try again.'));
    });
  }

  function shareCard(mode) {
    toast(L('공유 카드를 만드는 중…', 'Creating a share card…'));
    return makeShareCard(mode).then(function (blob) {
      var file = new File([blob], cardFileName(mode), { type: 'image/png' });
      var text = shareText(mode);
      var url = location.href.split('#')[0];
      if (navigator.canShare && navigator.canShare({ files: [file] })) {
        return navigator.share({ title: L('LuckyPick Today — 오늘의 사주로또', 'LuckyPick Today — Daily Saju Lotto'), text: text, files: [file] }).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          return copyFallback(text + ' ' + url, mode);
        });
      }
      if (navigator.share) {
        return navigator.share({ title: L('LuckyPick Today — 오늘의 사주로또', 'LuckyPick Today — Daily Saju Lotto'), text: text, url: url }).catch(function (err) {
          if (err && err.name === 'AbortError') return;
          return copyFallback(text + ' ' + url, mode);
        });
      }
      return copyFallback(text + ' ' + url, mode);
    }).catch(function () {
      toast(L('공유에 실패했어요. 카드 저장을 이용해 주세요.', 'Sharing failed. Please use the save card option.'));
    });
  }

  function copyFallback(str, mode) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(str).then(function () {
        toast(L('공유 문구와 링크를 복사했어요 📋', 'Copied the share text and link 📋'));
      }).catch(function () {
        toast(L('카드를 저장한 뒤 공유해 주세요 📤', 'Save the card and share it from your album 📤'));
        return downloadCard(mode);
      });
    }
    toast(L('카드를 저장한 뒤 공유해 주세요 📤', 'Save the card and share it from your album 📤'));
    return downloadCard(mode);
  }

  /* ------------------------------------------------------------------------
     Form handling
     ------------------------------------------------------------------------ */
  var STORAGE_KEY = 'luckypick-today:last-input:v1';
  var lastInput = null;

  function showFormError(msg) {
    var el = $('#formError');
    if (!el) return;
    if (!msg) { el.hidden = true; el.textContent = ''; return; }
    el.hidden = false;
    el.textContent = msg;
  }

  function syncCalendarUI() {
    var cal = ($('input[name="cal"]:checked') || {}).value || 'solar';
    var birthLabel = $('#birthLabel');
    var leapWrap = $('#leapWrap');
    if (birthLabel) birthLabel.textContent = cal === 'lunar' ? L('생년월일 (음력)', 'Birth date (lunar)') : L('생년월일 (양력)', 'Birth date (solar)');
    if (leapWrap) leapWrap.hidden = cal !== 'lunar';
    if (cal !== 'lunar') {
      var lc = $('#isLeap');
      if (lc) lc.checked = false;
    }
  }

  function saveInputs(input) {
    try { localStorage.setItem(STORAGE_KEY, JSON.stringify(input)); } catch (e) {}
  }
  function restoreInputs() {
    try {
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return;
      var saved = JSON.parse(raw);
      if (!saved || !saved.dateStr) return;
      var calRadio = $('input[name="cal"][value="' + (saved.cal === 'lunar' ? 'lunar' : 'solar') + '"]');
      if (calRadio) calRadio.checked = true;
      var bd = $('#birthDate');
      if (bd) bd.value = saved.dateStr;
      var leap = $('#isLeap');
      if (leap) leap.checked = !!saved.isLeap;
      var bh = $('#birthHour');
      if (bh && saved.hourValue !== undefined) bh.value = saved.hourValue;
      if (saved.gender) {
        var g = $('input[name="gender"][value="' + saved.gender + '"]');
        if (g) g.checked = true;
      }
      syncCalendarUI();
    } catch (e) {}
  }

  function handleSubmit(ev) {
    if (ev) ev.preventDefault();
    showFormError('');
    var form = $('#sajuForm');
    var cal = ($('input[name="cal"]:checked') || {}).value || 'solar';
    var dateStr = ($('#birthDate') || {}).value || '';
    var gender = ($('input[name="gender"]:checked') || {}).value || '';
    var hourValue = ($('#birthHour') || {}).value || 'unknown';
    var isLeap = !!($('#isLeap') && $('#isLeap').checked && cal === 'lunar');

    if (!dateStr || !/^\d{4}-\d{2}-\d{2}$/.test(dateStr)) {
      showFormError(L('생년월일을 선택해 주세요.', 'Please select your birth date.'));
      return;
    }
    var parts = dateStr.split('-').map(Number);
    var y = parts[0], m = parts[1], d = parts[2];
    if (y < 1900 || y > 2026) {
      showFormError(L('생년월일은 1900년~2026년 사이로 선택해 주세요.', 'Please choose a birth date between 1900 and 2026.'));
      return;
    }
    if (!gender) {
      showFormError(L('성별을 선택해 주세요. (전통 명리의 음양 참고와 번호 추첨에 반영됩니다)', 'Please select your gender. (Used for the traditional yin–yang balance and number weighting.)'));
      return;
    }

    var solar = { y: y, m: m, d: d };
    if (cal === 'lunar') {
      var conv = lunarToSolar(y, m, d, isLeap);
      if (!conv) {
        showFormError(L('선택한 음력 날짜' + (isLeap ? ' (윤달)' : '') + '가 없거나 변환 범위를 벗어났어요. 음력 생일을 다시 확인해 주세요.', 'That lunar date' + (isLeap ? ' (leap month)' : '') + ' does not exist or is out of range. Please check your lunar birthday.'));
        return;
      }
      solar = conv;
    }

    var hourBranch = hourValue === 'unknown' ? null : parseInt(hourValue, 10);
    if (hourBranch !== null && (isNaN(hourBranch) || hourBranch < 0 || hourBranch > 11)) hourBranch = null;

    var input = {
      cal: cal, dateStr: dateStr, y: y, m: m, d: d, isLeap: isLeap,
      hourValue: hourValue, hourBranch: hourBranch, gender: gender
    };
    lastInput = input;
    saveInputs(input);

    personalNonce = 0;
    personalState = computePersonal(input, solar, personalNonce);
    renderPersonal(personalState);

    var resultEl = $('#sajuResult');
    if (resultEl && resultEl.scrollIntoView) {
      resultEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
    }
  }

  var personalNonce = 0;

  function rerollPersonal() {
    if (!lastInput || !personalState) return;
    personalNonce += 1;
    personalState = computePersonal(lastInput, personalState.solar, personalNonce);
    renderPersonal(personalState);
    toast(L('새 조합으로 다시 뽑았어요 🎲', 'New numbers drawn 🎲'));
    var resultEl = $('#sajuResult');
    if (resultEl && resultEl.scrollIntoView) resultEl.scrollIntoView({ behavior: 'smooth', block: 'start' });
  }

  /* ------------------------------------------------------------------------
     Language apply / toggle
     ------------------------------------------------------------------------ */
  var LANG_STORAGE_KEY = 'luckypick-today:lang';

  function detectLang() {
    try {
      var q = new URLSearchParams(location.search).get('lang');
      if (q === 'en' || q === 'ko') {
        try { localStorage.setItem(LANG_STORAGE_KEY, q); } catch (e) {}
        return q;
      }
      var saved = localStorage.getItem(LANG_STORAGE_KEY);
      if (saved === 'en' || saved === 'ko') return saved;
    } catch (e) {}
    return 'ko';
  }

  function updateLangButtons() {
    var ko = $('#langKo'), en = $('#langEn');
    if (ko) ko.setAttribute('aria-pressed', isEn() ? 'false' : 'true');
    if (en) en.setAttribute('aria-pressed', isEn() ? 'true' : 'false');
  }

  function applyStaticI18n() {
    $$('[data-i18n]').forEach(function (el) {
      if (el.getAttribute('data-i18n-ko') === null) el.setAttribute('data-i18n-ko', el.textContent);
      var k = el.getAttribute('data-i18n');
      el.textContent = isEn() ? (STATIC_EN[k] || el.getAttribute('data-i18n-ko')) : el.getAttribute('data-i18n-ko');
    });
    $$('[data-i18n-html]').forEach(function (el) {
      if (el.getAttribute('data-i18n-ko-html') === null) el.setAttribute('data-i18n-ko-html', el.innerHTML);
      var k = el.getAttribute('data-i18n-html');
      el.innerHTML = isEn() ? (STATIC_HTML_EN[k] || el.getAttribute('data-i18n-ko-html')) : el.getAttribute('data-i18n-ko-html');
    });
    document.documentElement.lang = isEn() ? 'en' : 'ko';
    document.title = isEn()
      ? 'LuckyPick Today — Daily Saju Lotto · Free Number Picker'
      : 'LuckyPick Today — 오늘의 사주로또 · 무료 로또 번호 추천';
    updateLangButtons();
  }

  function setLang(lang) {
    LANG = (lang === 'en') ? 'en' : 'ko';
    try { localStorage.setItem(LANG_STORAGE_KEY, LANG); } catch (e) {}
    try {
      var url = new URL(location.href);
      if (LANG === 'en') url.searchParams.set('lang', 'en');
      else url.searchParams.delete('lang');
      history.replaceState(null, '', url.pathname + url.search + url.hash);
    } catch (e) {}
    applyStaticI18n();
    dailyState = buildDaily(dailyState ? dailyState.today : getTodayInfo(new Date()));
    renderToday();
    renderStats();
    syncCalendarUI();
    if (lastInput && personalState) {
      personalState = computePersonal(lastInput, personalState.solar, personalNonce);
      renderPersonal(personalState);
    }
  }

  /* ------------------------------------------------------------------------
     Init
     ------------------------------------------------------------------------ */
  var dailyState = null;
  var personalState = null;

  function bindEvents() {
    var form = $('#sajuForm');
    if (form) form.addEventListener('submit', handleSubmit);

    $$('input[name="cal"]').forEach(function (r) { r.addEventListener('change', syncCalendarUI); });

    var lk = $('#langKo'), le = $('#langEn');
    if (lk) lk.addEventListener('click', function () { if (LANG !== 'ko') setLang('ko'); });
    if (le) le.addEventListener('click', function () { if (LANG !== 'en') setLang('en'); });

    var saveBtn = $('#dailySaveBtn');
    if (saveBtn) saveBtn.addEventListener('click', function () { downloadCard('daily'); });
    var shareBtn = $('#dailyShareBtn');
    if (shareBtn) shareBtn.addEventListener('click', function () { shareCard('daily'); });

    var resultEl = $('#sajuResult');
    if (resultEl) {
      resultEl.addEventListener('click', function (ev) {
        var btn = ev.target.closest ? ev.target.closest('[data-action]') : null;
        if (!btn) return;
        var act = btn.getAttribute('data-action');
        if (act === 'reroll') rerollPersonal();
        else if (act === 'save') downloadCard('personal');
        else if (act === 'share') shareCard('personal');
      });
    }
  }

  function init() {
    LANG = detectLang();
    applyStaticI18n();
    dailyState = buildDaily(getTodayInfo(new Date()));
    renderToday();
    renderStats();
    syncCalendarUI();
    restoreInputs();
    bindEvents();
    updateLangButtons();

    var fy = $('#footerYear');
    if (fy) fy.textContent = String(dailyState.today.y);

    // 자정을 넘겨 다시 돌아온 경우, 오늘의 픽을 새 날짜로 자동 갱신
    document.addEventListener('visibilitychange', function () {
      if (document.visibilityState !== 'visible') return;
      var fresh = getTodayInfo(new Date());
      if (fresh.dateKey !== dailyState.today.dateKey) {
        dailyState = buildDaily(fresh);
        renderToday();
        if (lastInput && personalState) {
          personalNonce = 0;
          personalState = computePersonal(lastInput, personalState.solar, personalNonce);
          renderPersonal(personalState);
        }
      }
    });

    // 디버그·검증용 (읽기 전용 API)
    window.LP = {
      dayIndexOf: dayIndexOf,
      getSaju: getSaju,
      getTodayInfo: getTodayInfo,
      buildDaily: buildDaily,
      computePersonal: computePersonal,
      generateGame: generateGame,
      passesFilters: passesFilters,
      comboInfo: comboInfo,
      elementOfNumber: elementOfNumber,
      analyzeElements: analyzeElements,
      lunarToSolar: lunarToSolar,
      solarToLunar: solarToLunar,
      weightFor: buildNumberWeights,
      get dailyState() { return dailyState; },
      get personalState() { return personalState; },
      get lang() { return LANG; },
      setLang: setLang
    };
  }

  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init);
  } else {
    init();
  }
})();
