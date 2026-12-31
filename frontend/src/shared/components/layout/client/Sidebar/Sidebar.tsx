"use client";

import { FileText, NotebookPen } from "lucide-react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { cn } from "@/shared/lib/utils";

/**
 * 用語定義: docs/global_design/04_screen_design.md「グローバル遷移・ナビ」サイドバー
 *
 * Templatesは画面が未実装のため、まだ載せない（リンク切れを防ぐ）。
 */
const NAV_ITEMS = [
  { href: "/notes", label: "Notes", icon: FileText },
  { href: "/my-notes", label: "My Notes", icon: NotebookPen },
];

export function Sidebar() {
  const pathname = usePathname();

  return (
    <aside className="w-52 shrink-0 border-r bg-sidebar text-sidebar-foreground">
      <nav aria-label="メインメニュー" className="sticky top-0 p-3">
        <ul className="space-y-1">
          {NAV_ITEMS.map(({ href, label, icon: Icon }) => {
            const isActive =
              pathname === href || pathname.startsWith(`${href}/`);

            return (
              <li key={href}>
                <Link
                  href={href}
                  aria-current={isActive ? "page" : undefined}
                  className={cn(
                    "flex items-center gap-2 rounded-md px-3 py-2 text-sm outline-none hover:bg-sidebar-accent focus-visible:ring-2 focus-visible:ring-sidebar-ring",
                    isActive && "bg-sidebar-accent font-medium",
                  )}
                >
                  <Icon className="size-4" />
                  {label}
                </Link>
              </li>
            );
          })}
        </ul>
      </nav>
    </aside>
  );
}
