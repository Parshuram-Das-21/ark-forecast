import { browser } from '$app/environment';
import { writable } from 'svelte/store';
import type { ThemeMode } from '$types/domain';

const persistTheme = (theme: ThemeMode) => {
  if (!browser) return;

  localStorage.setItem('ark-theme', theme);
  document.documentElement.classList.toggle('dark', theme === 'dark');
  document.cookie = `ark-theme=${theme}; Path=/; Max-Age=31536000; SameSite=Lax`;
};

const getInitialTheme = (): ThemeMode => {
  if (!browser) return 'light';

  const saved = localStorage.getItem('ark-theme');
  if (saved === 'dark' || saved === 'light') {
    return saved;
  }

  return document.documentElement.classList.contains('dark') ? 'dark' : 'light';
};

const initialTheme: ThemeMode = getInitialTheme();

const createThemeStore = () => {
  const { subscribe, set, update } = writable<ThemeMode>(initialTheme);

  return {
    subscribe,
    setTheme: (theme: ThemeMode) => {
      set(theme);
      persistTheme(theme);
    },
    hydrate: () => {
      if (!browser) return;
      const saved = getInitialTheme();
      persistTheme(saved);
      set(saved);
    },
    toggle: () =>
      update((theme) => {
        const next = theme === 'light' ? 'dark' : 'light';
        persistTheme(next);
        return next;
      })
  };
};

export const themeStore = createThemeStore();
