const getTheme = (value: string | undefined) => (value === 'dark' || value === 'light' ? value : 'light');

export const load = async ({ locals, cookies }) => {
  return {
    session: locals.session,
    theme: getTheme(cookies.get('ark-theme'))
  };
};
