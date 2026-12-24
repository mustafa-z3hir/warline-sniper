// 2.5D ISOMETRIC MILITARY BASE BUILDER (Clash of Clans Style)
// Supports pan, zoom, placing/moving/upgrading buildings, floating resource collection,
// patrolling friendly troops/tanks, and live Base Defense Raids!

window.Base25D = (() => {
  const { GRID_SIZE, BUILDING_DEFS } = window.WarState;

  let canvas, ctx;
  let active = true;
  let camX = 0, camY = 60, zoom = 1.05;
  let dragging = false, dragMoved = false, lastMX = 0, lastMY = 0;
  let hoverTile = { gx: -1, gy: -1 };
  let selectedId = null;
  let buildModeType = null; // placing new building
  let movingBuildingId = null; // moving existing building

  // Visual entities on the 2.5D base
  let patrols = [];
  let floats = [];
  let raid = { active: false, invaders: [], tracers: [], explosions: [], wave: 1, killed: 0, total: 0 };

  const TILE_W = 68;
  const TILE_H = 34;

  function gridToIso(gx, gy) {
    return {
      x: (gx - gy) * (TILE_W / 2),
      y: (gx + gy) * (TILE_H / 2),
    };
  }

  function screenToGrid(sx, sy) {
    const cx = canvas.width / 2 + camX;
    const cy = canvas.height * 0.23 + camY;
    const ix = (sx - cx) / zoom;
    const iy = (sy - cy) / zoom;
    const gx = Math.floor((ix / (TILE_W / 2) + iy / (TILE_H / 2)) / 2);
    const gy = Math.floor((iy / (TILE_H / 2) - ix / (TILE_W / 2)) / 2);
    return { gx, gy };
  }

  function syncPatrols() {
    const st = window.WarState.get();
    const desired = Math.min(10, Math.max(3, Math.floor((st.troops.infantry + st.troops.tank * 2) / 2)));
    while (patrols.length < desired) {
      const isTank = patrols.length % 3 === 0 && st.troops.tank > 0;
      patrols.push({
        kind: isTank ? 'tank' : 'soldier',
        gx: 1 + Math.random() * (GRID_SIZE - 2),
        gy: 1 + Math.random() * (GRID_SIZE - 2),
        tgx: 1 + Math.random() * (GRID_SIZE - 2),
        tgy: 1 + Math.random() * (GRID_SIZE - 2),
      });
    }
  }

  function startRaid() {
    if (raid.active) return;
    raid.active = true;
    raid.invaders = [];
    raid.tracers = [];
    raid.explosions = [];
    raid.killed = 0;
    const hubLv = window.WarState.getHubLevel();
    raid.total = 6 + hubLv * 2;
    for (let i = 0; i < raid.total; i++) {
      const side = i % 2 === 0;
      raid.invaders.push({
        gx: side ? -0.8 - Math.random() * 2.5 : Math.random() * GRID_SIZE,
        gy: side ? Math.random() * GRID_SIZE : -0.8 - Math.random() * 2.5,
        hp: 70 + hubLv * 30,
        maxHp: 70 + hubLv * 30,
        speed: 0.75 + Math.random() * 0.35,
        kind: i % 3 === 0 ? 'jeep' : 'raider',
        alive: true,
      });
    }
    window.WarAudio.drone();
    window.dispatchEvent(new CustomEvent('warline:toast', { detail: '🚨 DÜŞMAN BASKINI! Savunma taretlerin ateş açıyor!' }));
  }

  function addFloat(gx, gy, text, color) {
    const p = gridToIso(gx, gy);
    floats.push({ x: p.x, y: p.y - 26, text, color, life: 1.2 });
  }

  // Draw extruded 2.5D isometric box
  function drawIsoBox(gx, gy, size, height, topCol, leftCol, rightCol) {
    const p0 = gridToIso(gx, gy);
    const p1 = gridToIso(gx + size, gy);
    const p2 = gridToIso(gx + size, gy + size);
    const p3 = gridToIso(gx, gy + size);

    // Shadow
    ctx.fillStyle = 'rgba(0,0,0,0.34)';
    ctx.beginPath();
    ctx.moveTo(p0.x + 6, p0.y + 4);
    ctx.lineTo(p1.x + 6, p1.y + 4);
    ctx.lineTo(p2.x + 6, p2.y + 4);
    ctx.lineTo(p3.x + 6, p3.y + 4);
    ctx.closePath();
    ctx.fill();

    // Left face
    ctx.fillStyle = leftCol;
    ctx.beginPath();
    ctx.moveTo(p3.x, p3.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p2.x, p2.y - height);
    ctx.lineTo(p3.x, p3.y - height);
    ctx.closePath();
    ctx.fill();

    // Right face
    ctx.fillStyle = rightCol;
    ctx.beginPath();
    ctx.moveTo(p1.x, p1.y);
    ctx.lineTo(p2.x, p2.y);
    ctx.lineTo(p2.x, p2.y - height);
    ctx.lineTo(p1.x, p1.y - height);
    ctx.closePath();
    ctx.fill();

    // Top roof face
    ctx.fillStyle = topCol;
    ctx.beginPath();
    ctx.moveTo(p0.x, p0.y - height);
    ctx.lineTo(p1.x, p1.y - height);
    ctx.lineTo(p2.x, p2.y - height);
    ctx.lineTo(p3.x, p3.y - height);
    ctx.closePath();
    ctx.fill();

    ctx.strokeStyle = 'rgba(255,255,255,0.12)';
    ctx.lineWidth = 1;
    ctx.stroke();

    return { topCenterX: (p0.x + p2.x) / 2, topCenterY: (p0.y + p2.y) / 2 - height };
  }

  function shadeHex(hex, amt) {
    const num = parseInt(hex.slice(1), 16);
    const r = Math.max(0, Math.min(255, (num >> 16) + amt));
    const g = Math.max(0, Math.min(255, ((num >> 8) & 0xff) + amt));
    const b = Math.max(0, Math.min(255, (num & 0xff) + amt));
    return `rgb(${r},${g},${b})`;
  }

  function drawBuilding(b, t) {
    const def = BUILDING_DEFS[b.type];
    if (!def) return;
    const size = def.size;
    const isSel = b.id === selectedId;
    const baseH = b.type === 'wall' ? 16 : b.type === 'turret' ? 24 : b.type === 'hub' ? 46 + b.level * 4 : 30 + b.level * 3;

    // Selection diamond highlight
    if (isSel) {
      const p0 = gridToIso(b.gx, b.gy);
      const p1 = gridToIso(b.gx + size, b.gy);
      const p2 = gridToIso(b.gx + size, b.gy + size);
      const p3 = gridToIso(b.gx, b.gy + size);
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2.5;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y);
      ctx.closePath();
      ctx.stroke();
    }

    // Main extruded structure
    const center = drawIsoBox(
      b.gx, b.gy, size, baseH,
      def.roof,
      shadeHex(def.color, -24),
      shadeHex(def.color, -48)
    );

    // Architectural details per building type
    const cx = center.topCenterX;
    const cy = center.topCenterY;

    if (b.type === 'hub') {
      // Command Helipad 'H' + comms tower
      ctx.strokeStyle = '#fbbf24';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.ellipse(cx, cy, 18, 9, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.fillStyle = '#fef08a';
      ctx.font = 'bold 10px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText('HQ', cx, cy + 3);
      // Blinking beacon
      ctx.fillStyle = Math.sin(t * 6) > 0 ? '#ef4444' : '#7f1d1d';
      ctx.beginPath();
      ctx.arc(cx + 16, cy - 14, 3, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#94a3b8';
      ctx.beginPath();
      ctx.moveTo(cx + 16, cy - 2); ctx.lineTo(cx + 16, cy - 14);
      ctx.stroke();
    } else if (b.type === 'air_cmd') {
      // Spinning Radar Dish
      const ang = t * 2.4;
      ctx.strokeStyle = '#38bdf8';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 2);
      ctx.lineTo(cx + Math.cos(ang) * 14, cy - 12 + Math.sin(ang) * 4);
      ctx.stroke();
      ctx.fillStyle = '#e0f2fe';
      ctx.beginPath();
      ctx.arc(cx, cy - 8, 5, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.type === 'steel_plant') {
      // Smokestack + animated smoke puffs
      ctx.fillStyle = '#334155';
      ctx.fillRect(cx + 6, cy - 18, 8, 16);
      const sy = (t * 18) % 18;
      ctx.fillStyle = `rgba(203, 213, 225, ${(1 - sy / 18) * 0.5})`;
      ctx.beginPath();
      ctx.arc(cx + 10 + Math.sin(t * 2) * 3, cy - 20 - sy, 4 + sy * 0.2, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.type === 'power') {
      // Glowing cyan energy orb
      const pulse = 0.65 + 0.35 * Math.sin(t * 5);
      ctx.fillStyle = `rgba(56, 189, 248, ${pulse})`;
      ctx.beginPath();
      ctx.arc(cx, cy - 7, 7, 0, Math.PI * 2);
      ctx.fill();
    } else if (b.type === 'turret') {
      // Rotating twin gun barrel
      const ang = raid.active ? Math.sin(t * 8 + b.gx) * 1.4 : Math.sin(t * 1.2 + b.gx) * 0.8;
      ctx.fillStyle = '#1e293b';
      ctx.beginPath();
      ctx.arc(cx, cy - 4, 7, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(cx, cy - 4);
      ctx.lineTo(cx + Math.cos(ang) * 15, cy - 4 + Math.sin(ang) * 8);
      ctx.stroke();
    }

    // Level badge
    if (b.type !== 'wall') {
      ctx.fillStyle = 'rgba(10, 15, 24, 0.82)';
      ctx.fillRect(cx - 14, cy + 5, 28, 12);
      ctx.fillStyle = '#e2e8f0';
      ctx.font = 'bold 9px monospace';
      ctx.textAlign = 'center';
      ctx.fillText(`Lv.${b.level}`, cx, cy + 14);
    }

    // Upgrading progress bar
    const now = Date.now();
    if (b.upgradingUntil && b.upgradingUntil > now) {
      const rem = Math.ceil((b.upgradingUntil - now) / 1000);
      ctx.fillStyle = 'rgba(15, 23, 42, 0.9)';
      ctx.fillRect(cx - 26, cy - 28, 52, 16);
      ctx.strokeStyle = '#fbbf24';
      ctx.strokeRect(cx - 26, cy - 28, 52, 16);
      ctx.fillStyle = '#fde047';
      ctx.font = 'bold 9px monospace';
      ctx.fillText(`🔨 ${rem}sn`, cx, cy - 17);
    }

    // Floating Collectible Resource Bubble (Clash of Clans style!)
    if (def.produces && b.stored >= 8 && (!b.upgradingUntil || b.upgradingUntil <= now)) {
      const bob = Math.sin(t * 4 + b.gx) * 4;
      const bx = cx;
      const by = cy - 26 + bob;
      ctx.fillStyle = 'rgba(15, 23, 42, 0.92)';
      ctx.beginPath();
      ctx.arc(bx, by, 13, 0, Math.PI * 2);
      ctx.fill();
      ctx.strokeStyle = def.produces === 'gold' ? '#fbbf24' : def.produces === 'steel' ? '#94a3b8' : '#38bdf8';
      ctx.lineWidth = 2;
      ctx.stroke();
      ctx.font = '12px sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(def.produces === 'gold' ? '🪙' : def.produces === 'steel' ? '⚙️' : '⚡', bx, by + 4);
    }
    ctx.textAlign = 'left';
  }

  function update(dt) {
    if (!active) return;
    syncPatrols();

    // Update patrolling friendly troops
    for (const p of patrols) {
      const dx = p.tgx - p.gx, dy = p.tgy - p.gy;
      const d = Math.hypot(dx, dy);
      if (d < 0.25) {
        p.tgx = 0.5 + Math.random() * (GRID_SIZE - 1);
        p.tgy = 0.5 + Math.random() * (GRID_SIZE - 1);
      } else {
        const spd = p.kind === 'tank' ? 0.65 : 1.05;
        p.gx += (dx / d) * spd * dt;
        p.gy += (dy / d) * spd * dt;
      }
    }

    // Update Raid Defense
    if (raid.active) {
      const st = window.WarState.get();
      const hub = st.buildings.find(b => b.type === 'hub') || { gx: 5, gy: 5 };
      const turrets = st.buildings.filter(b => b.type === 'turret' && !b.upgradingUntil);

      for (const inv of raid.invaders) {
        if (!inv.alive) continue;
        const dx = (hub.gx + 1) - inv.gx;
        const dy = (hub.gy + 1) - inv.gy;
        const dist = Math.hypot(dx, dy);
        if (dist > 1.2) {
          inv.gx += (dx / dist) * inv.speed * dt;
          inv.gy += (dy / dist) * inv.speed * dt;
        }
      }

      // Turrets + HQ auto-fire at invaders
      for (const tur of [...turrets, hub]) {
        tur._cd = (tur._cd || 0) - dt;
        if (tur._cd <= 0) {
          const target = raid.invaders.find(i => i.alive && Math.hypot(i.gx - tur.gx, i.gy - tur.gy) < 6.5);
          if (target) {
            tur._cd = tur.type === 'turret' ? 0.55 : 1.1;
            const p1 = gridToIso(tur.gx + 0.5, tur.gy + 0.5);
            const p2 = gridToIso(target.gx, target.gy);
            raid.tracers.push({ x1: p1.x, y1: p1.y - 26, x2: p2.x, y2: p2.y - 8, life: 0.14 });
            target.hp -= (tur.type === 'turret' ? 26 + tur.level * 12 : 18);
            if (target.hp <= 0) {
              target.alive = false;
              raid.killed++;
              raid.explosions.push({ x: p2.x, y: p2.y - 10, r: 4, life: 0.4 });
              window.WarAudio.explosion();
            }
          }
        }
      }

      for (let i = raid.tracers.length - 1; i >= 0; i--) {
        raid.tracers[i].life -= dt;
        if (raid.tracers[i].life <= 0) raid.tracers.splice(i, 1);
      }
      for (let i = raid.explosions.length - 1; i >= 0; i--) {
        raid.explosions[i].r += 48 * dt;
        raid.explosions[i].life -= dt;
        if (raid.explosions[i].life <= 0) raid.explosions.splice(i, 1);
      }

      if (raid.killed >= raid.total) {
        raid.active = false;
        const rewardG = 140 + window.WarState.getHubLevel() * 40;
        const rewardS = 110 + window.WarState.getHubLevel() * 35;
        st.gold += rewardG;
        st.steel += rewardS;
        window.WarState.save();
        addFloat(hub.gx + 1, hub.gy + 1, `+${rewardG}🪙 +${rewardS}⚙️`, '#84cc16');
        window.dispatchEvent(new CustomEvent('warline:toast', { detail: `🛡️ Baskın püskürtüldü! +${rewardG} Altın, +${rewardS} Çelik kazandın!` }));
      }
    }

    for (let i = floats.length - 1; i >= 0; i--) {
      floats[i].y -= 26 * dt;
      floats[i].life -= dt;
      if (floats[i].life <= 0) floats.splice(i, 1);
    }
  }

  function render(t) {
    if (!active || !canvas) return;
    const cw = canvas.width, ch = canvas.height;
    ctx.setTransform(1, 0, 0, 1, 0, 0);

    // Tactical terrain backdrop
    const bg = ctx.createRadialGradient(cw / 2, ch / 2, 80, cw / 2, ch / 2, Math.max(cw, ch) * 0.75);
    bg.addColorStop(0, '#1a2721');
    bg.addColorStop(1, '#0b1116');
    ctx.fillStyle = bg;
    ctx.fillRect(0, 0, cw, ch);

    ctx.save();
    ctx.translate(cw / 2 + camX, ch * 0.23 + camY);
    ctx.scale(zoom, zoom);

    // Draw 12x12 Isometric Ground Grid
    for (let gy = 0; gy < GRID_SIZE; gy++) {
      for (let gx = 0; gx < GRID_SIZE; gx++) {
        const p0 = gridToIso(gx, gy);
        const p1 = gridToIso(gx + 1, gy);
        const p2 = gridToIso(gx + 1, gy + 1);
        const p3 = gridToIso(gx, gy + 1);

        const isRoad = gx === 4 || gy === 4 || gx === 7 || gy === 7;
        ctx.fillStyle = isRoad ? '#242f3a' : ((gx + gy) % 2 === 0 ? '#223325' : '#1e2e21');
        ctx.beginPath();
        ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y);
        ctx.closePath();
        ctx.fill();
        ctx.strokeStyle = 'rgba(255,255,255,0.05)';
        ctx.lineWidth = 1;
        ctx.stroke();
      }
    }

    // Placement Ghost Preview (Build or Move mode)
    const ghostType = buildModeType || (movingBuildingId ? window.WarState.get().buildings.find(b => b.id === movingBuildingId)?.type : null);
    if (ghostType && hoverTile.gx >= 0 && hoverTile.gy >= 0) {
      const def = BUILDING_DEFS[ghostType];
      const ok = !window.WarState.isTileOccupied(hoverTile.gx, hoverTile.gy, def.size, movingBuildingId);
      const p0 = gridToIso(hoverTile.gx, hoverTile.gy);
      const p1 = gridToIso(hoverTile.gx + def.size, hoverTile.gy);
      const p2 = gridToIso(hoverTile.gx + def.size, hoverTile.gy + def.size);
      const p3 = gridToIso(hoverTile.gx, hoverTile.gy + def.size);
      ctx.fillStyle = ok ? 'rgba(132, 204, 22, 0.35)' : 'rgba(239, 68, 68, 0.4)';
      ctx.strokeStyle = ok ? '#84cc16' : '#ef4444';
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(p0.x, p0.y); ctx.lineTo(p1.x, p1.y); ctx.lineTo(p2.x, p2.y); ctx.lineTo(p3.x, p3.y);
      ctx.closePath();
      ctx.fill();
      ctx.stroke();
    }

    // Depth-sorted buildings (by gx + gy)
    const buildings = [...window.WarState.get().buildings].sort((a, b) => (a.gx + a.gy) - (b.gx + b.gy));
    for (const b of buildings) {
      drawBuilding(b, t);
    }

    // Friendly patrolling troops & tanks
    for (const p of patrols) {
      const pos = gridToIso(p.gx, p.gy);
      if (p.kind === 'tank') {
        ctx.fillStyle = '#365314';
        ctx.fillRect(pos.x - 8, pos.y - 8, 16, 9);
        ctx.fillStyle = '#65a30d';
        ctx.fillRect(pos.x - 4, pos.y - 12, 8, 5);
      } else {
        ctx.fillStyle = '#38bdf8';
        ctx.beginPath();
        ctx.arc(pos.x, pos.y - 6, 3.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Raid invaders, tracers & explosions
    if (raid.active) {
      for (const inv of raid.invaders) {
        if (!inv.alive) continue;
        const pos = gridToIso(inv.gx, inv.gy);
        ctx.fillStyle = inv.kind === 'jeep' ? '#dc2626' : '#f97316';
        ctx.fillRect(pos.x - (inv.kind === 'jeep' ? 8 : 4), pos.y - 10, inv.kind === 'jeep' ? 16 : 8, 10);
        // HP bar
        ctx.fillStyle = '#000';
        ctx.fillRect(pos.x - 8, pos.y - 15, 16, 3);
        ctx.fillStyle = '#ef4444';
        ctx.fillRect(pos.x - 8, pos.y - 15, 16 * (inv.hp / inv.maxHp), 3);
      }
      for (const tr of raid.tracers) {
        ctx.strokeStyle = '#fde047';
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(tr.x1, tr.y1); ctx.lineTo(tr.x2, tr.y2);
        ctx.stroke();
      }
      for (const ex of raid.explosions) {
        ctx.fillStyle = `rgba(251, 146, 60, ${ex.life * 2})`;
        ctx.beginPath();
        ctx.arc(ex.x, ex.y, ex.r, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    // Floating collect texts
    ctx.font = 'bold 13px sans-serif';
    ctx.textAlign = 'center';
    for (const f of floats) {
      ctx.globalAlpha = Math.min(1, f.life);
      ctx.fillStyle = f.color;
      ctx.fillText(f.text, f.x, f.y);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';

    ctx.restore();
  }

  function handleClick(sx, sy) {
    const { gx, gy } = screenToGrid(sx, sy);
    const st = window.WarState.get();

    // 1. Placing new building
    if (buildModeType) {
      const def = BUILDING_DEFS[buildModeType];
      if (!window.WarState.isTileOccupied(gx, gy, def.size)) {
        if (window.WarState.spend(def.cost)) {
          const nb = {
            id: 'b_' + Date.now().toString(36),
            type: buildModeType,
            gx, gy,
            level: 1,
            upgradingUntil: 0,
            stored: 0,
          };
          st.buildings.push(nb);
          selectedId = nb.id;
          buildModeType = null;
          window.WarAudio.click();
          window.WarState.save();
          window.dispatchEvent(new CustomEvent('warline:baseSelect', { detail: nb.id }));
        }
      }
      return;
    }

    // 2. Moving existing building
    if (movingBuildingId) {
      const b = st.buildings.find(x => x.id === movingBuildingId);
      if (b) {
        const def = BUILDING_DEFS[b.type];
        if (!window.WarState.isTileOccupied(gx, gy, def.size, b.id)) {
          b.gx = gx;
          b.gy = gy;
          movingBuildingId = null;
          window.WarAudio.click();
          window.WarState.save();
          window.dispatchEvent(new CustomEvent('warline:baseSelect', { detail: b.id }));
        }
      }
      return;
    }

    // 3. Selecting / Collecting from existing building
    const hit = st.buildings.find(b => {
      const s = BUILDING_DEFS[b.type]?.size || 1;
      return gx >= b.gx && gx < b.gx + s && gy >= b.gy && gy < b.gy + s;
    });

    if (hit) {
      const def = BUILDING_DEFS[hit.type];
      if (def.produces && hit.stored >= 5) {
        const amt = Math.floor(hit.stored);
        st[def.produces] += amt;
        hit.stored -= amt;
        addFloat(hit.gx + def.size / 2, hit.gy + def.size / 2, `+${amt} ${def.produces === 'gold' ? '🪙' : def.produces === 'steel' ? '⚙️' : '⚡'}`, '#fde047');
        window.WarAudio.headshot();
        window.WarState.save();
      } else {
        window.WarAudio.click();
      }
      selectedId = hit.id;
      window.dispatchEvent(new CustomEvent('warline:baseSelect', { detail: hit.id }));
    } else {
      selectedId = null;
      window.dispatchEvent(new CustomEvent('warline:baseSelect', { detail: null }));
    }
  }

  function init(canvasEl) {
    canvas = canvasEl;
    ctx = canvas.getContext('2d');

    canvas.addEventListener('mousedown', (e) => {
      dragging = true;
      dragMoved = false;
      lastMX = e.clientX;
      lastMY = e.clientY;
    });
    window.addEventListener('mousemove', (e) => {
      if (!active) return;
      const rect = canvas.getBoundingClientRect();
      hoverTile = screenToGrid(e.clientX - rect.left, e.clientY - rect.top);
      if (dragging) {
        const dx = e.clientX - lastMX, dy = e.clientY - lastMY;
        if (Math.hypot(dx, dy) > 3) dragMoved = true;
        camX += dx;
        camY += dy;
        lastMX = e.clientX;
        lastMY = e.clientY;
      }
    });
    window.addEventListener('mouseup', (e) => {
      if (!dragging) return;
      dragging = false;
      if (!dragMoved && active) {
        const rect = canvas.getBoundingClientRect();
        if (e.clientX >= rect.left && e.clientX <= rect.right && e.clientY >= rect.top && e.clientY <= rect.bottom) {
          handleClick(e.clientX - rect.left, e.clientY - rect.top);
        }
      }
    });
    canvas.addEventListener('wheel', (e) => {
      e.preventDefault();
      zoom = Math.max(0.65, Math.min(1.65, zoom - e.deltaY * 0.001));
    }, { passive: false });
  }

  return {
    init,
    update,
    render,
    setActive(v) { active = v; },
    setBuildMode(type) { buildModeType = type; movingBuildingId = null; },
    startMove(id) { movingBuildingId = id; buildModeType = null; },
    cancelModes() { buildModeType = null; movingBuildingId = null; },
    getSelectedId: () => selectedId,
    startRaid,
    resize() {
      if (!canvas) return;
      const r = canvas.parentElement.getBoundingClientRect();
      canvas.width = Math.max(1, r.width);
      canvas.height = Math.max(1, r.height);
    },
  };
})();
