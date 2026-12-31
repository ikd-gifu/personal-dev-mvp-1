import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { listNotesQuery } from "@/external/handler/note/note.query.server";
import { getAuthenticatedSessionServer } from "@/features/auth/servers/redirect.server";
import { getQueryClient } from "@/shared/lib/query-client";
import { parseNoteFilters } from "../../../lib/filters";
import { noteKeys } from "../../../queries/keys";
import type { NoteFilters } from "../../../types";
import { NoteListContainer } from "../../client/NoteList";

type NoteListPageTemplateProps = {
  title: string;
  /** trueの場合、ログイン中のユーザーが所有するノートだけを表示する */
  onlyMine?: boolean;
  searchParams: Record<string, string | string[] | undefined>;
};

export async function NoteListPageTemplate({
  title,
  onlyMine = false,
  searchParams,
}: NoteListPageTemplateProps) {
  const { account } = await getAuthenticatedSessionServer();
  const filters: NoteFilters = {
    ...parseNoteFilters(searchParams),
    ...(onlyMine && { ownerId: account.id }),
  };

  const queryClient = getQueryClient();
  await queryClient.prefetchQuery({
    queryKey: noteKeys.list(filters),
    queryFn: () => listNotesQuery(filters, account.id),
  });

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <NoteListContainer title={title} filters={filters} />
    </HydrationBoundary>
  );
}
