(() => {
  "use strict";

  function roundRect(ctx, x, y, w, h, r) {
    ctx.beginPath();
    ctx.roundRect(x, y, w, h, r);
  }

  function wrapLines(ctx, text, maxW) {
    const words = String(text || "").split(" ");
    const lines = [];
    let cur = "";
    for (const word of words) {
      const test = cur ? cur + " " + word : word;
      if (ctx.measureText(test).width <= maxW) cur = test;
      else {
        if (cur) lines.push(cur);
        cur = word;
      }
    }
    if (cur) lines.push(cur);
    return lines.slice(0, 3);
  }

  function render(canvas, s) {
    const G = window.RiderGame, A = window.RiderArt, X = window.RiderExtras;
    const W = 720, H = 960;
    canvas.width = W;
    canvas.height = H;
    const ctx = canvas.getContext("2d");

    // Warm golden-hour gradient backdrop
    const bg = ctx.createLinearGradient(0, 0, W, H);
    bg.addColorStop(0, "#e4f2e7");
    bg.addColorStop(0.5, "#f7eed6");
    bg.addColorStop(1, "#f2dec0");
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, W, H);

    // Subtle decorative sunset bokeh circles
    ctx.fillStyle = "rgba(255, 250, 232, 0.45)";
    for (const [bx, by, br] of [[95, 95, 72], [630, 120, 88], [110, 850, 84], [610, 840, 74]]) {
      ctx.beginPath(); ctx.arc(bx, by, br, 0, Math.PI * 2); ctx.fill();
    }

    // Receipt card container with perforated sawtooth top & bottom edges
    const rx = 56, ry = 44, rw = W - 112, rh = H - 88;
    ctx.save();
    ctx.shadowColor = "rgba(42, 66, 56, 0.20)";
    ctx.shadowBlur = 30;
    ctx.shadowOffsetY = 12;
    ctx.fillStyle = "#fffef9";
    ctx.beginPath();
    ctx.moveTo(rx, ry + 12);
    const teeth = 24, tw = rw / teeth;
    for (let i = 0; i < teeth; i++) {
      ctx.lineTo(rx + i * tw + tw / 2, ry);
      ctx.lineTo(rx + (i + 1) * tw, ry + 12);
    }
    ctx.lineTo(rx + rw, ry + rh - 12);
    for (let i = teeth - 1; i >= 0; i--) {
      ctx.lineTo(rx + i * tw + tw / 2, ry + rh);
      ctx.lineTo(rx + i * tw, ry + rh - 12);
    }
    ctx.closePath();
    ctx.fill();
    ctx.restore();

    // Header
    const place = G.placeFor(s.regionName, s.themeId);
    const rank = X ? X.riderRank(s) : { current: { name: "동네 라이더", color: "#117b64", bg: "#e1f2e4" } };
    const veh = G.vehicle(s);
    const petObj = X && s.pet ? X.petById(s.pet) : null;
    const won = n => "₩" + Math.round(n || 0).toLocaleString("ko-KR");
    const displayFont = '"Jua", "SUIT", sans-serif';
    const bodyFont = '"SUIT", "Apple SD Gothic Neo", sans-serif';

    ctx.textAlign = "center";
    ctx.fillStyle = "#5f7f71";
    ctx.font = `800 16px ${bodyFont}`;
    ctx.fillText("TAP TAP RIDER · OFFICIAL RECEIPT", W / 2, ry + 48);

    ctx.fillStyle = "#263f3b";
    ctx.font = `400 42px ${displayFont}`;
    ctx.fillText(`${place.name} 배달 정산서`, W / 2, ry + 98);

    // Rank pill badge
    const badgeW = 210, badgeH = 38;
    roundRect(ctx, W / 2 - badgeW / 2, ry + 114, badgeW, badgeH, 19);
    ctx.fillStyle = rank.current.bg;
    ctx.fill();
    ctx.strokeStyle = rank.current.color + "55";
    ctx.lineWidth = 2;
    ctx.stroke();
    ctx.fillStyle = rank.current.color;
    ctx.font = `800 18px ${bodyFont}`;
    ctx.fillText(`★ ${rank.current.name}`, W / 2, ry + 139);

    // Hero illustration frame (live painted rider + vehicle + companion pet + charm!)
    const heroBoxX = rx + 42, heroBoxY = ry + 170, heroBoxW = rw - 84, heroBoxH = 228;
    roundRect(ctx, heroBoxX, heroBoxY, heroBoxW, heroBoxH, 22);
    const heroGrad = ctx.createLinearGradient(0, heroBoxY, 0, heroBoxY + heroBoxH);
    heroGrad.addColorStop(0, "#fdf6df");
    heroGrad.addColorStop(0.75, "#f3e6c6");
    heroGrad.addColorStop(1, "#e2d4b4");
    ctx.fillStyle = heroGrad;
    ctx.fill();
    ctx.strokeStyle = "#dfd2b4";
    ctx.lineWidth = 2;
    ctx.stroke();

    // Ground ellipse under rider
    ctx.fillStyle = "rgba(74, 48, 42, 0.14)";
    ctx.beginPath();
    ctx.ellipse(W / 2, heroBoxY + heroBoxH - 36, 130, 14, 0, 0, Math.PI * 2);
    ctx.fill();

    // Render live rider onto offscreen canvas and draw into hero box
    const off = document.createElement("canvas");
    A.drawRider(off, {
      gender: s.gender || "male",
      vehicle: s.vehicle,
      moving: false,
      boost: s.vehicle === "rocket",
      time: 400,
      pet: s.pet,
      charm: s.charm,
      skin: s.skin
    });
    ctx.drawImage(off, W / 2 - 122, heroBoxY + 14, 244, 200);

    // Ride & pet caption pills inside hero frame
    ctx.textAlign = "left";
    ctx.fillStyle = "#526a5d";
    ctx.font = `700 15px ${bodyFont}`;
    const partnerText = petObj ? ` · 파트너 ${petObj.name}` : "";
    ctx.fillText(`${place.street} · ${veh.name}${partnerText}`, heroBoxX + 18, heroBoxY + 30);

    // Dashed receipt separator
    const sepY = heroBoxY + heroBoxH + 26;
    ctx.save();
    ctx.setLineDash([7, 7]);
    ctx.strokeStyle = "#c9d5c6";
    ctx.lineWidth = 2;
    ctx.beginPath();
    ctx.moveTo(rx + 36, sepY);
    ctx.lineTo(rx + rw - 36, sepY);
    ctx.stroke();
    ctx.restore();

    // Key receipt stats rows
    const regulars = G.foods.filter(f => G.regularTier(s, f[0]).level > 0).length;
    const rows = [
      ["누적 배달 수익", won(s.total), true],
      ["완료한 배달", `${(s.count || 0).toLocaleString("ko-KR")}건`, false],
      ["평균 고객 별점", `★ ${G.rating(s).toFixed(1)} / 5.0`, false],
      ["최고 빠른 배달 콤보", `${s.stats?.bestCombo || 0}연속`, false],
      ["동네 맛집 도감", `${s.stats?.foods?.length || 0} / 20종 (단골 ${regulars}곳)`, false]
    ];
    if (s.rushBest?.earnings > 0) {
      rows.push(["2분 타임어택 최고 기록", `${won(s.rushBest.earnings)} (${s.rushBest.deliveries}건)`, false]);
    }

    let y = sepY + 42;
    for (const [label, value, highlight] of rows) {
      ctx.textAlign = "left";
      ctx.fillStyle = highlight ? "#263f3b" : "#5e7068";
      ctx.font = highlight ? `800 22px ${bodyFont}` : `650 19px ${bodyFont}`;
      ctx.fillText(label, rx + 44, y);
      ctx.textAlign = "right";
      ctx.fillStyle = highlight ? "#117b64" : "#263f3b";
      ctx.font = highlight ? `900 30px ${bodyFont}` : `800 21px ${bodyFont}`;
      ctx.fillText(value, rx + rw - 44, y);
      y += highlight ? 48 : 38;
    }

    // Customer review quote box
    const revY = ry + rh - 178;
    roundRect(ctx, rx + 38, revY, rw - 76, 114, 18);
    ctx.fillStyle = "#f4f8f1";
    ctx.fill();
    ctx.strokeStyle = "#d5e4d4";
    ctx.lineWidth = 1.5;
    ctx.stroke();

    const rev = s.lastReview || {
      stars: 5,
      author: `${place.name} 단골`,
      text: `${place.name}에서 제일 빠르고 친절한 라이더님! 오늘도 감사해요!`
    };
    ctx.textAlign = "left";
    ctx.fillStyle = "#c98524";
    ctx.font = `800 16px ${bodyFont}`;
    ctx.fillText("★".repeat(Math.max(1, Math.min(5, rev.stars || 5))) + `  ${rev.author}`, rx + 58, revY + 32);

    ctx.fillStyle = "#344e47";
    ctx.font = `650 17px ${bodyFont}`;
    const lines = wrapLines(ctx, `“${rev.text}”`, rw - 116);
    lines.forEach((line, i) => {
      ctx.fillText(line, rx + 58, revY + 62 + i * 24);
    });

    // Receipt footer date & barcode flourish
    ctx.textAlign = "center";
    ctx.fillStyle = "#85968d";
    ctx.font = `700 14px ${bodyFont}`;
    const today = X ? X.localDateKey() : new Date().toISOString().slice(0, 10);
    ctx.fillText(`탭탭 라이더 · ${place.name} · ${today}`, W / 2, ry + rh - 30);
  }

  function download(canvas, s) {
    const link = document.createElement("a");
    const safeRegion = (s?.regionName || "taptap").replace(/[^가-힣a-zA-Z0-9_-]/g, "");
    link.download = `탭탭라이더-${safeRegion || "정산서"}.png`;
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  async function share(canvas, s) {
    const place = window.RiderGame.placeFor(s.regionName, s.themeId);
    const title = `탭탭 라이더 · ${place.name} 배달 정산서`;
    const text = `${place.name}에서 누적 ₩${Math.round(s.total || 0).toLocaleString("ko-KR")} 달성!`;
    if (navigator.share && canvas.toBlob) {
      const blob = await new Promise(resolve => canvas.toBlob(resolve, "image/png"));
      if (blob) {
        const file = new File([blob], "taptap-rider-receipt.png", { type: "image/png" });
        if (!navigator.canShare || navigator.canShare({ files: [file] })) {
          try {
            await navigator.share({ title, text, files: [file] });
            return "shared";
          } catch (err) {
            if (err && err.name === "AbortError") return "cancelled";
          }
        }
      }
    }
    download(canvas, s);
    return "downloaded";
  }

  window.RiderReceipt = { render, download, share };
})();
