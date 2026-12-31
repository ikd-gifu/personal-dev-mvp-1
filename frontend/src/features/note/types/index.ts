import type { ListNotesRequest } from "@/external/dto/note/note-dto";

/** 一覧画面で指定できる絞り込み条件 */
export type NoteFilters = Pick<ListNotesRequest, "q" | "status">;
