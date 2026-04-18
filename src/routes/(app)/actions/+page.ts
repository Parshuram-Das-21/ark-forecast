export const load = async ({ fetch }) => {
  const response = await fetch('/api/service-requests');
  return response.json();
};
