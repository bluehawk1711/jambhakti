import type { ApiProfileChanges, ApiProfileUpdateResult } from '@/types/api';
import type { User } from '@/lib/store/useAuthStore';

export interface ProfileFields {
  name: string;
  email: string;
  phone: string;
}

/** Unedited fields stay absent; an explicitly cleared phone stays an empty string. */
export function createProfileChanges(initial: ProfileFields, current: ProfileFields, password: string): ApiProfileChanges {
  const changes: ApiProfileChanges = {};
  for (const field of ['name', 'email', 'phone'] as const) {
    const value = current[field].trim();
    if (value !== initial[field].trim()) changes[field] = value;
  }
  if (password !== '') changes.password = password;
  return changes;
}

/** Retain profile fields not present in an older server response. */
export function mergeSavedProfile(user: User, changes: ApiProfileChanges, saved: Pick<ApiProfileUpdateResult, 'name' | 'email' | 'phone' | 'avatar_url'>): User {
  return {
    ...user,
    name: saved.name ?? changes.name ?? user.name,
    email: saved.email ?? changes.email ?? user.email,
    phone: saved.phone ?? changes.phone ?? user.phone,
    avatarUrl: saved.avatar_url || user.avatarUrl,
  };
}
