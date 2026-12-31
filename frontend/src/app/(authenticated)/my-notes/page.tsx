import { NoteListPageTemplate } from "@/features/note/components/server/NoteListPageTemplate";

export default async function MyNotesPage(props: PageProps<"/my-notes">) {
  return (
    <NoteListPageTemplate
      title="マイノート"
      onlyMine
      searchParams={await props.searchParams}
    />
  );
}
