// Q-76: a synthetic project of 1,230 villas in 58 blocks (12 of 22, 46 of 21) and seven models, as the site map reads it. Synthetic data only.
export function syntheticSite() {
  const polygons: Array<{ id: string; points: Array<{ x: number; y: number }> }> = []; const links: Array<{ polygonId: string; unitId: string }> = [];
  const units: Array<{ id: string; code: string; blockCode: string | null; modelCode: string | null }> = []; const progress: Array<{ unitNumber: number; overallPercent: number | null }> = [];
  const models = ["A", "B", "C", "D", "2-PLEX", "C+", "E"];
  let number = 1000;
  for (let block = 1; block <= 58; block += 1) {
    const count = block <= 12 ? 22 : 21; // 12 × 22 + 46 × 21 = 1,230
    const bx = ((block - 1) % 8) * 140, by = Math.floor((block - 1) / 8) * 60;
    for (let i = 0; i < count; i += 1) {
      number += 1;
      const x = bx + (i % 11) * 12, y = by + Math.floor(i / 11) * 16; // two rows of villas 10 × 14
      const id = `p-${number}`;
      polygons.push({ id, points: [{ x, y }, { x: x + 10, y }, { x: x + 10, y: y + 14 }, { x, y: y + 14 }] });
      links.push({ polygonId: id, unitId: `u-${number}` });
      units.push({ id: `u-${number}`, code: String(number), blockCode: String(block), modelCode: models[number % models.length] });
      progress.push({ unitNumber: number, overallPercent: number % 17 === 0 ? null : (number * 7) % 101 });
    }
  }
  return { polygons, links, units, progress };
}
