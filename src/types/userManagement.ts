import type { UserRole } from './auth';

export type UserAccountStatus = 'active' | 'inactive';

export interface ManagedUser {
  id: string;
  userId: string;
  username: string;
  fullName: string;
  role: UserRole;
  status: UserAccountStatus;
  createdAt: string;
}

export interface CreateUserInput {
  username: string;
  fullName: string;
  password: string;
  role: UserRole;
}

export interface UpdateUserInput {
  id: string;
  username: string;
  fullName: string;
  role: UserRole;
  password?: string;
}

export type UserMutationResult =
  | { ok: true; user: ManagedUser }
  | { ok: false; error: string };
