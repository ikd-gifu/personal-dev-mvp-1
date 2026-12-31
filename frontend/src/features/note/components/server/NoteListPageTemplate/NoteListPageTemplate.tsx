import { dehydrate, HydrationBoundary } from "@tanstack/react-query";
import { listNotesQuery } from "@/external/handler/note/note.query.server";
import { getAuthenticatedSessionServer } from "@/features/auth/servers/redirect.server";
import { getQueryClient } from "@/shared/lib/query-client";
import { parseNoteFilters } from "../../../lib/filters";
import { noteKeys } from "../../../queries/keys";
import { NoteListContainer } from "../../client/NoteList";

type NoteListPageTemplateProps = {
  searchParams: Record<string, string | string[] | undefined>;
};

export async function NoteListPageTemplate({
  searchParams,
}: NoteListPageTemplateProps) {
  const { account } = await getAuthenticatedSessionServer();
  const filters = parseNoteFilters(searchParams);

  const queryClient = getQueryClient();
  await queryClient.prefetchQuery({
    queryKey: noteKeys.list(filters),
    queryFn: () => listNotesQuery(filters, account.id),
  });

  return (
    <HydrationBoundary state={dehydrate(queryClient)}>
      <NoteListContainer title="ノート一覧" filters={filters} />
    </HydrationBoundary>
  );
}
