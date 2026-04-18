export const load = async ({ fetch }) => {
  const response = await fetch('/api/users');
  return response.json();
};
