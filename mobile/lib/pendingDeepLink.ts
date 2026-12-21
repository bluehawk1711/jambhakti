import type { DeepLinkTarget } from '@/lib/deepLinks';

/**
 * Route from a shared deep link that arrived while onboarding or sign-in was
 * still pending. Kept in memory only and consumed once after authentication.
 */
let pendingDeepLink: DeepLinkTarget | null = null;

export function setPendingDeepLink(target: DeepLinkTarget): void {
  pendingDeepLink = {
    type: target.type,
    pathname: target.pathname,
    ...(target.params ? { params: { ...target.params } } : {}),
  };
}

export function takePendingDeepLink(): DeepLinkTarget | null {
  const target = pendingDeepLink;
  pendingDeepLink = null;
  return target;
}
