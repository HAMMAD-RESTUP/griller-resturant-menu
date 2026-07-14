"use client";

import Link from "next/link";
import { useEffect, useMemo, useState } from "react";
import { collection, onSnapshot } from "firebase/firestore";
import { db } from "@/app/firebase";
import AdminShell from "@/app/components/admin/AdminShell";
import Icon from "@/app/components/Icon";
import Notice from "@/app/components/admin/Notice";
import { formatPrice, sortByOrderThenName } from "@/app/lib/format";

function StatCard({ label, value, note, icon }) {
  return (
    <div className="rounded-2xl border border-neutral-200 bg-white p-5">
      <div className="flex items-start justify-between gap-4">
        <div>
          <p className="text-sm font-semibold text-neutral-500">{label}</p>
          <p className="mt-2 text-3xl font-black tracking-tight text-neutral-950">{value}</p>
          <p className="mt-2 text-xs text-neutral-500">{note}</p>
        </div>
        <div className="grid h-11 w-11 place-items-center rounded-xl bg-red-50 text-red-700"><Icon name={icon} /></div>
      </div>
    </div>
  );
}

export default function DashboardPage() {
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let categoriesReady = false;
    let itemsReady = false;
    const finish = () => categoriesReady && itemsReady && setLoading(false);

    const unsubscribeCategories = onSnapshot(
      collection(db, "categories"),
      (snapshot) => {
        setCategories(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })));
        categoriesReady = true;
        finish();
      },
      (snapshotError) => {
        console.error(snapshotError);
        setError("Dashboard data could not be loaded. Check Firebase configuration and Firestore rules.");
        categoriesReady = true;
        finish();
      },
    );

    const unsubscribeItems = onSnapshot(
      collection(db, "menuItems"),
      (snapshot) => {
        setItems(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })).sort(sortByOrderThenName));
        itemsReady = true;
        finish();
      },
      (snapshotError) => {
        console.error(snapshotError);
        setError("Dashboard data could not be loaded. Check Firebase configuration and Firestore rules.");
        itemsReady = true;
        finish();
      },
    );

    return () => {
      unsubscribeCategories();
      unsubscribeItems();
    };
  }, []);

  const categoryMap = useMemo(
    () => Object.fromEntries(categories.map((category) => [category.id, category.name])),
    [categories],
  );

  const available = items.filter((item) => item.isAvailable !== false).length;
  const soldOut = items.length - available;
  const recentItems = [...items]
    .sort((first, second) => {
      const firstTime = first.updatedAt?.seconds || first.createdAt?.seconds || 0;
      const secondTime = second.updatedAt?.seconds || second.createdAt?.seconds || 0;
      return secondTime - firstTime;
    })
    .slice(0, 6);

  return (
    <AdminShell
      title="Dashboard"
      description="A simple overview of the live restaurant menu and the fastest routes to update it."
      action={
        <Link href="/" target="_blank" className="inline-flex items-center justify-center gap-2 rounded-xl border border-neutral-300 bg-white px-4 py-3 text-sm font-bold text-neutral-800 transition hover:border-neutral-400">
          View public menu <Icon name="external" className="h-4 w-4" />
        </Link>
      }
    >
      <Notice>{error}</Notice>

      <section className="mt-6 grid gap-4 sm:grid-cols-2 xl:grid-cols-4">
        <StatCard label="Categories" value={loading ? "—" : categories.length} note="All menu sections" icon="categories" />
        <StatCard label="Menu items" value={loading ? "—" : items.length} note="Complete item catalogue" icon="menu" />
        <StatCard label="Available" value={loading ? "—" : available} note="Currently visible as available" icon="check" />
        <StatCard label="Sold out" value={loading ? "—" : soldOut} note="Temporarily unavailable" icon="warning" />
      </section>

      <section className="mt-6 grid gap-6 xl:grid-cols-[1fr_380px]">
        <div className="overflow-hidden rounded-2xl border border-neutral-200 bg-white">
          <div className="flex items-center justify-between border-b border-neutral-200 px-5 py-4 sm:px-6">
            <div>
              <h2 className="text-lg font-black">Recently updated items</h2>
              <p className="mt-1 text-xs text-neutral-500">Latest changes across your menu.</p>
            </div>
            <Link href="/admin/menu-items" className="text-sm font-bold text-red-700 hover:text-red-800">Manage all</Link>
          </div>

          {loading ? (
            <div className="space-y-3 p-5 sm:p-6">{[1, 2, 3, 4].map((entry) => <div key={entry} className="h-16 animate-pulse rounded-xl bg-neutral-100" />)}</div>
          ) : recentItems.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <Icon name="menu" className="mx-auto h-9 w-9 text-neutral-300" />
              <h3 className="mt-3 font-black">No menu items yet</h3>
              <p className="mt-1 text-sm text-neutral-500">Add a category first, then create your first menu item.</p>
            </div>
          ) : (
            <div className="divide-y divide-neutral-100">
              {recentItems.map((item) => (
                <div key={item.id} className="flex items-center gap-4 px-5 py-4 sm:px-6">
                  <div className="h-12 w-12 shrink-0 overflow-hidden rounded-xl bg-neutral-100">
                    {item.imageUrl ? <img src={item.imageUrl} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-neutral-300"><Icon name="menu" /></div>}
                  </div>
                  <div className="min-w-0 flex-1">
                    <p className="truncate font-bold text-neutral-950">{item.name}</p>
                    <p className="mt-0.5 truncate text-xs text-neutral-500">{categoryMap[item.categoryId] || "Uncategorised"}</p>
                  </div>
                  <div className="text-right">
                    <p className="font-black text-neutral-950">{formatPrice(item.price)}</p>
                    <p className={`mt-1 text-[11px] font-bold uppercase tracking-wide ${item.isAvailable === false ? "text-neutral-400" : "text-emerald-700"}`}>
                      {item.isAvailable === false ? "Sold out" : "Available"}
                    </p>
                  </div>
                </div>
              ))}
            </div>
          )}
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
          <h2 className="text-lg font-black">Quick actions</h2>
          <p className="mt-1 text-xs text-neutral-500">Common menu management tasks.</p>
          <div className="mt-5 space-y-3">
            {[
              ["Add or edit categories", "/admin/categories", "categories"],
              ["Add a new menu item", "/admin/menu-items", "plus"],
              ["Update restaurant details", "/admin/settings", "settings"],
              ["Open customer menu", "/", "external"],
            ].map(([label, href, icon]) => (
              <Link key={label} href={href} target={href === "/" ? "_blank" : undefined} className="flex items-center justify-between rounded-xl border border-neutral-200 px-4 py-3.5 transition hover:border-neutral-400 hover:bg-neutral-50">
                <span className="flex items-center gap-3 text-sm font-bold"><Icon name={icon} className="h-5 w-5 text-red-700" />{label}</span>
                <Icon name="chevron" className="h-4 w-4 text-neutral-400" />
              </Link>
            ))}
          </div>
        </div>
      </section>
    </AdminShell>
  );
}
