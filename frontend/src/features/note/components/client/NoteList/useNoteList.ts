"use client";

import { usePathname, useRouter } from "next/navigation";
import { useCallback, useTransition } from "react";
import { useNoteListQuery } from "../../../hooks/useNoteListQuery";
import { toNoteListUrl } from "../../../lib/filters";
import type { NoteFilters } from "../../../types";

/**
 * 絞り込み条件はURLを正とし、このフックでは状態を持たない
 * （再読み込みやURLの共有でも同じ一覧が表示されるようにするため）。
 */
export function useNoteList(filters: NoteFilters) {
  const router = useRouter();
  const pathname = usePathname();
  const [isPending, startTransition] = useTransition();
  const { data, isLoading, isError } = useNoteListQuery(filters);

  const updateFilters = useCallback(
    (nextFilters: NoteFilters) => {
      startTransition(() => {
        router.push(toNoteListUrl(pathname, nextFilters));
      });
    },
    [router, pathname],
  );

  return { notes: data ?? [], isLoading, isError, isPending, updateFilters };
}
