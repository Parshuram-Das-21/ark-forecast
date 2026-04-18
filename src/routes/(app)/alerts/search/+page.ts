export const load = async ({ fetch }) => {
  const response = await fetch('/api/alerts');
  const data = await response.json();

  return {
    title: 'Alerts',
    subtitle: 'Search alerts across properties, states, and event types',
    alerts: data.alerts
  };
};
