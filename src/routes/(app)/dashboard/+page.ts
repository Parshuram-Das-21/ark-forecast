export const load = async ({ fetch }) => {
  const response = await fetch('/api/dashboard');
  return response.json();
};
