import pg from "pg";
import { afterAll, afterEach, beforeAll, describe, expect, it, vi } from "vitest";
vi.setConfig({ testTimeout: 120_000, hookTimeout: 240_000 });
import { createRoleFixture } from "../scripts/lib/roleFixture.mjs";
import { clearSiteWeatherCache } from "./siteWeather";
import { deleteTenantData } from "./tenantData";
import { isTestDatabaseUrl } from "./testing/testDatabase";

// Q-89 on a real database, through the real router, as the restricted application role: the site's coordinates (set by the project manager only, audited,
// refused when broken), the daily report's weather from them (the provider is the one boundary stood in for here: a Locationforecast-shaped answer), what is
// sent to it (the coordinates only, 4 decimals), each named status instead of a guess, and the equipment register's class. Synthetic data only (*.example.test).
const siteNow = () => new Date(Date.now() + 3 * 3_600_000);
const day = (offset: number) => new Date(siteNow().getTime() + offset * 86_400_000).toISOString().slice(0, 10);
const forecast = (date: string) => ({ properties: { timeseries: [6, 9, 12, 15].map((hour, index) => ({ time: `${date}T${String(hour - 3).padStart(2, "0")}:00:00Z`, data: { instant: { details: { air_temperature: 38 + index, wind_speed: 4 + index } }, next_1_hours: { summary: { symbol_code: "clearsky_day" }, details: { precipitation_amount: 0 } } } })) } });
const code = (promise: Promise<unknown>) => promise.then(() => "no error", (error: { message?: string }) => error.message ?? "error");

