import { getAuthenticatedSessionServer } from "@/features/auth/servers/redirect.server";
import { HeaderContainer } from "@/shared/components/layout/client/Header";
import { Sidebar } from "@/shared/components/layout/client/Sidebar";

export async function AuthenticatedLayoutWrapper({
  children,
}: {
  children: React.ReactNode;
}) {
  await getAuthenticatedSessionServer();

  return (
    <>
      <HeaderContainer />
      <div className="flex flex-1">
        <Sidebar />
        <main className="min-w-0 flex-1 p-6">{children}</main>
      </div>
    </>
  );
}
