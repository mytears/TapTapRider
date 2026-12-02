(() => {
  "use strict";

  const ranks = [
    { id: "rookie", name: "견습 라이더", minCount: 0, minTotal: 0, color: "#5e7d6c", bg: "#e8f1ea" },
    { id: "local", name: "동네 라이더", minCount: 5, minTotal: 0, color: "#1d7a5c", bg: "#dcf2e5" },
    { id: "veteran", name: "베테랑 라이더", minCount: 20, minTotal: 50000, color: "#236c8e", bg: "#dceef6" },
    { id: "ace", name: "동네 에이스", minCount: 50, minTotal: 180000, color: "#b56918", bg: "#fcecc9" },
    { id: "master", name: "마스터 라이더", minCount: 100, minTotal: 450000, color: "#a63d55", bg: "#fadfe5" },
    { id: "legend", name: "전설의 라이더", minCount: 200, minTotal: 1000000, color: "#76389e", bg: "#efe1fa" }
  ];

  const requests = [
    { id: "quiet", text: "아기가 자고 있어요! 벨 누르지 말고 노크만 톡톡", matchLabel: "조용히 노크", otherLabel: "초인종 누르기", tipBase: 650 },
    { id: "bell", text: "도착하면 초인종 꼭 눌러주세요!", matchLabel: "초인종 띵동", otherLabel: "그냥 두고 가기", tipBase: 550 },
    { id: "photo", text: "문 앞에 두고 인증샷 한 장 부탁드려요", matchLabel: "인증샷 찰칵", otherLabel: "바로 돌아가기", tipBase: 650 },
    { id: "cola", text: "리뷰 이벤트 서비스 콜라 챙겼는지 확인해 주세요!", matchLabel: "콜라 확인 전달", otherLabel: "바로 전달", tipBase: 700 },
    { id: "warm", text: "식기 전에 문 앞 보온 확인 부탁해요!", matchLabel: "보온 확인 전달", otherLabel: "일반 전달", tipBase: 600 },
    { id: "greet", text: "직접 받을게요! 현관에서 웃으며 뵐게요", matchLabel: "인사하며 전달", otherLabel: "문 앞에 두기", tipBase: 650 }
  ];

  const specialTypes = {
    express: { id: "express", tag: "긴급 급행", mult: 1.65, limitScale: 0.84, desc: "목표 시간이 짧은 대신 운임 1.65배!" },
    group: { id: "group", tag: "단체 주문", mult: 1.9, cookScale: 1.35, desc: "대량 포장으로 운임 1.9배!" },
    bundle: { id: "bundle", tag: "2건 묶음", mult: 1.95, legs: 2, desc: "한 가게 픽업 후 2곳 연속 배달!" }
  };

  const roadEventDefs = [
    { type: "greenlight", label: "초록불 타이밍!", desc: "피버 급충전 + 대시!", icon: "bolt" },
    { type: "tipcoin", label: "행운의 팁 주머니!", desc: "즉시 보너스 팁 획득!", icon: "coin" },
    { type: "cheer", label: "단골 사장님 응원!", desc: "목표 시간 +5초 & 피버 MAX!", icon: "star" }
  ];

  const perks = [
    { id: "autoPickup", name: "원터치 픽업 패스", cost: 18000, icon: "bag", desc: "가게 자동 입장 · 정상 음식은 자동 픽업 후 바로 출발 (오배송은 직접 확인)" },
    { id: "elevatorPass", name: "엘리베이터 프리패스", cost: 35000, icon: "steps", desc: "도착 시 자동 주차 · 엘리베이터로 계단 시간 55% 단축 후 복도 직행" },
    { id: "smartDoor", name: "스마트 호수 스캐너", cost: 55000, icon: "home", desc: "복도에서 정확한 호수를 자동 탐지 · 전달 직전까지 매끄럽게 연결" }
  ];

  const pets = [
    { id: "corgi", name: "치즈코기", cost: 15000, sprite: 0, desc: "배달 완료 시 팁 보너스 +5%", tipBonus: 0.05 },
    { id: "cat", name: "치즈냥이", cost: 28000, sprite: 1, desc: "빠른 배달 목표 시간 +3초 여유", timeBonus: 3 },
    { id: "duck", name: "오리 라이더", cost: 45000, sprite: 2, desc: "탭 부스트 피버 충전량 +25%", feverMult: 1.25 },
    { id: "shiba", name: "시바 에이스", cost: 90000, sprite: 3, desc: "모든 배달 기본 운임 +8%", fareBonus: 0.08 }
  ];

  const charms = [
    { id: "sprout", name: "새싹 안테나", cost: 6000, sprite: 4, slot: "head", desc: "헬멧 위에서 살랑이는 귀여운 새싹" },
    { id: "ribbon", name: "코랄 리본", cost: 12000, sprite: 5, slot: "head", desc: "따뜻한 동화 감성 코랄 리본" },
    { id: "wings", name: "황금 날개 배지", cost: 32000, sprite: 6, slot: "bag", desc: "배달 가방에 달리는 작은 천사 날개" },
    { id: "crown", name: "황금 미니 왕관", cost: 75000, sprite: 7, slot: "head", desc: "우리 동네 최고 라이더의 상징" }
  ];

  const skins = [
    { id: "default", name: "클래식 제이드", cost: 0, desc: "기본 탭탭 라이더 색감", filter: "", swatch: "#2f7a6c" },
    { id: "mint", name: "민트 브리즈", cost: 8000, desc: "청량하고 화사한 민트 톤", filter: "hue-rotate(15deg) saturate(1.1)", swatch: "#39a892" },
    { id: "sunset", name: "골든 선셋", cost: 20000, desc: "따뜻한 황금빛 노을 톤", filter: "sepia(0.18) saturate(1.24) brightness(1.03)", swatch: "#e49b46" },
    { id: "midnight", name: "나이트 스타", cost: 40000, desc: "감성적인 밤하늘 바이올렛 톤", filter: "hue-rotate(-30deg) saturate(1.14)", swatch: "#7560b8" }
  ];

  const attendanceBase = [2000, 3500, 5000, 7500, 10000, 15000, 30000];

  const agencyHelpers = [
    { id: "walkHelper", name: "도보 알바생", vehicle: "walk", baseCost: 12000, perMin: 180, max: 5, desc: "근처 골목 도보 배달 담당" },
    { id: "bikeHelper", name: "자전거 알바생", vehicle: "bike", baseCost: 32000, perMin: 450, max: 5, desc: "씽씽 페달 밟는 성실 라이더" },
    { id: "motoHelper", name: "오토바이 에이스", vehicle: "moto", baseCost: 85000, perMin: 1200, max: 5, desc: "피크 타임 해결사 베테랑" },
    { id: "carHelper", name: "베테랑 기사님", vehicle: "car", baseCost: 190000, perMin: 2800, max: 5, desc: "비 오는 날에도 끄떡없는 단체 전담" },
    { id: "rocketHelper", name: "우주 특송 팀원", vehicle: "rocket", baseCost: 420000, perMin: 6500, max: 3, desc: "초음속 로켓 광속 배달 전담" }
  ];

  const reviewAuthors = ["야식러버", "배고픈 302호", "동네단골", "치킨마니아", "국물덕후", "퇴근길힐링", "주말집순이", "맛집헌터", "새벽감성", "우리동네주민"];
  const hotFoods = new Set(["noodles", "tteokbokki", "jjajang", "ramen", "kimchistew", "malatang", "bibimbap"]);

  function localDateKey(date = new Date()) {
    const y = date.getFullYear();
    const m = String(date.getMonth() + 1).padStart(2, "0");
    const d = String(date.getDate()).padStart(2, "0");
    return `${y}-${m}-${d}`;
  }

  function riderRank(s) {
    const count = Number(s?.count) || 0;
    const total = Number(s?.total) || 0;
    const hasRocket = Array.isArray(s?.owned) && s.owned.includes("rocket");
    let idx = 0;
    for (let i = 0; i < ranks.length; i++) {
      const r = ranks[i];
      if (count >= r.minCount && total >= r.minTotal) idx = i;
    }
    if (hasRocket && total >= 500000) idx = ranks.length - 1;
    const current = ranks[idx];
    const next = ranks[idx + 1] || null;
    let pct = 100;
    if (next) {
      const cPct = next.minCount > current.minCount ? (count - current.minCount) / (next.minCount - current.minCount) : 1;
      const tPct = next.minTotal > current.minTotal ? (total - current.minTotal) / (next.minTotal - current.minTotal) : 1;
      pct = Math.max(0, Math.min(99, Math.round(Math.min(cPct, tPct) * 100)));
    }
    return { current, next, idx, pct };
  }

  function pickRequest(orderId) {
    const idx = Math.abs(Number(orderId) || 0) % requests.length;
    return requests[idx];
  }

  function requestById(id) {
    return requests.find(r => r.id === id) || null;
  }

  function petById(id) {
    return pets.find(p => p.id === id) || null;
  }

  function charmById(id) {
    return charms.find(c => c.id === id) || null;
  }

  function skinById(id) {
    return skins.find(k => k.id === id) || skins[0];
  }

  function helperCost(helper, count) {
    return Math.round(helper.baseCost * Math.pow(1.45, Math.max(0, count || 0)) / 500) * 500;
  }

  function agencyRatePerMin(s) {
    const staff = s?.agency?.staff || {};
    let total = 0;
    for (const h of agencyHelpers) {
      total += (Number(staff[h.id]) || 0) * h.perMin;
    }
    return total;
  }

  function generateReview(o, s) {
    const sec = Math.max(1, Math.ceil(o.age || 12));
    const author = reviewAuthors[Math.abs((o.id || 1) * 7 + (o.flat || 101)) % reviewAuthors.length];
    const stars = o.score || 5;
    const foodName = o.name || "음식";
    const shop = o.shop || "맛집";
    const vehicle = s?.vehicle || "walk";
    const pet = s?.pet || null;

    if (stars <= 2) {
      return { stars, author, tag: "아쉬워요", text: "조금 아쉽긴 했지만 배고파서 잘 먹었어요. 다음엔 꼭 부탁드려요!" };
    }
    if (o.fixed) {
      return { stars, author, tag: "책임감 최고", text: "다시 확인하고 가져다주셔서 감사해요! 끝까지 책임져 주시는 프로 라이더 인정!" };
    }
    if (o.requestId && o.requestMatched === true) {
      const matchedLines = {
        quiet: "아기 안 깨게 살살 노크해 주셔서 감동이에요! 센스 만점 라이더님 최고!",
        bell: "딱 맞춰 초인종 눌러주셔서 바로 따뜻하게 받았어요! 감사합니다!",
        photo: "문 앞 인증샷 구도가 프로급이네요 ㅋㅋ 믿고 시키는 라이더님!",
        cola: "서비스 콜라까지 꼼꼼하게 챙겨주셔서 너무 감사해요! 잘 먹겠습니다!",
        warm: `${foodName} 하나도 안 식고 갓 나온 것처럼 뜨끈해요! 보온 실력 대박!`,
        greet: "밝게 인사해 주셔서 저녁 기분이 확 좋아졌어요! 안전운전 하세요!"
      };
      return { stars, author, tag: "요청 완벽 반영", text: matchedLines[o.requestId] || "요청사항까지 완벽하게 챙겨주셔서 감사합니다!" };
    }
    if (o.requestId && o.requestMatched === false) {
      const missedLines = {
        quiet: "벨 소리에 아기가 깰 뻔했지만 음식이 너무 빨리 와서 웃으며 넘겼어요 ㅎㅎ",
        bell: "초인종은 못 들었지만 문 앞에 딱 와있어서 맛있게 먹었어요!",
        photo: "인증샷은 없었지만 음식이 깔끔하게 도착해서 만족해요!",
        cola: "콜라 확인을 깜빡하셨나 봐요! 그래도 빨리 와주셔서 잘 먹었습니다!",
        warm: "조금 서두르셨는지 살짝 식었지만 여전히 맛있어요!",
        greet: "문 앞에 살포시 두고 가셨네요! 다음엔 얼굴 봬요 ㅎㅎ"
      };
      return { stars, author, tag: "소소한 해프닝", text: missedLines[o.requestId] || "맛있게 잘 먹었습니다!" };
    }
    if (vehicle === "rocket" && o.fast) {
      return { stars, author, tag: "우주급 속도", text: `현관문 여니까 로켓 굉음과 함께 ${foodName}이(가) ${sec}초 만에 와있네요 ㄷㄷ 우주 배송 인정!` };
    }
    if (pet && (o.id % 3 === 0)) {
      const petLines = {
        corgi: "문 앞에서 치즈코기가 꼬리 흔들어줘서 심장 녹았어요 ㅠㅠ 또 시킬게요!",
        cat: "배달통 옆 치즈냥이 너무 귀여워요... 음식보다 고양이 보러 단골 될 듯!",
        duck: "모자 쓴 오리 라이더 보자마자 야근 피로가 싹 풀렸어요 꽥!",
        shiba: "고글 쓴 시바 에이스 포스 대박! 우리 동네 최강 콤비네요!"
      };
      return { stars, author, tag: "심쿵 펫 동행", text: petLines[pet] };
    }
    if (o.rain && hotFoods.has(o.food)) {
      return { stars, author, tag: "우천 감동", text: `비 쏟아지는데 ${foodName} 국물이 아직도 보글보글해요! 빗길 조심하세요!` };
    }
    if (o.rain && vehicle === "car") {
      return { stars, author, tag: "뽀송 배달", text: "비 오는데 자동차로 물 한 방울 안 젖게 가져다주셔서 감동했어요!" };
    }
    if (o.special === "bundle") {
      return { stars, author, tag: "묶음 마스터", text: `묶음 배달인데도 ${foodName}이(가) 따끈따끈하게 도착했어요! 베테랑 인정!` };
    }
    if (o.special === "express") {
      return { stars, author, tag: "광속 급행", text: `급행 주문했는데 진짜 눈 깜짝할 새(${sec}초) 도착! 오늘 저녁 살려주셨어요!` };
    }
    if (o.special === "group") {
      return { stars, author, tag: "단체 대만족", text: "단체 주문이라 양이 많았을 텐데 하나도 안 쏟아지고 완벽하게 왔어요!" };
    }
    if ((o.combo || 0) >= 3) {
      return { stars, author, tag: `${o.combo}연속 콤보`, text: `${o.combo}연속 빠른 배달 중이시라더니 진짜 번개처럼 오셨네요! 최고!` };
    }
    if ((o.regularLevel || 0) >= 1) {
      return { stars, author, tag: "단골 인증", text: `${shop} 단골 라이더님이 오시니 믿고 먹어요! 오늘도 완벽했습니다!` };
    }
    const defaults = [
      `${foodName} 진짜 빠르고 깔끔하게 왔어요! 우리 동네 최고의 라이더!`,
      `${sec}초 만에 도착하다니 시간 여행하고 오신 줄 알았어요 ㅋㅋ 잘 먹을게요!`,
      `${shop} 단골인데 오늘 배달 상태가 역대급으로 좋네요! 별 다섯 개 꾹!`,
      "포장도 흐트러짐 없이 완벽해요! 다음 야식도 꼭 배달해 주세요!",
      "따끈할 때 바로 도착해서 한 입 먹자마자 행복해졌어요! 안전운전 하세요!"
    ];
    return { stars, author, tag: o.fast ? "빠른 배달" : "깔끔 전달", text: defaults[Math.abs(o.id || 0) % defaults.length] };
  }

  function ensureState(s) {
    if (!s.perks || typeof s.perks !== "object") s.perks = { autoPickup: false, elevatorPass: false, smartDoor: false };
    if (!s.perkEnabled || typeof s.perkEnabled !== "object") s.perkEnabled = { autoPickup: true, elevatorPass: true, smartDoor: true };
    for (const p of perks) {
      s.perks[p.id] = !!s.perks[p.id];
      if (typeof s.perkEnabled[p.id] !== "boolean") s.perkEnabled[p.id] = true;
    }
    if (!Array.isArray(s.ownedPets)) s.ownedPets = [];
    if (s.pet && !s.ownedPets.includes(s.pet)) s.pet = null;
    if (!Array.isArray(s.ownedCharms)) s.ownedCharms = [];
    if (s.charm && !s.ownedCharms.includes(s.charm)) s.charm = null;
    if (!Array.isArray(s.ownedSkins)) s.ownedSkins = ["default"];
    if (!s.ownedSkins.includes("default")) s.ownedSkins.unshift("default");
    if (!s.skin || !s.ownedSkins.includes(s.skin)) s.skin = "default";
    if (!s.attendance || typeof s.attendance !== "object") s.attendance = { lastDate: "", streak: 0, totalDays: 0 };
    if (!s.agency || typeof s.agency !== "object") s.agency = { staff: {}, vault: 0, lastTs: Date.now(), pendingOffline: 0, pendingMins: 0 };
    if (!s.agency.staff || typeof s.agency.staff !== "object") s.agency.staff = {};
    for (const h of agencyHelpers) s.agency.staff[h.id] = Math.max(0, Math.min(h.max, Math.floor(Number(s.agency.staff[h.id]) || 0)));
    s.agency.vault = Math.max(0, Number(s.agency.vault) || 0);
    s.agency.pendingOffline = Math.max(0, Number(s.agency.pendingOffline) || 0);
    s.agency.pendingMins = Math.max(0, Number(s.agency.pendingMins) || 0);
    if (!Number.isFinite(s.agency.lastTs)) s.agency.lastTs = Date.now();
    if (!s.rushBest || typeof s.rushBest !== "object") s.rushBest = { earnings: 0, deliveries: 0, bestCombo: 0, vehicle: "", date: "" };
    if (!s.lastReview) s.lastReview = null;
    if (!Array.isArray(s.offers)) s.offers = [];
  }

  function applyOfflineEarnings(s, now = Date.now()) {
    ensureState(s);
    const rate = agencyRatePerMin(s);
    const elapsedMs = Math.max(0, now - (s.agency.lastTs || now));
    s.agency.lastTs = now;
    if (rate <= 0 || elapsedMs < 60000) return 0;
    const mins = Math.min(480, Math.floor(elapsedMs / 60000));
    const earned = Math.round(rate * mins * 0.7 / 10) * 10;
    if (earned > 0) {
      s.agency.pendingOffline += earned;
      s.agency.pendingMins += mins;
    }
    return earned;
  }

  function canClaimAttendance(s, date = new Date()) {
    ensureState(s);
    return s.attendance.lastDate !== localDateKey(date);
  }

  function attendanceRewardFor(dayIndex, scale = 1) {
    const base = attendanceBase[Math.max(0, Math.min(6, dayIndex))] || 2000;
    return Math.round(base * scale / 100) * 100;
  }

  function claimAttendance(s, scale = 1, date = new Date()) {
    ensureState(s);
    const today = localDateKey(date);
    if (s.attendance.lastDate === today) return null;
    const nextStreak = (s.attendance.streak % 7) + 1;
    const reward = attendanceRewardFor(nextStreak - 1, scale);
    s.attendance.lastDate = today;
    s.attendance.streak = nextStreak;
    s.attendance.totalDays = (s.attendance.totalDays || 0) + 1;
    s.money += reward;
    s.total += reward;
    return { day: nextStreak, reward };
  }

  window.RiderExtras = {
    ranks, requests, specialTypes, roadEventDefs, perks, pets, charms, skins,
    attendanceBase, agencyHelpers,
    localDateKey, riderRank, pickRequest, requestById, petById, charmById, skinById,
    helperCost, agencyRatePerMin, generateReview, ensureState,
    applyOfflineEarnings, canClaimAttendance, attendanceRewardFor, claimAttendance
  };
})();
