"use client";

import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { onAuthStateChanged, signOut } from "firebase/auth";
import { auth } from "@/app/firebase";
import BrandLogo from "@/app/components/BrandLogo";
import Icon from "@/app/components/Icon";

const navigation = [
  { label: "Dashboard", href: "/admin/dashboard", icon: "dashboard" },
  { label: "Categories", href: "/admin/categories", icon: "categories" },
  { label: "Menu Items", href: "/admin/menu-items", icon: "menu" },
  { label: "Settings", href: "/admin/settings", icon: "settings" },
];

export default function AdminShell({ title, description, action, children }) {
  const router = useRouter();
  const pathname = usePathname();
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);
  const [loggingOut, setLoggingOut] = useState(false);

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (currentUser) => {
      if (!currentUser) {
        const next = encodeURIComponent(pathname || "/admin/dashboard");
        router.replace(`/admin/login?next=${next}`);
        return;
      }

      setUser(currentUser);
      setLoading(false);
    });

    return unsubscribe;
  }, [pathname, router]);

  const logout = async () => {
    try {
      setLoggingOut(true);
      await signOut(auth);
      router.replace("/admin/login");
    } finally {
      setLoggingOut(false);
    }
  };

  if (loading) {
    return (
      <main className="grid min-h-screen place-items-center bg-white">
        <div className="text-center">
          <div className="mx-auto h-8 w-8 animate-spin rounded-full border-2 border-neutral-200 border-t-[#d91f4a]" />
          <p className="mt-3 text-sm text-neutral-500">Checking admin session...</p>
        </div>
      </main>
    );
  }

  return (
    <div className="min-h-screen bg-white text-neutral-900">
      <div className="mx-auto flex min-h-screen max-w-[1680px]">
        <aside className="sticky top-0 hidden h-screen w-60 shrink-0 flex-col border-r border-neutral-200 bg-white px-4 py-5 lg:flex">
          <Link href="/admin/dashboard" className="px-2 pb-5">
            <BrandLogo className="h-auto w-40" priority />
          </Link>

          <nav className="mt-2 space-y-1">
            {navigation.map((item) => {
              const active = pathname === item.href;
              return (
                <Link
                  key={item.href}
                  href={item.href}
                  className={`flex items-center gap-3 rounded-lg px-3 py-2.5 text-sm font-semibold transition ${
                    active
                      ? "bg-[#fff0f3] text-[#c71740]"
                      : "text-neutral-600 hover:bg-neutral-50 hover:text-neutral-900"
                  }`}
                >
                  <Icon name={item.icon} className="h-4 w-4" />
                  {item.label}
                </Link>
              );
            })}
          </nav>

          <div className="mt-auto border-t border-neutral-100 pt-4">
            <p className="truncate px-2 text-xs text-neutral-500">{user?.email}</p>
            <button
              onClick={logout}
              disabled={loggingOut}
              className="mt-3 flex w-full items-center justify-center gap-2 rounded-lg border border-neutral-200 bg-white px-3 py-2.5 text-sm font-semibold text-neutral-600 transition hover:bg-neutral-50 hover:text-neutral-900 disabled:opacity-60"
            >
              <Icon name="logout" className="h-4 w-4" />
              {loggingOut ? "Logging out..." : "Logout"}
            </button>
          </div>
        </aside>

        <div className="min-w-0 flex-1">
          <div className="sticky top-0 z-30 border-b border-neutral-200 bg-white lg:hidden">
            <div className="flex items-center justify-between px-4 py-3">
              <BrandLogo className="h-auto w-32" priority />
              <button onClick={logout} className="rounded-lg border border-neutral-200 p-2 text-neutral-500" aria-label="Logout">
                <Icon name="logout" className="h-4 w-4" />
              </button>
            </div>
            <nav className="flex gap-1 overflow-x-auto border-t border-neutral-100 px-3 py-2">
              {navigation.map((item) => {
                const active = pathname === item.href;
                return (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`whitespace-nowrap rounded-lg px-3 py-2 text-xs font-semibold ${
                      active ? "bg-[#fff0f3] text-[#c71740]" : "text-neutral-600"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>
          </div>

          <main className="px-4 py-6 sm:px-6 lg:px-8">
            <div className="mx-auto max-w-[1320px]">
              <section className="mb-6 flex flex-col justify-between gap-4 border-b border-neutral-100 pb-5 sm:flex-row sm:items-end">
                <div>
                  <p className="text-xs font-semibold uppercase tracking-[0.18em] text-[#d91f4a]">Griller Admin</p>
                  <h1 className="mt-1.5 text-2xl font-extrabold tracking-tight sm:text-3xl">{title}</h1>
                  {description ? <p className="mt-1.5 max-w-3xl text-sm leading-6 text-neutral-500">{description}</p> : null}
                </div>
                {action}
              </section>
              {children}
            </div>
          </main>
        </div>
      </div>
    </div>
  );
}
