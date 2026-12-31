"use client";

import type { NoteResponse } from "@/external/dto/note/note-dto";
import { Button } from "@/shared/components/ui/button";
import { cn } from "@/shared/lib/utils";
import type { NoteFilters } from "../../../types";

type NoteListPresenterProps = {
  title: string;
  notes: NoteResponse[];
  filters: NoteFilters;
  isLoading: boolean;
  isError: boolean;
  isPending: boolean;
  onFiltersChange: (filters: NoteFilters) => void;
};

const STATUS_OPTIONS = [
  { label: "すべて", value: undefined },
  { label: "Draft", value: "Draft" },
  { label: "Publish", value: "Publish" },
] as const;

// サーバーとブラウザで表示がずれないよう、タイムゾーンを固定する
const dateFormatter = new Intl.DateTimeFormat("ja-JP", {
  dateStyle: "medium",
  timeStyle: "short",
  timeZone: "Asia/Tokyo",
});

export function NoteListPresenter({
  title,
  notes,
  filters,
  isLoading,
  isError,
  isPending,
  onFiltersChange,
}: NoteListPresenterProps) {
  return (
    <div className="space-y-6">
      <h1 className="font-semibold text-xl">{title}</h1>

      <div className="flex flex-wrap items-center gap-4">
        <search>
          <form
            // 「戻る」などでURLが変わったとき、入力欄の表示もURLに合わせる
            key={filters.q ?? ""}
            className="flex gap-2"
            onSubmit={(event) => {
              event.preventDefault();
              const q = new FormData(event.currentTarget).get("q");
              onFiltersChange({
                ...filters,
                q: typeof q === "string" ? q.trim() : undefined,
              });
            }}
          >
            <input
              type="search"
              name="q"
              defaultValue={filters.q}
              aria-label="タイトルで検索"
              placeholder="タイトルで検索"
              className="h-9 w-64 rounded-md border border-input bg-transparent px-3 text-sm outline-none focus-visible:ring-2 focus-visible:ring-ring"
            />
            <Button type="submit" variant="outline">
              検索
            </Button>
          </form>
        </search>

        <fieldset className="flex gap-1">
          <legend className="sr-only">ステータスで絞り込み</legend>
          {STATUS_OPTIONS.map(({ label, value }) => (
            <Button
              key={label}
              type="button"
              size="sm"
              variant={filters.status === value ? "secondary" : "ghost"}
              aria-pressed={filters.status === value}
              onClick={() => onFiltersChange({ ...filters, status: value })}
            >
              {label}
            </Button>
          ))}
        </fieldset>
      </div>

      <div className={cn(isPending && "opacity-60")} aria-busy={isPending}>
        <NoteListBody notes={notes} isLoading={isLoading} isError={isError} />
      </div>
    </div>
  );
}

function NoteListBody({
  notes,
  isLoading,
  isError,
}: Pick<NoteListPresenterProps, "notes" | "isLoading" | "isError">) {
  if (isLoading) {
    return <p className="text-muted-foreground text-sm">読み込み中です</p>;
  }
  if (isError) {
    return (
      <p role="alert" className="text-destructive text-sm">
        ノートを取得できませんでした。ページを再読み込みしてください。
      </p>
    );
  }
  if (notes.length === 0) {
    return (
      <p className="text-muted-foreground text-sm">
        該当するノートはありません
      </p>
    );
  }

  return (
    <ul className="divide-y rounded-lg border">
      {notes.map((note) => (
        <li key={note.id} className="flex items-center gap-4 px-4 py-3">
          <span className="min-w-0 flex-1 truncate font-medium">
            {note.title}
          </span>
          <span className="rounded-md bg-secondary px-2 py-0.5 text-secondary-foreground text-xs">
            {note.status}
          </span>
          <time
            dateTime={note.updatedAt}
            className="text-muted-foreground text-sm tabular-nums"
          >
            {dateFormatter.format(new Date(note.updatedAt))}
          </time>
        </li>
      ))}
    </ul>
  );
}
