import type { Property } from '$types/domain';

export type ForecastCard = {
  day: string;
  hi: number;
  lo: number;
  windMph: number;
  precipPercent: number;
  icon: 'sunny' | 'partly' | 'cloudy' | 'rain' | 'storm' | 'cyclone';
  daySummary: string;
  nightSummary: string;
};

type MetNoInstantDetails = {
  air_temperature?: number;
  wind_speed?: number;
};

type MetNoNextDetails = {
  summary?: {
    symbol_code?: string;
  };
  details?: {
    precipitation_amount?: number;
    probability_of_precipitation?: number;
  };
};

type MetNoTimeSeries = {
  time: string;
  data?: {
    instant?: {
      details?: MetNoInstantDetails;
    };
    next_1_hours?: MetNoNextDetails;
    next_6_hours?: MetNoNextDetails;
    next_12_hours?: MetNoNextDetails;
  };
};

type MetNoResponse = {
  properties?: {
    timeseries?: MetNoTimeSeries[];
  };
};

type DailyAggregate = {
  date: string;
  hi: number;
  lo: number;
  maxWind: number;
  maxPrecipProbability: number;
  symbolCode: string;
  samples: MetNoTimeSeries[];
};

const fallbackForecast: ForecastCard[] = [
  { day: 'Sunday', hi: 54, lo: 36, windMph: 20, precipPercent: 63, icon: 'rain', daySummary: 'Day: Partly sunny, with a high near 79. East wind 5 to 7 mph.', nightSummary: 'Night: A chance of showers and thunderstorms.' },
  { day: 'Monday', hi: 56, lo: 32, windMph: 23, precipPercent: 65, icon: 'storm', daySummary: 'Day: Showers and thunderstorms. Some of the storms may be heavy.', nightSummary: 'Night: Showers and thunderstorms continue through the evening.' },
  { day: 'Tuesday', hi: 54, lo: 36, windMph: 20, precipPercent: 63, icon: 'storm', daySummary: 'Day: A chance of showers and thunderstorms.', nightSummary: 'Night: A chance of showers and thunderstorms.' },
  { day: 'Wednesday', hi: 54, lo: 36, windMph: 20, precipPercent: 63, icon: 'rain', daySummary: 'Day: A slight chance of showers and thunderstorms.', nightSummary: 'Night: Mostly clear, with a low around 57.' },
  { day: 'Thursday', hi: 54, lo: 36, windMph: 20, precipPercent: 63, icon: 'partly', daySummary: 'Day: Sunny, with a high near 83. South wind 5 to 10 mph.', nightSummary: 'Night: Mostly clear, with a low around 63.' },
  { day: 'Friday', hi: 69, lo: 42, windMph: 3, precipPercent: 12, icon: 'sunny', daySummary: 'Day: Sunny, with a high near 85.', nightSummary: 'Night: Mostly clear, with a low around 59.' },
  { day: 'Saturday', hi: 54, lo: 36, windMph: 20, precipPercent: 63, icon: 'partly', daySummary: 'Day: Sunny, with a high near 75.', nightSummary: 'Night: Mostly clear, with a low around 59.' }
];

const symbolDescriptions: Record<string, string> = {
  clearsky: 'Clear sky.',
  fair: 'Fair conditions.',
  partlycloudy: 'Partly cloudy conditions.',
  cloudy: 'Cloudy conditions.',
  lightrain: 'Light rain expected.',
  rain: 'Rain expected.',
  heavyrain: 'Heavy rain expected.',
  lightsleet: 'Light sleet expected.',
  sleet: 'Sleet expected.',
  snow: 'Snow expected.',
  lightsnow: 'Light snow expected.',
  heavysnow: 'Heavy snow expected.',
  fog: 'Fog expected.',
  rainshowers: 'Rain showers expected.',
  heavyrainshowers: 'Heavy rain showers expected.',
  lightrainshowers: 'Light rain showers expected.',
  sleetshowers: 'Sleet showers expected.',
  snowshowers: 'Snow showers expected.',
  thunderstorm: 'Thunderstorm conditions expected.',
  rainshowersandthunder: 'Rain showers and thunderstorms expected.',
  heavyrainandthunder: 'Heavy rain and thunderstorms expected.',
  heavyrainshowersandthunder: 'Heavy showers and thunderstorms expected.',
  lightrainshowersandthunder: 'Light showers and thunderstorms expected.'
};

function stripVariant(symbolCode?: string) {
  return (symbolCode ?? 'clearsky').replace(/_(day|night|polartwilight)$/i, '');
}

function formatDay(dateString: string) {
  return new Intl.DateTimeFormat('en-US', { weekday: 'long' }).format(new Date(`${dateString}T12:00:00`));
}

function mapWeatherIcon(symbolCode?: string, windMph = 0): ForecastCard['icon'] {
  const normalized = stripVariant(symbolCode);
  if (normalized.includes('thunder')) return 'storm';
  if (windMph >= 20 && !normalized.includes('rain') && !normalized.includes('showers')) return 'cyclone';
  if (
    normalized.includes('rain') ||
    normalized.includes('sleet') ||
    normalized.includes('snow') ||
    normalized.includes('showers')
  ) {
    return 'rain';
  }
  if (normalized.includes('partlycloudy') || normalized.includes('fair')) return 'partly';
  if (normalized.includes('cloudy') || normalized.includes('fog')) return 'cloudy';
  return 'sunny';
}

