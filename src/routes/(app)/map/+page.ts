export const load = async ({ fetch, url }) => {
  const [propertiesResponse, alertsResponse] = await Promise.all([
    fetch('/api/properties'),
    fetch('/api/alerts')
  ]);
  const propertiesData = await propertiesResponse.json();
  const alertsData = await alertsResponse.json();

  return {
    ...propertiesData,
    alerts: alertsData.alerts ?? [],
    overlayEnabled: url.searchParams.get('overlay') !== 'off'
  };
};
