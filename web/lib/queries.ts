/**
 * React Query hooks over the admin API.
 *
 * Cache policy: lists are fresh for 30s (the "API cache"), mutations
 * invalidate the affected keys so tables/cards refresh without a reload.
 */

import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { useDeferredValue, useState } from "react";

import { apiGet, apiPost } from "@/lib/api";
import { useResetPageOnFilterChange, useUrlPage } from "@/lib/use-url-page";
import type {
  Category,
  DashboardData,
  FormOptions,
  GlobalSearchResult,
  LoginResponse,
  Paged,
  PushDryRunResult,
  PushHistoryRow,
  PushSendResult,
  PushSettings,
  ReportRow,
  SettingsPayload,
  SettingsSection,
  Song,
  SuggestionRow,
  UserRow,
} from "@/lib/types";

export const queryKeys = {
  dashboard: ["dashboard"] as const,
  songs: (params: Record<string, unknown>) => ["songs", params] as const,
  categories: (params: EntityListParams) => ["categories", params] as const,
  users: (params: Record<string, unknown>) => ["users", params] as const,
  reports: (params: Record<string, unknown>) => ["reports", params] as const,
  suggestions: (params: Record<string, unknown>) => ["suggestions", params] as const,
  formOptions: ["form-options"] as const,
  globalSearch: (q: string) => ["global-search", q] as const,
  pushSettings: ["push-settings"] as const,
  pushHistory: (params: Record<string, unknown>) => ["push-history", params] as const,
  settings: ["settings"] as const,
};

const FRESH = 30_000;

// ---------------------------------------------------------------- reads

export function useDashboard() {
  return useQuery({
    queryKey: queryKeys.dashboard,
    queryFn: () => apiGet<DashboardData>("dashboard"),
    staleTime: FRESH,
  });
}

export function useSongs(params: {
  page?: number;
  per_page?: number;
  search?: string;
  cat_id?: number;
  album_id?: number | undefined;
  status?: number | "";
}) {
  return useQuery({
    queryKey: queryKeys.songs(params),
    queryFn: () => apiGet<Paged<Song>>("list_songs", params),
    staleTime: FRESH,
  });
}

export function useCategories(params: EntityListParams = {}) {
  return useQuery({
    queryKey: queryKeys.categories(params),
    queryFn: () => apiGet<Paged<Category>>("list_categories", { per_page: 100, ...params }),
    staleTime: FRESH,
  });
}

export interface EntityListParams {
  page?: number;
  per_page?: number;
  search?: string;
  /** Comma-separated ids — resolves selected rows for editable lists. */
  ids?: string;
}

/**
 * Server-driven list state for the entity pages: local search box (debounced
 * via useDeferredValue) + page number synced to `?page=` in the URL.
 *
 * `table` keys the query cache (row-save invalidation matches `[table]`);
 * the API action is the corresponding `list_<table>` endpoint.
 */
export function useEntityList<T>(
  table: string,
  perPage = 20,
  /** Extra server params (e.g. `{ status: 1 }` for the Visible/Hidden chips). */
  extra?: Record<string, string | number>,
) {
  const [search, setSearch] = useState("");
  const deferredSearch = useDeferredValue(search);
  const [page, setPage] = useUrlPage();
  useResetPageOnFilterChange(setPage, [deferredSearch]);

  const term = deferredSearch.trim();
  const params = { page, per_page: perPage, search: term, ...extra };
  const query = useQuery({
    queryKey: [table, params],
    queryFn: () => apiGet<Paged<T>>(`list_${table}`, params),
    staleTime: FRESH,
  });

  return {
    query,
    search,
    setSearch,
    page,
    setPage,
    totalPages: query.data?.total_pages ?? 1,
    total: query.data?.total,
  };
}

export function useUsers(params: {
  page?: number;
  per_page?: number;
  search?: string;
  status?: number | undefined;
}) {
  return useQuery({
    queryKey: queryKeys.users(params),
    queryFn: () => apiGet<Paged<UserRow>>("list_users", params),
    staleTime: FRESH,
  });
}

export function useReports(params: { page?: number; per_page?: number }) {
  return useQuery({
    queryKey: queryKeys.reports(params),
    queryFn: () => apiGet<Paged<ReportRow>>("list_reports", params),
    staleTime: FRESH,
  });
}

export function useSuggestions(params: { page?: number; per_page?: number }) {
  return useQuery({
    queryKey: queryKeys.suggestions(params),
    queryFn: () => apiGet<Paged<SuggestionRow>>("list_suggestions", params),
    staleTime: FRESH,
  });
}

