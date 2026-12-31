"use client";

import type { NoteFilters } from "../../../types";
import { NoteListPresenter } from "./NoteListPresenter";
import { useNoteList } from "./useNoteList";

type NoteListContainerProps = {
  title: string;
  filters: NoteFilters;
};

export function NoteListContainer({ title, filters }: NoteListContainerProps) {
  const { notes, isLoading, isError, isPending, updateFilters } =
    useNoteList(filters);

  return (
    <NoteListPresenter
      title={title}
      notes={notes}
      filters={filters}
      isLoading={isLoading}
      isError={isError}
      isPending={isPending}
      onFiltersChange={updateFilters}
    />
  );
}
