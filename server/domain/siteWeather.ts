// Q-89: the daily report's weather, temperature and wind filled from a free provider that needs no key — MET Norway's Locationforecast 2.0
// (api.met.no; free, no key, commercial use allowed with attribution, asks for an identifying User-Agent and coordinates of at most 4 decimals).
// Pure: the URL for a site and the reading of one answer into the report's own vocabulary. The person can always change what was filled.
//   weather  ∈ the report's list (clear / cloudy / rain / hot / windy); «dust» is never guessed — the provider does not report it.
//   temperatureC = the highest air temperature of the working day (06:00–18:00 local), to 0.1 °C.
//   wind     ∈ calm / light / moderate / strong from the strongest wind of the working day, on the Beaufort bands (m/s): < 1.6, < 5.5, < 10.8, ≥ 10.8.
export type SiteWeatherCode = "clear" | "cloudy" | "rain" | "hot" | "windy";
export type SiteWindCode = "calm" | "light" | "moderate" | "strong";
export type SiteWeather = { weather: SiteWeatherCode; temperatureC: number; wind: SiteWindCode; windSpeedMs: number; samples: number };

export const MET_NO_ATTRIBUTION = "MET Norway";
const round4 = (value: number) => Math.round(value * 10_000) / 10_000;

export function validCoordinates(latitude: number, longitude: number) {
  return Number.isFinite(latitude) && Number.isFinite(longitude) && latitude >= -90 && latitude <= 90 && longitude >= -180 && longitude <= 180;
}

export function metNoUrl(latitude: number, longitude: number) {
  if (!validCoordinates(latitude, longitude)) throw new Error("invalid coordinates");
  return `https://api.met.no/weatherapi/locationforecast/2.0/compact?lat=${round4(latitude)}&lon=${round4(longitude)}`;
}

export function windBand(speedMs: number): SiteWindCode {
  if (speedMs < 1.6) return "calm";
  if (speedMs < 5.5) return "light";
  if (speedMs < 10.8) return "moderate";
  return "strong";
}

type Entry = { time?: string; data?: { instant?: { details?: { air_temperature?: number; wind_speed?: number } }; next_1_hours?: { summary?: { symbol_code?: string }; details?: { precipitation_amount?: number } }; next_6_hours?: { summary?: { symbol_code?: string }; details?: { precipitation_amount?: number } } } };
const WET = /rain|sleet|snow|thunder/;
const GREY = /cloudy|fog/;

/** The working day (06:00–18:00 at the site's UTC offset, in hours) of `date` read from one Locationforecast answer; null when the answer has no hour of that day. */
export function readMetNo(answer: unknown, date: string, utcOffsetHours = 3): SiteWeather | null {
  const series = ((answer as { properties?: { timeseries?: Entry[] } } | null)?.properties?.timeseries ?? []);
  const hours = series.filter(entry => {
    const at = Date.parse(entry.time ?? "");
    if (!Number.isFinite(at)) return false;
    const local = new Date(at + utcOffsetHours * 3_600_000);
    const hour = local.getUTCHours();
    return local.toISOString().slice(0, 10) === date && hour >= 6 && hour <= 18;
  });
  const temperatures = hours.map(entry => entry.data?.instant?.details?.air_temperature).filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  if (!temperatures.length) return null;
  const winds = hours.map(entry => entry.data?.instant?.details?.wind_speed).filter((value): value is number => typeof value === "number" && Number.isFinite(value));
  const symbols = hours.map(entry => entry.data?.next_1_hours?.summary?.symbol_code ?? entry.data?.next_6_hours?.summary?.symbol_code ?? "");
  const rained = hours.some(entry => (entry.data?.next_1_hours?.details?.precipitation_amount ?? 0) > 0) || symbols.some(symbol => WET.test(symbol));
  const temperatureC = Math.round(Math.max(...temperatures) * 10) / 10;
  const windSpeedMs = winds.length ? Math.round(Math.max(...winds) * 10) / 10 : 0;
  const wind = windBand(windSpeedMs);
  const grey = symbols.filter(symbol => GREY.test(symbol)).length * 2 > symbols.filter(Boolean).length;
  const weather: SiteWeatherCode = rained ? "rain" : temperatureC >= 45 ? "hot" : wind === "strong" ? "windy" : grey ? "cloudy" : "clear";
  return { weather, temperatureC, wind, windSpeedMs, samples: hours.length };
}