export function useFormOptions() {
  return useQuery({
    queryKey: queryKeys.formOptions,
    queryFn: () => apiGet<FormOptions>("form_options"),
    staleTime: 5 * 60_000,
  });
}

export function useGlobalSearch(q: string) {
  return useQuery({
    queryKey: queryKeys.globalSearch(q),
    queryFn: () => apiGet<GlobalSearchResult>("search_global", { q }),
    enabled: q.trim().length >= 2,
    staleTime: 15_000,
  });
}

// ---------------------------------------------------------------- auth

export function useLogin() {
  return useMutation({
    mutationFn: (vars: { username: string; password: string }) =>
      apiPost<LoginResponse>("login", vars),
  });
}

/** Email a temporary admin password and sign out every existing session. */
/** Step 1: request a reset code by email. Never changes the password. */
export function useAdminForgotPassword() {
  return useMutation({
    mutationFn: (identifier: string) =>
      apiPost<{ sent: boolean }>("forgot_password", { identifier }),
  });
}

/** Step 2: confirm the emailed code and set a new password. */
export function useAdminResetPassword() {
  return useMutation({
    mutationFn: (vars: { identifier: string; code: string; newPassword: string }) =>
      apiPost<{ reset: boolean }>("reset_password", {
        identifier: vars.identifier,
        code: vars.code,
        new_password: vars.newPassword,
      }),
  });
}

/** Change the signed-in admin's password; other sessions are revoked. */
export function useChangePassword() {
  return useMutation({
    mutationFn: (vars: { currentPassword: string; newPassword: string }) =>
      apiPost<{ changed: boolean; other_sessions_revoked: boolean }>("change_password", {
        current_password: vars.currentPassword,
        new_password: vars.newPassword,
      }),
  });
}

export function useLogout() {
  return useMutation({ mutationFn: () => apiPost<{ revoked: boolean }>("logout") });
}

// ---------------------------------------------------------------- writes

export type RowSaveVars = {
  table: string;
  id?: number;
  fields: Record<string, string | number>;
  image?: File | null;
};

/** Generic create/update for whitelisted entity tables (Sheet forms). */
export function useRowSave() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ table, id, fields, image }: RowSaveVars) => {
      const form = new FormData();
      form.set("table", table);
      if (id) form.set("id", String(id));
      for (const [key, value] of Object.entries(fields)) form.set(key, String(value));
      if (image) form.set("image", image);
      return apiPost<{ id: number }>("row_save", form);
    },
    onSuccess: (_data, vars) => {
      void qc.invalidateQueries({ queryKey: [vars.table] });
      void qc.invalidateQueries({ queryKey: queryKeys.dashboard });
      void qc.invalidateQueries({ queryKey: queryKeys.formOptions });
    },
  });
}

export function useRowDelete() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { table: string; id: number }) =>
      apiPost<{ deleted: boolean }>("row_delete", vars),
    onSuccess: (_d, vars) => {
      void qc.invalidateQueries({ queryKey: [vars.table] });
      void qc.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useRowStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { table: string; id: number; status: number }) =>
      apiPost<{ status: number }>("row_status", vars),
    onSuccess: (_d, vars) => {
      void qc.invalidateQueries({ queryKey: [vars.table] });
      void qc.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export type SongSaveVars = {
  id?: number;
  fields: {
    mp3_title: string;
    cat_id: number;
    album_id: number;
    mp3_type: string;
    mp3_url?: string;
    mp3_duration?: string;
    mp3_artist?: string;
    mp3_description?: string;
    status: number;
  };
  audio?: File | null;
  thumbnail?: File | null;
};

export function useSongSave() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: ({ id, fields, audio, thumbnail }: SongSaveVars) => {
      const form = new FormData();
      if (id) form.set("id", String(id));
      for (const [key, value] of Object.entries(fields)) form.set(key, String(value ?? ""));
      if (audio) form.set("mp3_local", audio);
      if (thumbnail) form.set("mp3_thumbnail", thumbnail);
      return apiPost<{ id: number }>("song_save", form);
    },
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["songs"] });
      void qc.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

/**
 * A playable URL for one song, fetched when the admin presses play.
 *
 * Local files are streamed through a signed, expiring stream.php link, so the
 * catalogue list cannot carry the URL — it would be stale by the time
 * anybody plays it.
 */
export function useSongAudio() {
  return useMutation({
    mutationFn: (id: number) =>
      apiGet<{ url: string; type: string; title: string }>("song_audio", { id }),
  });
}

export function useSongDelete() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (id: number) => apiPost<{ deleted: boolean }>("song_delete", { id }),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["songs"] });
      void qc.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

