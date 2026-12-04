// WO20 check (04-12): writes a SYNTHETIC unit-completion matrix with the structure of the owner's monthly report (491 villas, 136 activities in 8 CSI divisions
// with their weights, 17 zones) for trying the import through the platform itself (reference lists → activities and units → the Tracker box). Structure only:
// no name, code or value from a real project. Usage: node --import tsx scripts/wo20-matrix-sample.mts <out.xlsx>
import { writeFileSync } from "node:fs";
import { buildMatrixWorkbook } from "../server/domain/smartImport/matrixFixture";

const out = process.argv[2];
if (!out) { console.error("usage: node --import tsx scripts/wo20-matrix-sample.mts <out.xlsx>"); process.exit(2); }
const { bytes, truth } = await buildMatrixWorkbook({ zoneCount: 17 });
writeFileSync(out, bytes);
console.log(JSON.stringify({ file: out, units: truth.units, activities: truth.activities, zones: truth.zones.length, blocks: truth.blocks.length, models: truth.models.length, completeCells: truth.completeCells }));
