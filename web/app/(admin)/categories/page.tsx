"use client";

import { EntityCrudPage } from "@/components/admin/entity-crud-page";
import { useEntityList } from "@/lib/queries";
import type { Category } from "@/lib/types";
import { useAutoNew } from "@/lib/use-auto-new";

export default function CategoriesPage() {
  const list = useEntityList<Category>("categories");
  const autoOpenNew = useAutoNew();

  return (
    <EntityCrudPage
      title="Categories"
      subtitle="Browse sections shown in the app"
      table="categories"
      rows={list.query.data?.rows}
      isLoading={list.query.isPending}
      isError={list.query.isError}
      onRetry={() => void list.query.refetch()}
      nameKey="category_name"
      fields={[
        {
          name: "category_name",
          label: "Category name",
          required: true,
          placeholder: "Devotional",
        },
      ]}
      withStatus
      withImage
      autoOpenNew={autoOpenNew}
      renderMeta={(row) => `${row.song_count} songs`}
      page={list.page}
      totalPages={list.totalPages}
      total={list.total}
      onPageChange={list.setPage}
      search={list.search}
      onSearchChange={list.setSearch}
    />
  );
}
