// Turns a raster drawing into a DXF-shaped drawing: shapes, then the label in each shape, then only the labels that pass the gate.
// Shapes with no accepted label stay unlinked, so a person decides them in the review step.
//
// Owner's order 06-12 13:23 (the Asala plan read 25 numbers of 390): the gate knew nothing of the project, so it asked every label for three characters
// and 70% confidence — villa «7» and villa «42» could never pass. Now the project's own unit codes are the first test: a read that IS one of them is
// accepted at a lower confidence (a wrong read is very unlikely to land on another real code by chance AND be the only shape saying so), and a code read
// on two shapes is kept on one only — the shape nearest the usual villa size (a legend box «111» beside villa 111 is far larger) — never on both.
import type { DxfDrawing } from "@/lib/dxf/dxfReader";
import { readLabels, type Recognizer } from "./ocrReader";
import { acceptLabel, buildRasterDrawing, type GrayImage, type RasterDetail, type RasterShape } from "./rasterCore";
import { detectPlanShapes } from "./shapeDetector";

export type RasterAnalysis = { drawing: DxfDrawing; shapeCount: number; labelCount: number };
export type RasterAnalysisOptions = { detail?: RasterDetail; knownCodes?: readonly string[] };

/** A read that is one of the project's own codes needs only this much confidence (0 to 100). */
export const KNOWN_CODE_MIN_CONFIDENCE = 40;

export async function analyseRaster(image: GrayImage, recognize: Recognizer, onProgress?: (done: number, total: number) => void, options: RasterAnalysisOptions = {}): Promise<RasterAnalysis> {
  const shapes = detectPlanShapes(image);
  const reads = await readLabels(image, shapes, recognize, onProgress, options.detail);
  const labels = acceptReads(shapes, reads, options.knownCodes);
  return { drawing: buildRasterDrawing(shapes, labels, image.height), shapeCount: shapes.length, labelCount: labels.length };
}

export function acceptReads(shapes: RasterShape[], reads: Array<{ polygonId: string; text: string; confidence: number }>, knownCodes?: readonly string[]): Array<{ polygonId: string; text: string }> {
  const known = new Map<string, string>();
  for (const code of knownCodes ?? []) known.set(code.trim().toUpperCase(), code.trim());
  const accepted = reads.flatMap(read => {
    const own = known.get(read.text.trim().toUpperCase());
    if (own !== undefined && read.confidence >= KNOWN_CODE_MIN_CONFIDENCE) return [{ polygonId: read.polygonId, text: own, confidence: read.confidence }];
    const text = acceptLabel(read.text, read.confidence);
    return text ? [{ polygonId: read.polygonId, text, confidence: read.confidence }] : [];
  });
  // one code, one shape: the shape whose size is nearest the usual one keeps it
  const areas = shapes.map(shape => shape.width * shape.height).sort((a, b) => a - b);
  const usual = areas.length ? areas[areas.length >> 1] : 1;
  const areaOf = new Map(shapes.map(shape => [shape.id, shape.width * shape.height]));
  const distance = (id: string) => Math.abs(Math.log((areaOf.get(id) ?? usual) / usual));
  const best = new Map<string, (typeof accepted)[number]>();
  for (const read of accepted) {
    const key = read.text.toUpperCase();
    const current = best.get(key);
    if (!current || distance(read.polygonId) < distance(current.polygonId) - 0.05 || (Math.abs(distance(read.polygonId) - distance(current.polygonId)) <= 0.05 && read.confidence > current.confidence)) best.set(key, read);
  }
  const kept = new Set(Array.from(best.values(), read => read.polygonId));
  return accepted.filter(read => kept.has(read.polygonId)).map(({ polygonId, text }) => ({ polygonId, text }));
}
