"use client";

import { useQuery } from "@tanstack/react-query";
import { listNotesAction } from "@/external/handler/note/note.query.action";
import { noteKeys } from "../queries/keys";
import type { NoteFilters } from "../types";

export function useNoteListQuery(filters: NoteFilters) {
  return useQuery({
    queryKey: noteKeys.list(filters),
    queryFn: () => listNotesAction(filters),
  });
}
