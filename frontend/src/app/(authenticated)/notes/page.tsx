import { NoteListPageTemplate } from "@/features/note/components/server/NoteListPageTemplate";

export default async function NotesPage(props: PageProps<"/notes">) {
  return (
    <NoteListPageTemplate
      title="ノート一覧"
      searchParams={await props.searchParams}
    />
  );
}
