import { api } from '@/lib/api/apiMethods';
import { useAuthStore } from '@/lib/store/useAuthStore';
import type { ApiProfileChanges } from '@/types/api';
import { mergeSavedProfile } from './profileUpdates';

export interface ProfileSaveResult {
  status: 'saved' | 'stale' | 'reauthenticate';
  passwordChanged: boolean;
}

const activeSaves = new Set<string>();

/** Apply global account/session changes even if the editor has been dismissed. */
export async function saveProfileChanges(userId: string, changes: ApiProfileChanges): Promise<ProfileSaveResult> {
  const initial = useAuthStore.getState();
  const passwordChanged = Boolean(changes.password);
  if (initial.userId !== userId || !initial.user || !initial.token) {
    return { status: 'stale', passwordChanged };
  }
  if (activeSaves.has(userId)) throw new Error('Your profile is still being saved. Please wait before saving again.');
  activeSaves.add(userId);
  const session = initial.token;
  try {
    const result = await api.updateProfile(userId, changes);
    const auth = useAuthStore.getState();
    if (auth.userId !== userId || auth.token !== session || !auth.user) {
      return { status: 'stale', passwordChanged };
    }
    if (Number(result.success) !== 1) throw new Error(result.msg || 'Could not save your profile.');
    const updated = mergeSavedProfile(auth.user, changes, result);
    if (passwordChanged) {
      const token = String(result.token ?? result.auth_id ?? '');
      if (!/^[0-9a-f]{64}$/.test(token)) {
        auth.logout();
        return { status: 'reauthenticate', passwordChanged };
      }
      auth.login(updated, token);
    } else {
      auth.setUser(updated);
    }
    return { status: 'saved', passwordChanged };
  } finally {
    activeSaves.delete(userId);
  }
}
