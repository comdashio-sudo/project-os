import type { Pt } from "@/lib/drawingShape";

// Q-83 (3): a made-up plan in the shape of the owner's (1,230 villas in 58 blocks), drawn oblique: 6 blocks a row, each block two rows of 11 villas (10 × 14)
// turned by its own angle (8° to 38°), the villas sharing their walls — the plan the screenshots use. Picture coordinates (y downward).
export function obliquePlan(): Array<{ id: string; block: string; number: number; points: Pt[] }> {
  const villas: Array<{ id: string; block: string; number: number; points: Pt[] }> = [];
  let number = 0;
  for (let b = 0; b < 58; b += 1) {
    const angle = ((8 + (b % 7) * 5) * Math.PI) / 180; const cos = Math.cos(angle); const sin = Math.sin(angle);
    const ox = (b % 6) * 200; const oy = Math.floor(b / 6) * 110;
    const count = b < 12 ? 22 : 21; // 12 × 22 + 46 × 21 = 1,230
    for (let i = 0; i < count; i += 1) {
      const col = i % 11; const row = Math.floor(i / 11);
      const local = [[col * 10, row * 14], [(col + 1) * 10, row * 14], [(col + 1) * 10, (row + 1) * 14], [col * 10, (row + 1) * 14]];
      number += 1;
      villas.push({ id: `v${number}`, block: `BLK ${String(b + 1).padStart(2, "0")}`, number, points: local.map(([x, y]) => ({ x: ox + x! * cos - y! * sin, y: oy + x! * sin + y! * cos })) });
    }
  }
  return villas;
}