describe.skipIf(!isTestDatabaseUrl(process.env.TEST_DATABASE_URL))("Q-89: the daily report's weather from the site's coordinates, and the equipment's class", () => {
  type Fixture = Awaited<ReturnType<typeof createRoleFixture>>;
  let a: Fixture; let b: Fixture; let client: pg.Client;
  const scope = () => ({ tenantId: a.tenantId, projectId: a.projectId });
  const calls: string[] = [];
  const realFetch = globalThis.fetch;
  const stub = (answer: (url: string) => Response | Promise<Response>) => { globalThis.fetch = vi.fn(async (url: string | URL | Request, init?: RequestInit) => { calls.push(String(url)); expect(new Headers(init?.headers).get("User-Agent")).toMatch(/^Dashio-site-report\//); return answer(String(url)); }) as typeof fetch; };

  beforeAll(async () => {
    client = new pg.Client({ connectionString: process.env.TEST_DATABASE_URL }); await client.connect();
    a = await createRoleFixture({ label: "q89a" }); b = await createRoleFixture({ label: "q89b" });
  });
  afterEach(() => { globalThis.fetch = realFetch; calls.length = 0; clearSiteWeatherCache(); });
  afterAll(async () => {
    for (const fixture of [a, b].filter(Boolean)) await deleteTenantData({ tenantId: fixture.tenantId, reason: "q89 test cleanup" }).catch(() => undefined);
    await client?.end();
  });

  it("without coordinates the report is told so — nothing is asked of the provider", async () => {
    stub(() => new Response("{}"));
    const site = a.callerFor(a.people.site);
    expect(await site.projects.siteWeather.get({ ...scope(), date: day(0) })).toMatchObject({ status: "NO_LOCATION", latitude: null, longitude: null, source: "MET Norway" });
    expect(calls).toEqual([]);
  });

  it("NEGATIVE: setting the coordinates is the project manager's — the site engineer, a viewer-only role, another company and broken values are refused, nothing written", async () => {
    const before = (await client.query("SELECT site_latitude, site_longitude FROM projects WHERE id = $1", [a.projectId])).rows[0];
    expect(await code(a.callerFor(a.people.site).projects.siteWeather.setLocation({ ...scope(), latitude: 24.7, longitude: 46.7 }))).toMatch(/PERMISSION|FORBIDDEN|DENIED/);
    expect(await code(b.callerFor(b.people.owner).projects.siteWeather.setLocation({ ...scope(), latitude: 24.7, longitude: 46.7 }))).toMatch(/PERMISSION|FORBIDDEN|DENIED/);
    const pm = a.callerFor(a.people.pm);
    expect(await code(pm.projects.siteWeather.setLocation({ ...scope(), latitude: 24.7, longitude: null }))).toBe("PROJECT_OS_SITE_LOCATION_INVALID");
    expect(await code(pm.projects.siteWeather.setLocation({ ...scope(), latitude: 95, longitude: 46.7 }))).not.toBe("no error");
    expect((await client.query("SELECT site_latitude, site_longitude FROM projects WHERE id = $1", [a.projectId])).rows[0]).toEqual(before);
    expect(Number((await client.query("SELECT count(*) FROM audit_logs WHERE tenant_id = $1 AND action LIKE 'project.site_location%'", [a.tenantId])).rows[0].count)).toBe(0);
  });

  it("the project manager sets them (audited); the site engineer's report gets the working day's highest temperature, strongest wind and sky; only 4-decimal coordinates leave", async () => {
    await a.callerFor(a.people.pm).projects.siteWeather.setLocation({ ...scope(), latitude: 24.713612, longitude: 46.675298 });
    expect((await client.query("SELECT site_latitude::text AS lat, site_longitude::text AS lon FROM projects WHERE id = $1", [a.projectId])).rows[0]).toEqual({ lat: "24.71361", lon: "46.67530" });
    const audit = (await client.query("SELECT actor_user_id, metadata FROM audit_logs WHERE tenant_id = $1 AND action = 'project.site_location_set'", [a.tenantId])).rows;
    expect(audit).toHaveLength(1); expect(audit[0].actor_user_id).toBe(a.people.pm.id);
    stub(url => new Response(JSON.stringify(forecast(day(0))), { status: 200, headers: { "content-type": "application/json" } }));
    const site = a.callerFor(a.people.site);
    expect(await site.projects.siteWeather.get({ ...scope(), date: day(0) })).toMatchObject({ status: "OK", weather: "clear", temperatureC: 41, wind: "moderate", windSpeedMs: 7, samples: 4 });
    expect(calls).toEqual(["https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=24.7136&lon=46.6753"]);
    // the same place again within the half hour is not asked twice
    await site.projects.siteWeather.get({ ...scope(), date: day(0) });
    expect(calls).toHaveLength(1);
  });

  it("NEGATIVE: a past day, a refused or failing provider, and an answer without that day each say so — no invented weather", async () => {
    const site = a.callerFor(a.people.site);
    stub(() => new Response(JSON.stringify(forecast(day(0)))));
    expect((await site.projects.siteWeather.get({ ...scope(), date: day(-1) })).status).toBe("OUT_OF_RANGE");
    expect((await site.projects.siteWeather.get({ ...scope(), date: day(12) })).status).toBe("OUT_OF_RANGE");
    expect(calls).toEqual([]);
    stub(() => new Response("forbidden", { status: 403 }));
    expect((await site.projects.siteWeather.get({ ...scope(), date: day(0) })).status).toBe("UNAVAILABLE");
    clearSiteWeatherCache(); stub(() => { throw new Error("network down"); });
    expect((await site.projects.siteWeather.get({ ...scope(), date: day(0) })).status).toBe("UNAVAILABLE");
    clearSiteWeatherCache(); stub(() => new Response(JSON.stringify(forecast(day(1)))));
    const none = await site.projects.siteWeather.get({ ...scope(), date: day(0) });
    expect(none.status).toBe("NO_DATA"); expect(none).not.toHaveProperty("temperatureC");
  });

  it("NEGATIVE: another company cannot read this project's weather or its coordinates", async () => {
    stub(() => new Response("{}"));
    expect(await code(b.callerFor(b.people.owner).projects.siteWeather.get({ ...scope(), date: day(0) }))).toMatch(/PERMISSION|FORBIDDEN|DENIED/);
    expect(calls).toEqual([]);
  });

  it("clearing the coordinates is audited and the report goes back to «no location»", async () => {
    await a.callerFor(a.people.pm).projects.siteWeather.setLocation({ ...scope(), latitude: null, longitude: null });
    expect((await a.callerFor(a.people.site).projects.siteWeather.get({ ...scope(), date: day(0) })).status).toBe("NO_LOCATION");
    expect(Number((await client.query("SELECT count(*) FROM audit_logs WHERE tenant_id = $1 AND action = 'project.site_location_cleared'", [a.tenantId])).rows[0].count)).toBe(1);
  });

  it("the equipment register keeps a machine's class; a class outside the list is refused by the router and by the database", async () => {
    const pm = a.callerFor(a.people.pm);
    const { id } = await pm.projects.equipment.save({ ...scope(), equipmentType: "Excavator (example)", model: null, plateOrSize: "EX-1", ownerCompanyId: null, category: "heavy" });
    expect((await pm.projects.equipment.list(scope())).find(machine => machine.id === id)?.category).toBe("heavy");
    await pm.projects.equipment.save({ ...scope(), id, equipmentType: "Excavator (example)", model: null, plateOrSize: "EX-1", ownerCompanyId: null });
    expect((await pm.projects.equipment.list(scope())).find(machine => machine.id === id)?.category).toBe("heavy"); // an edit that does not name the class keeps it
    expect(await code(pm.projects.equipment.save({ ...scope(), equipmentType: "Crane", model: null, plateOrSize: null, ownerCompanyId: null, category: "giant" as never }))).not.toBe("no error");
    await expect(client.query("UPDATE project_equipment SET category = 'giant' WHERE id = $1", [id])).rejects.toThrow(/project_equipment_category_check/);
    expect(await code(a.callerFor(a.people.site).projects.equipment.save({ ...scope(), equipmentType: "Loader", model: null, plateOrSize: null, ownerCompanyId: null, category: "light" }))).toMatch(/PERMISSION|FORBIDDEN|DENIED/);
  });
});
