import type { Property } from '$types/domain';

export type ForecastCard = {
  day: string;
  hi: number;
  lo: number;
  rain: string;
  icon: 'sun' | 'storm' | 'rain';
  daySummary: string;
  nightSummary: string;
};

type OpenMeteoDaily = {
  time: string[];
  weather_code: number[];
  temperature_2m_max: number[];
  temperature_2m_min: number[];
  precipitation_probability_max?: number[];
  wind_speed_10m_max?: number[];
};

type OpenMeteoResponse = {
  daily?: OpenMeteoDaily;
};

const fallbackForecast: ForecastCard[] = [
  { day: 'Sunday', hi: 54, lo: 36, rain: '20mph\n63%', icon: 'rain', daySummary: 'Day: Partly sunny, with a high near 79. East wind 5 to 7 mph.', nightSummary: 'Night: A chance of showers and thunderstorms.' },
  { day: 'Monday', hi: 56, lo: 32, rain: '23mph\n65%', icon: 'storm', daySummary: 'Day: Showers and thunderstorms. Some of the storms may be heavy.', nightSummary: 'Night: Showers and thunderstorms continue through the evening.' },
  { day: 'Tuesday', hi: 54, lo: 36, rain: '20mph\n63%', icon: 'storm', daySummary: 'Day: A chance of showers and thunderstorms.', nightSummary: 'Night: A chance of showers and thunderstorms.' },
  { day: 'Wednesday', hi: 54, lo: 36, rain: '20mph\n63%', icon: 'rain', daySummary: 'Day: A slight chance of showers and thunderstorms.', nightSummary: 'Night: Mostly clear, with a low around 57.' },
  { day: 'Thursday', hi: 54, lo: 36, rain: '20mph\n63%', icon: 'sun', daySummary: 'Day: Sunny, with a high near 83. South wind 5 to 10 mph.', nightSummary: 'Night: Mostly clear, with a low around 63.' },
  { day: 'Friday', hi: 69, lo: 42, rain: '3mph\n12%', icon: 'sun', daySummary: 'Day: Sunny, with a high near 85.', nightSummary: 'Night: Mostly clear, with a low around 59.' },
  { day: 'Saturday', hi: 54, lo: 36, rain: '20mph\n63%', icon: 'sun', daySummary: 'Day: Sunny, with a high near 75.', nightSummary: 'Night: Mostly clear, with a low around 59.' }
];

const weatherDescriptions: Record<number, string> = {
  0: 'Clear sky.',
  1: 'Mainly clear conditions.',
  2: 'Partly cloudy conditions.',
  3: 'Overcast conditions.',
  45: 'Fog expected.',
  48: 'Depositing rime fog expected.',
  51: 'Light drizzle expected.',
  53: 'Moderate drizzle expected.',
  55: 'Dense drizzle expected.',
  56: 'Light freezing drizzle expected.',
  57: 'Dense freezing drizzle expected.',
  61: 'Slight rain expected.',
  63: 'Moderate rain expected.',
  65: 'Heavy rain expected.',
  66: 'Light freezing rain expected.',
  67: 'Heavy freezing rain expected.',
  71: 'Slight snowfall expected.',
  73: 'Moderate snowfall expected.',
  75: 'Heavy snowfall expected.',
  77: 'Snow grains expected.',
  80: 'Slight rain showers expected.',
  81: 'Moderate rain showers expected.',
  82: 'Violent rain showers expected.',
  85: 'Slight snow showers expected.',
  86: 'Heavy snow showers expected.',
  95: 'Thunderstorm conditions expected.',
  96: 'Thunderstorm with slight hail expected.',
  99: 'Thunderstorm with heavy hail expected.'
};

function formatDay(dateString: string) {
  return new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(new Date(`${dateString}T12:00:00`));
}

function mapWeatherIcon(code: number): ForecastCard['icon'] {
  if ([95, 96, 99].includes(code)) return 'storm';
  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86].includes(code)) return 'rain';
  return 'sun';
}

function formatDaySummary(code: number, maxTemp: number, windSpeed?: number, precipitationProbability?: number) {
  const base = weatherDescriptions[code] ?? 'Conditions unavailable.';
  const details = [
    `with a high near ${Math.round(maxTemp)}.`,
    windSpeed != null ? `Wind up to ${Math.round(windSpeed)} mph.` : '',
    precipitationProbability != null ? `${Math.round(precipitationProbability)}% precipitation chance.` : ''
  ].filter(Boolean);

  return `Day: ${base}${details.length ? ` ${details.join(' ')}` : ''}`;
}

function formatNightSummary(code: number, minTemp: number) {
  if ([95, 96, 99].includes(code)) {
    return `Night: Thunderstorm chances remain, with a low around ${Math.round(minTemp)}.`;
  }

  if ([51, 53, 55, 56, 57, 61, 63, 65, 66, 67, 71, 73, 75, 77, 80, 81, 82, 85, 86].includes(code)) {
    return `Night: Showers remain possible, with a low around ${Math.round(minTemp)}.`;
  }

  return `Night: Mostly clear, with a low around ${Math.round(minTemp)}.`;
}

export async function getOpenMeteoForecast(property: Property): Promise<ForecastCard[]> {
  try {
    const url = new URL('https://api.open-meteo.com/v1/forecast');
    url.searchParams.set('latitude', String(property.latitude));
    url.searchParams.set('longitude', String(property.longitude));
    url.searchParams.set('daily', 'weather_code,temperature_2m_max,temperature_2m_min,precipitation_probability_max,wind_speed_10m_max');
    url.searchParams.set('forecast_days', '7');
    url.searchParams.set('temperature_unit', 'fahrenheit');
    url.searchParams.set('wind_speed_unit', 'mph');
    url.searchParams.set('timezone', 'auto');

    const response = await fetch(url, {
      headers: {
        Accept: 'application/json'
      }
    });

    if (!response.ok) {
      return fallbackForecast;
    }

    const json = (await response.json()) as OpenMeteoResponse;
    const daily = json.daily;

    if (!daily?.time?.length) {
      return fallbackForecast;
    }

    return daily.time.slice(0, 7).map((date, index) => {
      const weatherCode = daily.weather_code[index] ?? 0;
      const maxTemp = Math.round(daily.temperature_2m_max[index] ?? 0);
      const minTemp = Math.round(daily.temperature_2m_min[index] ?? 0);
      const windSpeed = daily.wind_speed_10m_max?.[index];
      const precipitationProbability = daily.precipitation_probability_max?.[index];

      return {
        day: formatDay(date),
        hi: maxTemp,
        lo: minTemp,
        rain: `${Math.round(windSpeed ?? 0)}mph\n${Math.round(precipitationProbability ?? 0)}%`,
        icon: mapWeatherIcon(weatherCode),
        daySummary: formatDaySummary(weatherCode, maxTemp, windSpeed, precipitationProbability),
        nightSummary: formatNightSummary(weatherCode, minTemp)
      };
    });
  } catch {
    return fallbackForecast;
  }
}
