import type { ListNotesRequest } from "@/external/dto/note/note-dto";

/**
 * 一覧の絞り込み条件。
 * q・statusはURLで指定する。ownerIdはマイノートでサーバーが設定し、URLには載せない。
 */
export type NoteFilters = Pick<ListNotesRequest, "q" | "status" | "ownerId">;
