import type { NoteFilters } from "../types";

/**
 * 実装方針: frontend/docs/06_tanstack_query.md「クエリキーの管理」
 */
export const noteKeys = {
  all: ["notes"] as const,
  lists: () => [...noteKeys.all, "list"] as const,
  list: (filters: NoteFilters) => [...noteKeys.lists(), filters] as const,
};
