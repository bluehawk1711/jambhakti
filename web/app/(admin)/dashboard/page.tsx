"use client";

import { useMemo } from "react";

import { ContentBreakdown } from "@/components/admin/dashboard/content-breakdown";
import { RecentUsers } from "@/components/admin/dashboard/recent-users";
import { StatCards } from "@/components/admin/dashboard/stat-cards";
import { TopSongs } from "@/components/admin/dashboard/top-songs";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/motion/tabs";
import { ChartAreaInteractive } from "@/components/chart-area-interactive";
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from "@/components/ui/card";
import { Skeleton } from "@/components/ui/skeleton";
import { useDashboard } from "@/lib/queries";

export default function DashboardPage() {
  const { data, isPending, isError, refetch, isFetching } = useDashboard();

  const registrationSeries = useMemo(
    () =>
      (data?.registrations ?? []).map((point) => ({
        date: point.month,
        desktop: point.count,
        mobile: 0,
      })),
    [data],
  );

  if (isPending) {
    return (
      <div className="space-y-4">
        <Skeleton className="h-9 w-56" />
        <div className="grid grid-cols-2 gap-4 lg:grid-cols-3 2xl:grid-cols-6">
          {Array.from({ length: 6 }).map((_, i) => (
            <Skeleton key={i} className="h-32" />
          ))}
        </div>
        <Skeleton className="h-72" />
      </div>
    );
  }

  if (isError || !data) {
    return (
      <div className="flex flex-col items-center gap-3 py-24 text-center">
        <p className="text-sm text-muted-foreground">
          Could not load the dashboard — is the backend running on :8000?
        </p>
        <button
          type="button"
          onClick={() => void refetch()}
          className="rounded-md bg-primary px-4 py-2 text-sm font-medium text-primary-foreground"
        >
          Retry
        </button>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold tracking-tight">Dashboard</h1>
        <p className="text-sm text-muted-foreground">
          {data.system.app_name} v{data.system.app_version} ·{" "}
          {isFetching ? "refreshing…" : "live overview"}
        </p>
      </div>

      <StatCards counts={data.counts} activeUsers={data.active_users} />

      <ChartAreaInteractive
        monthly
        data={registrationSeries}
        title="New listeners"
        subtitle="Registrations over the last 12 months"
      />

      <Tabs defaultValue="overview">
        <TabsList>
          <TabsTrigger value="overview">Overview</TabsTrigger>
          <TabsTrigger value="content">Content</TabsTrigger>
          <TabsTrigger value="community">Community</TabsTrigger>
        </TabsList>

        <TabsContent value="overview">
          <div className="grid grid-cols-1 gap-4 xl:grid-cols-5">
            <Card className="overflow-visible xl:col-span-3">
              <CardHeader>
                <CardTitle>Top songs</CardTitle>
                <CardDescription>Ranked by lifetime plays</CardDescription>
              </CardHeader>
              <CardContent>
                <TopSongs songs={data.top_songs} />
              </CardContent>
            </Card>
            <Card className="xl:col-span-2">
              <CardHeader>
                <CardTitle>Latest listeners</CardTitle>
                <CardDescription>Accounts + moderation queue</CardDescription>
              </CardHeader>
              <CardContent>
                <RecentUsers users={data.recent_users} moderation={data.moderation} />
              </CardContent>
            </Card>
          </div>
        </TabsContent>

        <TabsContent value="content">
          <Card>
            <CardHeader>
              <CardTitle>Library breakdown</CardTitle>
              <CardDescription>
                {data.counts.songs} songs · {data.counts.artists} artists ·{" "}
                {data.counts.albums} albums · {data.counts.playlists} playlists ·{" "}
                {data.counts.banners} banners
              </CardDescription>
            </CardHeader>
            <CardContent>
              <ContentBreakdown />
            </CardContent>
          </Card>
        </TabsContent>

        <TabsContent value="community">
          <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Reports</CardTitle>
                <CardDescription>Songs listeners flagged</CardDescription>
              </CardHeader>
              <CardContent className="text-3xl font-semibold tabular-nums">
                {data.moderation.reports}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Suggestions</CardTitle>
                <CardDescription>Requested songs to review</CardDescription>
              </CardHeader>
              <CardContent className="text-3xl font-semibold tabular-nums">
                {data.moderation.suggestions}
              </CardContent>
            </Card>
            <Card>
              <CardHeader>
                <CardTitle className="text-base">Email</CardTitle>
                <CardDescription>SMTP configured for alerts</CardDescription>
              </CardHeader>
              <CardContent className="text-3xl font-semibold">
                {data.system.smtp_configured ? "Yes" : "No"}
              </CardContent>
            </Card>
          </div>
        </TabsContent>
      </Tabs>
    </div>
  );
}
