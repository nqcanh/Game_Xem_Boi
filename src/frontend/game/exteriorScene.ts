import * as THREE from "three";
import { buildGateRoof } from "./roofBuilder";
import { createFloatingSignSprite } from "./templeScene";
import type { CircleObstacle } from "./types";

function createBrickPlazaTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 256;
  const ctx = c.getContext("2d")!;

  ctx.fillStyle = "#c48668";
  ctx.fillRect(0, 0, 256, 256);

  const step = 64;
  for (let y = 0; y < 256; y += step) {
    for (let x = 0; x < 256; x += step) {
      ctx.fillStyle = ((x + y) / step) % 2 === 0 ? "#cb8e70" : "#ba7a5d";
      ctx.fillRect(x + 2, y + 2, step - 4, step - 4);
    }
  }
  ctx.strokeStyle = "#8e5a42";
  ctx.lineWidth = 3;
  for (let i = 0; i <= 256; i += step) {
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
  tex.repeat.set(8, 4);
  return tex;
}

function createFptCourtyardTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 512;
  c.height = 512;
  const ctx = c.getContext("2d")!;

  ctx.fillStyle = "#c8cdd4";
  ctx.fillRect(0, 0, 512, 512);

  ctx.fillStyle = "#e06b3c";
  ctx.beginPath();
  ctx.moveTo(60, 512);
  ctx.bezierCurveTo(140, 340, 260, 320, 220, 140);
  ctx.lineTo(310, 140);
  ctx.bezierCurveTo(350, 320, 230, 340, 160, 512);
  ctx.closePath();
  ctx.fill();

  ctx.fillStyle = "#4e77a8";
  ctx.beginPath();
  ctx.arc(340, 220, 52, 0, Math.PI * 2);
  ctx.fill();

  return new THREE.CanvasTexture(c);
}

function createSoccerFieldTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 256;
  c.height = 160;
  const ctx = c.getContext("2d")!;
  for (let i = 0; i < 8; i++) {
    ctx.fillStyle = i % 2 === 0 ? "#3f8f3d" : "#4da34b";
    ctx.fillRect(i * 32, 0, 32, 160);
  }
  ctx.strokeStyle = "#ffffff";
  ctx.lineWidth = 3;
  ctx.strokeRect(8, 8, 240, 144);
  ctx.beginPath();
  ctx.moveTo(128, 8);
  ctx.lineTo(128, 152);
  ctx.stroke();
  ctx.beginPath();
  ctx.arc(128, 80, 24, 0, Math.PI * 2);
  ctx.stroke();
  return new THREE.CanvasTexture(c);
}

function createFptSignTexture(): THREE.CanvasTexture {
  const c = document.createElement("canvas");
  c.width = 768;
  c.height = 192;
  const ctx = c.getContext("2d")!;

  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, 768, 192);

  ctx.fillStyle = "#f37021";
  ctx.fillRect(0, 0, 256, 22);
  ctx.fillStyle = "#005aab";
  ctx.fillRect(256, 0, 256, 22);
  ctx.fillStyle = "#0db14b";
  ctx.fillRect(512, 0, 256, 22);

  ctx.fillStyle = "#f37021";
  ctx.font = 'bold 68px "Times New Roman", Times, serif';
  ctx.textAlign = "center";
  ctx.textBaseline = "middle";
  ctx.fillText("FPT University", 384, 108);

  return new THREE.CanvasTexture(c);
}

