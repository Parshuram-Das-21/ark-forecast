export const load = async ({ fetch }) => {
  const response = await fetch('/api/properties');
  const data = await response.json();

  return {
    title: 'Reports',
    subtitle: 'Damage reports across selected properties',
    properties: data.properties
  };
};
