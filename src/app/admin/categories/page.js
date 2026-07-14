"use client";

import { useEffect, useMemo, useState } from "react";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { db } from "@/app/firebase";
import AdminShell from "@/app/components/admin/AdminShell";
import Notice from "@/app/components/admin/Notice";
import Icon from "@/app/components/Icon";
import { sortByOrderThenName } from "@/app/lib/format";

const emptyForm = { name: "", order: "", isActive: true };

export default function CategoriesPage() {
  const [categories, setCategories] = useState([]);
  const [menuItems, setMenuItems] = useState([]);
  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);
  const [search, setSearch] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [togglingId, setTogglingId] = useState(null);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let categoriesReady = false;
    let itemsReady = false;
    const finish = () => categoriesReady && itemsReady && setLoading(false);

    const unsubscribeCategories = onSnapshot(
      collection(db, "categories"),
      (snapshot) => {
        setCategories(
          snapshot.docs
            .map((entry) => ({ id: entry.id, ...entry.data() }))
            .sort(sortByOrderThenName),
        );
        categoriesReady = true;
        finish();
      },
      (snapshotError) => {
        console.error("Categories snapshot error:", snapshotError);
        setError("Categories could not be loaded. Check Firebase and Firestore rules.");
        categoriesReady = true;
        finish();
      },
    );

    const unsubscribeItems = onSnapshot(
      collection(db, "menuItems"),
      (snapshot) => {
        setMenuItems(snapshot.docs.map((entry) => ({ id: entry.id, ...entry.data() })));
        itemsReady = true;
        finish();
      },
      (snapshotError) => {
        console.error("Menu items snapshot error:", snapshotError);
        itemsReady = true;
        finish();
      },
    );

    return () => {
      unsubscribeCategories();
      unsubscribeItems();
    };
  }, []);

  useEffect(() => {
    if (!success) return undefined;
    const timer = window.setTimeout(() => setSuccess(""), 3500);
    return () => window.clearTimeout(timer);
  }, [success]);

  const itemCounts = useMemo(() => {
    return menuItems.reduce((counts, item) => {
      counts[item.categoryId] = (counts[item.categoryId] || 0) + 1;
      return counts;
    }, {});
  }, [menuItems]);

  const filtered = useMemo(() => {
    const query = search.trim().toLowerCase();
    if (!query) return categories;
    return categories.filter((category) => String(category.name || "").toLowerCase().includes(query));
  }, [categories, search]);

  const activeCount = categories.filter((category) => category.isActive !== false).length;

  const reset = () => {
    setForm(emptyForm);
    setEditingId(null);
    setError("");
  };

  const change = (event) => {
    const { name, value, checked, type } = event.target;
    setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
    setError("");
  };

  const submit = async (event) => {
    event.preventDefault();
    const name = form.name.trim();
    const order = form.order === "" ? 0 : Number(form.order);

    if (!name) {
      setError("Category name is required.");
      return;
    }
    if (!Number.isInteger(order) || order < 0) {
      setError("Display order must be zero or a positive whole number.");
      return;
    }
    const duplicate = categories.some(
      (category) => category.id !== editingId && String(category.name || "").trim().toLowerCase() === name.toLowerCase(),
    );
    if (duplicate) {
      setError("A category with this name already exists.");
      return;
    }

    const payload = {
      name,
      normalizedName: name.toLowerCase(),
      order,
      isActive: Boolean(form.isActive),
      updatedAt: serverTimestamp(),
    };

    try {
      setSaving(true);
      setError("");
      setSuccess("");
      if (editingId) {
        await updateDoc(doc(db, "categories", editingId), payload);
        setSuccess("Category updated successfully.");
      } else {
        await addDoc(collection(db, "categories"), { ...payload, createdAt: serverTimestamp() });
        setSuccess("Category added successfully.");
      }
      reset();
    } catch (saveError) {
      console.error("Category save error:", saveError);
      setError("Category could not be saved. Check Firestore permissions.");
    } finally {
      setSaving(false);
    }
  };

  const edit = (category) => {
    setEditingId(category.id);
    setForm({
      name: category.name || "",
      order: String(category.order ?? ""),
      isActive: category.isActive !== false,
    });
    setError("");
    setSuccess("");
    window.scrollTo({ top: 0, behavior: "smooth" });
  };

  const remove = async (category) => {
    const count = itemCounts[category.id] || 0;
    if (count > 0) {
      setError(`This category contains ${count} menu item${count === 1 ? "" : "s"}. Move or delete those items first.`);
      return;
    }
    if (!window.confirm(`Delete “${category.name}” permanently?`)) return;

    try {
      setDeletingId(category.id);
      setError("");
      setSuccess("");
      await deleteDoc(doc(db, "categories", category.id));
      if (editingId === category.id) reset();
      setSuccess("Category deleted successfully.");
    } catch (deleteError) {
      console.error("Category delete error:", deleteError);
      setError("Category could not be deleted.");
    } finally {
      setDeletingId(null);
    }
  };

  const toggle = async (category) => {
    try {
      setTogglingId(category.id);
      setError("");
      await updateDoc(doc(db, "categories", category.id), {
        isActive: category.isActive === false,
        updatedAt: serverTimestamp(),
      });
      setSuccess(category.isActive === false ? "Category is now visible." : "Category has been hidden from the public menu.");
    } catch (toggleError) {
      console.error("Category status error:", toggleError);
      setError("Category visibility could not be updated.");
    } finally {
      setTogglingId(null);
    }
  };

  const inputClass = "w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-neutral-950 outline-none transition focus:border-red-600 focus:ring-2 focus:ring-red-100";

  return (
    <AdminShell title="Categories" description="Create the sections customers use to browse the menu, and control their order and visibility.">
      <div className="space-y-4">
        <Notice>{error}</Notice>
        <Notice type="success">{success}</Notice>
      </div>

      <section className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-neutral-200 bg-white p-5"><p className="text-sm font-semibold text-neutral-500">Total categories</p><p className="mt-2 text-3xl font-black">{loading ? "—" : categories.length}</p></div>
        <div className="rounded-2xl border border-neutral-200 bg-white p-5"><p className="text-sm font-semibold text-neutral-500">Visible</p><p className="mt-2 text-3xl font-black text-emerald-700">{loading ? "—" : activeCount}</p></div>
        <div className="rounded-2xl border border-neutral-200 bg-white p-5"><p className="text-sm font-semibold text-neutral-500">Hidden</p><p className="mt-2 text-3xl font-black text-neutral-400">{loading ? "—" : categories.length - activeCount}</p></div>
      </section>

      <div className="mt-6 grid items-start gap-6 xl:grid-cols-[380px_minmax(0,1fr)]">
        <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 xl:sticky xl:top-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-black">{editingId ? "Edit category" : "Add category"}</h2>
              <p className="mt-1 text-sm text-neutral-500">{editingId ? "Update the selected menu section." : "Create a new section for menu items."}</p>
            </div>
            {editingId ? <button type="button" onClick={reset} className="rounded-lg border border-neutral-200 p-2 text-neutral-500 hover:bg-neutral-100" aria-label="Cancel editing"><Icon name="close" /></button> : null}
          </div>

          <form onSubmit={submit} className="mt-6 space-y-5">
            <div>
              <label className="mb-2 block text-sm font-bold">Category name</label>
              <input name="name" value={form.name} onChange={change} placeholder="e.g. Flame Grilled Chicken" maxLength="70" className={inputClass} />
            </div>
            <div>
              <label className="mb-2 block text-sm font-bold">Display order</label>
              <input name="order" type="number" min="0" step="1" value={form.order} onChange={change} placeholder="e.g. 1" className={inputClass} />
              <p className="mt-2 text-xs text-neutral-500">Lower numbers appear first.</p>
            </div>
            <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-neutral-200 p-4">
              <span><span className="block text-sm font-bold">Visible on public menu</span><span className="mt-1 block text-xs leading-5 text-neutral-500">Hidden categories and their items are not shown to customers.</span></span>
              <input name="isActive" type="checkbox" checked={form.isActive} onChange={change} className="mt-1 h-5 w-5 shrink-0 accent-red-700" />
            </label>
            <button type="submit" disabled={saving} className="flex w-full items-center justify-center gap-2 rounded-xl bg-neutral-950 px-5 py-3.5 font-bold text-white transition hover:bg-red-700 disabled:opacity-60">
              <Icon name={editingId ? "edit" : "plus"} />{saving ? "Saving..." : editingId ? "Update category" : "Add category"}
            </button>
          </form>
        </section>

        <section className="min-w-0 overflow-hidden rounded-2xl border border-neutral-200 bg-white">
          <div className="flex flex-col justify-between gap-4 border-b border-neutral-200 p-5 sm:flex-row sm:items-center sm:p-6">
            <div><h2 className="text-xl font-black">Category list</h2><p className="mt-1 text-sm text-neutral-500">{categories.length} categories in total.</p></div>
            <div className="relative w-full sm:w-72">
              <Icon name="search" className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400" />
              <input type="search" value={search} onChange={(event) => setSearch(event.target.value)} placeholder="Search categories..." className="w-full rounded-xl border border-neutral-300 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-red-600 focus:ring-2 focus:ring-red-100" />
            </div>
          </div>

          {loading ? (
            <div className="space-y-3 p-5 sm:p-6">{[1, 2, 3, 4].map((entry) => <div key={entry} className="h-20 animate-pulse rounded-xl bg-neutral-100" />)}</div>
          ) : filtered.length === 0 ? (
            <div className="px-6 py-16 text-center"><Icon name="categories" className="mx-auto h-10 w-10 text-neutral-300" /><h3 className="mt-3 font-black">{search ? "No matching categories" : "No categories yet"}</h3><p className="mt-1 text-sm text-neutral-500">{search ? "Try a different search term." : "Use the form to create the first menu section."}</p></div>
          ) : (
            <div className="divide-y divide-neutral-100">
              {filtered.map((category) => {
                const count = itemCounts[category.id] || 0;
                const active = category.isActive !== false;
                return (
                  <div key={category.id} className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:px-6">
                    <div className="grid h-12 w-12 shrink-0 place-items-center rounded-xl bg-neutral-100 text-lg font-black text-neutral-600">{Number(category.order || 0)}</div>
                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-black text-neutral-950">{category.name}</h3>
                        <span className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${active ? "bg-emerald-50 text-emerald-700" : "bg-neutral-100 text-neutral-500"}`}>{active ? "Visible" : "Hidden"}</span>
                      </div>
                      <p className="mt-1 text-xs text-neutral-500">{count} menu item{count === 1 ? "" : "s"}</p>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      <button onClick={() => toggle(category)} disabled={togglingId === category.id} className="rounded-lg border border-neutral-200 px-3 py-2 text-xs font-bold text-neutral-700 hover:border-neutral-400 disabled:opacity-50">{togglingId === category.id ? "Saving..." : active ? "Hide" : "Show"}</button>
                      <button onClick={() => edit(category)} className="rounded-lg border border-neutral-200 p-2 text-neutral-600 hover:border-neutral-400 hover:text-neutral-950" aria-label={`Edit ${category.name}`}><Icon name="edit" className="h-4 w-4" /></button>
                      <button onClick={() => remove(category)} disabled={deletingId === category.id} className="rounded-lg border border-red-100 p-2 text-red-600 hover:bg-red-50 disabled:opacity-50" aria-label={`Delete ${category.name}`}><Icon name="trash" className="h-4 w-4" /></button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </section>
      </div>
    </AdminShell>
  );
}
