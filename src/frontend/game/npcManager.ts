import * as THREE from "three";
import { ChibiCharacter } from "./chibiCharacter";
import type { CircleObstacle, OutfitId } from "./types";

interface NpcEntry {
  character: ChibiCharacter;
  phaseOffset: number;
  baseX: number;
  baseZ: number;
  patrolRadius: number;
}

export interface NpcManager {
  update(elapsed: number, reducedMotion: boolean): void;
}

export function createNpcManager(scene: THREE.Scene, obstacles: CircleObstacle[]): NpcManager {
  const npcs: NpcEntry[] = [];

  const spawnNpc = (
    name: string,
    role: string,
    outfit: OutfitId,
    x: number,
    z: number,
    lookX: number,
    lookZ: number,
    phaseOffset: number,
    patrolRadius = 0,
  ) => {
    const npc = new ChibiCharacter(name, outfit, role);
    npc.group.position.set(x, 0, z);
    npc.faceTowards(lookX, lookZ);
    scene.add(npc.group);
    if (patrolRadius === 0) {
      obstacles.push({ x, z, radius: 0.55 });
    }
    npcs.push({ character: npc, phaseOffset, baseX: x, baseZ: z, patrolRadius });
  };

  // 5 Thầy / Cô đứng tại 5 gian hoạt động trong Chùa Linh
  spawnNpc("Thầy Minh Tâm", "Thầy Xăm", "ao-vang-dau-troc", -1.8, -6.9, 0, -5.0, 0.2);
  spawnNpc("Thầy Thiên Cơ", "Thầy Cân Xương", "ao-lam", -8.6, -2.2, -5.8, -2.2, 1.1);
  spawnNpc("Cô Nguyệt Cát", "Cô Tarot", "ao-dai-do", 8.6, -2.2, 5.8, -2.2, 2.0);
  spawnNpc("Thầy Tinh Tú", "Chiêm Tinh Gia", "ao-lam", -8.6, 4.2, -5.8, 4.2, 2.9);
  spawnNpc("Thầy Vân Đằng", "Thầy Tử Vi", "ao-vang-dau-troc", 8.6, 4.2, 5.8, 4.2, 3.6);

  // Khách hành hương quanh các gian
  spawnNpc("Lan Anh", "Khách hành hương", "ao-dai-do", -1.9, -4.5, 0, -7.2, 0.7);
  spawnNpc("Quốc Bảo", "Khách hành hương", "ao-ba-ba-xanh", -4.8, -0.7, -7.4, -2.2, 1.6);
  spawnNpc("Thảo Vy", "Khách hành hương", "ao-dai-do", 4.9, -3.5, 7.4, -2.2, 2.5);
  spawnNpc("Minh Khôi", "Khách hành hương", "ao-ba-ba-xanh", -4.8, 5.4, -7.4, 4.2, 3.4);

  // 4 Sinh viên Đại học FPT đi dạo ngoài sân trường
  spawnNpc("Hoàng Nam", "Sinh viên FPT", "ao-lam", 22.0, 23.0, 25.0, 25.0, 0.5, 1.5);
  spawnNpc("Ngọc Hân", "Sinh viên FPT", "ao-dai-do", 27.5, 24.5, 25.0, 22.0, 1.8, 1.4);
  spawnNpc("Tuấn Kiệt", "Sinh viên FPT", "ao-lam", 23.5, 27.5, 26.0, 25.0, 2.7, 1.3);
  spawnNpc("Bảo Trâm", "Sinh viên FPT", "ao-ba-ba-xanh", 30.0, 23.0, 26.0, 25.0, 3.6, 1.2);

  return {
    update(elapsed: number, reducedMotion: boolean) {
      if (reducedMotion) return;
      for (const item of npcs) {
        if (item.patrolRadius > 0) {
          const angle = elapsed * 0.45 + item.phaseOffset;
          const nx = item.baseX + Math.cos(angle) * item.patrolRadius;
          const nz = item.baseZ + Math.sin(angle) * item.patrolRadius;
          item.character.faceTowards(nx, nz);
          item.character.group.position.set(nx, Math.abs(Math.sin(elapsed * 5)) * 0.04, nz);
        } else {
          item.character.group.position.y = Math.sin(elapsed * 2.1 + item.phaseOffset) * 0.025;
        }
      }
    },
  };
}
