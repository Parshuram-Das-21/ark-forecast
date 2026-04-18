import { userRepository } from '$lib/server/repositories';
import type { RepositoryContext, UserCreateInput, UserImageRecordInput, UserUpdateInput } from '$lib/server/repositories/types';
import { mkdir, writeFile } from 'node:fs/promises';
import path from 'node:path';
import { randomUUID } from 'node:crypto';

type UserImagePayload = {
  dataUrl: string;
  filename: string;
  mimeType: string;
  sizeBytes: number;
} | null;

const USER_IMAGE_DIR = path.join(process.cwd(), 'static', 'uploads', 'profile-images');

export class DuplicateUserEmailError extends Error {
  constructor() {
    super('A user with the same email already exists.');
    this.name = 'DuplicateUserEmailError';
  }
}

const normalizeEmail = (value: string) => value.trim().toLowerCase();

const storeUserImageFile = async (userId: string, image: UserImagePayload): Promise<UserImageRecordInput | null> => {
  if (!image) return null;

  const match = image.dataUrl.match(/^data:(image\/[a-zA-Z0-9.+-]+);base64,(.+)$/);
  if (!match) {
    throw new Error('Invalid profile image payload.');
  }

  const mimeType = match[1];
  const base64 = match[2];
  const ext = mimeType === 'image/png' ? 'png' : mimeType === 'image/webp' ? 'webp' : 'jpg';
  const fileName = `${userId}-${randomUUID()}.${ext}`;
  const targetPath = path.join(USER_IMAGE_DIR, fileName);

  await mkdir(USER_IMAGE_DIR, { recursive: true });
  await writeFile(targetPath, Buffer.from(base64, 'base64'));

  return {
    storagePath: `/uploads/profile-images/${fileName}`,
    filename: image.filename || fileName,
    mimeType,
    sizeBytes: image.sizeBytes || Buffer.byteLength(base64, 'base64')
  };
};

export const usersService = {
  async list(context: RepositoryContext) {
    const users = await userRepository.list(context);

    return {
      title: 'Users',
      subtitle: 'Users list and account management',
      users
    };
  },

  async create(input: UserCreateInput, context: RepositoryContext) {
    const normalizedEmail = normalizeEmail(input.email);
    const existingUsers = await userRepository.list(context);

    if (existingUsers.some((user) => normalizeEmail(user.email) === normalizedEmail)) {
      throw new DuplicateUserEmailError();
    }

    try {
      return await userRepository.create(
        {
          ...input,
          email: normalizedEmail
        },
        context
      );
    } catch (error) {
      if (typeof error === 'object' && error !== null && 'code' in error && error.code === 'ER_DUP_ENTRY') {
        throw new DuplicateUserEmailError();
      }

      throw error;
    }
  },

  update(id: string, input: UserUpdateInput, context: RepositoryContext) {
    return userRepository.update(id, input, context);
  },

  async saveAvatar(id: string, image: UserImagePayload, context: RepositoryContext) {
    const savedImage = await storeUserImageFile(id, image);
    return userRepository.saveAvatar(id, savedImage, context);
  },

  setStatus(id: string, status: 'active' | 'disabled', context: RepositoryContext) {
    return userRepository.setStatus(id, status, context);
  },

  duplicate(id: string, context: RepositoryContext) {
    return userRepository.duplicate(id, context);
  },

  delete(id: string, context: RepositoryContext) {
    return userRepository.delete(id, context);
  }
};
