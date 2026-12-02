(() => {
  "use strict";
  const G = window.RiderGame, V = window.GameVisuals, A = window.RiderArt, S = window.RiderSound;
  const H = window.RiderAchievements, Ads = window.RiderAds, X = window.RiderExtras, R = window.RiderReceipt;
  const $ = id => document.getElementById(id), I = V.icon;
  let s = G.load();
  G.ensureOffers(s);
  const dialog = $("dialog"), world = $("world"), panel = $("order-panel"), hero = $("hero"), fxLayer = $("fx-layer");
  const strip = window.RiderStreet.createStrip($("street-strip"));
  const currentPlace = () => G.placeFor(
    s.phase === "result" ? (s.order.regionName || s.regionName) : s.regionName,
    s.phase === "result" ? (s.order.themeId || s.themeId) : s.themeId
  );
  const esc = str => String(str || "").replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const won = n => "₩" + Math.round(n || 0).toLocaleString("ko-KR");
  const distance = n => n >= 1 ? n.toFixed(1) + " km" : Math.max(0, Math.round(n * 1000)) + " m";
  const button = (action, label, cls = "main-btn", value = "", disabled = false) =>
    '<button type="button" class="' + cls + '" data-action="' + action + '" data-value="' + esc(value) + '"' + (disabled ? " disabled" : "") + ">" + label + "</button>";
  const scenes = {
    offer: ["street", "", ""], dispatch: ["street", "", ""],
    toShop: ["street", "가게로 이동 중", "ROUTE · PICKUP"], shopArrive: ["street", "가게 앞 도착", "STOP · RESTAURANT"],
    waiting: ["shop", "조리 대기", "SHOP · KITCHEN"], mismatch: ["shop", "주문 확인", "SHOP · COUNTER"], pickup: ["shop", "픽업 카운터", "SHOP · COUNTER"], loaded: ["shop", "픽업 완료", "SHOP · COUNTER"],
    toHome: ["street", "목적지로 이동 중", "ROUTE · DELIVERY"], park: ["parking", "목적지 도착", "STOP · PARKING"], parking: ["parking", "주차 중", "STOP · PARKING"], entrance: ["parking", "건물 입구", "APT · ENTRANCE"],
    climb: ["hall", "계단 오르는 중", "APT · STAIRWAY"], door: ["hall", "배달 층 복도", "APT · HALLWAY"], handoff: ["hall", "음식 전달", "APT · DOOR"],
    claim: ["hall", "고객센터 연결", "CALL · SUPPORT"], result: ["hall", "배달 완료", "DELIVERY · COMPLETE"]
  };
  let modal = "", garageTab = "rides", missionTab = "daily", historyTab = "log";
  let choice = s.gender || "male", choiceContext = "", onboardRegion = s.regionName;
  let noteTimer = 0, lastScene = "", lastFrame = 0, tick = 0, displayTick = 0, saveTick = 0, anim = 0;
  let lastOrderId = -1, doorChoices = [], terrain = { w: 1, h: 1, riderWidth: 1 }, modalMessage = "";
  let lastRankIdx = X ? X.riderRank(s).idx : 0, lastRushSec = 120, rushSummaryCache = null;
  const reduce = matchMedia("(prefers-reduced-motion: reduce)").matches;
  const seenAchievements = new Set(Object.keys(s.achievements));
  let achievementFilter = "all", adBusy = false, resetConfirm = false;

  function note(msg) { $("scene-note").textContent = msg; $("scene-note").classList.add("on"); clearTimeout(noteTimer); noteTimer = setTimeout(() => $("scene-note").classList.remove("on"), 2200); }

  function spawnFloat(text, kind = "", xPct = 50, yPct = 54) {
    if (reduce || !fxLayer) return;
    const el = document.createElement("span");
    el.className = "fx-float" + (kind ? " " + kind : "");
    el.textContent = text;
    el.style.left = xPct + "%";
    el.style.top = yPct + "%";
    fxLayer.appendChild(el);
    setTimeout(() => el.remove(), 1100);
  }

  function spawnCoins(count = 7) {
    if (reduce || !fxLayer) return;
    for (let i = 0; i < count; i++) {
      const coin = document.createElement("span");
      coin.className = "fx-coin";
      coin.style.left = (44 + Math.random() * 16) + "%";
      coin.style.top = (58 + Math.random() * 14) + "%";
      const tx = (Math.random() * 140 + 40) * (Math.random() < 0.35 ? -0.4 : 1);
      const ty = -(100 + Math.random() * 130);
      coin.style.setProperty("--tx", tx.toFixed(0) + "px");
      coin.style.setProperty("--ty", ty.toFixed(0) + "px");
      coin.style.animationDelay = (i * 35) + "ms";
      fxLayer.appendChild(coin);
      setTimeout(() => coin.remove(), 950 + i * 35);
    }
  }

  function spawnConfetti(count = 24) {
    if (reduce || !fxLayer) return;
    const palette = ["#f2b740", "#e36c4f", "#3ea382", "#69b3d6", "#f4d57a", "#e88ca5"];
    for (let i = 0; i < count; i++) {
      const c = document.createElement("span");
      c.className = "fx-confetti";
      c.style.left = (25 + Math.random() * 50) + "%";
      c.style.top = (25 + Math.random() * 20) + "%";
      c.style.background = palette[i % palette.length];
      c.style.setProperty("--tx", ((Math.random() - 0.5) * 260).toFixed(0) + "px");
      c.style.setProperty("--ty", (120 + Math.random() * 180).toFixed(0) + "px");
      c.style.setProperty("--rot", ((Math.random() - 0.5) * 720).toFixed(0) + "deg");
      c.style.animationDelay = (i * 18) + "ms";
      fxLayer.appendChild(c);
      setTimeout(() => c.remove(), 1450 + i * 18);
    }
  }

  function updateDots() {
    $("achievement-dot").hidden = H.available(s) === 0;
    $("claim-dot").hidden = G.missionsAvailable(s) === 0 && !G.attendanceAvailable(s);
    $("codex-dot").hidden = G.codexAvailable(s) === 0;
    const vaultReady = Math.floor(s.agency?.vault || 0) >= 100 || (s.agency?.pendingOffline || 0) > 0;
    $("garage-dot").hidden = !vaultReady;
  }

  function persist() {
    H.update(s);
    const newlyUnlocked = H.definitions.filter(a => s.achievements[a.id] && !seenAchievements.has(a.id));
    newlyUnlocked.forEach(a => seenAchievements.add(a.id));
    if (newlyUnlocked.length) {
      S.effect("achievement");
      S.haptic("achievement");
      note("업적 달성! " + newlyUnlocked[0].title + (newlyUnlocked.length > 1 ? " 외 " + (newlyUnlocked.length - 1) + "개" : ""));
    }
    if (X) {
      const rk = X.riderRank(s);
      if (rk.idx > lastRankIdx) {
        lastRankIdx = rk.idx;
        S.effect("confetti");
        S.haptic("confetti");
        spawnConfetti(28);
        spawnFloat("승급! " + rk.current.name, "combo", 50, 38);
        note("축하해요! '" + rk.current.name + "' 등급에 도달했어요!");
      }
    }
    G.save(s);
    updateDots();
  }
  function snapshot() {
    terrain = { w: world.clientWidth, h: world.clientHeight, riderWidth: hero.clientWidth };
    $("particles").width = Math.max(1, Math.round(terrain.w / 2)); $("particles").height = Math.max(1, Math.round(terrain.h / 2));
  }
  function visualMapProgress() {
    const stop = 88 / 190, p = s.phase;
    if (["offer", "dispatch"].includes(p)) return 0;
    if (p === "toShop") return stop * s.progress;
    if (["shopArrive", "waiting", "mismatch", "pickup", "loaded"].includes(p)) return stop;
    if (p === "toHome") return stop + (1 - stop) * s.progress;
    return 1;
  }
  function renderPreviewTags(regionRaw) {
    const base = G.cleanRegion(regionRaw);
    const samples = ["버거", "피자", "치킨", "스시", "라멘", "카페"];
    return samples.map(suf => "<span>" + esc(base + suf) + "</span>").join("");
  }
  function formatMissionProgress(m) {
    if (m.metric === "distance") return (m.progress / 10).toFixed(1) + "/" + (m.target / 10).toFixed(1) + "km";
    return m.progress + "/" + m.target;
  }
  function formatClock(sec) {
    const sInt = Math.max(0, Math.ceil(sec));
    return String(Math.floor(sInt / 60)).padStart(2, "0") + ":" + String(sInt % 60).padStart(2, "0");
  }

  function renderOrder() {
    const p = s.phase, o = s.order;
    const wrongFoodInfo = G.foodById(o.wrongFood && o.wrongFood !== o.food ? o.wrongFood : (G.foods.find(f => f[0] !== o.food)?.[0] || "pizza"));
    const regular = G.regularTier(s, o.food);
    const req = (X && o.requestId) ? X.requestById(o.requestId) : null;
    const regularTag = regular.level > 0 && p !== "dispatch" ? '<em class="fare-tag regular-tag">' + regular.label + "</em>" : "";
    const specialDef = o.special && X?.specialTypes?.[o.special];
    const specialTag = specialDef && p !== "dispatch"
      ? '<em class="fare-tag ' + (o.special === "bundle" ? "bundle-tag" : "special-tag") + '">' + specialDef.tag + (o.special === "bundle" && o.bundleLeg ? ` ${o.bundleLeg}/2` : "") + "</em>"
      : "";
    const fareTag = (o.premium ? '<em class="fare-tag premium-tag">특별 콜 · ' + (o.fare / o.regularFare || G.premiumMultiplier) + "배</em>" : p === "offer" && (o.rain || o.peak) ? '<em class="fare-tag">' + (o.rain ? "우천 할증" : "피크 할증") + "</em>" : "") + specialTag + regularTag;
    const head = (label, icon = "radio") => '<div class="panel-heading"><span>' + I(icon) + label + fareTag + "</span><small>" + (G.traveling(s) ? '<span id="goal-timer"></span>' : "CALL #" + String(o.id).padStart(3, "0")) + "</small></div>";
    const food = '<div class="item-art"><canvas id="food" aria-label="' + esc(o.name) + '"></canvas></div>';
    const detail = (title, desc) => '<div class="offer-detail">' + food + '<div class="offer-text"><h2>' + title + "</h2><p>" + desc + "</p></div></div>";
    const pay = (n = o.fare) => '<span class="offer-pay">' + I("coin") + won(n) + "<small>" + o.dist.toFixed(1) + " km</small></span>";
    const actions = (left, right) => '<div class="offer-actions">' + left + '<div class="actions-right">' + right + "</div></div>";
    const step = (heading, title, desc, action, label, icon = "bag", extra = "") => head(heading, icon) + detail(title, desc) + actions('<span class="route-stat">' + (extra || "") + "</span>", action ? button(action, label) : "");
    const reqBanner = req && ["toHome", "park", "entrance", "door", "handoff"].includes(p)
      ? '<div class="request-note"><b>요청</b><span>' + esc(req.text) + "</span></div>"
      : "";

    let html = "";
    if (p === "offer") {
      const locked = o.premium && !o.adUnlocked;
      const refresh = '<button class="refresh-btn" data-action="next" title="다른 콜 찾기" aria-label="다른 콜 찾기">' + I("refresh") + "</button>";
      const boardHtml = (Array.isArray(s.offers) && s.offers.length > 1)
        ? '<div class="offer-board">' + s.offers.map((item, idx) => {
            const isSel = idx === s.selectedOfferIndex;
            const badge = item.premium ? "5배 특별" : item.special ? (X?.specialTypes?.[item.special]?.tag || "") : item.rain ? "우천" : item.peak ? "피크" : "";
            const spCls = (item.premium || item.special) ? " special" : "";
            return '<button type="button" class="board-tab' + spCls + (isSel ? " selected" : "") + '" data-action="selectOffer" data-value="' + idx + '">' +
              (badge ? "<em>" + esc(badge) + "</em>" : "") +
              "<b>" + esc(item.name) + "</b><small>" + won(item.fare) + " · " + item.dist.toFixed(1) + "km</small></button>";
          }).join("") + "</div>"
        : "";
      const routeText = o.special === "bundle" && o.bundleHome
        ? esc(o.shop) + I("arrow") + esc(o.home) + " · " + esc(o.bundleHome)
        : esc(o.shop) + I("arrow") + esc(o.home);
      html = head(s.offers?.length > 1 ? "배차판 · 콜 선택" : "신규 배달 콜") +
        boardHtml +
        detail(esc(o.name), routeText) +
        (req ? '<div class="request-note"><b>요청</b><span>' + esc(req.text) + "</span></div>" : "") +
        (o.adUnlocked ? '<p class="premium-description">광고 보상 획득 · 콜을 수락하세요.</p>' : "") +
        actions(locked ? '<span class="service-text">광고 보너스 선택 가능</span>' : pay(), refresh + (locked ? "" : button("accept", I("check") + "콜 수락"))) +
        (locked ? '<div class="premium-choices">' + button("acceptRegular", "광고 없이 수락 <b>" + won(o.regularFare) + "</b>", "sub-btn") + button("premiumAd", "광고 보고 수락 <b>" + won(o.fare) + "</b>", "main-btn premium-btn") + "</div>" : "");
    }
    else if (p === "dispatch") html = step("배차 대기", "다음 콜 찾는 중…", G.calendar(s).peak ? "콜이 많은 피크 시간이에요." : esc(currentPlace().name) + " 근처 가게에서 새 콜을 찾고 있어요.", "", "", "radio");
    else if (G.traveling(s)) {
      const pickup = p === "toShop";
      html = head(pickup ? "가게로 이동" : (o.special === "bundle" ? `묶음 배달 (${o.bundleLeg}/2차)` : "배달 운행 중"), pickup ? "store" : "pin") +
        detail(esc(pickup ? o.shop : o.home + " " + o.flat + "호"), esc(pickup ? o.name + " 픽업" : o.name + " 전달")) +
        reqBanner +
        '<div class="offer-actions"><span class="route-stat" id="route-dist"></span><div class="route-line"><i id="route-fill"></i></div><span class="service-text" id="route-pct"></span></div>';
    } else if (p === "shopArrive") html = step("가게 도착", esc(o.shop), esc(o.name) + " 주문을 찾으세요.", "enter", "가게 들어가기", "store");
    else if (p === "waiting") html = step("조리 중", s.wait > 3 ? "음식이 조금 늦어져요" : "포장하고 있어요", esc(o.shop) + " · " + esc(o.name), "", "", "timer", '<span id="wait-time"></span>');
    else if (p === "pickup") html = step("음식 준비 완료", esc(o.name), "주문 내역과 포장된 음식이 일치해요.", "pickup", "음식 받기", "bag");
    else if (p === "mismatch") html = head("픽업 확인", "bag") + detail("다른 음식이 나왔어요", "주문은 " + esc(o.name) + ", 받은 음식은 " + esc(wrongFoodInfo[1]) + "예요.") + actions("", button("pickup", "그대로 받기", "sub-btn") + button("exchange", "교환 요청"));
    else if (p === "loaded") html = step("픽업 완료", esc(o.home) + " " + o.flat + "호", esc(o.name) + " 포장을 받았어요.", "depart", "배달 출발", "bag", distance(o.dist - o.pick));
    else if (p === "park") html = step("목적지 도착", esc(o.home), "건물 입구에서 " + o.flat + "호를 찾아가세요.", "park", s.vehicle === "walk" ? "입구로 이동" : "주차하기", "pin");
    else if (p === "parking") html = step("주차 중", esc(o.home) + " 주차장", G.vehicle(s).name + " 주차 구역으로 이동 중이에요.", "", "", "garage");
    else if (p === "entrance") html = step(s.vehicle === "walk" ? "건물 입구" : "주차 완료", esc(o.home) + " " + o.floor + "층", o.flat + "호 고객에게 음식을 전달하세요.", "climb", G.hasPerk(s, "elevatorPass") ? "엘리베이터 탑승" : "건물 올라가기", "steps");
    else if (p === "climb") html = step(G.hasPerk(s, "elevatorPass") ? "엘리베이터 이동" : "계단 이동", "배달 층으로 올라가는 중", esc(o.home) + " · " + o.flat + "호", "", "", "steps", '<span id="floor-count"></span>');
    else if (p === "door") {
      if (lastOrderId !== o.id + ":" + (o.bundleLeg || 0)) {
        const other = o.floor * 100 + (o.flat % 100 === 3 ? 1 : o.flat % 100 + 1);
        doorChoices = (o.id + (o.bundleLeg || 0)) % 2 ? [other, o.flat] : [o.flat, other];
        lastOrderId = o.id + ":" + (o.bundleLeg || 0);
      }
      const scanHint = G.hasPerk(s, "smartDoor");
      html = head("배달지 확인", "home") + detail("어느 집으로 갈까요?", esc(o.home) + " · 주문 주소 " + o.flat + "호") +
        actions('<span class="route-stat">' + o.floor + "층" + (scanHint ? " · 스캔 완료" : "") + "</span>",
          doorChoices.map(n => button("door", n + "호", "sub-btn" + (scanHint && n === o.flat ? " door-hint" : ""), n)).join(""));
    } else if (p === "handoff") {
      const canRequestChoice = !!(req && !o.wrong && !(o.special === "bundle" && o.bundleLeg === 1));
      if (canRequestChoice) {
        const pair = (o.id % 2 === 0)
          ? [button("deliver", req.matchLabel, "main-btn", "match"), button("deliver", req.otherLabel, "sub-btn", "other")]
          : [button("deliver", req.otherLabel, "sub-btn", "other"), button("deliver", req.matchLabel, "main-btn", "match")];
        html = head("문 앞 전달", "box") + detail(esc(o.name), esc(o.home) + " " + (o.chosenFlat || o.flat) + "호 문 앞") +
          reqBanner + actions('<span class="route-stat">요청 반영 시 추가 팁!</span>', pair.join(""));
      } else {
        const btnLabel = (o.special === "bundle" && o.bundleLeg === 1) ? "1차 전달 후 다음 집으로" : "음식 전달하기";
        html = step("문 앞 전달", esc(o.name), esc(o.home) + " " + (o.chosenFlat || o.flat) + "호 문 앞에 도착했어요.", "deliver", btnLabel, "box");
      }
    }
    else if (p === "claim") html = head("고객센터 전화", "phone") + detail("배달 확인 요청", o.mixed ? "고객이 다른 음식을 받았어요." : o.wrong ? "고객이 음식을 찾을 수 없어요." : "고객이 전달 위치 확인을 요청했어요.") +
      actions("", button("compensate", "감액 정산", "sub-btn") + button("fix", o.mixed ? "가게 재방문" : "배달지 확인"));
    else if (p === "result") {
      const bonusNote = (o.combo >= 2 ? " · " + o.combo + "콤보" : "") +
        (o.bonusRate > 0 ? " · 보너스 +" + o.bonusRate + "%" : "") +
        (o.requestTip > 0 ? " · 요청팁 +" + won(o.requestTip) : "") +
        (s.rush && s.rush.lastBonusSec ? " · +" + s.rush.lastBonusSec + "초!" : "");
      const rev = o.review;
      const revHtml = rev
        ? '<div class="review-card"><div class="review-head"><span><b class="review-stars">' + "★".repeat(Math.max(1, Math.min(5, rev.stars || 5))) + "</b> " + esc(rev.author) + "</span><span>" + esc(rev.tag) + "</span></div><p>“" + esc(rev.text) + "”</p></div>"
        : "";
      const rightBtns = s.rush
        ? button("next", "다음 콜!")
        : button("receipt", I("receipt") + "영수증", "sub-btn") + button("next", "다음 콜 받기");
      html = head("배달 완료", "check") +
        detail(o.fast ? (o.combo >= 2 ? o.combo + "연속 빠른 배달!" : "빠른 배달 성공!") : "배달 정산", esc(o.name) + " · 평점 " + o.score.toFixed(1) + " ★ · " + Math.ceil(o.age) + "초" + bonusNote) +
        revHtml +
        actions(pay(o.paid), rightBtns);
    }
    panel.innerHTML = html;
    if ($("food")) A.drawFood($("food"), p === "mismatch" ? wrongFoodInfo[0] : o.food);
  }

  function sceneBgPosX(scene, p) {
    if (terrain.w >= terrain.h * 1.6) return 0.5;
    if (scene === "shop") return 0.38;
    if (scene === "parking") {
      if (p === "parking") return 0.66 + 0.14 * Math.min(1, s.phaseTime / 1.25);
      if (p === "entrance") return 0.80;
      return 0.66;
    }
    if (scene === "hall") {
      if (p === "climb") {
        if (G.hasPerk(s, "elevatorPass")) return 0.485;
        return 0.17 + 0.08 * Math.min(1, s.phaseTime / Math.max(0.1, s.wait));
      }
      return 0.78;
    }
    return 0.5;
  }

  function updateShopWallSign(scene, o, bgPosX = 0.5) {
    const wall = $("shop-wall-sign");
    if (scene !== "shop") { wall.hidden = true; return; }
    wall.hidden = false;
    const { w: screenW, h: screenH } = terrain;
    const imgW = Math.max(screenW, screenH * 3);
    const imgH = imgW / 3;
    const imgLeft = (screenW - imgW) * bgPosX;
    const imgTop = screenH - imgH;
    wall.style.left = (imgLeft + imgW * 0.341) + "px";
    wall.style.top = (imgTop + imgH * 0.200) + "px";
    wall.style.width = (imgW * 0.104) + "px";
    wall.style.height = (imgH * 0.215) + "px";
    const nameEl = $("shop-wall-name");
    nameEl.textContent = o.shop;
    const len = Math.max(4, o.shop.length);
    nameEl.style.fontSize = Math.max(10, Math.min(imgH * 0.044, (imgW * 0.095) / (len * 0.85))) + "px";
    if (wall.dataset.food !== o.food) {
      A.drawFoodEmblem($("shop-wall-emblem"), o.food);
      wall.dataset.food = o.food;
    }
  }

  function swapScene(animate = true) {
    const p = s.phase, o = s.order, [asset, loc, code] = scenes[p] || scenes.offer;
    const place = currentPlace(), streetScene = asset === "street";
    world.dataset.scene = asset;
    $("street-strip").hidden = !streetScene;
    if (streetScene) strip.show(place, o);
    $("view").style.backgroundImage = streetScene ? "none" : 'url("assets/' + asset + '.webp?v=4")';
    world.setAttribute("aria-label", place.name + " 배달 게임 화면");
    $("loc-name").textContent = loc || place.street;
    $("loc-code").textContent = code ? place.name + " · " + code.split(" · ").at(-1) : "DELIVERY ZONE · " + place.name;
    $("place-marker").hidden = !["offer", "toShop", "shopArrive", "toHome", "park", "entrance", "door", "handoff"].includes(p);
    $("marker-text").textContent = ({ toHome: o.special === "bundle" ? `배달지 ${o.bundleLeg}/2` : "배달지", park: "입구", entrance: "입구", door: o.flat + "호", handoff: "전달" })[p] || (o.shop + " 픽업");
    const markerIcon = $("place-marker").querySelector("i"); markerIcon.innerHTML = I(["offer", "toShop", "shopArrive"].includes(p) ? "store" : "pin");
    updateShopWallSign(asset, o, sceneBgPosX(asset, p));
    if (animate && lastScene !== p) { const w = $("wipe"); w.classList.remove("go"); void w.offsetWidth; w.classList.add("go"); }
    if (animate && lastScene !== p) {
      if (s.bundleLegJustFinished) {
        s.bundleLegJustFinished = false;
        S.effect("pickup");
        S.haptic("pickup");
        spawnCoins(5);
        spawnFloat("1차 전달 완료! 다음 배달지로!", "combo", 50, 44);
        note("묶음 배달 1차 완료! 2차 배달지로 바로 이동해요.");
      } else {
        const sound = p === "result" && o.combo >= 2 ? "combo" : ({ result: "complete", claim: "phone", loaded: "pickup", park: "arrive", shopArrive: "arrive", offer: "accept" })[p];
        if (sound) S.effect(sound);
        const vib = ({ result: "complete", claim: "phone", loaded: "pickup" })[p];
        if (vib) S.haptic(vib);
        if (p === "result") {
          spawnCoins(o.fast ? 9 : 5);
          spawnFloat("+" + won(o.paid), o.combo >= 2 ? "combo" : "money", 50, 46);
          if (o.requestTip > 0) setTimeout(() => spawnFloat("요청 팁 +" + won(o.requestTip), "event", 50, 36), 180);
        }
        const msg = ({
          shopArrive: o.shop + "에 도착했어요!",
          toHome: "배달 출발!",
          park: "목적지 도착!",
          result: (o.combo >= 2 ? o.combo + "연속 콤보! " : "배달 완료 ") + "+" + won(o.paid),
          claim: "고객센터에서 전화가 왔어요"
        })[p];
        if (msg) note(msg);
      }
    }
    lastScene = p; renderOrder(); status(); snapshot(); paint(anim); persist();
  }

  function status() {
    G.ensureDailyMissions(s);
    const time = G.calendar(s), o = s.order, p = s.phase, travel = G.traveling(s), tier = G.boostTier(s);
    $("game").dataset.traveling = String(travel);
    $("game").dataset.phase = p;
    $("day").textContent = "DAY " + String(time.day).padStart(2, "0"); $("clock").textContent = time.week + " " + time.clock;
    const weather = s.rain ? "rain" : time.night ? "moon" : "sun";
    if ($("weather").dataset.kind !== weather) { $("weather").dataset.kind = weather; $("weather").innerHTML = I(weather) + (s.rain ? "비" : time.night ? "밤" : "맑음"); }
    world.classList.toggle("rain", s.rain && scenes[p][0] === "street"); world.classList.toggle("night", time.night && scenes[p][0] === "street");
    $("wallet").textContent = won(s.money); $("rating").textContent = G.rating(s).toFixed(1); $("ride-type").textContent = G.vehicle(s).name;
    $("speed").textContent = G.speed(s).toFixed(1);

    // Rider rank badge
    if (X) {
      const rk = X.riderRank(s);
      const pill = $("rank-pill");
      pill.textContent = rk.current.name;
      pill.style.background = rk.current.bg;
      pill.style.color = rk.current.color;
    }

    // Agency vault pill in topbar
    const vaultVal = Math.floor(s.agency?.vault || 0);
    const vPill = $("vault-pill");
    vPill.hidden = !!s.rush || vaultVal < 50;
    if (!vPill.hidden) $("vault-amount").textContent = "+" + won(vaultVal);

    // Rush Hour HUD
    const rHud = $("rush-hud");
    rHud.hidden = !s.rush;
    if (s.rush) {
      $("rush-timer").textContent = formatClock(s.rush.timeLeft);
      $("rush-stats").textContent = `${s.rush.deliveries}건 · ${won(s.rush.earnings)}`;
      rHud.classList.toggle("urgent", s.rush.timeLeft <= 10);
      const secNow = Math.ceil(s.rush.timeLeft);
      if (secNow <= 10 && secNow > 0 && secNow !== lastRushSec) {
        lastRushSec = secNow;
        S.effect("tick");
      }
    }

    // Interactive Road Event bubble
    const rBtn = $("road-event");
    if (s.roadEvent && travel && !s.roadEvent.claimed) {
      rBtn.hidden = false;
      if (rBtn.dataset.eventId !== String(s.roadEvent.id)) {
        rBtn.dataset.eventId = String(s.roadEvent.id);
        $("road-event-ico").innerHTML = I(s.roadEvent.icon || "bolt");
        $("road-event-title").textContent = s.roadEvent.label;
        $("road-event-desc").textContent = s.roadEvent.desc;
      }
      $("road-event-fill").style.width = Math.max(0, Math.min(100, (s.roadEvent.ttl / s.roadEvent.maxTtl) * 100)) + "%";
    } else {
      rBtn.hidden = true;
    }

    // Fever gauge & combo badge
    const feverPct = Math.round(s.fever || 0);
    $("fever-fill").style.width = feverPct + "%";
    $("fever-fill").dataset.tier = String(tier);
    $("fever-label").textContent = tier === 3 ? "피버 MAX ×2.5" : tier === 2 ? "터보 부스트 ×2.25" : tier === 1 ? "부스트 ×2.05" : "부스트 피버";
    const comboEl = $("combo-badge");
    comboEl.hidden = (s.combo || 0) < 2;
    if (!comboEl.hidden) comboEl.textContent = s.combo + " COMBO";

    const boostBtn = $("boost");
    boostBtn.classList.toggle("ready", travel);
    boostBtn.dataset.tier = String(tier);
    boostBtn.setAttribute("aria-disabled", String(!travel));
    $("boost-title").textContent = tier === 3 ? "피버 MAX!" : tier === 2 ? "터보 탭!" : "탭 부스트";

    // HUD Quick Mission widget (highlights attendance or claimable mission first)
    const missions = s.dailyMissions;
    const claimable = missions.find(m => m.progress >= m.target && !m.claimed);
    const attReady = G.attendanceAvailable(s);
    const active = claimable || missions.find(m => !m.claimed) || missions[0];
    $("quick-mission").textContent = claimable ? claimable.title + " 보상!" : attReady ? "오늘의 출석 보상!" : active.title;
    $("quick-count").textContent = (claimable || attReady) ? "수령" : formatMissionProgress(active);
    $("scene-mission").classList.toggle("claimable", !!(claimable || attReady));
    updateDots();

    if ($("route-dist")) {
      const legDist = p === "toShop" ? o.pick : (o.bundleLeg === 2 ? (o.bundleLegDist || 0.45) : (o.dist - o.pick));
      $("route-dist").textContent = distance((1 - s.progress) * legDist) + " 남음";
      $("route-fill").style.width = s.progress * 100 + "%";
      $("route-pct").textContent = Math.floor(s.progress * 100) + "%";
    }
    if ($("goal-timer")) $("goal-timer").textContent = "목표 " + Math.ceil(o.age) + " / " + o.fastLimit + "초";
    if ($("wait-time")) $("wait-time").textContent = Math.max(0, Math.ceil(s.wait - s.phaseTime)) + "초";
    if ($("floor-count")) $("floor-count").textContent = Math.min(o.floor, 1 + Math.floor(s.phaseTime / s.wait * o.floor)) + "층 / " + o.floor + "층";
    V.drawMap($("map"), visualMapProgress()); if (modal === "map") V.drawMap($("large-map"), visualMapProgress());
    $("mute").innerHTML = I(s.muted ? "muted" : "volume"); $("mute").setAttribute("aria-pressed", String(!s.muted));
  }

  function paint(t) {
    const p = s.phase, o = s.order, moving = G.traveling(s), scene = scenes[p][0], outside = scene === "street";
    const tier = G.boostTier(s);
    S.setAmbience({ rain: s.rain, outside, tier, rush: !!s.rush });
    const { w: screenW, h: screenH } = terrain, imgW = Math.max(screenW, screenH * 3);
    const bgPosX = outside ? 0.5 : sceneBgPosX(scene, p);
    const imgLeft = (screenW - imgW) * bgPosX;
    if (!outside) $("view").style.backgroundPosition = (bgPosX * 100).toFixed(2) + "% 100%";
    const route = outside ? window.RiderStreet.project(currentPlace(), o, p, s.progress, terrain) : null;
    if (route) strip.position(route);
    if (scene === "shop") updateShopWallSign(scene, o, bgPosX);
    const narrow = screenW < screenH * 1.4;
    const climbT = Math.min(1, s.phaseTime / Math.max(0.1, s.wait));
    const interiorX = narrow
      ? (p === "climb" ? (G.hasPerk(s, "elevatorPass") ? 48 : 36 + climbT * 20)
        : (p === "door" || p === "handoff" || p === "claim" || p === "result") ? 42
        : p === "parking" ? 40 + Math.min(1, s.phaseTime / 1.25) * 14
        : p === "entrance" ? 50
        : p === "park" ? 40
        : 46)
      : (p === "climb" ? 42 + climbT * 22 : p === "door" || p === "handoff" ? 72 : p === "parking" ? 49 + Math.min(1, s.phaseTime / 1.25) * 16 : p === "entrance" ? 65 : 49);
    $("player").style.left = route ? route.feetX + "px" : interiorX + "%";
    world.classList.toggle("player-left", route ? route.feetX < screenW * 0.5 : interiorX < 50);
    $("player").classList.toggle("dash", moving && s.boostTime > 0);
    $("player").dataset.tier = String(tier);
    const climbingStairs = p === "climb" && !G.hasPerk(s, "elevatorPass");
    $("player").style.bottom = climbingStairs ? (5.3 + 5 * climbT) + "%" : "5.3%";
    const riding = moving || ["offer", "dispatch", "park", "parking", "shopArrive"].includes(p);
    const veh = riding ? s.vehicle : "walk";
    $("player").dataset.vehicle = veh;
    const stride = route?.stride ?? (climbingStairs ? climbT * screenW * 0.22 * 180 / (terrain.riderWidth * 2) : undefined);
    A.drawRider(hero, {
      gender: s.gender || "male", vehicle: veh,
      moving: moving || climbingStairs || p === "parking",
      boost: moving && s.boostTime > 0, time: reduce ? 0 : t,
      stride: reduce ? 0 : stride,
      pet: s.pet, charm: s.charm, skin: s.skin
    });
    if (!$("place-marker").hidden) {
      const normX = scene === "hall" ? (narrow ? 0.745 : 0.81) : (narrow ? 0.785 : 0.74);
      const rawX = route ? route.markerX : imgLeft + normX * imgW;
      const x = route ? rawX : Math.max(46, Math.min(screenW - 46, rawX));
      $("place-marker").style.left = x + "px"; $("place-marker").style.bottom = (scene === "hall" ? 38 : 35) + "%";
    }
    const c = $("particles"), cx = c.getContext("2d"), w = c.width, h = c.height; cx.clearRect(0, 0, w, h);
    if (reduce || !outside) return;
    if (s.rain) { cx.strokeStyle = "#d5eafa99"; cx.lineWidth = 1; cx.beginPath(); for (let i = 0; i < 66; i++) { const x = (i * 137.3 + w * 2 - t * 0.048 % w) % w, y = (i * 49.7 + t * 0.21) % h; cx.moveTo(x, y); cx.lineTo(x - 3, y + 7); } cx.stroke(); }
    else { for (let i = 0; i < 12; i++) { const x = (i * 79.8 + t * 0.006) % w, y = h * (0.15 + (i % 6) * 0.115) + Math.sin(t * 0.0007 + i) * 4; cx.fillStyle = i % 2 ? "#ffdc9777" : "#ffe4a460"; cx.beginPath(); cx.ellipse(x, y, 1.3, 0.75, Math.sin(t * 0.0008 + i), 0, Math.PI * 2); cx.fill(); } }

    // Vehicle-specific boost trail particles (exhaust puffs, golden dust, rocket sparks!)
    if (moving && s.boostTime > 0 && route) {
      const rx = (route.feetX / Math.max(1, screenW)) * w - 26;
      const ry = h * 0.86;
      const count = tier >= 3 ? 7 : 4;
      for (let i = 0; i < count; i++) {
        const life = ((t * 0.003 + i / count) % 1);
        const px = rx - life * (veh === "rocket" ? 68 : 38);
        const py = ry - (veh === "rocket" ? 12 : 2) + Math.sin(i * 2.1 + life * 6) * 6;
        if (veh === "rocket") {
          cx.fillStyle = life < 0.45 ? `rgba(255,235,140,${0.9 - life})` : `rgba(244,132,70,${0.75 * (1 - life)})`;
          cx.beginPath(); cx.arc(px, py, (1 - life) * 3.8 + 1, 0, Math.PI * 2); cx.fill();
        } else if (veh === "moto" || veh === "sport" || veh === "car") {
          cx.fillStyle = `rgba(255,244,218,${0.48 * (1 - life)})`;
          cx.beginPath(); cx.arc(px, py - life * 8, 2.5 + life * 4.5, 0, Math.PI * 2); cx.fill();
        } else {
          cx.fillStyle = `rgba(255,222,155,${0.52 * (1 - life)})`;
          cx.beginPath(); cx.ellipse(px, py - life * 5, 3 + life * 3, 2, 0, 0, Math.PI * 2); cx.fill();
        }
      }
    }

    // Turbo / Fever speed streaks & golden sparkles while boosting!
    if (tier >= 2) {
      const lines = tier === 3 ? 16 : 9;
      cx.strokeStyle = tier === 3 ? "rgba(255,232,148,0.58)" : "rgba(255,244,205,0.36)";
      cx.lineWidth = tier === 3 ? 1.5 : 1.1;
      cx.beginPath();
      for (let i = 0; i < lines; i++) {
        const sx = ((w - ((t * (tier === 3 ? 0.55 : 0.36) + i * 97) % (w + 60))) + w + 60) % (w + 60) - 30;
        const sy = h * (0.28 + (i % 7) * 0.10);
        const len = tier === 3 ? 28 + (i % 3) * 14 : 18 + (i % 3) * 8;
        cx.moveTo(sx, sy); cx.lineTo(sx - len, sy);
      }
      cx.stroke();
    }
  }

  function frame(time) {
    const dt = Math.min(0.12, Math.max(0, (time - lastFrame) / 1000)); lastFrame = time;
    if (!document.hidden && !modal) {
      const before = s.phase; G.advance(s, dt); anim += dt * 1000; tick += dt; displayTick += dt; saveTick += dt;
      if (s.lastRushSummary) {
        rushSummaryCache = s.lastRushSummary;
        s.lastRushSummary = null;
        swapScene(false);
        S.effect("confetti");
        S.haptic("confetti");
        spawnConfetti(30);
        openModal("rushResult");
        return requestAnimationFrame(frame);
      }
      if (before !== s.phase) swapScene();
      if (tick >= 1 / 30) { paint(anim); tick = 0; }
      if (displayTick > 0.12) { status(); displayTick = 0; }
      if (saveTick > 2) { persist(); saveTick = 0; }
    }
    requestAnimationFrame(frame);
  }

  function closeModal() { Ads.cancel(); if (dialog.open) dialog.close(); modal = ""; modalMessage = ""; resetConfirm = false; markNav(); }
  function markNav() { document.querySelectorAll(".nav-items button").forEach(b => b.classList.toggle("active", b.dataset.action === (["garage", "missions", "achievements", "history"].includes(modal) ? modal : "home"))); }
  function openModal(name) { modal = name; modalMessage = ""; resetConfirm = false; drawModal(); if (!dialog.open) dialog.showModal(); dialog.scrollTop = 0; markNav(); }
  function picker(gender, label) { return button("choose", '<canvas data-character="' + gender + '"></canvas><b>' + label + "</b>", "rider-choice" + (choice === gender ? " chosen" : ""), gender); }

  function drawModal() {
    G.ensureDailyMissions(s);
    const o = s.order, body = $("modal-content"), place = currentPlace();
    let title = "", kicker = "", html = "";
    if (modal === "rider") {
      title = choiceContext === "start" ? "우리 동네 배달 시작!" : "라이더 선택";
      kicker = choiceContext === "start" ? "WELCOME · START" : "RIDER SELECT";
      const regionStep = choiceContext === "start"
        ? '<div class="onboard-region"><label for="onboard-region-input">1. 어느 동네에서 배달할까요?</label>' +
          '<input id="onboard-region-input" class="region-input" style="width:100%" type="text" maxlength="10" autocomplete="off" placeholder="예: 부천, 강남, 해운대" value="' + esc(onboardRegion) + '">' +
          '<div id="onboard-preview" class="region-preview">' + renderPreviewTags(onboardRegion) + "</div>" +
          '<div class="region-chips">' + G.presetRegions.map(r => button("onboardPreset", esc(r), "region-chip" + (G.cleanRegion(onboardRegion) === r ? " chosen" : ""), r)).join("") + "</div></div>"
        : "";
      html = regionStep +
        "<p>" + (choiceContext === "start" ? "2. 함께 달릴 라이더를 골라 주세요." : esc(place.street) + "에서 배달할 라이더를 골라 주세요.") + "</p>" +
        '<div class="pickers">' + picker("male", "남성 라이더") + picker("female", "여성 라이더") + "</div>" +
        button("confirmRider", choiceContext === "start" ? "우리 동네 배달 출발!" : "라이더 변경", "main-btn wide");
    } else if (modal === "settings") {
      title = "설정"; kicker = "SETTINGS";
      html = '<fieldset class="region-box"><legend>배달 지역명</legend><p>원하는 동네 이름을 적으면 거리 간판과 매장 이름이 모두 그 지역으로 바뀌어요.</p>' +
        '<form id="region-form" class="region-form"><input id="region-input" class="region-input" type="text" maxlength="10" autocomplete="off" placeholder="예: 부천, 강남, 해운대" value="' + esc(s.regionName) + '" aria-label="배달 지역명"><button type="submit" class="main-btn">적용</button></form>' +
        '<div id="region-preview" class="region-preview">' + renderPreviewTags(s.regionName) + "</div>" +
        '<div class="region-chips">' + G.presetRegions.map(r => button("presetRegion", esc(r), "region-chip" + (s.regionName === r ? " chosen" : ""), r)).join("") + "</div>" +
        (modalMessage ? '<div class="modal-note" role="status">' + esc(modalMessage) + "</div>" : "") + "</fieldset>" +
        '<fieldset class="district-picker"><legend>거리 배경 분위기</legend><div class="district-options">' + G.themes.map(t => {
          const selected = s.themeId === t.id;
          return '<button type="button" class="district-card" data-action="theme" data-value="' + t.id + '" aria-label="' + esc(t.name) + '" aria-pressed="' + selected + '"><img src="assets/' + t.image + '.webp?v=4" alt=""><span>' + esc(t.short) + "</span>" + (selected ? I("check") : "") + "</button>";
        }).join("") + "</div></fieldset>" +
        '<div class="setting-row"><strong>라이더</strong>' + button("editRider", (s.gender === "female" ? "여성" : s.gender === "male" ? "남성" : "라이더") + " 선택", "sub-btn") + "</div>";
      for (const [key, label] of [["music", "배경음악 · 빗소리"], ["sfx", "효과음"], ["haptics", "진동 효과"]]) {
        html += '<div class="setting-row"><strong>' + label + "</strong>" + button("toggle", s[key] ? "켜짐" : "꺼짐", "toggle" + (s[key] ? " chosen" : ""), key) + "</div>";
      }
      html += '<div class="setting-row"><strong>전체 화면</strong>' + button("fullscreen", document.fullscreenElement ? "해제" : "전환", "sub-btn") + "</div>" +
        '<div class="setting-row"><div><strong>저장 기록 초기화</strong><small>보유 탈것·장비·펫·대행사·업적·도감을 처음부터 다시 시작해요.</small></div>' + button("resetSave", resetConfirm ? "정말 초기화" : "초기화", resetConfirm ? "sub-btn danger-btn" : "sub-btn") + "</div>" +
        '<p style="margin-top:12px">이동 중 화면을 탭하거나 Space를 연타하면 터보·피버로 달리고, 도로 위 보너스 이벤트는 클릭 또는 E 키로 잡을 수 있어요.</p>';
    } else if (modal === "garage") {
      title = "라이더 차고"; kicker = "GARAGE";
      const vaultNow = Math.floor(s.agency?.vault || 0);
      html = '<div class="modal-money">' + I("coin") + " " + won(s.money) + '</div><div class="modal-tabs">' +
        button("garageTab", "배달 수단", garageTab === "rides" ? "chosen" : "", "rides") +
        button("garageTab", "장비·편의", garageTab === "gear" ? "chosen" : "", "gear") +
        button("garageTab", "펫·꾸미기", garageTab === "style" ? "chosen" : "", "style") +
        button("garageTab", "알바 대행사" + (vaultNow >= 100 ? " · 정산!" : ""), garageTab === "agency" ? "chosen" : "", "agency") + "</div>";
      if (garageTab === "rides") {
        html += '<div class="garage-grid">' + G.vehicles.map(v => { const owned = s.owned.includes(v.id), active = v.id === s.vehicle; return button("vehicle", '<canvas data-vehicle="' + v.id + '"></canvas><b>' + v.name + '</b><small class="' + (owned ? "owned" : "") + '">' + (active ? "장착 중" : owned ? "장착하기" : won(v.cost)) + '</small><small class="owned">' + v.speed + " km/h</small>", "vehicle" + (active ? " chosen" : ""), v.id); }).join("") + "</div>";
      } else if (garageTab === "gear") {
        for (const g of G.gears) {
          const lv = s[g.id] || 0;
          html += '<div class="list-row"><div><strong>' + esc(g.name) + " · Lv." + lv + "</strong><small>" + esc(g.desc) + "</small></div>" + button("gearBuy", lv >= 5 ? "최고 단계" : won(G.gearCost(lv)) + " 강화", "sub-btn", g.id, lv >= 5) + "</div>";
        }
        if (X) {
          html += '<div class="section-sub"><span>편의 업그레이드 (반복 클릭 단축)</span><small>구매 후 ON/OFF 가능</small></div>';
          for (const pk of X.perks) {
            const owned = !!s.perks?.[pk.id];
            const enabled = s.perkEnabled?.[pk.id] !== false;
            html += '<div class="list-row"><div><strong>' + esc(pk.name) + (owned ? (enabled ? " · 작동 중" : " · 꺼짐") : "") + "</strong><small>" + esc(pk.desc) + "</small></div>" +
              button("perkBuy", owned ? (enabled ? "켜짐" : "꺼짐") : won(pk.cost) + " 구매", owned ? ("toggle" + (enabled ? " chosen" : "")) : "main-btn", pk.id) + "</div>";
          }
        }
      } else if (garageTab === "style" && X) {
        html += '<div class="section-sub"><span>동행 펫 (함께 배달 & 버프)</span><small>다시 누르면 휴식</small></div><div class="cosmetic-grid">' +
          X.pets.map(p => {
            const owned = s.ownedPets.includes(p.id), active = s.pet === p.id;
            return button("buyPet", '<canvas data-pet="' + p.id + '"></canvas><b>' + esc(p.name) + "</b><small>" + esc(p.desc) + '</small><em class="' + (owned ? "owned" : "") + '">' + (active ? "동행 중" : owned ? "동행하기" : won(p.cost)) + "</em>", "cosmetic-card" + (active ? " chosen" : ""), p.id);
          }).join("") + "</div>" +
          '<div class="section-sub"><span>헬멧·가방 장식</span><small>다시 누르면 해제</small></div><div class="cosmetic-grid">' +
          X.charms.map(c => {
            const owned = s.ownedCharms.includes(c.id), active = s.charm === c.id;
            return button("buyCharm", '<canvas data-charm="' + c.id + '"></canvas><b>' + esc(c.name) + "</b><small>" + esc(c.desc) + '</small><em class="' + (owned ? "owned" : "") + '">' + (active ? "장착 중" : owned ? "장착하기" : won(c.cost)) + "</em>", "cosmetic-card" + (active ? " chosen" : ""), c.id);
          }).join("") + "</div>" +
          '<div class="section-sub"><span>라이더 컬러 스타일</span></div><div class="cosmetic-grid">' +
          X.skins.map(sk => {
            const owned = s.ownedSkins.includes(sk.id), active = s.skin === sk.id;
            return button("buySkin", '<span class="skin-swatch" style="background:' + sk.swatch + '"></span><b>' + esc(sk.name) + "</b><small>" + esc(sk.desc) + '</small><em class="' + (owned ? "owned" : "") + '">' + (active ? "적용 중" : owned ? "적용하기" : won(sk.cost)) + "</em>", "cosmetic-card" + (active ? " chosen" : ""), sk.id);
          }).join("") + "</div>";
      } else if (garageTab === "agency" && X) {
        const rate = X.agencyRatePerMin(s);
        const vault = Math.floor(s.agency?.vault || 0);
        html += (s.agency.pendingOffline > 0 ? '<div class="offline-banner"><small>쉬는 동안 알바 라이더들이 벌어둔 수익 (' + s.agency.pendingMins + '분)</small><strong>' + won(s.agency.pendingOffline) + "</strong>" + button("collectOffline", "오프라인 수익 받기", "main-btn") + "</div>" : "") +
          '<div class="agency-hero"><div><small>우리 동네 배달 대행사 · 분당 수익 ' + won(rate) + '</small><strong>' + won(vault) + '</strong><small>앱을 꺼둬도 최대 8시간까지 자동 정산돼요!</small></div>' +
          button("collectAgency", vault > 0 ? "수익 수령" : "적립 중", vault > 0 ? "main-btn" : "sub-btn", "", vault <= 0) + "</div>";
        for (const h of X.agencyHelpers) {
          const cnt = s.agency.staff[h.id] || 0;
          const cost = X.helperCost(h, cnt);
          html += '<div class="list-row"><div><strong>' + esc(h.name) + " · " + cnt + "/" + h.max + "명</strong><small>" + esc(h.desc) + " · 인당 분당 " + won(h.perMin) + "</small></div>" +
            button("hireHelper", cnt >= h.max ? "고용 완료" : won(cost) + " 고용", cnt >= h.max ? "sub-btn" : "main-btn", h.id, cnt >= h.max) + "</div>";
        }
      }
      html += '<div class="modal-note" role="status">' + modalMessage + "</div>";
    } else if (modal === "missions") {
      title = missionTab === "attendance" ? "7일 출석 체크" : missionTab === "rush" ? "2분 타임어택" : "오늘의 미션";
      kicker = missionTab === "attendance" ? "DAILY CHECK-IN" : missionTab === "rush" ? "RUSH HOUR CHALLENGE" : "DAILY MISSIONS · DAY " + String(s.dailyDay).padStart(2, "0");
      const attReady = G.attendanceAvailable(s);
      html = '<div class="modal-tabs">' +
        button("missionTab", "오늘의 미션", missionTab === "daily" ? "chosen" : "", "daily") +
        button("missionTab", "7일 출석" + (attReady ? " · 받기!" : ""), missionTab === "attendance" ? "chosen" : "", "attendance") +
        button("missionTab", "2분 타임어택", missionTab === "rush" ? "chosen" : "", "rush") + "</div>";
      if (missionTab === "daily") {
        const done = s.dailyMissions.filter(m => m.progress >= m.target).length;
        html += '<div class="achievement-summary"><strong>' + done + '<small> / 3 달성</small></strong><span>매일 새 미션 · 탈것 단계에 맞춰 보상 증가</span></div><div class="achievement-list">';
        for (const m of s.dailyMissions) {
          const complete = m.progress >= m.target;
          html += '<article class="achievement-card' + (complete ? " complete" : "") + '"><div class="achievement-icon">' + I(complete ? "check" : "flag") + '</div><div class="achievement-detail"><strong>' + esc(m.title) + "</strong><p>" + esc(m.desc) + '</p><progress max="' + m.target + '" value="' + m.progress + '" aria-label="' + esc(m.title) + ' 진행도"></progress><small>' + formatMissionProgress(m) + '</small></div><div class="achievement-reward"><b>' + won(m.reward) + "</b>" +
            (m.claimed ? "<span>수령 완료</span>" : button("claimMission", complete ? "보상 받기" : "진행 중", complete ? "main-btn mission-claim-btn" : "sub-btn", m.id, !complete)) + "</div></article>";
        }
        html += "</div>";
      } else if (missionTab === "attendance" && X) {
        const scale = G.missionScale(s);
        const streak = s.attendance?.streak || 0;
        const canClaim = G.attendanceAvailable(s);
        const nextDayIdx = streak % 7;
        html += '<div class="achievement-summary"><strong>누적 ' + (s.attendance?.totalDays || 0) + '<small>일 출석</small></strong><span>실제 날짜 기준 매일 1회 · 탈것 단계 보상 적용</span></div>' +
          '<div class="attendance-grid">' + X.attendanceBase.map((_, idx) => {
            const reward = X.attendanceRewardFor(idx, scale);
            const claimed = canClaim ? idx < (streak % 7) : idx < ((streak - 1) % 7 + 1);
            const isToday = canClaim && idx === nextDayIdx;
            return '<div class="att-card' + (idx === 6 ? " day7" : "") + (claimed ? " claimed" : isToday ? " today" : "") + '"><small>DAY ' + (idx + 1) + (idx === 6 ? " · 스페셜!" : "") + "</small><b>" + won(reward) + "</b><span>" + (claimed ? "수령 완료" : isToday ? "오늘 보상" : "예정") + "</span></div>";
          }).join("") + "</div>" +
          button("claimAttendance", canClaim ? "오늘 출석 보상 받기!" : "오늘 출석 완료 · 내일 또 만나요!", canClaim ? "main-btn wide" : "sub-btn wide", "", !canClaim);
      } else if (missionTab === "rush") {
        const best = s.rushBest || { earnings: 0, deliveries: 0, bestCombo: 0 };
        html += '<div class="rush-card"><h3>⚡ 2분 러시아워 타임어택</h3><p>제한 시간 <b>2분(120초)</b> 동안 최대한 많은 배달을 완수하세요! 빠른 배달에 성공할 때마다 <b>+3초 보너스</b>가 추가되고, 종료 후 매출의 <b>35%</b>와 신기록 보너스(₩5,000)를 실제 지갑으로 지급해요.</p>' +
          '<p><small>진행 중인 일반 배달은 안전하게 보관되었다가 타임어택 종료 후 그대로 이어집니다.</small></p>' +
          '<div class="rush-best-grid"><div><small>최고 매출</small><b>' + won(best.earnings) + '</b></div><div><small>최다 완료</small><b>' + (best.deliveries || 0) + '건</b></div><div><small>최고 콤보</small><b>' + (best.bestCombo || 0) + "연속</b></div></div>" +
          button("startRush", s.rush ? "이미 진행 중!" : I("bolt") + "2분 타임어택 출발!", "main-btn wide", "", !!s.rush) + "</div>";
      }
    } else if (modal === "rushResult" && rushSummaryCache) {
      const r = rushSummaryCache;
      title = "타임어택 종료!"; kicker = "RUSH HOUR RESULT";
      html = '<div class="rush-result-box">' +
        (r.isNewRecord ? '<span class="new-rec">🏆 개인 신기록 달성! (+₩5,000)</span>' : "") +
        '<div class="rush-best-grid"><div><small>완료 배달</small><b>' + r.deliveries + '건</b></div><div><small>총 매출</small><b>' + won(r.earnings) + '</b></div><div><small>최고 콤보</small><b>' + r.bestCombo + "연속</b></div></div>" +
        '<div class="premium-offer"><span>실제 지갑 지급 보너스</span><strong>+' + won(r.totalBonus) + "</strong><p>매출 35% 정산 " + won(r.payout) + (r.recordBonus ? " + 신기록 " + won(r.recordBonus) : "") + "</p></div>" +
        '<div class="receipt-actions">' + button("receipt", I("receipt") + "정산 영수증 보기", "sub-btn") + button("startRush", I("bolt") + "한 번 더 도전!", "main-btn") + "</div>" +
        button("close", "일반 배달로 돌아가기", "sub-btn wide") + "</div>";
    } else if (modal === "offline") {
      title = "어서 오세요!"; kicker = "OFFLINE AGENCY REPORT";
      html = '<div class="offline-banner"><small>자리를 비운 ' + (s.agency.pendingMins || 1) + '분 동안 우리 동네 알바 라이더들이 열심히 배달했어요!</small>' +
        '<strong>+' + won(s.agency.pendingOffline) + "</strong>" +
        button("collectOffline", I("coin") + "오프라인 수익 수령하기", "main-btn wide") + "</div>";
    } else if (modal === "achievements") {
      title = "라이더 업적"; kicker = "ACHIEVEMENTS";
      const done = H.definitions.filter(a => s.achievements[a.id]).length;
      html = '<div class="achievement-summary"><strong>' + done + '<small> / 30 달성</small></strong><span>' + H.available(s) + '개 보상 수령 가능</span></div>' +
        '<div class="modal-tabs achievement-tabs">' + [["all", "전체"], ["ready", "보상 받기"], ["active", "진행 중"]].map(([id, label]) => button("achievementFilter", label, achievementFilter === id ? "chosen" : "", id)).join("") + '</div><div class="achievement-list">';
      let displayed = 0;
      for (const item of H.definitions) {
        const completion = s.achievements[item.id];
        if (achievementFilter === "ready" && (!completion || completion.claimed)) continue;
        if (achievementFilter === "active" && completion) continue;
        displayed++;
        const current = completion ? item.target : Math.min(item.target, H.progress(s, item));
        html += '<article class="achievement-card' + (completion ? " complete" : "") + '"><div class="achievement-icon">' + I(completion ? "check" : "star") + '</div><div class="achievement-detail"><strong>' + esc(item.title) + "</strong><p>" + esc(item.description) + '</p><progress max="' + item.target + '" value="' + current + '" aria-label="' + esc(item.title) + ' 진행도"></progress><small>' + current.toLocaleString("ko-KR") + " / " + item.target.toLocaleString("ko-KR") + '</small></div><div class="achievement-reward"><b>' + won(item.reward) + "</b>" +
          (completion?.claimed ? "<span>수령 완료</span>" : button("claimAchievement", completion ? "보상 받기" : "진행 중", "sub-btn", item.id, !completion)) + "</div></article>";
      }
      html += (displayed ? "" : '<p class="empty">' + (achievementFilter === "ready" ? "받을 보상을 모두 수령했어요." : "모든 업적을 달성했어요!") + "</p>") + "</div>";
    } else if (modal === "premiumAd") {
      title = "특별 콜 해금"; kicker = "REWARDED CALL";
      html = '<div class="premium-offer"><span>운임 ' + (o.fare / o.regularFare || G.premiumMultiplier) + "배</span><strong>" + won(o.fare) + "</strong><p>" + esc(o.shop) + " · " + esc(o.name) + "</p></div><p>광고 시청을 완료하면 이 특별 콜을 수락할 수 있어요. 중간에 닫으면 해금되지 않아요.</p>" +
        (!Ads.android ? '<p class="ad-test-notice">웹 미리보기에서는 5초 보상 광고 테스트를 진행합니다.</p>' : '<p class="ad-test-notice">현재 테스트 버전에는 Google 테스트 광고가 표시됩니다.</p>') +
        '<p id="ad-status" role="status" class="ad-status"></p>' + button("watchAd", Ads.android ? "광고 시청 시작" : "테스트 시청 시작", "main-btn wide");
    } else if (modal === "history") {
      title = historyTab === "codex" ? "동네 맛집 도감" : historyTab === "receipt" ? "배달 정산 영수증" : "배달 기록";
      kicker = historyTab === "codex" ? "FOOD CODEX" : historyTab === "receipt" ? "OFFICIAL RECEIPT" : "DELIVERY LOG";
      const codexReady = G.codexAvailable(s);
      html = '<div class="modal-tabs">' +
        button("historyTab", "배달 내역", historyTab === "log" ? "chosen" : "", "log") +
        button("historyTab", "맛집 도감 (" + s.stats.foods.length + "/20)" + (codexReady ? " · 보상!" : ""), historyTab === "codex" ? "chosen" : "", "codex") +
        button("historyTab", "정산 영수증", historyTab === "receipt" ? "chosen" : "", "receipt") + "</div>";
      if (historyTab === "log") {
        const rk = X ? X.riderRank(s) : null;
        if (rk) {
          html += '<div class="rank-box"><div style="flex:1"><strong>' + esc(rk.current.name) + '</strong><small>' +
            (rk.next ? `다음 등급 '${rk.next.name}'까지 진행률 ${rk.pct}% (배달 ${rk.next.minCount}건 · 누적 ${won(rk.next.minTotal)})` : "최고 등급에 도달했어요!") +
            '</small><progress max="100" value="' + rk.pct + '"></progress></div>' + button("receipt", I("receipt") + "영수증", "sub-btn") + "</div>";
        }
        html += '<div class="summary-grid"><div><small>완료한 배달</small><b>' + s.count + "건</b></div><div><small>누적 운임</small><b>" + won(s.total) + "</b></div><div><small>평균 평점</small><b>" + G.rating(s).toFixed(1) + "</b></div><div><small>최고 콤보</small><b>" + (s.stats.bestCombo || 0) + "연속</b></div></div>";
        if (!s.history.length) html += '<p class="empty">첫 음식을 전달하면 여기에 정산 기록과 고객 리뷰가 쌓여요.</p>';
        else for (const r of s.history) html += '<div class="list-row"><div><strong>' + esc(r.name) + "</strong><small>DAY " + r.day + " · " + esc(r.shop || r.regionName || s.regionName) + " · " + esc(r.home) + " · " + r.time + "초 · ★ " + r.score.toFixed(1) + (r.combo >= 2 ? " · " + r.combo + "콤보" : "") + "</small>" + (r.review ? '<small style="color:#3e6b54">“' + esc(r.review.text) + '”</small>' : "") + '</div><b class="modal-money">' + won(r.pay) + "</b></div>";
      } else if (historyTab === "codex") {
        const discovered = s.stats.foods.length;
        const regularCount = G.foods.filter(f => G.regularTier(s, f[0]).level > 0).length;
        html += '<div class="achievement-summary"><strong>' + discovered + '<small> / 20 발견</small></strong><span>단골 매장 ' + regularCount + '곳 · 3회 배달 시 단골 혜택!</span></div>' +
          '<div class="codex-milestones">' + G.codexMilestones.map(m => {
            const reached = discovered >= m.target, claimed = s.codexClaimed.includes(m.target);
            return '<div class="codex-mile' + (claimed ? " claimed" : reached ? " ready" : "") + '"><small>' + m.target + "종 · " + esc(m.label) + "</small><b>" + won(m.reward) + "</b>" +
              (claimed ? "<span>수령 완료</span>" : button("claimCodex", reached ? "받기" : discovered + "/" + m.target, reached ? "main-btn codex-btn" : "sub-btn codex-btn", m.target, !reached)) + "</div>";
          }).join("") + '</div><div class="codex-grid">' + G.foods.map(([id, name, suffix]) => {
            const cnt = s.stats.foodCounts?.[id] || 0;
            const found = cnt > 0 || s.stats.foods.includes(id);
            const reg = G.regularTier(s, id);
            return '<article class="codex-card' + (found ? " found" : " locked") + '">' +
              (reg.level > 0 ? '<span class="codex-badge">' + reg.label + "</span>" : "") +
              '<canvas data-codex-food="' + id + '"></canvas>' +
              "<b>" + (found ? esc(place.name + suffix) : "???") + "</b>" +
              "<small>" + (found ? esc(name) : "미발견 메뉴") + "</small>" +
              "<em>" + (found ? Math.max(1, cnt) + "회 배달" : "배달 시 해금") + "</em></article>";
          }).join("") + "</div>";
      } else if (historyTab === "receipt") {
        html += '<div class="receipt-wrap"><canvas id="receipt-canvas" class="receipt-preview" width="720" height="960"></canvas>' +
          '<div class="receipt-actions">' +
          button("downloadReceipt", I("download") + "이미지 저장 (PNG)", "sub-btn") +
          button("shareReceipt", I("sparkles") + "카드 공유하기", "main-btn") +
          '</div><p><small>내 동네 배달 기록, 탈것, 동행 펫, 최근 고객 리뷰가 한 장의 정산서 이미지로 저장돼요.</small></p></div>';
      }
    } else if (modal === "map") {
      title = "배달 경로"; kicker = esc(place.name) + " DELIVERY MAP"; html = '<canvas class="large-map" id="large-map" width="1056" height="492"></canvas><div class="map-legend"><span>현재 위치</span><span class="pickup">픽업</span><span class="destination">배달지</span></div><div class="list-row"><div><strong>' + esc(o.shop) + " → " + esc(o.home) + "</strong><small>" + esc(o.name) + " · " + o.flat + "호 · " + o.dist.toFixed(1) + ' km</small></div><b class="modal-money">' + won(o.fare) + "</b></div><p>목표 시간 " + o.fastLimit + "초 · 평점 " + o.rate.toFixed(1) + (o.peak ? " · 피크 할증 10%" : "") + (o.rain ? " · 우천 할증 25%" : "") + "</p>";
    }
    $("modal-title").textContent = title; $("modal-kicker").textContent = kicker; body.innerHTML = html;
    body.querySelectorAll("[data-character]").forEach(c => A.drawRider(c, { gender: c.dataset.character, vehicle: "walk", time: 0, moving: false, boost: false, pet: s.pet, charm: s.charm, skin: s.skin }));
    body.querySelectorAll("[data-vehicle]").forEach(c => A.drawTransport(c, c.dataset.vehicle));
    body.querySelectorAll("[data-codex-food]").forEach(c => A.drawFood(c, c.dataset.codexFood));
    body.querySelectorAll("[data-pet]").forEach(c => A.drawPet(c, c.dataset.pet));
    body.querySelectorAll("[data-charm]").forEach(c => A.drawCharm(c, c.dataset.charm));
    if ($("large-map")) V.drawMap($("large-map"), visualMapProgress());
    if ($("receipt-canvas") && R) R.render($("receipt-canvas"), s);
    if ($("region-form")) {
      const input = $("region-input"), preview = $("region-preview");
      input.addEventListener("input", () => { preview.innerHTML = renderPreviewTags(input.value); });
      $("region-form").addEventListener("submit", e => {
        e.preventDefault();
        applyRegionName(input.value);
      });
    }
    if ($("onboard-region-input")) {
      const inp = $("onboard-region-input"), prev = $("onboard-preview");
      inp.addEventListener("input", () => {
        onboardRegion = inp.value;
        prev.innerHTML = renderPreviewTags(inp.value);
      });
    }
  }

  function applyRegionName(raw) {
    const cleaned = G.cleanRegion(raw);
    const changed = G.setRegion(s, cleaned);
    modalMessage = changed ? "'" + cleaned + "' 지역이 적용되었어요! (거리 간판과 매장 이름에 바로 반영됨)" : "'" + cleaned + "' 지역이 이미 적용 중이에요.";
    swapScene(false);
    drawModal();
    persist();
    note(changed ? cleaned + " 지역으로 변경했어요!" : cleaned + " 지역이 적용 중이에요.");
  }

  async function fullscreen() {
    try {
      if (document.fullscreenElement) await document.exitFullscreen();
      else { await document.documentElement.requestFullscreen(); try { await screen.orientation.lock("landscape"); } catch {} }
    } catch { note("이 브라우저에서는 전체 화면을 지원하지 않아요."); }
    if (modal === "settings") drawModal();
  }

  function boost() {
    if (modal) return;
    const prevTier = G.boostTier(s);
    const result = G.tap(s);
    if (!result) { if (!G.traveling(s)) note("가게나 배달지로 이동할 때 탭하세요."); return; }
    const tier = G.boostTier(s);
    S.effect("boost", tier, s.vehicle);
    S.haptic(tier >= 3 ? "fever" : tier === 2 ? "turbo" : "tap");
    if (tier === 3 && prevTier < 3) spawnFloat("피버 MAX!", "combo", 50, 42);
    $("boost").classList.add("hit"); setTimeout(() => $("boost").classList.remove("hit"), 85); status(); paint(anim);
  }

  function triggerRoadEvent() {
    const res = G.claimRoadEvent(s);
    if (!res) return;
    S.effect(res.money > 0 ? "coin" : "event");
    S.haptic("event");
    if (res.money > 0) spawnCoins(6);
    spawnFloat(res.text, res.money > 0 ? "money" : "event", 50, 38);
    note(res.text);
    status();
    paint(anim);
    persist();
  }

  async function watchAd() {
    if (adBusy || modal !== "premiumAd" || s.phase !== "offer" || !s.order.premium || s.order.adUnlocked) return;
    adBusy = true;
    const orderId = s.order.id;
    const watchButton = dialog.querySelector('[data-action="watchAd"]');
    watchButton.disabled = true;
    const result = await Ads.request(message => { if ($("ad-status")) $("ad-status").textContent = message; });
    adBusy = false;
    if (result.earned && G.unlockPremium(s, orderId)) {
      persist(); closeModal(); renderOrder(); status();
      S.haptic("complete");
      note("특별 콜이 해금됐어요! 콜을 수락해 주세요.");
    } else if (modal === "premiumAd") {
      $("ad-status").textContent = result.message || "시청이 완료되지 않았어요. 다시 시도할 수 있어요.";
      watchButton.disabled = false;
    }
  }

  function acceptOffer() {
    if (s.order.premium && !s.order.adUnlocked) { openModal("premiumAd"); return; }
    if (!s.gender) {
      choiceContext = "start";
      choice = "male";
      onboardRegion = s.regionName;
      openModal("rider");
    } else {
      G.start(s); S.effect("accept"); S.haptic("tap"); swapScene();
    }
  }

  function action(id, value) {
    S.unlock(s);
    if (id === "boost") { boost(); return; }
    if (id === "roadEvent") { triggerRoadEvent(); return; }
    if (id !== "mute") S.effect("click");
    if (id === "home" || id === "close") closeModal();
    else if (id === "quickMission") {
      const claimable = s.dailyMissions?.some(m => m.progress >= m.target && !m.claimed);
      missionTab = (!claimable && G.attendanceAvailable(s)) ? "attendance" : "daily";
      openModal("missions");
    }
    else if (["garage", "missions", "achievements", "history", "map", "settings"].includes(id)) openModal(id);
    else if (id === "receipt") { historyTab = "receipt"; openModal("history"); }
    else if (id === "rushOpen") { missionTab = "rush"; openModal("missions"); }
    else if (id === "premiumAd" && s.phase === "offer" && s.order.premium && !s.order.adUnlocked) openModal("premiumAd");
    else if (id === "watchAd") { watchAd(); return; }
    else if (id === "selectOffer") {
      if (G.selectOffer(s, Number(value))) { swapScene(false); }
    }
    else if (id === "achievementFilter") { achievementFilter = value; drawModal(); }
    else if (id === "historyTab") { historyTab = value; drawModal(); }
    else if (id === "missionTab") { missionTab = value; drawModal(); }
    else if (id === "claimAchievement") { const r = H.claim(s, value); if (r) { S.effect("coin"); S.haptic("complete"); spawnCoins(6); status(); drawModal(); note("업적 보상 +" + won(r)); } }
    else if (id === "claimCodex") { const r = G.claimCodex(s, value); if (r) { S.effect("coin"); S.haptic("complete"); spawnCoins(6); status(); drawModal(); note("도감 보상 +" + won(r)); } }
    else if (id === "claimAttendance") {
      const res = G.claimAttendance(s);
      if (res) {
        S.effect(res.day === 7 ? "confetti" : "coin");
        S.haptic("complete");
        if (res.day === 7) spawnConfetti(26); else spawnCoins(7);
        status(); drawModal(); note(`출석 ${res.day}일차 보상 +${won(res.reward)}!`);
      }
    }
    else if (id === "startRush") {
      if (!s.gender) { choiceContext = "start"; choice = "male"; onboardRegion = s.regionName; openModal("rider"); return; }
      if (G.startRush(s)) {
        lastRushSec = 120;
        closeModal();
        S.effect("event");
        S.haptic("turbo");
        spawnFloat("2분 타임어택 출발!", "combo", 50, 40);
        swapScene();
      }
    }
    else if (id === "cancelRush") {
      if (G.cancelRush(s)) {
        swapScene(false);
        note("타임어택을 종료하고 일반 배달로 돌아왔어요.");
      }
    }
    else if (id === "downloadReceipt") {
      const cv = $("receipt-canvas");
      if (cv && R) { R.download(cv, s); note("정산 영수증 이미지를 저장했어요!"); }
    }
    else if (id === "shareReceipt") {
      const cv = $("receipt-canvas");
      if (cv && R) {
        R.share(cv, s).then(res => {
          if (res === "shared") note("정산 영수증을 공유했어요!");
          else if (res === "downloaded") note("이미지 파일로 저장했어요! SNS에 올려보세요.");
        });
      }
    }
    else if (id === "collectVault" || id === "collectAgency") {
      const amt = G.collectAgency(s);
      if (amt > 0) {
        S.effect("coin"); S.haptic("coin"); spawnCoins(7);
        spawnFloat("대행사 정산 +" + won(amt), "money", 50, 44);
        note("알바 대행사 수익 +" + won(amt) + " 수령!");
        status(); if (modal === "garage") drawModal();
      }
    }
    else if (id === "collectOffline") {
      const amt = G.collectOffline(s);
      if (amt > 0) {
        S.effect("confetti"); S.haptic("complete"); spawnConfetti(20); spawnCoins(8);
        note("오프라인 수익 +" + won(amt) + " 수령 완료!");
        if (modal === "offline") closeModal(); else drawModal();
        status();
      }
    }
    else if (id === "hireHelper") {
      modalMessage = G.hireHelper(s, value);
      if (modalMessage.includes("완료")) { S.effect("coin"); S.haptic("complete"); }
      drawModal(); status();
    }
    else if (id === "perkBuy") {
      modalMessage = G.buyPerk(s, value);
      if (modalMessage.includes("구매 완료")) { S.effect("confetti"); S.haptic("complete"); spawnConfetti(18); }
      drawModal(); status();
    }
    else if (id === "buyPet") {
      const wasOwned = s.ownedPets.includes(value);
      modalMessage = G.buyPet(s, value);
      if (!wasOwned && s.ownedPets.includes(value)) { S.effect("confetti"); S.haptic("complete"); spawnConfetti(22); }
      drawModal(); status(); paint(anim);
    }
    else if (id === "buyCharm") {
      const wasOwned = s.ownedCharms.includes(value);
      modalMessage = G.buyCharm(s, value);
      if (!wasOwned && s.ownedCharms.includes(value)) { S.effect("coin"); S.haptic("complete"); }
      drawModal(); status(); paint(anim);
    }
    else if (id === "buySkin") {
      modalMessage = G.buySkin(s, value);
      drawModal(); status(); paint(anim);
    }
    else if (id === "mute") { s.muted = !s.muted; note(s.muted ? "전체 소리 끔" : "전체 소리 켬"); status(); }
    else if (id === "fullscreen") { fullscreen(); return; }
    else if (id === "presetRegion") { applyRegionName(value); return; }
    else if (id === "onboardPreset") {
      onboardRegion = value;
      drawModal();
      return;
    }
    else if (id === "theme") {
      if (G.setTheme(s, value)) { swapScene(false); drawModal(); dialog.querySelector('[data-action="theme"][data-value="' + s.themeId + '"]')?.focus(); }
    }
    else if (id === "toggle") {
      if (["music", "sfx", "haptics"].includes(value)) {
        s[value] = !s[value];
        if ((value === "music" || value === "sfx") && s[value]) s.muted = false;
        if (value === "haptics" && s.haptics) S.haptic("tap");
      }
      drawModal(); status();
    }
    else if (id === "resetSave") {
      if (!resetConfirm) { resetConfirm = true; drawModal(); return; }
      s = G.reset(true, s);
      seenAchievements.clear();
      lastOrderId = -1; lastScene = ""; choice = "male"; resetConfirm = false; lastRankIdx = 0;
      closeModal(); swapScene(false); note("저장 기록을 초기화했어요.");
      return;
    }
    else if (id === "accept" && s.phase === "offer") { acceptOffer(); }
    else if (id === "acceptRegular" && G.useRegularFare(s, s.order.id)) { acceptOffer(); }
    else if (id === "editRider") { choiceContext = "settings"; choice = s.gender || "male"; openModal("rider"); }
    else if (id === "choose") { choice = value; drawModal(); }
    else if (id === "confirmRider") {
      if (choiceContext === "start") {
        const typed = $("onboard-region-input")?.value ?? onboardRegion;
        G.setRegion(s, typed);
      }
      s.gender = choice;
      closeModal();
      if (choiceContext === "start") {
        G.start(s); S.effect("accept"); S.haptic("tap");
        swapScene();
        note(s.regionName + " 배달을 시작해요! 화면을 탭해 가속하세요.");
      } else {
        paint(anim); openModal("settings");
      }
    } else if (id === "garageTab") { garageTab = value; modalMessage = ""; drawModal(); }
    else if (id === "vehicle") {
      const had = s.owned.includes(value);
      modalMessage = G.buyVehicle(s, value);
      if (!had && s.owned.includes(value)) {
        S.effect("confetti"); S.haptic("confetti"); spawnConfetti(28);
        note("새 탈것 " + G.vehicle(s).name + " 구매 축하해요!");
      }
      drawModal(); status(); paint(anim);
    }
    else if (id === "gearBuy") { modalMessage = G.buyGear(s, value); drawModal(); status(); }
    else if (id === "claimMission") { const r = G.claimMission(s, value); if (r) { S.effect("coin"); S.haptic("complete"); spawnCoins(6); status(); drawModal(); note("미션 보상 +" + won(r)); } }
    else { const old = s.phase; G.act(s, id, value); if (s.phase !== old) swapScene(); }
    persist();
  }

  document.addEventListener("click", e => {
    const b = e.target.closest("[data-action]");
    if (b) { action(b.dataset.action, b.dataset.value); return; }
    if (e.target === dialog) { closeModal(); return; }
    if (!modal && world.contains(e.target) && G.traveling(s)) { S.unlock(s); boost(); }
  });
  document.addEventListener("keydown", e => {
    if (e.target && (e.target.tagName === "INPUT" || e.target.tagName === "TEXTAREA")) return;
    if (e.code === "Space" && !modal && G.traveling(s) && !e.ctrlKey && !e.altKey) { e.preventDefault(); if (!e.repeat) { S.unlock(s); boost(); } }
    if ((e.code === "KeyE" || e.code === "Enter") && !modal && s.roadEvent && G.traveling(s)) { e.preventDefault(); S.unlock(s); triggerRoadEvent(); }
  });
  dialog.addEventListener("close", () => { if (!dialog.open) { Ads.cancel(); modal = ""; resetConfirm = false; markNav(); } });
  dialog.addEventListener("cancel", () => { Ads.cancel(); modal = ""; resetConfirm = false; markNav(); });
  A.ready.then(() => {
    strip.refreshArtwork();
    const emblem = $("shop-wall-sign");
    if (emblem) delete emblem.dataset.food;
    swapScene(false);
    dialog.querySelectorAll("[data-character]").forEach(c => A.drawRider(c, { gender: c.dataset.character, vehicle: "walk", pet: s.pet, charm: s.charm, skin: s.skin }));
    dialog.querySelectorAll("[data-vehicle]").forEach(c => A.drawTransport(c, c.dataset.vehicle));
    dialog.querySelectorAll("[data-codex-food]").forEach(c => A.drawFood(c, c.dataset.codexFood));
    dialog.querySelectorAll("[data-pet]").forEach(c => A.drawPet(c, c.dataset.pet));
    dialog.querySelectorAll("[data-charm]").forEach(c => A.drawCharm(c, c.dataset.charm));
    if ($("receipt-canvas") && R) R.render($("receipt-canvas"), s);
  });
  document.addEventListener("visibilitychange", () => { if (document.hidden) persist(); lastFrame = performance.now(); }); window.addEventListener("pagehide", persist);
  new ResizeObserver(() => { snapshot(); paint(anim); }).observe(world);
  V.hydrate(); dialog.setAttribute("aria-labelledby", "modal-title"); snapshot(); swapScene(false);
  if ((s.agency?.pendingOffline || 0) > 0) openModal("offline");
  requestAnimationFrame(frame);
  for (const file of ["shop", "parking", "hall"]) { const img = new Image(); img.src = "assets/" + file + ".webp?v=4"; }
})();
