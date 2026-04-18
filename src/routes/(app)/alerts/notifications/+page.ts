export const load = async ({ fetch }) => {
  const response = await fetch('/api/alerts');
  const data = await response.json();

  return {
    title: 'Alerts',
    subtitle: 'Notification stream and alert details',
    alerts: data.alerts
  };
};
