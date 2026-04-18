import { error } from '@sveltejs/kit';

export const load = async ({ fetch, params }) => {
  const response = await fetch(`/api/properties/${params.propertyId}`);

  if (!response.ok) {
    throw error(response.status, 'Property not found');
  }

  const payload = await response.json();

  return {
    title: 'Properties',
    subtitle: `Edit ${payload.property.name}`,
    property: payload.property
  };
};
