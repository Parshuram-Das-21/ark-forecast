type GeocodeInput = {
  street1: string;
  street2?: string | null;
  city: string;
  state: string;
  zip?: string | null;
  country: string;
};

type GeocodeResult = {
  latitude: number;
  longitude: number;
} | null;

const buildAddressQuery = (input: GeocodeInput) =>
  [input.street1, input.street2, input.city, input.state, input.zip, input.country]
    .map((part) => part?.trim())
    .filter(Boolean)
    .join(', ');

export const geocodingService = {
  async geocodeAddress(input: GeocodeInput): Promise<GeocodeResult> {
    const query = buildAddressQuery(input);
    if (!query) return null;

    try {
      const response = await fetch(
        `https://nominatim.openstreetmap.org/search?format=jsonv2&limit=1&addressdetails=0&q=${encodeURIComponent(query)}`,
        {
          headers: {
            Accept: 'application/json',
            'User-Agent': 'ArkForecast/1.0 property-geocoder'
          }
        }
      );

      if (!response.ok) {
        return null;
      }

      const data = (await response.json()) as Array<{ lat?: string; lon?: string }>;
      const first = data[0];
      if (!first?.lat || !first?.lon) {
        return null;
      }

      const latitude = Number(first.lat);
      const longitude = Number(first.lon);

      if (!Number.isFinite(latitude) || !Number.isFinite(longitude)) {
        return null;
      }

      return { latitude, longitude };
    } catch {
      return null;
    }
  }
};