function descriptionFor(symbolCode?: string) {
  return symbolDescriptions[stripVariant(symbolCode)] ?? 'Conditions unavailable.';
}

function formatDaySummary(symbolCode: string, hi: number, windMps: number, precipProbability: number) {
  const mph = Math.round(windMps * 2.23694);
  const parts = [
    `with a high near ${Math.round(hi)}.`,
    mph > 0 ? `Wind up to ${mph} mph.` : '',
    precipProbability > 0 ? `${Math.round(precipProbability)}% precipitation chance.` : ''
  ].filter(Boolean);

  return `Day: ${descriptionFor(symbolCode)}${parts.length ? ` ${parts.join(' ')}` : ''}`;
}

function formatNightSummary(symbolCode: string, lo: number) {
  const normalized = stripVariant(symbolCode);
  if (normalized.includes('thunder')) {
    return `Night: Thunderstorm chances remain, with a low around ${Math.round(lo)}.`;
  }
  if (
    normalized.includes('rain') ||
    normalized.includes('sleet') ||
    normalized.includes('snow') ||
    normalized.includes('showers')
  ) {
    return `Night: Showers remain possible, with a low around ${Math.round(lo)}.`;
  }
  return `Night: Mostly clear, with a low around ${Math.round(lo)}.`;
}

function pickSymbol(sample: MetNoTimeSeries) {
  return (
    sample.data?.next_6_hours?.summary?.symbol_code ??
    sample.data?.next_1_hours?.summary?.symbol_code ??
    sample.data?.next_12_hours?.summary?.symbol_code ??
    'clearsky_day'
  );
}

function pickPrecipProbability(sample: MetNoTimeSeries) {
  return (
    sample.data?.next_1_hours?.details?.probability_of_precipitation ??
    sample.data?.next_6_hours?.details?.probability_of_precipitation ??
    sample.data?.next_12_hours?.details?.probability_of_precipitation ??
    0
  );
}

function pickPrecipAmount(sample: MetNoTimeSeries) {
  return (
    sample.data?.next_1_hours?.details?.precipitation_amount ??
    sample.data?.next_6_hours?.details?.precipitation_amount ??
    sample.data?.next_12_hours?.details?.precipitation_amount ??
    0
  );
}

function derivePrecipProbability(probability: number, amount: number) {
  if (probability > 0) return probability;
  if (amount >= 10) return 95;
  if (amount >= 5) return 80;
  if (amount >= 2) return 65;
  if (amount >= 0.5) return 45;
  if (amount > 0) return 25;
  return 0;
}

function groupDaily(timeseries: MetNoTimeSeries[]): DailyAggregate[] {
  const grouped = new Map<string, DailyAggregate>();

  for (const sample of timeseries) {
    const date = sample.time.slice(0, 10);
    const temp = sample.data?.instant?.details?.air_temperature;
    const wind = sample.data?.instant?.details?.wind_speed ?? 0;
    const precipProbability = derivePrecipProbability(pickPrecipProbability(sample), pickPrecipAmount(sample));
    const symbolCode = pickSymbol(sample);

    if (temp == null) continue;

    const existing = grouped.get(date) ?? {
      date,
      hi: temp,
      lo: temp,
      maxWind: wind,
      maxPrecipProbability: precipProbability,
      symbolCode,
      samples: []
    };

    existing.hi = Math.max(existing.hi, temp);
    existing.lo = Math.min(existing.lo, temp);
    existing.maxWind = Math.max(existing.maxWind, wind);
    existing.maxPrecipProbability = Math.max(existing.maxPrecipProbability, precipProbability);
    existing.samples.push(sample);

    const hour = Number(sample.time.slice(11, 13));
    if (hour >= 10 && hour <= 15) {
      existing.symbolCode = symbolCode;
    }

    grouped.set(date, existing);
  }

  return [...grouped.values()].sort((left, right) => left.date.localeCompare(right.date)).slice(0, 7);
}

export async function getMetNoForecast(property: Property): Promise<ForecastCard[]> {
  try {
    const url = new URL('https://api.met.no/weatherapi/locationforecast/2.0/complete');
    url.searchParams.set('lat', String(property.latitude));
    url.searchParams.set('lon', String(property.longitude));

    const response = await fetch(url, {
      headers: {
        Accept: 'application/json',
        'User-Agent': 'ArkForecastDashboard/1.0 support@arkforecast.com'
      }
    });

    if (!response.ok) {
      return fallbackForecast;
    }

    const json = (await response.json()) as MetNoResponse;
    const timeseries = json.properties?.timeseries;

    if (!timeseries?.length) {
      return fallbackForecast;
    }

    const daily = groupDaily(timeseries);
    if (!daily.length) {
      return fallbackForecast;
    }

    return daily.map((entry) => {
      const hi = Math.round(entry.hi * 9 / 5 + 32);
      const lo = Math.round(entry.lo * 9 / 5 + 32);
      const windMph = Math.round(entry.maxWind * 2.23694);
      const precipProbability = Math.round(entry.maxPrecipProbability);

      return {
        day: formatDay(entry.date),
        hi,
        lo,
        windMph,
        precipPercent: precipProbability,
        icon: mapWeatherIcon(entry.symbolCode, windMph),
        daySummary: formatDaySummary(entry.symbolCode, hi, entry.maxWind, precipProbability),
        nightSummary: formatNightSummary(entry.symbolCode, lo)
      };
    });
  } catch {
    return fallbackForecast;
  }
}
