import type { NoteFilters } from "../types";

/**
 * URL定義: docs/global_design/04_screen_design.md「検索クエリ（MVP）」
 * URLではdraft/publish、アプリ内ではDraft/Publishを使うため、ここで相互に変換する。
 */
export function parseNoteFilters(
  searchParams: Record<string, string | string[] | undefined>,
): NoteFilters {
  const filters: NoteFilters = {};

  if (typeof searchParams.q === "string" && searchParams.q.trim()) {
    filters.q = searchParams.q.trim();
  }
  if (searchParams.status === "draft") {
    filters.status = "Draft";
  }
  if (searchParams.status === "publish") {
    filters.status = "Publish";
  }

  return filters;
}

export function toNoteListUrl(pathname: string, filters: NoteFilters): string {
  const params = new URLSearchParams();
  if (filters.q) {
    params.set("q", filters.q);
  }
  if (filters.status) {
    params.set("status", filters.status.toLowerCase());
  }

  const query = params.toString();
  return query ? `${pathname}?${query}` : pathname;
}