export function createExteriorScene(scene: THREE.Scene, obstacles: CircleObstacle[]): void {
  // Mặt đất cỏ xanh dịu bên ngoài (z >= 11)
  const grassGround = new THREE.Mesh(
    new THREE.PlaneGeometry(66, 34),
    new THREE.MeshStandardMaterial({ color: 0x628c4b, roughness: 0.9 }),
  );
  grassGround.rotation.x = -Math.PI / 2;
  grassGround.position.set(12, -0.02, 26);
  grassGround.receiveShadow = true;
  scene.add(grassGround);

  // Sân chùa lát gạch ô vuông (z: 11 .. 21.8)
  const brickPlaza = new THREE.Mesh(
    new THREE.PlaneGeometry(24, 11.2),
    new THREE.MeshStandardMaterial({ map: createBrickPlazaTexture(), roughness: 0.82 }),
  );
  brickPlaza.rotation.x = -Math.PI / 2;
  brickPlaza.position.set(0, 0.0, 16.5);
  brickPlaza.receiveShadow = true;
  scene.add(brickPlaza);

  const stoneMat = new THREE.MeshStandardMaterial({ color: 0xc9bfb0, roughness: 0.78 });
  const walkway = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 11.2), stoneMat);
  walkway.rotation.x = -Math.PI / 2;
  walkway.position.set(0, 0.012, 16.8);
  walkway.receiveShadow = true;
  scene.add(walkway);

  // Lư hương đá lớn giữa sân (0, 0, 17.5)
  const incenseGroup = new THREE.Group();
  incenseGroup.position.set(0, 0, 17.5);
  const incBase = new THREE.Mesh(new THREE.CylinderGeometry(0.85, 1.0, 0.4, 16), stoneMat);
  incBase.position.y = 0.2;
  incenseGroup.add(incBase);
  const incStem = new THREE.Mesh(new THREE.CylinderGeometry(0.42, 0.55, 0.55, 14), stoneMat);
  incStem.position.y = 0.65;
  incenseGroup.add(incStem);
  const incBowl = new THREE.Mesh(new THREE.CylinderGeometry(0.75, 0.52, 0.62, 16), stoneMat);
  incBowl.position.y = 1.22;
  incBowl.castShadow = true;
  incenseGroup.add(incBowl);
  const incRim = new THREE.Mesh(
    new THREE.TorusGeometry(0.74, 0.06, 8, 20),
    new THREE.MeshStandardMaterial({ color: 0xe6ac45, roughness: 0.35, metalness: 0.5 }),
  );
  incRim.rotation.x = Math.PI / 2;
  incRim.position.y = 1.52;
  incenseGroup.add(incRim);
  scene.add(incenseGroup);
  obstacles.push({ x: 0, z: 17.5, radius: 1.0 });

  // Tường rào thấp quanh sân chùa (nối vào Cổng Tam Quan tại z = 21.8)
  const fenceCreamMat = new THREE.MeshStandardMaterial({ color: 0xefe2c8, roughness: 0.78 });
  const fenceCapMat = new THREE.MeshStandardMaterial({ color: 0x9c3b24, roughness: 0.65 });
  const addFence = (x: number, z: number, w: number, d: number) => {
    const f = new THREE.Mesh(new THREE.BoxGeometry(w, 1.15, d), fenceCreamMat);
    f.position.set(x, 0.575, z);
    f.castShadow = true;
    scene.add(f);
    const cap = new THREE.Mesh(new THREE.BoxGeometry(w + 0.12, 0.18, d + 0.12), fenceCapMat);
    cap.position.set(x, 1.22, z);
    scene.add(cap);
  };
  addFence(-12.0, 16.4, 0.45, 11.2);
  addFence(12.0, 16.4, 0.45, 11.2);
  addFence(-8.8, 21.8, 6.4, 0.45);
  addFence(8.8, 21.8, 6.4, 0.45);
  for (let fx = -11.8; fx <= -5.8; fx += 1.4) obstacles.push({ x: fx, z: 21.8, radius: 0.55 });
  for (let fx = 5.8; fx <= 11.8; fx += 1.4) obstacles.push({ x: fx, z: 21.8, radius: 0.55 });
  for (let fz = 11.5; fz <= 21.5; fz += 1.5) {
    obstacles.push({ x: -12.0, z: fz, radius: 0.55 });
    obstacles.push({ x: 12.0, z: fz, radius: 0.55 });
  }

  // Cổng Tam Quan mái cong Việt Nam ở z = 21.8
  const redMat = new THREE.MeshStandardMaterial({ color: 0x9c241b, roughness: 0.65 });
  [-5.2, -2.5, 2.5, 5.2].forEach((gx) => {
    const colBase = new THREE.Mesh(new THREE.CylinderGeometry(0.32, 0.36, 0.3, 12), stoneMat);
    colBase.position.set(gx, 0.15, 21.8);
    scene.add(colBase);

    const col = new THREE.Mesh(new THREE.CylinderGeometry(0.24, 0.27, 4.3, 14), redMat);
    col.position.set(gx, 2.3, 21.8);
    col.castShadow = true;
    scene.add(col);
    obstacles.push({ x: gx, z: 21.8, radius: 0.52 });
  });

  const gateRoof = buildGateRoof(11.4, 2.5, 4.4);
  gateRoof.position.z = 21.8;
  scene.add(gateRoof);

  // Đường phố nối Cổng Tam Quan sang Đại học FPT
  const road = new THREE.Mesh(
    new THREE.PlaneGeometry(38, 4.8),
    new THREE.MeshStandardMaterial({ color: 0x7a7d85, roughness: 0.85 }),
  );
  road.rotation.x = -Math.PI / 2;
  road.position.set(12, 0.01, 25.2);
  road.receiveShadow = true;
  scene.add(road);

  // =========================================================================
  // TRƯỜNG ĐẠI HỌC FPT — Kiến trúc giật cấp phủ cây xanh
  // =========================================================================
  const fptPlaza = new THREE.Mesh(
    new THREE.PlaneGeometry(16, 13),
    new THREE.MeshStandardMaterial({ map: createFptCourtyardTexture(), roughness: 0.78 }),
  );
  fptPlaza.rotation.x = -Math.PI / 2;
  fptPlaza.position.set(26.5, 0.015, 24.5);
  fptPlaza.receiveShadow = true;
  scene.add(fptPlaza);

  const soccerField = new THREE.Mesh(
    new THREE.PlaneGeometry(8.5, 5.2),
    new THREE.MeshStandardMaterial({ map: createSoccerFieldTexture(), roughness: 0.85 }),
  );
  soccerField.rotation.x = -Math.PI / 2;
  soccerField.position.set(23.5, 0.018, 14.5);
  scene.add(soccerField);

  const fptGroup = new THREE.Group();
  const whiteWallMat = new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.55 });
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x3b82b6, roughness: 0.2, metalness: 0.4 });
  const terracottaRoofMat = new THREE.MeshStandardMaterial({ color: 0xa84b2a, roughness: 0.65 });
  const planterMat = new THREE.MeshStandardMaterial({ color: 0xb86845, roughness: 0.7 });
  const greenRoofMat = new THREE.MeshStandardMaterial({ color: 0x4f8f45, roughness: 0.8 });

  const bushPositions: Array<[number, number, number]> = [];

  const addTerraceBlock = (x: number, z: number, w: number, h: number, d: number, isGreenRoof = false) => {
    const block = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), whiteWallMat);
    block.position.set(x, h / 2, z);
    block.castShadow = true;
    block.receiveShadow = true;
    fptGroup.add(block);

    const win = new THREE.Mesh(new THREE.BoxGeometry(w * 0.92, Math.max(0.6, h * 0.45), d + 0.08), glassMat);
    win.position.set(x, h * 0.55, z);
    fptGroup.add(win);

    const roofCap = new THREE.Mesh(
      new THREE.BoxGeometry(w + 0.16, 0.22, d + 0.16),
      isGreenRoof ? greenRoofMat : terracottaRoofMat,
    );
    roofCap.position.set(x, h + 0.11, z);
    fptGroup.add(roofCap);

    const planter = new THREE.Mesh(new THREE.BoxGeometry(w + 0.22, 0.28, 0.3), planterMat);
    planter.position.set(x, h - 0.15, z - d / 2 - 0.12);
    fptGroup.add(planter);

    for (let bx = x - w / 2 + 0.6; bx <= x + w / 2 - 0.6; bx += 1.1) {
      bushPositions.push([bx, h + 0.12, z - d / 2 - 0.12]);
    }
  };

  addTerraceBlock(26.5, 32.5, 18.0, 2.4, 3.8, true);
  addTerraceBlock(26.5, 33.0, 14.5, 4.8, 3.4, false);
  addTerraceBlock(27.5, 33.4, 10.5, 7.2, 3.0, true);
  addTerraceBlock(29.0, 33.6, 6.5, 9.6, 2.6, false);

  addTerraceBlock(17.8, 25.0, 3.6, 2.4, 11.0, false);
  addTerraceBlock(17.4, 26.8, 3.2, 4.8, 8.0, true);
  addTerraceBlock(17.2, 28.8, 2.8, 7.2, 4.8, false);

  addTerraceBlock(35.2, 25.0, 3.6, 2.4, 11.5, true);
  addTerraceBlock(35.5, 27.0, 3.2, 5.0, 8.5, false);
  addTerraceBlock(35.7, 29.0, 2.8, 7.8, 5.5, true);
  addTerraceBlock(35.8, 30.8, 2.6, 10.4, 3.5, false);

  if (bushPositions.length > 0) {
    const bushInst = new THREE.InstancedMesh(
      new THREE.SphereGeometry(0.32, 8, 8),
      new THREE.MeshStandardMaterial({ color: 0x3b8c47, roughness: 0.8 }),
      bushPositions.length,
    );
    const bDummy = new THREE.Object3D();
    bushPositions.forEach(([bx, by, bz], i) => {
      bDummy.position.set(bx, by, bz);
      bDummy.scale.set(1.1, 0.75, 0.9);
      bDummy.updateMatrix();
      bushInst.setMatrixAt(i, bDummy.matrix);
    });
    fptGroup.add(bushInst);
  }

  const fptSign = new THREE.Mesh(
    new THREE.PlaneGeometry(6.2, 1.5),
    new THREE.MeshBasicMaterial({ map: createFptSignTexture() }),
  );
  fptSign.position.set(29.0, 8.6, 32.25);
  fptSign.rotation.y = Math.PI;
  fptGroup.add(fptSign);

  scene.add(fptGroup);

  for (let bx = 18.0; bx <= 35.0; bx += 2.2) {
    obstacles.push({ x: bx, z: 31.2, radius: 1.3 });
  }
  for (let bz = 19.8; bz <= 31.0; bz += 2.0) {
    obstacles.push({ x: 17.8, z: bz, radius: 1.5 });
    obstacles.push({ x: 35.2, z: bz, radius: 1.5 });
  }

  const benchMat = new THREE.MeshStandardMaterial({ color: 0xc8ccd1, roughness: 0.7 });
  [
    [21.0, 20.5],
    [26.5, 20.5],
    [31.5, 20.5],
  ].forEach(([bx, bz]) => {
    const bench = new THREE.Mesh(new THREE.BoxGeometry(1.8, 0.55, 0.65), benchMat);
    bench.position.set(bx, 0.28, bz);
    bench.castShadow = true;
    scene.add(bench);
    obstacles.push({ x: bx, z: bz, radius: 0.85 });
  });

  // Cây xanh tán tròn mềm (InstancedMesh)
  const treeCoords: Array<[number, number]> = [
    [-9.5, 15.5], [-9.5, 19.8],
    [9.5, 15.5],  [9.5, 19.8],
    [14.5, 31.0], [37.2, 20.5],
    [37.2, 29.5], [15.0, 15.0],
  ];
  const trunkMat = new THREE.MeshStandardMaterial({ color: 0x6e472b, roughness: 0.85 });
  const leafMat = new THREE.MeshStandardMaterial({ color: 0x3b8c47, roughness: 0.75 });
  const trunkInst = new THREE.InstancedMesh(new THREE.CylinderGeometry(0.24, 0.34, 2.4, 8), trunkMat, treeCoords.length);
  const canopyInst = new THREE.InstancedMesh(new THREE.SphereGeometry(1.45, 12, 10), leafMat, treeCoords.length * 3);
  const dummy = new THREE.Object3D();

  treeCoords.forEach(([tx, tz], i) => {
    dummy.position.set(tx, 1.2, tz);
    dummy.scale.set(1, 1, 1);
    dummy.updateMatrix();
    trunkInst.setMatrixAt(i, dummy.matrix);

    const offsets: Array<[number, number, number, number]> = [
      [0, 3.2, 0, 1.05],
      [-0.65, 2.75, 0.4, 0.78],
      [0.65, 2.8, -0.35, 0.8],
    ];
    offsets.forEach(([ox, oy, oz, sc], j) => {
      dummy.position.set(tx + ox, oy, tz + oz);
      dummy.scale.set(sc, sc * 0.82, sc);
      dummy.updateMatrix();
      canopyInst.setMatrixAt(i * 3 + j, dummy.matrix);
    });

    obstacles.push({ x: tx, z: tz, radius: 0.75 });
  });
  scene.add(trunkInst);
  scene.add(canopyInst);

  const chuaSign = createFloatingSignSprite("Chùa Linh", "Mái chồng diêm 2 tầng");
  chuaSign.position.set(0, 12.0, 0);
  scene.add(chuaSign);

  const gateSign = createFloatingSignSprite("Cổng Tam Quan", "Sân chùa & Lư hương");
  gateSign.position.set(0, 8.2, 21.8);
  scene.add(gateSign);

  const fptWorldSign = createFloatingSignSprite("Đại học FPT", "FPT University");
  fptWorldSign.position.set(25.5, 12.0, 25.0);
  scene.add(fptWorldSign);
}
