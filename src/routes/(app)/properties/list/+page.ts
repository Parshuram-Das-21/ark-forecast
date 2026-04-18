export const load = async ({ fetch }) => {
  const response = await fetch('/api/properties');
  return response.json();
};
