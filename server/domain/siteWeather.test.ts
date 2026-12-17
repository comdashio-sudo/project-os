import { describe, expect, it } from "vitest";
import { metNoUrl, readMetNo, validCoordinates, windBand } from "./siteWeather";

// A Locationforecast-shaped answer (synthetic numbers): hourly entries in UTC; the site is at UTC+3, so local 06:00–18:00 is 03:00–15:00 UTC.
const hour = (time: string, temperature: number, wind: number, symbol = "clearsky_day", rain = 0) => ({ time, data: { instant: { details: { air_temperature: temperature, wind_speed: wind } }, next_1_hours: { summary: { symbol_code: symbol }, details: { precipitation_amount: rain } } } });
const day = (entries: ReturnType<typeof hour>[]) => ({ properties: { timeseries: entries } });

describe("Q-89: site weather from MET Norway", () => {
  it("builds the request with at most four decimals and refuses a place that is not on Earth", () => {
    expect(metNoUrl(24.7136123, 46.6752987)).toBe("https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=24.7136&lon=46.6753");
    expect(() => metNoUrl(91, 10)).toThrow();
    expect(validCoordinates(24.7, 46.7)).toBe(true);
    expect(validCoordinates(Number.NaN, 46.7)).toBe(false);
  });

  it("reads the working day only: the highest temperature, the strongest wind on the Beaufort bands, clear sky", () => {
    const answer = day([
      hour("2026-12-09T01:00:00Z", 40, 20), // 04:00 local — before the working day, ignored
      hour("2026-12-09T03:00:00Z", 18.2, 2.1),
      hour("2026-12-09T09:00:00Z", 27.46, 6.3),
      hour("2026-12-09T15:00:00Z", 24, 3),
      hour("2026-12-09T17:00:00Z", 50, 30), // 20:00 local — after it, ignored
      hour("2026-12-10T09:00:00Z", 30, 1), // another day
    ]);
    expect(readMetNo(answer, "2026-12-09")).toEqual({ weather: "clear", temperatureC: 27.5, wind: "moderate", windSpeedMs: 6.3, samples: 3 });
  });

  it("rain wins over everything, then extreme heat, then strong wind, then a mostly grey sky", () => {
    expect(readMetNo(day([hour("2026-12-09T06:00:00Z", 46, 12, "lightrain", 0.2)]), "2026-12-09")?.weather).toBe("rain");
    expect(readMetNo(day([hour("2026-12-09T06:00:00Z", 46, 12)]), "2026-12-09")?.weather).toBe("hot");
    expect(readMetNo(day([hour("2026-12-09T06:00:00Z", 30, 12)]), "2026-12-09")?.weather).toBe("windy");
    expect(readMetNo(day([hour("2026-12-09T06:00:00Z", 30, 2, "cloudy"), hour("2026-12-09T07:00:00Z", 30, 2, "fog"), hour("2026-12-09T08:00:00Z", 30, 2)]), "2026-12-09")?.weather).toBe("cloudy");
    expect(readMetNo(day([hour("2026-12-09T06:00:00Z", 30, 2, "cloudy"), hour("2026-12-09T07:00:00Z", 30, 2)]), "2026-12-09")?.weather).toBe("clear");
  });

  it("gives nothing rather than a guess: no hour of that day, an empty or broken answer", () => {
    expect(readMetNo(day([hour("2026-12-10T09:00:00Z", 30, 1)]), "2026-12-09")).toBeNull();
    expect(readMetNo({}, "2026-12-09")).toBeNull();
    expect(readMetNo(null, "2026-12-09")).toBeNull();
    expect(readMetNo({ properties: { timeseries: [{ time: "not a time" }] } }, "2026-12-09")).toBeNull();
  });

  it("bands the wind on Beaufort limits", () => {
    expect([0, 1.59, 1.6, 5.49, 5.5, 10.79, 10.8].map(windBand)).toEqual(["calm", "calm", "light", "light", "moderate", "moderate", "strong"]);
  });
});
