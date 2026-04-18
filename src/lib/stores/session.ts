import { writable } from 'svelte/store';

export const sessionStore = writable({
  userId: '',
  customerId: 0,
  email: '',
  phone: '',
  userName: '',
  title: '',
  avatarUrl: '',
  role: 'Employee' as 'Admin' | 'Employee'
});
