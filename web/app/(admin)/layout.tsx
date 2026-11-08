import { AdminShell } from "@/components/admin/admin-shell";

/**
 * Authenticated app chrome — mounted once for every (admin) route.
 *
 * These pages are statically prerendered (cacheComponents/PPR), which is fine
 * now that the CSP comes from a host allow-list instead of a per-request
 * nonce. The session gate itself lives in proxy.ts; the data is fetched
 * client-side through the BFF.
 */
export default function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return <AdminShell>{children}</AdminShell>;
}
