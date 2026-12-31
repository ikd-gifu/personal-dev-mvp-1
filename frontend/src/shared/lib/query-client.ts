import { QueryClient } from "@tanstack/react-query";

/**
 * 実装方針: frontend/docs/06_tanstack_query.md「QueryClient生成」
 */
const createQueryClient = () =>
  new QueryClient({
    defaultOptions: {
      queries: {
        staleTime: 0,
        gcTime: 5 * 60 * 1000,
        retry: 1,
        refetchOnWindowFocus: false,
      },
    },
  });

let browserQueryClient: QueryClient | undefined;

export const getQueryClient = () => {
  // サーバーでは毎回新しく作る（別のユーザーのデータが混ざるのを防ぐ）
  if (typeof window === "undefined") {
    return createQueryClient();
  }

  if (!browserQueryClient) {
    browserQueryClient = createQueryClient();
  }
  return browserQueryClient;
};
