import * as THREE from "three";
import { buildTempleRoof } from "./roofBuilder";
import type { CircleObstacle } from "./types";

export interface TempleSceneContext {
  scene: THREE.Scene;
  camera: THREE.PerspectiveCamera;
  renderer: THREE.WebGLRenderer;
  obstacles: CircleObstacle[];
  bounds: { minX: number; maxX: number; minZ: number; maxZ: number };
  update(elapsed: number, playerPos: THREE.Vector3, reducedMotion: boolean): void;
  resize(): void;
  dispose(): void;
}

function createTiledFloorTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;
  ctx.fillStyle = "#241311";
  ctx.fillRect(0, 0, 256, 256);
  ctx.strokeStyle = "#3c201b";
  ctx.lineWidth = 3;
  for (let i = 0; i <= 256; i += 64) {
    ctx.beginPath();
    ctx.moveTo(i, 0);
    ctx.lineTo(i, 256);
    ctx.stroke();
    ctx.beginPath();
    ctx.moveTo(0, i);
    ctx.lineTo(256, i);
    ctx.stroke();
  }
  const tex = new THREE.CanvasTexture(c);
  tex.wrapS = THREE.RepeatWrapping;
  tex.wrapT = THREE.RepeatWrapping;
  tex.repeat.set(10, 10);
  return tex;
}

function createGlowSpriteTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 128;
  c.height = 128;
  const ctx = c.getContext("2d")!;
  const grad = ctx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, "rgba(255, 220, 130, 0.95)");
  grad.addColorStop(0.35, "rgba(232, 140, 50, 0.45)");
  grad.addColorStop(1, "rgba(200, 55, 45, 0)");
  ctx.fillStyle = grad;
  ctx.fillRect(0, 0, 128, 128);
  return new THREE.CanvasTexture(c);
}

export function createFloatingSignSprite(title: string, subtitle?: string): THREE.Sprite {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = subtitle ? 160 : 120;
  const ctx = c.getContext("2d")!;

  ctx.fillStyle = "rgba(26, 12, 9, 0.88)";
  ctx.strokeStyle = "#e8b04a";
  ctx.lineWidth = 6;
  ctx.beginPath();
  ctx.roundRect(16, 14, c.width - 32, c.height - 28, 22);
  ctx.fill();
  ctx.stroke();

  ctx.fillStyle = "#f3ead6";
  ctx.font = 'bold 40px "Times New Roman", Times, serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText(title, 256, subtitle ? 58 : c.height / 2, 440);

  if (subtitle) {
    ctx.fillStyle = "#e8b04a";
    ctx.font = 'bold 25px "Times New Roman", Times, serif';
    ctx.fillText(subtitle, 256, 108, 440);
  }

  const tex = new THREE.CanvasTexture(c);
  const mat = new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false });
  const sprite = new THREE.Sprite(mat);
  sprite.scale.set(2.5, subtitle ? 0.78 : 0.6, 1);
  return sprite;
}

