// WARLINE: SNIPER SQUAD — TRUE 3D FIRST-PERSON SNIPER ENGINE (Three.js)
// Features: 3D urban skyline, articulated 3D enemies, 3D jeeps & helicopters,
// 3D sniper viewmodel, tactical mil-dot scope, 3D spinning bullet Kill-Cam,
// 3D fighter jet airstrike, thermal vision, and explosive 3D barrels!

window.Sniper3D = (() => {
  let container, renderer, scene, camera, overlayCanvas, octx;
  let rifleGroup = null;
  let raycaster = null;
  let initialized = false;

  const M = {
    active: false,
    district: null,
    hp: 100, maxHp: 100,
    ammo: 6, maxAmmo: 6,
    reloading: 0,
    scoped: false,
    holdingBreath: false,
    breath: 100,
    yaw: 0, pitch: -0.06,
    targetYaw: 0, targetPitch: -0.06,
    recoil: 0,
    shake: 0,
    dmgFlash: 0,
    thermal: 0,
    apReady: false,
    cdDrone: 0, cdAir: 0, cdArmor: 0,
    shots: 0, hits: 0, headshots: 0,
    kills: 0, totalTargets: 0,
    spawnQueue: [],
    spawnTimer: 0,
    enemies: [],
    barrels: [],
    effects: [],
    jets: [],
    // 3D Bullet Kill-Cam state
    killCam: null, // { bulletMesh, start, end, t, dur, onImpact }
    rangeMeters: 140,
    onEnd: null,
  };

  function makeBuildingTexture(isNight) {
    const c = document.createElement('canvas');
    c.width = 128; c.height = 256;
    const g = c.getContext('2d');
    g.fillStyle = isNight ? '#17202e' : '#334155';
    g.fillRect(0, 0, 128, 256);
    for (let y = 12; y < 244; y += 22) {
      for (let x = 10; x < 118; x += 22) {
        const lit = Math.random() < (isNight ? 0.36 : 0.15);
        g.fillStyle = lit ? (isNight ? '#fde047' : '#bae6fd') : (isNight ? '#0b111b' : '#1e293b');
        g.fillRect(x, y, 13, 14);
      }
    }
    const tex = new THREE.CanvasTexture(c);
    tex.wrapS = tex.wrapT = THREE.RepeatWrapping;
    return tex;
  }

  function init(containerEl, overlayEl) {
    if (initialized) return;
    initialized = true;
    container = containerEl;
    overlayCanvas = overlayEl;
    octx = overlayCanvas.getContext('2d');

    renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance' });
    renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    renderer.shadowMap.enabled = true;
    container.insertBefore(renderer.domElement, overlayCanvas);

    scene = new THREE.Scene();
    camera = new THREE.PerspectiveCamera(58, 16 / 9, 0.1, 450);
    raycaster = new THREE.Raycaster();

    // 3D Sniper Rifle Viewmodel attached to camera
    rifleGroup = new THREE.Group();
    const metalMat = new THREE.MeshStandardMaterial({ color: 0x1e293b, roughness: 0.4, metalness: 0.7 });
    const darkMat = new THREE.MeshStandardMaterial({ color: 0x0f172a, roughness: 0.6, metalness: 0.4 });
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.11, 0.14, 0.7), metalMat);
    const barrel = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.026, 0.95, 10), darkMat);
    barrel.rotation.x = Math.PI / 2;
    barrel.position.set(0, 0.04, -0.68);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.032, 0.36, 12), darkMat);
    scope.rotation.x = Math.PI / 2;
    scope.position.set(0, 0.13, -0.08);
    const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.036, 0.036, 0.14, 8), metalMat);
    muzzle.rotation.x = Math.PI / 2;
    muzzle.position.set(0, 0.04, -1.16);
    rifleGroup.add(body, barrel, scope, muzzle);
    rifleGroup.position.set(0.32, -0.32, -0.58);
    camera.add(rifleGroup);
    scene.add(camera);

    bindInputs();
    resize();
  }

  function clearSceneObjects() {
    const keep = new Set([camera]);
    for (let i = scene.children.length - 1; i >= 0; i--) {
      if (!keep.has(scene.children[i])) scene.remove(scene.children[i]);
    }
    M.enemies = [];
    M.barrels = [];
    M.effects = [];
    M.jets = [];
    M.killCam = null;
  }

  function buildUrbanScene(district) {
    clearSceneObjects();
    const isNight = district.sky === 'night';
    const isSunset = district.sky === 'sunset' || district.sky === 'dusk';

    const skyCol = isNight ? 0x070d19 : isSunset ? 0x3b1f2b : 0x3b6998;
    scene.background = new THREE.Color(skyCol);
    scene.fog = new THREE.FogExp2(skyCol, isNight ? 0.0085 : 0.0055);

    // Lighting
    const hemi = new THREE.HemisphereLight(isNight ? 0x38bdf8 : 0xe0f2fe, 0x1e293b, isNight ? 0.55 : 0.95);
    scene.add(hemi);
    const sun = new THREE.DirectionalLight(isSunset ? 0xfb923c : isNight ? 0x93c5fd : 0xffffff, isNight ? 0.7 : 1.25);
    sun.position.set(45, 85, 30);
    scene.add(sun);

    // Highway & City Ground
    const ground = new THREE.Mesh(
      new THREE.PlaneGeometry(360, 360),
      new THREE.MeshStandardMaterial({ color: 0x18202c, roughness: 0.9 })
    );
    ground.rotation.x = -Math.PI / 2;
    ground.position.y = 0;
    scene.add(ground);

    // Highway road stripe
    const road = new THREE.Mesh(
      new THREE.PlaneGeometry(240, 14),
      new THREE.MeshStandardMaterial({ color: 0x242c38, roughness: 0.85 })
    );
    road.rotation.x = -Math.PI / 2;
    road.position.set(0, 0.05, -52);
    scene.add(road);

    const bTex = makeBuildingTexture(isNight);
    const bMat = new THREE.MeshStandardMaterial({ map: bTex, roughness: 0.8 });
    const roofMat = new THREE.MeshStandardMaterial({ color: 0x263244, roughness: 0.9 });

    // Foreground tactical buildings (enemies spawn on their roofs!)
    const rooftops = [
      { x: -34, z: -72, w: 20, h: 16, d: 18 },
      { x: -10, z: -86, w: 22, h: 24, d: 20 },
      { x: 16,  z: -78, w: 20, h: 20, d: 18 },
      { x: 38,  z: -68, w: 18, h: 14, d: 18 },
      { x: 0,   z: -115, w: 30, h: 34, d: 22 },
    ];
    M.rooftops = rooftops;

    for (const r of rooftops) {
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(r.w, r.h, r.d), bMat);
      mesh.position.set(r.x, r.h / 2, r.z);
      scene.add(mesh);
      const cap = new THREE.Mesh(new THREE.BoxGeometry(r.w + 0.6, 0.7, r.d + 0.6), roofMat);
      cap.position.set(r.x, r.h + 0.35, r.z);
      scene.add(cap);
    }

    // Distant city skyline backdrop
    for (let i = -8; i <= 8; i++) {
      const h = 28 + Math.abs(Math.sin(i * 1.9)) * 45;
      const w = 14 + (Math.abs(i * 7) % 10);
      const mesh = new THREE.Mesh(new THREE.BoxGeometry(w, h, 18), bMat);
      mesh.position.set(i * 19, h / 2, -155 - (Math.abs(i) % 3) * 18);
      scene.add(mesh);
    }

    // Explosive 3D Red Barrels on rooftops & highway
    const barrelSpots = [
      { x: -32, y: 16.4, z: -65 },
      { x: -8,  y: 24.4, z: -78 },
      { x: 15,  y: 20.4, z: -71 },
      { x: 2,   y: 0.2,  z: -48 },
    ];
    for (const sp of barrelSpots) {
      const grp = new THREE.Group();
      const cyl = new THREE.Mesh(
        new THREE.CylinderGeometry(0.65, 0.65, 1.8, 12),
        new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.4 })
      );
      cyl.position.y = 0.9;
      cyl.userData = { barrelRef: grp };
      const band = new THREE.Mesh(
        new THREE.CylinderGeometry(0.67, 0.67, 0.35, 12),
        new THREE.MeshStandardMaterial({ color: 0xfbbf24 })
      );
      band.position.y = 1.0;
      band.userData = { barrelRef: grp };
      grp.add(cyl, band);
      grp.position.set(sp.x, sp.y, sp.z);
      grp.userData = { alive: true };
      scene.add(grp);
      M.barrels.push(grp);
    }

    // Player Sniper Perch Position
    camera.position.set(0, 22, 8);
    M.yaw = 0; M.pitch = -0.14;
    M.targetYaw = 0; M.targetPitch = -0.14;
  }

  function createEnemyMesh(type) {
    const grp = new THREE.Group();
    const thermalMat = new THREE.MeshBasicMaterial({ color: 0xff5500 });

    if (type === 'jeep') {
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x3f4d3a, roughness: 0.7 });
      const hull = new THREE.Mesh(new THREE.BoxGeometry(5.2, 1.5, 2.5), bodyMat);
      hull.position.y = 1.3;
      const cab = new THREE.Mesh(new THREE.BoxGeometry(2.6, 1.2, 2.2), bodyMat);
      cab.position.set(0, 2.5, 0);
      grp.add(hull, cab);
      const wMat = new THREE.MeshStandardMaterial({ color: 0x0f172a });
      [[-1.6, 0.6, 1.3], [1.6, 0.6, 1.3], [-1.6, 0.6, -1.3], [1.6, 0.6, -1.3]].forEach(([wx, wy, wz]) => {
        const wh = new THREE.Mesh(new THREE.CylinderGeometry(0.65, 0.65, 0.4, 10), wMat);
        wh.rotation.x = Math.PI / 2;
        wh.position.set(wx, wy, wz);
        grp.add(wh);
      });
      grp.traverse(o => { if (o.isMesh) { o.userData = { enemy: grp, part: 'vehicle', origMat: o.material, thermalMat }; } });
      return grp;
    }

    if (type === 'chopper') {
      const bodyMat = new THREE.MeshStandardMaterial({ color: 0x334155, metalness: 0.5, roughness: 0.4 });
      const fuse = new THREE.Mesh(new THREE.BoxGeometry(5.5, 2.0, 2.2), bodyMat);
      const tail = new THREE.Mesh(new THREE.BoxGeometry(4.2, 0.6, 0.6), bodyMat);
      tail.position.set(4.4, 0.4, 0);
      const rotor = new THREE.Mesh(new THREE.BoxGeometry(9.0, 0.14, 0.45), new THREE.MeshStandardMaterial({ color: 0x0f172a }));
      rotor.position.set(0, 1.45, 0);
      grp.userData.rotor = rotor;
      grp.add(fuse, tail, rotor);
      grp.traverse(o => { if (o.isMesh) { o.userData = { enemy: grp, part: 'vehicle', origMat: o.material, thermalMat }; } });
      return grp;
    }

    if (type === 'drone') {
      const body = new THREE.Mesh(new THREE.OctahedronGeometry(1.1, 0), new THREE.MeshStandardMaterial({ color: 0x475569, metalness: 0.7 }));
      const eye = new THREE.Mesh(new THREE.SphereGeometry(0.35, 8, 8), new THREE.MeshBasicMaterial({ color: 0xef4444 }));
      eye.position.set(0, 0, 0.9);
      grp.add(body, eye);
      grp.traverse(o => { if (o.isMesh) { o.userData = { enemy: grp, part: 'vehicle', origMat: o.material, thermalMat }; } });
      return grp;
    }

    // Humanoid 3D Soldier (infantry / sniper / heavy)
    const scale = type === 'heavy' ? 1.25 : 1.0;
    const suitCol = type === 'heavy' ? 0x1e293b : type === 'sniper' ? 0x365314 : 0x334155;
    const suitMat = new THREE.MeshStandardMaterial({ color: suitCol, roughness: 0.7 });
    const headMat = new THREE.MeshStandardMaterial({ color: type === 'heavy' ? 0x64748b : 0xe2b899, roughness: 0.6 });

    const legs = new THREE.Mesh(new THREE.BoxGeometry(0.95, 1.4, 0.55), suitMat);
    legs.position.y = 0.7;
    const torso = new THREE.Mesh(new THREE.BoxGeometry(1.15, 1.5, 0.65), suitMat);
    torso.position.y = 2.15;
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.5, 10, 10), headMat);
    head.position.y = 3.35;
    const gun = new THREE.Mesh(new THREE.BoxGeometry(0.18, 0.22, 1.7), new THREE.MeshStandardMaterial({ color: 0x090d14 }));
    gun.position.set(0.5, 2.3, 0.6);

    // Sniper red glint orb
    const glint = new THREE.Mesh(new THREE.SphereGeometry(0.38, 8, 8), new THREE.MeshBasicMaterial({ color: 0xff2222 }));
    glint.position.set(0.45, 2.7, 1.1);
    glint.visible = false;
    grp.userData.glint = glint;

    grp.add(legs, torso, head, gun, glint);
    grp.scale.setScalar(scale);

    legs.userData = { enemy: grp, part: 'body', origMat: suitMat, thermalMat };
    torso.userData = { enemy: grp, part: 'body', origMat: suitMat, thermalMat };
    gun.userData = { enemy: grp, part: 'body', origMat: gun.material, thermalMat };
    head.userData = { enemy: grp, part: 'head', origMat: headMat, thermalMat: new THREE.MeshBasicMaterial({ color: 0xfef08a }) };
    return grp;
  }

  function spawnEnemy(type) {
    const mesh = createEnemyMesh(type);
    const dId = M.district.id;
    let hp = 85 + dId * 20;
    let vx = 0;

    if (type === 'jeep') {
      hp = 190 + dId * 40;
      const left = Math.random() < 0.5;
      mesh.position.set(left ? -62 : 62, 0.1, -52);
      vx = left ? 11 : -11;
    } else if (type === 'chopper') {
      hp = 260 + dId * 55;
      mesh.position.set(-45 + Math.random() * 90, 34 + Math.random() * 8, -88);
      vx = 9;
    } else if (type === 'drone') {
      hp = 70 + dId * 18;
      mesh.position.set(-30 + Math.random() * 60, 26 + Math.random() * 10, -64);
      vx = (Math.random() < 0.5 ? 1 : -1) * 10;
    } else {
      if (type === 'heavy') hp = 210 + dId * 40;
      const roof = M.rooftops[Math.floor(Math.random() * M.rooftops.length)];
      const rx = roof.x + (Math.random() - 0.5) * (roof.w - 4);
      const rz = roof.z + roof.d / 2 - 2.2;
      mesh.position.set(rx, roof.h + 0.7, rz);
      vx = type === 'infantry' ? (Math.random() < 0.5 ? 2.8 : -2.8) : 0;
      mesh.userData.minX = roof.x - roof.w / 2 + 1.5;
      mesh.userData.maxX = roof.x + roof.w / 2 - 1.5;
    }

    mesh.userData.type = type;
    mesh.userData.hp = hp;
    mesh.userData.maxHp = hp;
    mesh.userData.vx = vx;
    mesh.userData.fireCd = (type === 'sniper' ? 3.5 : 4.6) + Math.random() * 2.2;
    mesh.userData.alive = true;

    scene.add(mesh);
    M.enemies.push(mesh);
  }

  function spawn3DExplosion(pos, radius = 16) {
    window.WarAudio.explosion();
    M.shake = Math.max(M.shake, 0.9);
    const light = new THREE.PointLight(0xff7700, 12, 42);
    light.position.copy(pos);
    scene.add(light);

    const sphere = new THREE.Mesh(
      new THREE.SphereGeometry(1.5, 12, 12),
      new THREE.MeshBasicMaterial({ color: 0xf97316, transparent: true, opacity: 0.9 })
    );
    sphere.position.copy(pos);
    scene.add(sphere);

    const debris = [];
    for (let i = 0; i < 16; i++) {
      const cube = new THREE.Mesh(
        new THREE.BoxGeometry(0.45, 0.45, 0.45),
        new THREE.MeshBasicMaterial({ color: i % 2 === 0 ? 0xfbbf24 : 0xef4444 })
      );
      cube.position.copy(pos);
      cube.userData.vel = new THREE.Vector3((Math.random() - 0.5) * 24, 6 + Math.random() * 18, (Math.random() - 0.5) * 24);
      scene.add(cube);
      debris.push(cube);
    }

    M.effects.push({ kind: 'explosion', light, sphere, debris, life: 0.75, maxLife: 0.75 });

    // Splash damage
    for (const en of M.enemies) {
      if (!en.userData.alive) continue;
      if (en.position.distanceTo(pos) < radius) {
        applyEnemyDamage(en, 180, false, 'PATLAMA!');
      }
    }
  }

  function applyEnemyDamage(en, dmg, isHeadshot, label = '') {
    en.userData.hp -= dmg;
    if (en.userData.hp <= 0 && en.userData.alive) {
      en.userData.alive = false;
      M.kills++;
      scene.remove(en);
      if (isHeadshot) {
        window.WarAudio.headshot();
        M.headshots++;
        show3DAlert('🎯 3D HEADSHOT!', '#fde047');
      } else {
        window.WarAudio.hit();
        if (label) show3DAlert(label, '#fb923c');
      }
      if (en.userData.type === 'jeep' || en.userData.type === 'chopper' || en.userData.type === 'drone') {
        spawn3DExplosion(en.position.clone().add(new THREE.Vector3(0, 1.5, 0)), 14);
      }
    } else if (en.userData.alive) {
      window.WarAudio.hit();
    }
  }

  function launchKillCam(targetPoint, onImpact) {
    const bullet = new THREE.Mesh(
      new THREE.CylinderGeometry(0.06, 0.1, 0.65, 8),
      new THREE.MeshStandardMaterial({ color: 0xfbbf24, metalness: 0.9, roughness: 0.2, emissive: 0x92400e })
    );
    const start = camera.position.clone().add(new THREE.Vector3(0.2, -0.2, -1.5));
    bullet.position.copy(start);
    bullet.lookAt(targetPoint);
    bullet.rotateX(Math.PI / 2);
    scene.add(bullet);

    M.scoped = false;
    M.killCam = {
      bullet,
      start,
      end: targetPoint.clone(),
      t: 0,
      dur: 0.85,
      onImpact,
    };
    show3DAlert('🎬 3D BULLET KILL-CAM', '#fde047');
  }

  function fireShot() {
    if (!M.active || M.reloading > 0 || M.killCam) return;
    if (M.ammo <= 0) { startReload(); return; }

    M.ammo--;
    M.shots++;
    const isAP = M.apReady;
    M.apReady = false;
    window.WarAudio.shoot(isAP);
    M.recoil = Math.max(0.03, 0.09 - window.WarState.get().tech.rifleStab * 0.012);
    M.shake = Math.max(M.shake, isAP ? 0.55 : 0.25);

    raycaster.setFromCamera(new THREE.Vector2(0, 0), camera);

    // Check barrels first
    const barrelMeshes = [];
    for (const b of M.barrels) if (b.userData.alive) b.traverse(o => { if (o.isMesh) barrelMeshes.push(o); });
    const bHits = raycaster.intersectObjects(barrelMeshes, false);
    if (bHits.length > 0) {
      const bGrp = bHits[0].object.userData.barrelRef;
      if (bGrp && bGrp.userData.alive) {
        bGrp.userData.alive = false;
        scene.remove(bGrp);
        M.hits++;
        spawn3DExplosion(bGrp.position.clone().add(new THREE.Vector3(0, 1, 0)), 18);
        if (M.ammo === 0) startReload();
        return;
      }
    }

    // Check 3D enemies
    const enemyMeshes = [];
    for (const en of M.enemies) if (en.userData.alive) en.traverse(o => { if (o.isMesh && o !== en.userData.glint) enemyMeshes.push(o); });
    const hits = raycaster.intersectObjects(enemyMeshes, false);

    if (hits.length > 0) {
      const hit = hits[0];
      const en = hit.object.userData.enemy;
      const part = hit.object.userData.part;
      if (en && en.userData.alive) {
        M.hits++;
        const techDmg = window.WarState.get().tech.rifleDmg;
        const baseDmg = (70 + techDmg * 24) * (isAP ? 2.4 : 1);
        const isHead = part === 'head';
        const dmg = isHead ? baseDmg * 2.5 : baseDmg;
        const willKill = (en.userData.hp - dmg) <= 0;

        if ((isHead && willKill) || (willKill && M.kills + 1 >= M.totalTargets)) {
          launchKillCam(hit.point, () => applyEnemyDamage(en, dmg, isHead, isAP ? 'ZIRH DELİCİ!' : ''));
        } else {
          applyEnemyDamage(en, dmg, isHead, isAP ? 'ZIRH DELİCİ!' : '');
        }
      }
    }

    if (M.ammo === 0) startReload();
  }

  function startReload() {
    if (M.reloading > 0 || M.ammo === M.maxAmmo) return;
    M.reloading = 1.3;
    window.WarAudio.reload();
    show3DAlert('ŞARJÖR DEĞİŞTİRİLİYOR...', '#94a3b8');
  }

  function triggerDrone() {
    if (!M.active || M.cdDrone > 0) return;
    const airLv = Math.max(1, window.WarState.getBuildingLevel('air_cmd'));
    M.thermal = 7 + airLv * 2;
    M.cdDrone = 16;
    window.WarAudio.drone();
    show3DAlert('📡 3D TERMAL GÖRÜŞ AKTİF!', '#38bdf8');
  }

  function triggerAirstrike() {
    if (!M.active || M.cdAir > 0) return;
    M.cdAir = 20;
    window.WarAudio.airstrike();
    show3DAlert('✈️ 3D HAVA SALDIRISI!', '#fb923c');

    // Spawn 3D Fighter Jet sweeping across sky
    const jet = new THREE.Group();
    const jMat = new THREE.MeshStandardMaterial({ color: 0x64748b, metalness: 0.7 });
    const fuse = new THREE.Mesh(new THREE.ConeGeometry(1.1, 7.5, 6), jMat);
    fuse.rotation.z = -Math.PI / 2;
    const wings = new THREE.Mesh(new THREE.BoxGeometry(2.2, 0.18, 9.5), jMat);
    jet.add(fuse, wings);
    jet.position.set(-95, 48, -76);
    scene.add(jet);
    M.jets.push({ mesh: jet, dropped: false });
  }

  function triggerArmor() {
    if (!M.active || M.cdArmor > 0) return;
    M.apReady = true;
    M.cdArmor = 12;
    window.WarAudio.reload();
    show3DAlert('💥 ZIRH DELİCİ MERMİ HAZIR!', '#38bdf8');
  }

  let alertTimer = null;
  function show3DAlert(text, color = '#fde047') {
    const el = document.getElementById('hudAlert3d');
    if (!el) return;
    el.textContent = text;
    el.style.color = color;
    el.classList.remove('hidden');
    clearTimeout(alertTimer);
    alertTimer = setTimeout(() => el.classList.add('hidden'), 1150);
  }

  function start(district, onEnd) {
    M.active = true;
    M.district = district;
    M.onEnd = onEnd;
    M.maxHp = 100 + window.WarState.getHubLevel() * 25;
    M.hp = M.maxHp;
    M.maxAmmo = 5 + Math.floor(window.WarState.get().tech.rifleDmg / 2);
    M.ammo = M.maxAmmo;
    M.reloading = 0;
    M.scoped = false;
    M.holdingBreath = false;
    M.breath = 100;
    M.thermal = 0;
    M.apReady = false;
    M.cdDrone = 0; M.cdAir = 0; M.cdArmor = 0;
    M.shots = 0; M.hits = 0; M.headshots = 0;
    M.kills = 0;
    M.totalTargets = district.sniperTargets.length;
    M.spawnQueue = [...district.sniperTargets];
    M.spawnTimer = 0.2;

    buildUrbanScene(district);
    for (let i = 0; i < 4 && M.spawnQueue.length; i++) spawnEnemy(M.spawnQueue.shift());
    resize();
  }

  function stop() {
    M.active = false;
    M.scoped = false;
    M.killCam = null;
  }

  function update(rawDt, t) {
    if (!M.active) return;

    // 3D Kill-Cam Update
    if (M.killCam) {
      const kc = M.killCam;
      kc.t += rawDt;
      const p = Math.min(1, kc.t / kc.dur);
      const pos = new THREE.Vector3().lerpVectors(kc.start, kc.end, p);
      pos.y += Math.sin(p * Math.PI) * 1.4; // ballistic arc
      kc.bullet.position.copy(pos);
      kc.bullet.rotation.y += rawDt * 25;

      // Chase camera beside the spinning 3D bullet!
      const camOffset = new THREE.Vector3(1.9, 0.7, 3.2);
      camera.position.copy(pos).add(camOffset);
      camera.lookAt(pos);
      camera.fov = 48;
      camera.updateProjectionMatrix();
      rifleGroup.visible = false;

      if (p >= 1) {
        scene.remove(kc.bullet);
        const cb = kc.onImpact;
        M.killCam = null;
        camera.position.set(0, 22, 8);
        rifleGroup.visible = true;
        if (cb) cb();
      }
      renderer.render(scene, camera);
      drawOverlay();
      return;
    }

    const timeScale = (M.holdingBreath && M.scoped && M.breath > 2) ? 0.42 : 1;
    const dt = rawDt * timeScale;

    if (M.cdDrone > 0) M.cdDrone = Math.max(0, M.cdDrone - rawDt);
    if (M.cdAir > 0) M.cdAir = Math.max(0, M.cdAir - rawDt);
    if (M.cdArmor > 0) M.cdArmor = Math.max(0, M.cdArmor - rawDt);
    if (M.thermal > 0) M.thermal = Math.max(0, M.thermal - rawDt);
    if (M.dmgFlash > 0) M.dmgFlash = Math.max(0, M.dmgFlash - rawDt * 2.5);
    if (M.shake > 0) M.shake = Math.max(0, M.shake - rawDt * 2.4);
    if (M.recoil > 0) M.recoil = Math.max(0, M.recoil - rawDt * 0.22);

    if (M.reloading > 0) {
      M.reloading -= rawDt;
      if (M.reloading <= 0) { M.reloading = 0; M.ammo = M.maxAmmo; }
    }

    if (M.holdingBreath && M.scoped) M.breath = Math.max(0, M.breath - rawDt * 34);
    else M.breath = Math.min(100, M.breath + rawDt * 22);

    // Smooth camera aim + sway
    const stab = Math.max(0.25, 1 - window.WarState.get().tech.rifleStab * 0.14);
    const swayAmt = (M.holdingBreath && M.breath > 2 ? 0.0012 : 0.0065) * stab;
    M.yaw += (M.targetYaw - M.yaw) * Math.min(1, rawDt * 14);
    M.pitch += (M.targetPitch - M.pitch) * Math.min(1, rawDt * 14);

    const sx = (Math.random() - 0.5) * M.shake * 0.025;
    const sy = (Math.random() - 0.5) * M.shake * 0.025;
    camera.rotation.order = 'YXZ';
    camera.rotation.y = M.yaw + Math.sin(t * 1.8) * swayAmt + sx;
    camera.rotation.x = M.pitch + Math.cos(t * 1.4) * swayAmt + M.recoil + sy;

    // FOV Zoom transition
    const zoomLv = window.WarState.get().tech.rifleZoom;
    const targetFov = M.scoped ? Math.max(10, 24 - zoomLv * 2.8) : 58;
    camera.fov += (targetFov - camera.fov) * Math.min(1, rawDt * 14);
    camera.updateProjectionMatrix();

    rifleGroup.visible = !M.scoped;
    rifleGroup.position.z = -0.58 + M.recoil * 1.2;

    // Spawn reinforcements
    const aliveCount = M.enemies.filter(e => e.userData.alive).length;
    if (M.spawnQueue.length > 0 && aliveCount < 5) {
      M.spawnTimer -= dt;
      if (M.spawnTimer <= 0) {
        spawnEnemy(M.spawnQueue.shift());
        M.spawnTimer = 1.6;
      }
    }

    // Update 3D Enemies & Thermal Mode
    const useThermal = M.thermal > 0;
    for (const en of M.enemies) {
      if (!en.userData.alive) continue;
      const tp = en.userData.type;
      en.traverse(o => {
        if (o.isMesh && o.userData && o.userData.origMat) {
          o.material = useThermal ? o.userData.thermalMat : o.userData.origMat;
        }
      });

      if (tp === 'jeep') {
        en.position.x += en.userData.vx * dt;
        if (en.position.x > 66 || en.position.x < -66) en.userData.vx *= -1;
      } else if (tp === 'chopper') {
        en.position.x += en.userData.vx * dt;
        en.position.y += Math.sin(t * 2.2) * 1.4 * dt;
        if (en.userData.rotor) en.userData.rotor.rotation.y += rawDt * 24;
        if (en.position.x > 52 || en.position.x < -52) en.userData.vx *= -1;
      } else if (tp === 'drone') {
        en.position.x += en.userData.vx * dt;
        en.position.y += Math.sin(t * 3.5 + en.position.x) * 2.5 * dt;
        if (en.position.x > 46 || en.position.x < -46) en.userData.vx *= -1;
      } else if (tp === 'infantry') {
        en.position.x += en.userData.vx * dt;
        if (en.position.x < en.userData.minX || en.position.x > en.userData.maxX) en.userData.vx *= -1;
      }

      // Enemy firing
      en.userData.fireCd -= dt;
      if (en.userData.glint) en.userData.glint.visible = (en.userData.fireCd < 1.1 && en.userData.fireCd > 0);
      if (en.userData.fireCd <= 0) {
        en.userData.fireCd = (tp === 'sniper' ? 4.4 : 5.2) + Math.random() * 2.2;
        const dmg = tp === 'chopper' ? 18 : tp === 'sniper' ? 15 : 9;
        M.hp -= dmg;
        M.dmgFlash = 1;
        M.shake = Math.max(M.shake, 0.5);
        window.WarAudio.playerHit();
        if (M.hp <= 0) {
          M.hp = 0;
          endMission(false);
          return;
        }
      }
    }

    // Update 3D Fighter Jets (Airstrike)
    for (let i = M.jets.length - 1; i >= 0; i--) {
      const j = M.jets[i];
      j.mesh.position.x += 95 * rawDt;
      if (!j.dropped && j.mesh.position.x > -20) {
        j.dropped = true;
        const airLv = Math.max(1, window.WarState.getBuildingLevel('air_cmd'));
        const dmg = 160 + airLv * 55;
        [-24, 0, 26].forEach((bx, idx) => {
          setTimeout(() => {
            if (!M.active) return;
            spawn3DExplosion(new THREE.Vector3(bx, 18, -76), 28);
            for (const en of M.enemies) {
              if (en.userData.alive && Math.abs(en.position.x - bx) < 30) {
                applyEnemyDamage(en, dmg, false, 'HAVA SALDIRISI!');
              }
            }
          }, idx * 200);
        });
      }
      if (j.mesh.position.x > 120) {
        scene.remove(j.mesh);
        M.jets.splice(i, 1);
      }
    }

    // Update 3D explosions
    for (let i = M.effects.length - 1; i >= 0; i--) {
      const fx = M.effects[i];
      fx.life -= rawDt;
      const ratio = Math.max(0, fx.life / fx.maxLife);
      fx.sphere.scale.setScalar(1 + (1 - ratio) * 6);
      fx.sphere.material.opacity = ratio;
      fx.light.intensity = ratio * 12;
      for (const d of fx.debris) {
        d.position.addScaledVector(d.userData.vel, rawDt);
        d.userData.vel.y -= 32 * rawDt;
        d.rotation.x += rawDt * 6;
      }
      if (fx.life <= 0) {
        scene.remove(fx.light, fx.sphere, ...fx.debris);
        M.effects.splice(i, 1);
      }
    }

    // Victory check
    if (M.kills >= M.totalTargets) {
      endMission(true);
      return;
    }

    update3DHUD();
    renderer.render(scene, camera);
    drawOverlay();
  }

  function endMission(victory) {
    M.active = false;
    M.scoped = false;
    if (M.onEnd) {
      M.onEnd({
        victory,
        district: M.district,
        kills: M.kills,
        total: M.totalTargets,
        headshots: M.headshots,
        accuracy: M.shots ? Math.round((M.hits / M.shots) * 100) : 0,
      });
    }
  }

  function update3DHUD() {
    document.getElementById('hudDistrict3d').textContent = M.district.name.toUpperCase();
    document.getElementById('hudTargets3d').textContent = `3D Hedef: ${M.kills} / ${M.totalTargets}`;
    document.getElementById('hudHpFill3d').style.width = `${Math.max(0, (M.hp / M.maxHp) * 100)}%`;
    document.getElementById('hudAmmo3d').textContent = M.reloading > 0 ? 'DOLUYOR' : `${M.ammo} / ${M.maxAmmo}`;
    document.getElementById('hudBreath3d').textContent = M.apReady ? '💥 ZIRH DELİCİ HAZIR' : `NEFES: %${Math.round(M.breath)}`;

    const setS = (id, cdId, cd) => {
      document.getElementById(id).disabled = cd > 0;
      document.getElementById(cdId).textContent = cd > 0 ? `${Math.ceil(cd)}sn` : 'Hazır';
    };
    setS('skillDrone3d', 'cdDrone3d', M.cdDrone);
    setS('skillAir3d', 'cdAir3d', M.cdAir);
    setS('skillArmor3d', 'cdArmor3d', M.cdArmor);
  }

  function drawOverlay() {
    const cw = overlayCanvas.width, ch = overlayCanvas.height;
    octx.clearRect(0, 0, cw, ch);

    if (M.killCam) {
      octx.fillStyle = 'rgba(0,0,0,0.88)';
      octx.fillRect(0, 0, cw, 56);
      octx.fillRect(0, ch - 56, cw, 56);
      return;
    }

    if (M.thermal > 0) {
      octx.fillStyle = 'rgba(14, 116, 144, 0.14)';
      octx.fillRect(0, 0, cw, ch);
    }

    const cx = cw / 2, cy = ch / 2;
    if (M.scoped) {
      const r = Math.min(cw, ch) * 0.43;
      octx.fillStyle = '#030508';
      octx.beginPath();
      octx.rect(0, 0, cw, ch);
      octx.arc(cx, cy, r, 0, Math.PI * 2, true);
      octx.fill();

      octx.strokeStyle = '#334155';
      octx.lineWidth = 4;
      octx.beginPath();
      octx.arc(cx, cy, r, 0, Math.PI * 2);
      octx.stroke();

      octx.strokeStyle = 'rgba(15, 23, 42, 0.9)';
      octx.lineWidth = 1.5;
      octx.beginPath();
      octx.moveTo(cx - r, cy); octx.lineTo(cx + r, cy);
      octx.moveTo(cx, cy - r); octx.lineTo(cx, cy + r);
      octx.stroke();

      octx.fillStyle = '#ef4444';
      octx.beginPath();
      octx.arc(cx, cy, 2.5, 0, Math.PI * 2);
      octx.fill();

      // Rangefinder readout inside scope
      octx.font = 'bold 12px monospace';
      octx.fillStyle = '#38bdf8';
      octx.fillText(`ZOOM: ${(2 + window.WarState.get().tech.rifleZoom * 0.8).toFixed(1)}x`, cx + 26, cy - 18);
      octx.fillText(`MESAFE: ${Math.round(74 + Math.abs(M.yaw) * 45)}m`, cx + 26, cy + 28);
    } else {
      octx.strokeStyle = 'rgba(248, 250, 252, 0.8)';
      octx.lineWidth = 1.5;
      octx.beginPath();
      octx.moveTo(cx - 12, cy); octx.lineTo(cx - 4, cy);
      octx.moveTo(cx + 4, cy); octx.lineTo(cx + 12, cy);
      octx.moveTo(cx, cy - 12); octx.lineTo(cx, cy - 4);
      octx.moveTo(cx, cy + 4); octx.lineTo(cx, cy + 12);
      octx.stroke();
    }

    if (M.dmgFlash > 0) {
      octx.fillStyle = `rgba(239, 68, 68, ${M.dmgFlash * 0.36})`;
      octx.fillRect(0, 0, cw, ch);
    }
  }

  function bindInputs() {
    overlayCanvas.addEventListener('mousemove', (e) => {
      if (!M.active || M.killCam) return;
      const rect = overlayCanvas.getBoundingClientRect();
      const nx = ((e.clientX - rect.left) / rect.width) * 2 - 1;  // -1..1
      const ny = ((e.clientY - rect.top) / rect.height) * 2 - 1; // -1..1
      M.targetYaw = -nx * 0.68;
      M.targetPitch = -0.05 - ny * 0.36;
    });
    overlayCanvas.addEventListener('mousedown', (e) => {
      if (!M.active) return;
      if (e.button === 0) fireShot();
      if (e.button === 2) { M.scoped = !M.scoped; window.WarAudio.click(); }
    });
    overlayCanvas.addEventListener('contextmenu', e => e.preventDefault());

    window.addEventListener('keydown', (e) => {
      if (!M.active) return;
      const k = e.key.toLowerCase();
      if (k === 'e' || k === ' ') { e.preventDefault(); M.scoped = !M.scoped; window.WarAudio.click(); }
      else if (k === 'shift') M.holdingBreath = true;
      else if (k === 'r') startReload();
      else if (k === '1') triggerDrone();
      else if (k === '2') triggerAirstrike();
      else if (k === '3') triggerArmor();
    });
    window.addEventListener('keyup', (e) => {
      if (e.key.toLowerCase() === 'shift') M.holdingBreath = false;
    });
  }

  function resize() {
    if (!initialized) return;
    const w = window.innerWidth, h = window.innerHeight;
    renderer.setSize(w, h);
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    overlayCanvas.width = w;
    overlayCanvas.height = h;
  }

  return {
    init,
    start,
    stop,
    update,
    resize,
    triggerDrone,
    triggerAirstrike,
    triggerArmor,
  };
})();
