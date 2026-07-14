"use client";

import { useEffect, useState } from "react";
import { doc, onSnapshot, serverTimestamp, setDoc } from "firebase/firestore";
import { db } from "@/app/firebase";
import AdminShell from "@/app/components/admin/AdminShell";
import Notice from "@/app/components/admin/Notice";

const defaults = {
  restaurantName: "Griller Newbury",
  tagline: "Freshly prepared favourites, made for every appetite.",
  announcement: "",
  address: "Newbury, London",
  phone: "",
  openingHours: "Open daily",
  currency: "GBP",
  showImages: true,
  showAllergens: true,
  showSoldOut: true,
  instagramUrl: "",
  facebookUrl: "",
};

function Field({ label, hint, children }) {
  return (
    <div>
      <label className="mb-2 block text-sm font-bold text-neutral-800">{label}</label>
      {children}
      {hint ? <p className="mt-2 text-xs leading-5 text-neutral-500">{hint}</p> : null}
    </div>
  );
}

export default function SettingsPage() {
  const [form, setForm] = useState(defaults);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    const unsubscribe = onSnapshot(
      doc(db, "settings", "restaurant"),
      (snapshot) => {
        setForm(snapshot.exists() ? { ...defaults, ...snapshot.data() } : defaults);
        setLoading(false);
      },
      (snapshotError) => {
        console.error("Settings load error:", snapshotError);
        setError("Settings could not be loaded.");
        setLoading(false);
      },
    );
    return unsubscribe;
  }, []);

  useEffect(() => {
    if (!success) return undefined;
    const timer = window.setTimeout(() => setSuccess(""), 3500);
    return () => window.clearTimeout(timer);
  }, [success]);

  const change = (event) => {
    const { name, value, type, checked } = event.target;
    setForm((current) => ({ ...current, [name]: type === "checkbox" ? checked : value }));
    setError("");
  };

  const save = async (event) => {
    event.preventDefault();
    if (!form.restaurantName.trim()) {
      setError("Restaurant name is required.");
      return;
    }

    try {
      setSaving(true);
      setError("");
      setSuccess("");
      await setDoc(
        doc(db, "settings", "restaurant"),
        {
          ...form,
          restaurantName: form.restaurantName.trim(),
          tagline: form.tagline.trim(),
          announcement: form.announcement.trim(),
          address: form.address.trim(),
          phone: form.phone.trim(),
          openingHours: form.openingHours.trim(),
          instagramUrl: form.instagramUrl.trim(),
          facebookUrl: form.facebookUrl.trim(),
          updatedAt: serverTimestamp(),
        },
        { merge: true },
      );
      setSuccess("Restaurant settings have been saved.");
    } catch (saveError) {
      console.error("Settings save error:", saveError);
      setError("Settings could not be saved. Check Firestore permissions.");
    } finally {
      setSaving(false);
    }
  };

  const inputClass = "w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-neutral-950 outline-none transition focus:border-red-600 focus:ring-2 focus:ring-red-100";

  return (
    <AdminShell title="Restaurant Settings" description="Control the business information and display options shown on the public menu.">
      <div className="space-y-4">
        <Notice>{error}</Notice>
        <Notice type="success">{success}</Notice>
      </div>

      {loading ? (
        <div className="mt-6 h-96 animate-pulse rounded-2xl bg-white" />
      ) : (
        <form onSubmit={save} className="mt-6 grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
          <div className="space-y-6">
            <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
              <h2 className="text-xl font-black">Business information</h2>
              <p className="mt-1 text-sm text-neutral-500">These details appear below the public menu banner.</p>
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <Field label="Restaurant name"><input name="restaurantName" value={form.restaurantName} onChange={change} className={inputClass} /></Field>
                <Field label="Currency">
                  <select name="currency" value={form.currency} onChange={change} className={inputClass}>
                    <option value="GBP">GBP — British Pound</option>
                    <option value="EUR">EUR — Euro</option>
                    <option value="USD">USD — US Dollar</option>
                  </select>
                </Field>
                <div className="sm:col-span-2"><Field label="Tagline"><textarea name="tagline" rows="3" value={form.tagline} onChange={change} className={inputClass} /></Field></div>
                <Field label="Phone number"><input name="phone" value={form.phone} onChange={change} placeholder="e.g. 020 0000 0000" className={inputClass} /></Field>
                <Field label="Opening hours"><input name="openingHours" value={form.openingHours} onChange={change} placeholder="e.g. Daily 11:00–23:00" className={inputClass} /></Field>
                <div className="sm:col-span-2"><Field label="Address"><input name="address" value={form.address} onChange={change} className={inputClass} /></Field></div>
                <div className="sm:col-span-2"><Field label="Announcement" hint="Leave blank to hide the announcement badge in the banner."><input name="announcement" value={form.announcement} onChange={change} placeholder="e.g. Collection only after 10:30 PM" className={inputClass} /></Field></div>
              </div>
            </section>

            <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
              <h2 className="text-xl font-black">Social links</h2>
              <div className="mt-6 grid gap-5 sm:grid-cols-2">
                <Field label="Instagram URL"><input name="instagramUrl" type="url" value={form.instagramUrl} onChange={change} placeholder="https://instagram.com/..." className={inputClass} /></Field>
                <Field label="Facebook URL"><input name="facebookUrl" type="url" value={form.facebookUrl} onChange={change} placeholder="https://facebook.com/..." className={inputClass} /></Field>
              </div>
            </section>
          </div>

          <aside className="space-y-6 xl:sticky xl:top-8">
            <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6">
              <h2 className="text-xl font-black">Menu display</h2>
              <p className="mt-1 text-sm text-neutral-500">Choose what customers can see.</p>
              <div className="mt-5 space-y-3">
                {[
                  ["showImages", "Show menu images", "Display uploaded item photos."],
                  ["showAllergens", "Show allergens", "Display allergen labels under items."],
                  ["showSoldOut", "Show sold-out items", "Keep unavailable items visible with a Sold out badge."],
                ].map(([name, label, description]) => (
                  <label key={name} className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-neutral-200 p-4">
                    <span><span className="block text-sm font-bold">{label}</span><span className="mt-1 block text-xs leading-5 text-neutral-500">{description}</span></span>
                    <input name={name} type="checkbox" checked={Boolean(form[name])} onChange={change} className="mt-1 h-5 w-5 shrink-0 accent-red-700" />
                  </label>
                ))}
              </div>
            </section>

            <button type="submit" disabled={saving} className="w-full rounded-xl bg-neutral-950 px-5 py-3.5 font-bold text-white transition hover:bg-red-700 disabled:opacity-60">
              {saving ? "Saving settings..." : "Save restaurant settings"}
            </button>
          </aside>
        </form>
      )}
    </AdminShell>
  );
}
