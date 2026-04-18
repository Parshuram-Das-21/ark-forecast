import { error } from '@sveltejs/kit';

export const load = async ({ fetch, params }) => {
  const response = await fetch(`/api/properties/${params.propertyId}`);

  if (!response.ok) {
    throw error(response.status, 'Property not found');
  }

  return response.json();
};
