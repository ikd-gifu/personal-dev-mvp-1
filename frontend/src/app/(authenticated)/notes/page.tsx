import { NoteListPageTemplate } from "@/features/note/components/server/NoteListPageTemplate";

export default async function NotesPage(props: PageProps<"/notes">) {
  return <NoteListPageTemplate searchParams={await props.searchParams} />;
}
