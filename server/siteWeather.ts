// Q-89: the daily report's weather, temperature and wind filled from the site's coordinates (MET Norway, free, no key; server/domain/siteWeather.ts reads it).
//   getSiteWeather   — read (whoever fills or reads the daily report): the project's coordinates → one request (cached 30 minutes) → the report's own words.
//                      Never throws for the provider: no coordinates, a day outside the forecast, a refused or slow request each come back as a named status.
//   setSiteLocation  — write (project.manage): the coordinates on the project (or none), audited in the same transaction.
// Only the coordinates (4 decimals) leave the platform; no name, no project, no person. Nothing is stored from the answer: the person saves the report.
import { randomUUID } from "node:crypto";
import { and, eq } from "drizzle-orm";
import { TRPCError } from "@trpc/server";
import { auditLogs, projects } from "../drizzle/schema";
import { MET_NO_ATTRIBUTION, metNoUrl, readMetNo, validCoordinates, type SiteWeather } from "./domain/siteWeather";
import { projectGate } from "./projectProfile";

type Scope = { userId: number; tenantId: string; projectId: string };
const READ = ["project.read", "project.field.manage", "project.manage"] as const;
const WRITE = ["project.manage"] as const;
const SITE_UTC_OFFSET_HOURS = 3; // the working day is read at the site's clock (Saudi Arabia, no daylight saving)
const FORECAST_DAYS = 8; // Locationforecast covers about nine days ahead; a past day is not in it
const USER_AGENT = "Dashio-site-report/1.0 (+https://github.com/comdashio-sudo/project-os)";
const CACHE_MS = 30 * 60_000;
const cache = new Map<string, { at: number; answer: unknown }>();

export type SiteWeatherStatus = "OK" | "NO_LOCATION" | "OUT_OF_RANGE" | "UNAVAILABLE" | "NO_DATA";
export type SiteWeatherResult = { status: SiteWeatherStatus; source: string; latitude: number | null; longitude: number | null } & Partial<SiteWeather>;

const siteToday = (now = Date.now()) => new Date(now + SITE_UTC_OFFSET_HOURS * 3_600_000).toISOString().slice(0, 10);
const daysBetween = (from: string, to: string) => Math.round((Date.parse(`${to}T00:00:00Z`) - Date.parse(`${from}T00:00:00Z`)) / 86_400_000);

async function location(db: Awaited<ReturnType<typeof projectGate>>, input: Scope) {
  const [row] = await db.select({ latitude: projects.siteLatitude, longitude: projects.siteLongitude }).from(projects).where(and(eq(projects.tenantId, input.tenantId), eq(projects.id, input.projectId))).limit(1);
  const latitude = row?.latitude === null || row?.latitude === undefined ? null : Number(row.latitude);
  const longitude = row?.longitude === null || row?.longitude === undefined ? null : Number(row.longitude);
  return latitude === null || longitude === null ? { latitude: null, longitude: null } : { latitude, longitude };
}

async function fetchForecast(url: string): Promise<unknown | null> {
  const hit = cache.get(url);
  if (hit && Date.now() - hit.at < CACHE_MS) return hit.answer;
  try {
    const response = await fetch(url, { headers: { "User-Agent": USER_AGENT, Accept: "application/json" }, signal: AbortSignal.timeout(6_000) });
    if (!response.ok) return null;
    const answer = await response.json();
    cache.set(url, { at: Date.now(), answer });
    if (cache.size > 500) cache.delete(cache.keys().next().value as string);
    return answer;
  } catch {
    return null;
  }
}

export async function getSiteWeather(input: Scope & { date: string }): Promise<SiteWeatherResult> {
  const db = await projectGate(input, READ);
  const { latitude, longitude } = await location(db, input);
  const base = { source: MET_NO_ATTRIBUTION, latitude, longitude };
  if (latitude === null || longitude === null) return { status: "NO_LOCATION", ...base };
  const ahead = daysBetween(siteToday(), input.date);
  if (!(ahead >= 0 && ahead <= FORECAST_DAYS)) return { status: "OUT_OF_RANGE", ...base };
  const answer = await fetchForecast(metNoUrl(latitude, longitude));
  if (answer === null) return { status: "UNAVAILABLE", ...base };
  const weather = readMetNo(answer, input.date, SITE_UTC_OFFSET_HOURS);
  return weather ? { status: "OK", ...base, ...weather } : { status: "NO_DATA", ...base };
}

export async function setSiteLocation(input: Scope & { latitude: number | null; longitude: number | null }) {
  const db = await projectGate(input, WRITE);
  const clear = input.latitude === null && input.longitude === null;
  if (!clear && (input.latitude === null || input.longitude === null || !validCoordinates(input.latitude, input.longitude))) throw new TRPCError({ code: "BAD_REQUEST", message: "PROJECT_OS_SITE_LOCATION_INVALID" });
  const value = (n: number | null) => (n === null ? null : (Math.round(n * 100_000) / 100_000).toFixed(5));
  await db.transaction(async tx => {
    const updated = await tx.update(projects).set({ siteLatitude: value(input.latitude), siteLongitude: value(input.longitude), updatedAt: new Date() })
      .where(and(eq(projects.tenantId, input.tenantId), eq(projects.id, input.projectId))).returning({ id: projects.id });
    if (!updated.length) throw new TRPCError({ code: "NOT_FOUND", message: "PROJECT_OS_PROJECT_NOT_FOUND" });
    await tx.insert(auditLogs).values({ id: randomUUID(), tenantId: input.tenantId, actorUserId: input.userId, action: clear ? "project.site_location_cleared" : "project.site_location_set", entityType: "project", entityId: input.projectId,
      metadata: JSON.stringify({ projectId: input.projectId, latitude: value(input.latitude), longitude: value(input.longitude) }) });
  });
  return { latitude: input.latitude, longitude: input.longitude };
}

/** Test hook: forget cached answers. */
export const clearSiteWeatherCache = () => cache.clear();
