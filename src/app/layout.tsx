import { Glyph } from "@/components/icons";
import type { Metadata, Viewport } from "next";
import Link from "next/link";
import "./globals.css";
import { currentUser } from "@/lib/auth";
import { one } from "@/lib/db";

export const metadata: Metadata = {
  metadataBase: new URL(process.env.SITE_URL || "http://localhost:3000"),
  title: { default: "MultiStore — Everything Digital. One Marketplace.", template: "%s · MultiStore" },
  description: "Discover apps, games, websites, books and more. Publish your creations for free.",
};
export const viewport: Viewport = { themeColor: "#01875f" };
export const dynamic = "force-dynamic";

export default async function Root({ children }: { children: React.ReactNode }) {
  const me = await currentUser();
  const unread = me ? (await one<{ n: number }>("select count(*)::int n from notifications where user_id=$1 and not read", [me.id]))!.n : 0;
  const nav = [["/", "Home"], ["/explore", "Explore"], ["/explore?category=apps", "Apps"], ["/explore?category=games", "Games"],
    ["/explore?category=websites", "Websites"], ["/explore?category=books", "Books"], ["/explore?category=videos", "Videos"]];
  const tabs = [["/", "home", "Home"], ["/explore?category=games", "games", "Games"], ["/explore?category=apps", "apps", "Apps"], ["/library", "heart", "Library"], [me ? "/settings" : "/login", "user", me ? "You" : "Sign in"]];
  return (
    <html lang="en">
      <body className="pb-20 md:pb-0">
        <header className="sticky top-0 z-10 border-b border-line bg-bg/90 backdrop-blur">
          <div className="mx-auto flex max-w-6xl items-center gap-4 px-4 py-3">
            <Link href="/" className="flex items-center gap-2">
              <img src="/brand/multistore.svg" alt="" className="h-9 w-8" />
              <span className="leading-none"><span className="block text-lg font-bold">MultiStore</span><span className="block text-[10px] text-mute">by Multimax</span></span>
            </Link>
            <nav className="hidden gap-4 text-sm text-mute lg:flex">{nav.map(([h, l]) => <Link key={l} href={h} className="hover:text-ink">{l}</Link>)}</nav>
            <form action="/explore" role="search" className="ml-auto min-w-0 flex-1 md:max-w-96"><input name="q" aria-label="Search" placeholder="Search…" className="input !rounded-full !bg-line/40 !py-1.5 !px-4" /></form>
            <Link href="/publish" aria-label="Publish your product" className="md:hidden"><Glyph name="plus" className="size-6" /></Link>
            {me ? <>
              <Link href="/notifications" className="relative" aria-label={`Notifications, ${unread} unread`}><Glyph name="bell" className="size-6" />{unread > 0 && <span className="absolute -top-2 -right-2 rounded-full bg-brand px-1.5 text-[10px] font-bold text-on-brand">{unread > 99 ? "99+" : unread}</span>}</Link>
              <div className="hidden items-center gap-3 text-sm md:flex">
                <Link href="/library">Library</Link><Link href="/dashboard">My products</Link>{me.role === "admin" && <Link href="/admin">Admin</Link>}<Link href="/settings">{me.handle}</Link>
              </div>
            </> : <Link href="/login" className="hidden text-sm md:block">Sign In</Link>}
            <Link href="/publish" className="btn hidden !min-h-9 md:inline-flex">Publish Your Product</Link>
          </div>
        </header>
        <main className="mx-auto max-w-6xl px-4 py-6">{children}</main>
        <footer className="mx-auto mt-16 max-w-6xl border-t border-line px-4 py-8 text-sm text-mute">
          <p className="flex items-center gap-3"><img src="/brand/multimax.svg" alt="" className="h-10 w-9" /><span><b className="block tracking-wide text-ink">MULTIMAX</b><span className="text-xs">BEYOND TECH. BEYOND LIMITS.</span></span></p>
          <p className="mt-3">MultiStore is a Multimax product. Your Creations. Your Platform. Your World. Publishing is free.</p>
        </footer>
        <nav aria-label="Main" className="fixed inset-x-0 bottom-0 z-10 grid grid-cols-5 border-t border-line bg-card pb-[env(safe-area-inset-bottom)] md:hidden">
          {tabs.map(([h, i, l]) => <Link key={l} href={h} className="flex flex-col items-center py-2 text-xs"><Glyph name={i} className="mb-0.5 size-6" />{l}</Link>)}
        </nav>
      </body>
    </html>
  );
}
