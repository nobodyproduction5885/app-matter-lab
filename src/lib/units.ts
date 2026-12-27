export function kelvinToCelsius(kelvin: number): number {
  return kelvin - 273.15;
}

export function celsiusToKelvin(celsius: number): number {
  return celsius + 273.15;
}

export function kelvinToFahrenheit(kelvin: number): number {
  return kelvinToCelsius(kelvin) * 9 / 5 + 32;
}

export function formatTemperature(kelvin: number): string {
  const celsius = kelvinToCelsius(kelvin);
  return `${Math.round(kelvin)} K · ${Math.round(celsius)} °C`;
}

export function formatPressure(kPa: number): string {
  if (kPa < 1) return `${kPa.toFixed(3)} kPa`;
  if (kPa >= 1000) return `${(kPa / 1000).toFixed(2)} MPa`;
  return `${kPa.toFixed(kPa < 10 ? 2 : 1)} kPa`;
}

export function formatDuration(minutes: number): string {
  if (minutes < 1) return `${Math.round(minutes * 60)} s`;
  if (minutes < 60) return `${Math.round(minutes)} min`;
  if (minutes < 1440) return `${(minutes / 60).toFixed(minutes % 60 === 0 ? 0 : 1)} h`;
  return `${(minutes / 1440).toFixed(1)} d`;
}

export function isNearAtmosphericPressure(kPa: number): boolean {
  return kPa >= 80 && kPa <= 125;
}

export function normalizeConditionNumber(value: number, minimum: number, maximum: number): number {
  if (!Number.isFinite(value)) return minimum;
  return Math.min(maximum, Math.max(minimum, value));
}
