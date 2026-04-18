import { mockUsers } from './mockData';
import type { User } from '$types/domain';

export const userRepository = {
  list(): Promise<User[]> {
    return Promise.resolve(mockUsers);
  },
  getById(id: string): Promise<User | null> {
    return Promise.resolve(mockUsers.find((user) => user.id === id) ?? null);
  }
};