export function createTempleScene(container: HTMLElement): TempleSceneContext {
  const renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: "high-performance" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
  renderer.setSize(window.innerWidth, window.innerHeight);
  renderer.toneMapping = THREE.ACESFilmicToneMapping;
  renderer.toneMappingExposure = 1.15;
  renderer.shadowMap.enabled = true;
  renderer.shadowMap.type = THREE.PCFSoftShadowMap;
  container.innerHTML = "";
  container.appendChild(renderer.domElement);

  const scene = new THREE.Scene();
  const interiorBg = new THREE.Color(0x1a0c09);
  const exteriorBg = new THREE.Color(0x8ec5ea);
  const interiorFog = new THREE.Color(0x28110c);
  const exteriorFog = new THREE.Color(0xd8c3aa);

  scene.background = interiorBg.clone();
  const fog = new THREE.FogExp2(0x28110c, 0.024);
  scene.fog = fog;

  const camera = new THREE.PerspectiveCamera(52, window.innerWidth / window.innerHeight, 0.1, 140);
  camera.position.set(0, 3.2, 11);

  const obstacles: CircleObstacle[] = [];
  const bounds = { minX: -12.0, maxX: 38.0, minZ: -9.8, maxZ: 35.0 };

  scene.add(new THREE.AmbientLight(0x5c2b20, 0.92));
  scene.add(new THREE.HemisphereLight(0xffcf86, 0x26100c, 0.65));

  const sunLight = new THREE.DirectionalLight(0xfff0d6, 0.95);
  sunLight.position.set(16, 26, 22);
  sunLight.castShadow = true;
  sunLight.shadow.mapSize.width = 1024;
  sunLight.shadow.mapSize.height = 1024;
  sunLight.shadow.camera.near = 2;
  sunLight.shadow.camera.far = 75;
  sunLight.shadow.camera.left = -25;
  sunLight.shadow.camera.right = 40;
  sunLight.shadow.camera.top = 40;
  sunLight.shadow.camera.bottom = -20;
  scene.add(sunLight);

  const floor = new THREE.Mesh(
    new THREE.PlaneGeometry(22, 22),
    new THREE.MeshStandardMaterial({
      map: createTiledFloorTexture(),
      roughness: 0.24,
      metalness: 0.14,
    }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  scene.add(floor);

  const carpet = new THREE.Mesh(
    new THREE.PlaneGeometry(2.6, 15.5),
    new THREE.MeshStandardMaterial({ color: 0x8f1d16, roughness: 0.85 }),
  );
  carpet.rotation.x = -Math.PI / 2;
  carpet.position.set(0, 0.01, 0.5);
  carpet.receiveShadow = true;
  scene.add(carpet);

  const wallMat = new THREE.MeshStandardMaterial({ color: 0x9c241b, roughness: 0.72 });
  const goldMat = new THREE.MeshStandardMaterial({ color: 0xe8b04a, roughness: 0.3, metalness: 0.65 });
  const woodMat = new THREE.MeshStandardMaterial({ color: 0x3b1b12, roughness: 0.8 });

  const addWall = (x: number, z: number, w: number, d: number) => {
    const wall = new THREE.Mesh(new THREE.BoxGeometry(w, 6.2, d), wallMat);
    wall.position.set(x, 3.1, z);
    wall.receiveShadow = true;
    scene.add(wall);

    const trimTop = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.22, d + 0.08), goldMat);
    trimTop.position.set(x, 5.9, z);
    scene.add(trimTop);

    const trimBase = new THREE.Mesh(new THREE.BoxGeometry(w + 0.08, 0.28, d + 0.08), goldMat);
    trimBase.position.set(x, 0.14, z);
    scene.add(trimBase);
  };

  addWall(0, -10.8, 22, 0.5);
  addWall(-10.8, 0, 0.5, 22);
  addWall(10.8, 0, 0.5, 22);
  addWall(-6.75, 10.8, 8.5, 0.5);
  addWall(6.75, 10.8, 8.5, 0.5);

  // Vỏ tường ngoài màu vàng kem (giữ nguyên tường đỏ bên trong chùa) + mái chùa Việt Nam 2 tầng
  const creamWallMat = new THREE.MeshStandardMaterial({ color: 0xefe2c8, roughness: 0.78 });
  const woodDoorMat = new THREE.MeshStandardMaterial({ color: 0x6b2218, roughness: 0.65 });
  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xc9bfb0, roughness: 0.8 });

  const addOuterCladding = (x: number, z: number, w: number, d: number) => {
    const outer = new THREE.Mesh(new THREE.BoxGeometry(w, 6.2, d), creamWallMat);
    outer.position.set(x, 3.1, z);
    outer.castShadow = true;
    outer.receiveShadow = true;
    scene.add(outer);
  };
  addOuterCladding(0, -11.12, 22.4, 0.18);
  addOuterCladding(-11.12, 0, 0.18, 22.4);
  addOuterCladding(11.12, 0, 0.18, 22.4);
  addOuterCladding(-6.75, 11.12, 8.6, 0.18);
  addOuterCladding(6.75, 11.12, 8.6, 0.18);

  const templeRoof = buildTempleRoof(22, 22, 6.2);
  scene.add(templeRoof);

  // Hiên trước mặt tiền: cột tròn đỏ đế đá, cửa gỗ chấm đinh vàng, bảng hiệu "Chùa Linh", bậc thềm & đôi nghê đá
  [-9.5, -6.2, -3.0, 3.0, 6.2, 9.5].forEach((px) => {
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.4, 0.34, 14), stoneMat);
    base.position.set(px, 0.17, 12.6);
    scene.add(base);
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.25, 5.8, 14), wallMat);
    col.position.set(px, 0.34 + 2.9, 12.6);
    col.castShadow = true;
    scene.add(col);
    obstacles.push({ x: px, z: 12.6, radius: 0.52 });
  });

  [-2.55, 2.55].forEach((dx) => {
    const doorPivot = new THREE.Group();
    doorPivot.position.set(dx, 0, 10.8);
    doorPivot.rotation.y = dx < 0 ? -Math.PI * 0.62 : Math.PI * 0.62;
    const leaf = new THREE.Mesh(new THREE.BoxGeometry(1.3, 3.8, 0.14), woodDoorMat);
    leaf.position.set(dx < 0 ? 0.65 : -0.65, 1.9, 0);
    doorPivot.add(leaf);
    for (let row = 0; row < 4; row++) {
      for (let col = 0; col < 3; col++) {
        const stud = new THREE.Mesh(new THREE.SphereGeometry(0.04, 8, 8), goldMat);
        stud.position.set((dx < 0 ? 0.25 : -0.25) + (dx < 0 ? col * 0.36 : -col * 0.36), 0.7 + row * 0.8, 0.08);
        doorPivot.add(stud);
      }
    }
    scene.add(doorPivot);
  });

  [-5.8, -8.8, 5.8, 8.8].forEach((wx) => {
    const frame = new THREE.Mesh(new THREE.BoxGeometry(1.5, 1.5, 0.16), woodDoorMat);
    frame.position.set(wx, 2.7, 11.24);
    scene.add(frame);
  });

  const signCanvas = document.createElement("canvas");
  signCanvas.width = 512;
  signCanvas.height = 160;
  const sCtx = signCanvas.getContext("2d")!;
  sCtx.fillStyle = "#4a1b12";
  sCtx.fillRect(0, 0, 512, 160);
  sCtx.strokeStyle = "#e8b04a";
  sCtx.lineWidth = 10;
  sCtx.strokeRect(10, 10, 492, 140);
  sCtx.fillStyle = "#f5d07d";
  sCtx.font = 'bold 68px "Times New Roman", Times, serif';
  sCtx.textAlign = "center";
  sCtx.textBaseline = "middle";
  sCtx.fillText("Chùa Linh", 256, 82);

  const signboard = new THREE.Mesh(
    new THREE.BoxGeometry(3.6, 1.1, 0.14),
    new THREE.MeshStandardMaterial({ map: new THREE.CanvasTexture(signCanvas) }),
  );
  signboard.position.set(0, 4.75, 11.35);
  scene.add(signboard);

  for (let s = 0; s < 3; s++) {
    const step = new THREE.Mesh(new THREE.BoxGeometry(6.2 + s * 0.6, 0.06, 0.6), stoneMat);
    step.position.set(0, 0.14 - s * 0.045, 11.3 + s * 0.58);
    scene.add(step);
  }
  [-3.8, 3.8].forEach((lx) => {
    const ped = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.42, 0.7), stoneMat);
    ped.position.set(lx, 0.21, 13.4);
    scene.add(ped);
    const body = new THREE.Mesh(new THREE.BoxGeometry(0.42, 0.52, 0.56), stoneMat);
    body.position.set(lx, 0.68, 13.4);
    scene.add(body);
    const head = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 12), stoneMat);
    head.position.set(lx, 1.0, 13.54);
    scene.add(head);
    obstacles.push({ x: lx, z: 13.4, radius: 0.58 });
  });

  // Va chạm tường bao (mở cổng trước x ∈ [-2.4, 2.4] tại z = 10.8)
  for (let wx = -10.5; wx <= -2.9; wx += 1.4) obstacles.push({ x: wx, z: 10.8, radius: 0.65 });
  for (let wx = 2.9; wx <= 10.5; wx += 1.4) obstacles.push({ x: wx, z: 10.8, radius: 0.65 });
  for (let wz = -10.2; wz <= 10.5; wz += 1.5) {
    obstacles.push({ x: -10.6, z: wz, radius: 0.6 });
    obstacles.push({ x: 10.6, z: wz, radius: 0.6 });
  }

  const ceiling = new THREE.Mesh(new THREE.PlaneGeometry(22, 22), woodMat);
  ceiling.rotation.x = Math.PI / 2;
  ceiling.position.y = 6.2;
  scene.add(ceiling);

  for (let z = -8; z <= 8; z += 4) {
    const beam = new THREE.Mesh(new THREE.BoxGeometry(21.6, 0.35, 0.35), woodMat);
    beam.position.set(0, 5.95, z);
    scene.add(beam);
  }

  const pillarPositions: Array<[number, number]> = [
    [-5.2, -5.5],
    [5.2, -5.5],
    [-5.2, 0.5],
    [5.2, 0.5],
    [-5.2, 6.5],
    [5.2, 6.5],
  ];
  for (const [px, pz] of pillarPositions) {
    const pillar = new THREE.Mesh(new THREE.CylinderGeometry(0.36, 0.4, 6.0, 16), wallMat);
    pillar.position.set(px, 3.0, pz);
    pillar.castShadow = true;
    scene.add(pillar);

    for (const ry of [0.35, 2.8, 5.4]) {
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.41, 0.06, 10, 24), goldMat);
      ring.rotation.x = Math.PI / 2;
      ring.position.set(px, ry, pz);
      scene.add(ring);
    }

    obstacles.push({ x: px, z: pz, radius: 0.65 });
  }

  [
    { x: -4.75, z: -5.5, rotY: Math.PI / 2 },
    { x: 4.75, z: -5.5, rotY: -Math.PI / 2 },
    { x: -4.75, z: 0.5, rotY: Math.PI / 2 },
    { x: 4.75, z: 0.5, rotY: -Math.PI / 2 },
  ].forEach((b) => {
    const banner = new THREE.Mesh(
      new THREE.BoxGeometry(0.42, 2.2, 0.04),
      new THREE.MeshStandardMaterial({ color: 0xc8372d, roughness: 0.55 }),
    );
    banner.position.set(b.x, 3.2, b.z);
    banner.rotation.y = b.rotY;
    scene.add(banner);

    const bannerBorder = new THREE.Mesh(new THREE.BoxGeometry(0.46, 2.24, 0.02), goldMat);
    bannerBorder.position.set(b.x, 3.2, b.z);
    bannerBorder.rotation.y = b.rotY;
    scene.add(bannerBorder);
  });

  const emberCount = 90;
  const emberGeo = new THREE.BufferGeometry();
  const emberPos = new Float32Array(emberCount * 3);
  for (let i = 0; i < emberCount; i++) {
    emberPos[i * 3] = (Math.random() - 0.5) * 18;
    emberPos[i * 3 + 1] = 0.4 + Math.random() * 5.0;
    emberPos[i * 3 + 2] = (Math.random() - 0.5) * 18;
  }
  emberGeo.setAttribute("position", new THREE.BufferAttribute(emberPos, 3));
  const emberPoints = new THREE.Points(
    emberGeo,
    new THREE.PointsMaterial({ color: 0xf5d07d, size: 0.075, transparent: true, opacity: 0.72 }),
  );
  scene.add(emberPoints);

  const glowTex = createGlowSpriteTexture();
  const lanterns: THREE.Group[] = [];
  const lanternCoords: Array<[number, number, number]> = [
    [-3.2, 4.7, -4.5],
    [3.2, 4.7, -4.5],
    [-3.6, 4.3, 1.5],
    [3.6, 4.3, 1.5],
    [-3.0, 4.9, 6.8],
    [3.0, 4.9, 6.8],
    [0, 5.1, -1.5],
  ];
  const lanternBodyMat = new THREE.MeshStandardMaterial({
    color: 0xc8372d,
    emissive: 0xff7722,
    emissiveIntensity: 0.95,
    roughness: 0.4,
  });

  for (const [lx, ly, lz] of lanternCoords) {
    const g = new THREE.Group();
    g.position.set(lx, ly, lz);

    const cord = new THREE.Mesh(new THREE.CylinderGeometry(0.02, 0.02, 6.2 - ly, 6), goldMat);
    cord.position.y = (6.2 - ly) / 2;
    g.add(cord);

    const body = new THREE.Mesh(new THREE.SphereGeometry(0.32, 16, 12), lanternBodyMat);
    body.scale.set(1, 1.25, 1);
    g.add(body);

    const capTop = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.2, 0.08, 12), goldMat);
    capTop.position.y = 0.38;
    g.add(capTop);
    const capBot = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.14, 0.08, 12), goldMat);
    capBot.position.y = -0.38;
    g.add(capBot);

    const glow = new THREE.Sprite(
      new THREE.SpriteMaterial({
        map: glowTex,
        color: 0xffb347,
        blending: THREE.AdditiveBlending,
        transparent: true,
        depthWrite: false,
      }),
    );
    glow.scale.set(2.2, 2.2, 1);
    g.add(glow);

    const pt = new THREE.PointLight(0xffa94d, 4.2, 12, 1.6);
    g.add(pt);

    scene.add(g);
    lanterns.push(g);
  }

  const altarGroup = new THREE.Group();
  altarGroup.position.set(0, 0, -7.8);

  const backdrop = new THREE.Mesh(new THREE.BoxGeometry(5.8, 4.6, 0.2), wallMat);
  backdrop.position.set(0, 2.5, -1.3);
  altarGroup.add(backdrop);

  [-2.2, 2.2].forEach((ax) => {
    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.18, 4.2, 12), goldMat);
    col.position.set(ax, 2.1, -0.8);
    altarGroup.add(col);
  });
  const altarRoof = new THREE.Mesh(new THREE.ConeGeometry(3.4, 1.1, 4), goldMat);
  altarRoof.rotation.y = Math.PI / 4;
  altarRoof.scale.set(1.3, 1, 0.5);
  altarRoof.position.set(0, 4.5, -0.8);
  altarGroup.add(altarRoof);

  const tier1 = new THREE.Mesh(new THREE.BoxGeometry(4.4, 1.0, 1.6), wallMat);
  tier1.position.set(0, 0.5, 0);
  tier1.castShadow = true;
  tier1.receiveShadow = true;
  altarGroup.add(tier1);

  const tier1Gold = new THREE.Mesh(new THREE.BoxGeometry(4.5, 0.1, 1.7), goldMat);
  tier1Gold.position.set(0, 1.02, 0);
  altarGroup.add(tier1Gold);

  const tier2 = new THREE.Mesh(new THREE.BoxGeometry(3.0, 0.55, 0.9), wallMat);
  tier2.position.set(0, 1.32, -0.35);
  altarGroup.add(tier2);

  const statueGroup = new THREE.Group();
  statueGroup.position.set(0, 1.6, -0.45);
  const lotusBase = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.65, 0.24, 16), goldMat);
  lotusBase.position.y = 0.12;
  statueGroup.add(lotusBase);
  const statueBody = new THREE.Mesh(new THREE.ConeGeometry(0.45, 0.95, 16), goldMat);
  statueBody.position.y = 0.65;
  statueGroup.add(statueBody);
  const statueHead = new THREE.Mesh(new THREE.SphereGeometry(0.24, 16, 16), goldMat);
  statueHead.position.y = 1.25;
  statueGroup.add(statueHead);
  const halo = new THREE.Mesh(
    new THREE.RingGeometry(0.45, 0.56, 24),
    new THREE.MeshBasicMaterial({ color: 0xffdf7a, side: THREE.DoubleSide }),
  );
  halo.position.set(0, 1.22, -0.15);
  statueGroup.add(halo);
  altarGroup.add(statueGroup);

  [-1.75, 1.75].forEach((fx) => {
    const vase = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.18, 0.38, 12), goldMat);
    vase.position.set(fx, 1.24, 0.2);
    altarGroup.add(vase);

    const flowerColors = [0x9b59b6, 0xf3ead6, 0x8e44ad];
    for (let i = 0; i < 5; i++) {
      const fl = new THREE.Mesh(
        new THREE.SphereGeometry(0.08, 8, 8),
        new THREE.MeshStandardMaterial({ color: flowerColors[i % flowerColors.length] }),
      );
      fl.position.set(
        fx + (Math.random() - 0.5) * 0.22,
        1.5 + Math.random() * 0.18,
        0.2 + (Math.random() - 0.5) * 0.2,
      );
      altarGroup.add(fl);
    }
  });

  [-0.95, 0.95].forEach((px) => {
    const plate = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.18, 0.08, 14), goldMat);
    plate.position.set(px, 1.12, 0.45);
    altarGroup.add(plate);
    const fruitColors = [0xe67e22, 0xc8372d, 0x2ecc71];
    fruitColors.forEach((col, idx) => {
      const fr = new THREE.Mesh(
        new THREE.SphereGeometry(0.085, 10, 10),
        new THREE.MeshStandardMaterial({ color: col }),
      );
      fr.position.set(px + (idx - 1) * 0.09, 1.21, 0.45);
      altarGroup.add(fr);
    });
  });

  const candleLights: THREE.PointLight[] = [];
  [-1.3, 1.3].forEach((cx) => {
    const candle = new THREE.Mesh(
      new THREE.CylinderGeometry(0.05, 0.05, 0.34, 10),
      new THREE.MeshStandardMaterial({ color: 0xc8372d }),
    );
    candle.position.set(cx, 1.24, 0.5);
    altarGroup.add(candle);

    const flame = new THREE.Mesh(
      new THREE.SphereGeometry(0.04, 8, 8),
      new THREE.MeshBasicMaterial({ color: 0xffd266 }),
    );
    flame.position.set(cx, 1.44, 0.5);
    altarGroup.add(flame);

    const light = new THREE.PointLight(0xffb84d, 3.2, 8);
    light.position.set(cx, 1.65, 0.6);
    altarGroup.add(light);
    candleLights.push(light);
  });

  scene.add(altarGroup);
  obstacles.push({ x: 0, z: -7.8, radius: 2.3 });

  return {
    scene,
    camera,
    renderer,
    obstacles,
    bounds,
    update(elapsed: number, playerPos: THREE.Vector3, reducedMotion: boolean) {
      const outsideFactor = THREE.MathUtils.clamp((playerPos.z - 10.2) / 2.8, 0, 1);
      (scene.background as THREE.Color).copy(interiorBg).lerp(exteriorBg, outsideFactor);
      fog.color.copy(interiorFog).lerp(exteriorFog, outsideFactor);
      fog.density = THREE.MathUtils.lerp(0.024, 0.004, outsideFactor);

      if (!reducedMotion) {
        lanterns.forEach((l, i) => {
          l.rotation.z = Math.sin(elapsed * 1.3 + i * 0.7) * 0.04;
        });
        candleLights.forEach((cl, i) => {
          cl.intensity =
            3.0 + Math.sin(elapsed * 9.5 + i * 2.1) * 0.45 + Math.cos(elapsed * 14) * 0.2;
        });
        const posAttr = emberPoints.geometry.getAttribute("position") as THREE.BufferAttribute;
        for (let i = 0; i < emberCount; i++) {
          let y = posAttr.getY(i) + 0.008;
          if (y > 5.6) y = 0.4;
          posAttr.setY(i, y);
        }
        posAttr.needsUpdate = true;
      }
    },
    resize() {
      camera.aspect = window.innerWidth / window.innerHeight;
      camera.updateProjectionMatrix();
      renderer.setSize(window.innerWidth, window.innerHeight);
    },
    dispose() {
      renderer.dispose();
      renderer.domElement.remove();
    },
  };
}