export function useUserStatus() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { id: number; status: number }) =>
      apiPost<{ status: number }>("user_status", vars),
    onSuccess: () => {
      void qc.invalidateQueries({ queryKey: ["users"] });
      void qc.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}

// ---------------------------------------------------------------- push (Phase F)

export function usePushSettings() {
  return useQuery({
    queryKey: queryKeys.pushSettings,
    queryFn: () => apiGet<PushSettings>("push_settings"),
    staleTime: 60_000,
  });
}

export type PushSettingsVars = {
  apns_key_id?: string;
  apns_team_id?: string;
  apns_bundle_id?: string;
  apns_environment?: "production" | "sandbox";
  fcm_service_account?: File | null;
  apns_key?: File | null;
};

export function useSavePushSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: PushSettingsVars) => {
      const form = new FormData();
      if (vars.apns_key_id !== undefined) form.set("apns_key_id", vars.apns_key_id);
      if (vars.apns_team_id !== undefined) form.set("apns_team_id", vars.apns_team_id);
      if (vars.apns_bundle_id !== undefined) form.set("apns_bundle_id", vars.apns_bundle_id);
      if (vars.apns_environment) form.set("apns_environment", vars.apns_environment);
      if (vars.fcm_service_account) form.set("fcm_service_account", vars.fcm_service_account);
      if (vars.apns_key) form.set("apns_key", vars.apns_key);
      return apiPost<PushSettings>("push_settings", form);
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: queryKeys.pushSettings }),
  });
}

export function usePushHistory(params: { page?: number; per_page?: number }) {
  return useQuery({
    queryKey: queryKeys.pushHistory(params),
    queryFn: () => apiGet<Paged<PushHistoryRow>>("push_history", params),
    staleTime: 10_000,
  });
}

export type PushSendVars = {
  title: string;
  message: string;
  cat_id?: number;
  artist_id?: number;
  album_id?: number;
  song_id?: number;
  external_link?: string;
  image?: File | null;
  dry_run?: boolean;
};

/** Manual push send. Always multipart — the backend accepts FormData for every field. */
export function usePushSend() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: PushSendVars): Promise<PushSendResult | PushDryRunResult> => {
      const form = new FormData();
      form.set("title", vars.title);
      form.set("message", vars.message);
      if (vars.cat_id) form.set("cat_id", String(vars.cat_id));
      if (vars.artist_id) form.set("artist_id", String(vars.artist_id));
      if (vars.album_id) form.set("album_id", String(vars.album_id));
      if (vars.song_id) form.set("song_id", String(vars.song_id));
      if (vars.external_link) form.set("external_link", vars.external_link);
      if (vars.dry_run) form.set("dry_run", "1");
      if (vars.image) form.set("image", vars.image);
      return apiPost<PushSendResult | PushDryRunResult>("push_send", form);
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: ["push-history"] }),
  });
}

// ---------------------------------------------------------------- settings (Phase E)

export function useSettings() {
  return useQuery({
    queryKey: queryKeys.settings,
    queryFn: () => apiGet<SettingsPayload>("settings"),
    staleTime: 60_000,
  });
}

/** Save one whitelisted section (app/download/admob/api/privacy/update/smtp).
 *  `logo` triggers a multipart save so the app section can take a file too. */
export function useSaveSettings() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { section: string; fields: SettingsSection; logo?: File | null }) => {
      if (vars.logo) {
        const form = new FormData();
        form.set("section", vars.section);
        form.set("fields", JSON.stringify(vars.fields));
        form.set("app_logo", vars.logo);
        return apiPost<{ section: string; updated: string[] }>("settings", form);
      }
      return apiPost<{ section: string; updated: string[] }>("settings", {
        section: vars.section,
        fields: vars.fields,
      });
    },
    onSuccess: () => void qc.invalidateQueries({ queryKey: queryKeys.settings }),
  });
}

/** Send a test email with the stored SMTP config (optional recipient). */
export function useSmtpTest() {
  return useMutation({
    mutationFn: (vars: { to?: string }) =>
      apiPost<{ sent: boolean; to: string }>("smtp_test", vars),
  });
}

export function useModerationDelete() {
  const qc = useQueryClient();
  return useMutation({
    mutationFn: (vars: { type: "report" | "suggestion"; id: number }) =>
      apiPost<{ deleted: boolean }>("moderation_delete", vars),
    onSuccess: (_d, vars) => {
      void qc.invalidateQueries({ queryKey: vars.type === "report" ? ["reports"] : ["suggestions"] });
      void qc.invalidateQueries({ queryKey: queryKeys.dashboard });
    },
  });
}
