"use client";

import { useEffect, useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import {
  addDoc,
  collection,
  deleteDoc,
  doc,
  onSnapshot,
  serverTimestamp,
  updateDoc,
} from "firebase/firestore";
import { auth, db } from "@/app/firebase";
import AdminShell from "@/app/components/admin/AdminShell";
import Notice from "@/app/components/admin/Notice";
import Icon from "@/app/components/Icon";
import { formatPrice, sortByOrderThenName } from "@/app/lib/format";

const emptyForm = {
  name: "",
  description: "",
  price: "",
  categoryId: "",
  allergens: "",
  order: "",
  isAvailable: true,
  imageUrl: "",
  imagePublicId: "",
};

async function readJson(response) {
  const text = await response.text();

  if (!text) return {};

  try {
    return JSON.parse(text);
  } catch {
    const isHtml =
      text.trim().startsWith("<!DOCTYPE") ||
      text.trim().startsWith("<html");

    return {
      details: isHtml
        ? `The server returned an HTML error page with status ${response.status}. Check the Next.js terminal for the exact API error.`
        : text,
    };
  }
}

function getApiError(result, fallbackMessage) {
  if (typeof result?.details === "string" && result.details.trim()) {
    return result.details.trim();
  }

  if (typeof result?.message === "string" && result.message.trim()) {
    return result.message.trim();
  }

  if (typeof result?.error === "string" && result.error.trim()) {
    return result.error.trim();
  }

  return fallbackMessage;
}

export default function MenuItemsPage() {
  const router = useRouter();

  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);

  const [form, setForm] = useState(emptyForm);
  const [editingId, setEditingId] = useState(null);

  const [imageFile, setImageFile] = useState(null);
  const [imagePreview, setImagePreview] = useState("");
  const [removeExistingImage, setRemoveExistingImage] = useState(false);
  const [fileKey, setFileKey] = useState(0);

  const [search, setSearch] = useState("");
  const [categoryFilter, setCategoryFilter] = useState("all");
  const [availabilityFilter, setAvailabilityFilter] = useState("all");

  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingId, setDeletingId] = useState(null);
  const [togglingId, setTogglingId] = useState(null);

  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

  useEffect(() => {
    let categoriesReady = false;
    let itemsReady = false;

    const finishLoading = () => {
      if (categoriesReady && itemsReady) {
        setLoading(false);
      }
    };

    const unsubscribeCategories = onSnapshot(
      collection(db, "categories"),
      (snapshot) => {
        const categoryData = snapshot.docs
          .map((entry) => ({
            id: entry.id,
            ...entry.data(),
          }))
          .sort(sortByOrderThenName);

        setCategories(categoryData);

        categoriesReady = true;
        finishLoading();
      },
      (snapshotError) => {
        console.error("Categories load error:", snapshotError);
        setError("Categories could not be loaded.");

        categoriesReady = true;
        finishLoading();
      },
    );

    const unsubscribeItems = onSnapshot(
      collection(db, "menuItems"),
      (snapshot) => {
        const itemData = snapshot.docs
          .map((entry) => ({
            id: entry.id,
            ...entry.data(),
          }))
          .sort(sortByOrderThenName);

        setItems(itemData);

        itemsReady = true;
        finishLoading();
      },
      (snapshotError) => {
        console.error("Menu items load error:", snapshotError);

        setError(
          "Menu items could not be loaded. Check Firebase and Firestore rules.",
        );

        itemsReady = true;
        finishLoading();
      },
    );

    return () => {
      unsubscribeCategories();
      unsubscribeItems();
    };
  }, []);

  useEffect(() => {
    if (!imageFile) {
      setImagePreview("");
      return undefined;
    }

    const previewUrl = URL.createObjectURL(imageFile);
    setImagePreview(previewUrl);

    return () => {
      URL.revokeObjectURL(previewUrl);
    };
  }, [imageFile]);

  useEffect(() => {
    if (!success) return undefined;

    const timer = window.setTimeout(() => {
      setSuccess("");
    }, 4000);

    return () => {
      window.clearTimeout(timer);
    };
  }, [success]);

  const categoryMap = useMemo(() => {
    return Object.fromEntries(
      categories.map((category) => [category.id, category]),
    );
  }, [categories]);

  const filteredItems = useMemo(() => {
    const query = search.trim().toLowerCase();

    return items.filter((item) => {
      const searchableText = [
        item.name,
        item.description,
        ...(Array.isArray(item.allergens) ? item.allergens : []),
      ]
        .join(" ")
        .toLowerCase();

      const matchesSearch =
        query.length === 0 || searchableText.includes(query);

      const matchesCategory =
        categoryFilter === "all" ||
        item.categoryId === categoryFilter;

      const matchesAvailability =
        availabilityFilter === "all" ||
        (availabilityFilter === "available" &&
          item.isAvailable !== false) ||
        (availabilityFilter === "sold-out" &&
          item.isAvailable === false);

      return (
        matchesSearch &&
        matchesCategory &&
        matchesAvailability
      );
    });
  }, [
    items,
    search,
    categoryFilter,
    availabilityFilter,
  ]);

  const resetForm = () => {
    setForm(emptyForm);
    setEditingId(null);
    setImageFile(null);
    setImagePreview("");
    setRemoveExistingImage(false);
    setFileKey((current) => current + 1);
    setError("");
  };

  const handleChange = (event) => {
    const {
      name,
      value,
      checked,
      type,
    } = event.target;

    setForm((current) => ({
      ...current,
      [name]: type === "checkbox" ? checked : value,
    }));

    setError("");
  };

  const handleImageSelect = (event) => {
    const file = event.target.files?.[0];

    if (!file) {
      setImageFile(null);
      return;
    }

    const allowedTypes = [
      "image/jpeg",
      "image/png",
      "image/webp",
    ];

    if (!allowedTypes.includes(file.type)) {
      setError("Only JPG, PNG and WebP images are allowed.");
      event.target.value = "";
      return;
    }

    const maximumFileSize = 5 * 1024 * 1024;

    if (file.size > maximumFileSize) {
      setError("Image size must be below 5 MB.");
      event.target.value = "";
      return;
    }

    setImageFile(file);
    setRemoveExistingImage(false);
    setError("");
  };

  const getSignedInAdmin = async () => {
    if (typeof auth.authStateReady === "function") {
      await auth.authStateReady();
    }

    const currentUser = auth.currentUser;

    if (!currentUser) {
      router.replace(
        "/admin/login?next=%2Fadmin%2Fmenu-items",
      );

      throw new Error(
        "Please sign in to manage menu items.",
      );
    }

    return currentUser;
  };

  const uploadImage = async (file) => {
    if (!file) {
      throw new Error("Please select an image first.");
    }

    const currentUser = await getSignedInAdmin();

    const idToken = await currentUser.getIdToken(true);

    const body = new FormData();

    body.append("image", file, file.name);

    let response;

    try {
      response = await fetch("/api/cloudinary/upload", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          Accept: "application/json",
        },
        body,
        cache: "no-store",
      });
    } catch (networkError) {
      console.error(
        "Image upload network error:",
        networkError,
      );

      throw new Error(
        "The image upload API could not be reached. Check that the Next.js server is running.",
      );
    }

    const result = await readJson(response);

    if (!response.ok) {
      console.error("Cloudinary upload API error:", {
        status: response.status,
        statusText: response.statusText,
        result,
      });

      throw new Error(
        getApiError(
          result,
          `Image upload failed with status ${response.status}.`,
        ),
      );
    }

    const imageUrl =
      result.imageUrl ||
      result.secureUrl ||
      result.secure_url ||
      result.url ||
      "";

    const imagePublicId =
      result.publicId ||
      result.public_id ||
      "";

    if (!imageUrl) {
      console.error(
        "Incomplete image upload response:",
        result,
      );

      throw new Error(
        "The image was uploaded, but the server did not return an image URL.",
      );
    }

    return {
      imageUrl,
      imagePublicId,
    };
  };

  const deleteImage = async (publicId) => {
    if (!publicId) return;

    const currentUser = await getSignedInAdmin();

    const idToken = await currentUser.getIdToken(true);

    let response;

    try {
      response = await fetch("/api/cloudinary/delete", {
        method: "POST",
        headers: {
          Authorization: `Bearer ${idToken}`,
          "Content-Type": "application/json",
          Accept: "application/json",
        },
        body: JSON.stringify({
          publicId,
        }),
        cache: "no-store",
      });
    } catch (networkError) {
      console.error(
        "Image delete network error:",
        networkError,
      );

      throw new Error(
        "The image delete API could not be reached.",
      );
    }

    const result = await readJson(response);

    if (!response.ok) {
      console.error("Cloudinary delete API error:", {
        status: response.status,
        statusText: response.statusText,
        result,
      });

      throw new Error(
        getApiError(
          result,
          `Image delete failed with status ${response.status}.`,
        ),
      );
    }
  };

  const handleSubmit = async (event) => {
    event.preventDefault();

    const name = form.name.trim();
    const price = Number(form.price);

    const displayOrder =
      form.order === ""
        ? 0
        : Number(form.order);

    if (!name) {
      setError("Item name is required.");
      return;
    }

    if (!form.categoryId) {
      setError("Select a category.");
      return;
    }

    if (
      form.price === "" ||
      !Number.isFinite(price) ||
      price < 0
    ) {
      setError("Enter a valid price.");
      return;
    }

    if (
      !Number.isInteger(displayOrder) ||
      displayOrder < 0
    ) {
      setError(
        "Display order must be zero or a positive whole number.",
      );

      return;
    }

    let uploadedImage = null;

    const previousPublicId = form.imagePublicId;

    try {
      await getSignedInAdmin();

      setSaving(true);
      setError("");
      setSuccess("");

      let nextImageUrl = removeExistingImage
        ? ""
        : form.imageUrl;

      let nextImagePublicId = removeExistingImage
        ? ""
        : form.imagePublicId;

      if (imageFile) {
        uploadedImage = await uploadImage(imageFile);

        nextImageUrl = uploadedImage.imageUrl;
        nextImagePublicId =
          uploadedImage.imagePublicId;
      }

      const payload = {
        name,
        normalizedName: name.toLowerCase(),
        description: form.description.trim(),
        price,
        categoryId: form.categoryId,

        allergens: form.allergens
          .split(",")
          .map((entry) => entry.trim())
          .filter(Boolean),

        order: displayOrder,
        isAvailable: Boolean(form.isAvailable),

        imageUrl: nextImageUrl || "",
        imagePublicId: nextImagePublicId || "",

        updatedAt: serverTimestamp(),
      };

      if (editingId) {
        await updateDoc(
          doc(db, "menuItems", editingId),
          payload,
        );
      } else {
        await addDoc(
          collection(db, "menuItems"),
          {
            ...payload,
            createdAt: serverTimestamp(),
          },
        );
      }

      const oldImageShouldBeDeleted =
        previousPublicId &&
        (
          removeExistingImage ||
          (
            uploadedImage?.imagePublicId &&
            uploadedImage.imagePublicId !==
              previousPublicId
          )
        );

      if (oldImageShouldBeDeleted) {
        try {
          await deleteImage(previousPublicId);
        } catch (cleanupError) {
          console.error(
            "Old image cleanup error:",
            cleanupError,
          );
        }
      }

      setSuccess(
        editingId
          ? "Menu item updated successfully."
          : "Menu item added successfully.",
      );

      resetForm();
    } catch (saveError) {
      console.error(
        "Menu item save error:",
        saveError,
      );

      if (uploadedImage?.imagePublicId) {
        try {
          await deleteImage(
            uploadedImage.imagePublicId,
          );
        } catch (cleanupError) {
          console.error(
            "New upload cleanup error:",
            cleanupError,
          );
        }
      }

      setError(
        saveError.message ||
          "Menu item could not be saved.",
      );
    } finally {
      setSaving(false);
    }
  };

  const handleEdit = (item) => {
    setEditingId(item.id);

    setForm({
      name: item.name || "",
      description: item.description || "",
      price: String(item.price ?? ""),
      categoryId: item.categoryId || "",

      allergens: Array.isArray(item.allergens)
        ? item.allergens.join(", ")
        : "",

      order: String(item.order ?? ""),
      isAvailable: item.isAvailable !== false,
      imageUrl: item.imageUrl || "",
      imagePublicId: item.imagePublicId || "",
    });

    setImageFile(null);
    setImagePreview("");
    setRemoveExistingImage(false);

    setFileKey((current) => current + 1);

    setError("");
    setSuccess("");

    window.scrollTo({
      top: 0,
      behavior: "smooth",
    });
  };

  const handleDelete = async (item) => {
    const confirmed = window.confirm(
      `Delete “${item.name}” permanently?`,
    );

    if (!confirmed) return;

    try {
      setDeletingId(item.id);
      setError("");
      setSuccess("");

      await deleteDoc(
        doc(db, "menuItems", item.id),
      );

      if (item.imagePublicId) {
        try {
          await deleteImage(item.imagePublicId);
        } catch (imageError) {
          console.error(
            "Deleted item image cleanup error:",
            imageError,
          );
        }
      }

      if (editingId === item.id) {
        resetForm();
      }

      setSuccess(
        "Menu item deleted successfully.",
      );
    } catch (deleteError) {
      console.error(
        "Menu item delete error:",
        deleteError,
      );

      setError(
        "Menu item could not be deleted.",
      );
    } finally {
      setDeletingId(null);
    }
  };

  const handleAvailabilityToggle = async (item) => {
    try {
      setTogglingId(item.id);
      setError("");

      const nextAvailability =
        item.isAvailable === false;

      await updateDoc(
        doc(db, "menuItems", item.id),
        {
          isAvailable: nextAvailability,
          updatedAt: serverTimestamp(),
        },
      );

      setSuccess(
        nextAvailability
          ? "Item marked available."
          : "Item marked sold out.",
      );
    } catch (toggleError) {
      console.error(
        "Availability update error:",
        toggleError,
      );

      setError(
        "Availability could not be updated.",
      );
    } finally {
      setTogglingId(null);
    }
  };

  const previewSource =
    imagePreview ||
    (
      !removeExistingImage
        ? form.imageUrl
        : ""
    );

  const inputClass =
    "w-full rounded-xl border border-neutral-300 bg-white px-4 py-3 text-neutral-950 outline-none transition focus:border-red-600 focus:ring-2 focus:ring-red-100";

  return (
    <AdminShell
      title="Menu Items"
      description="Add food and drink items, manage prices, images, allergens, ordering and availability."
    >
      <div className="space-y-4">
        <Notice>{error}</Notice>
        <Notice type="success">
          {success}
        </Notice>
      </div>

      <section className="mt-6 grid gap-4 sm:grid-cols-3">
        <div className="rounded-2xl border border-neutral-200 bg-white p-5">
          <p className="text-sm font-semibold text-neutral-500">
            Total items
          </p>

          <p className="mt-2 text-3xl font-black">
            {loading ? "—" : items.length}
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5">
          <p className="text-sm font-semibold text-neutral-500">
            Available
          </p>

          <p className="mt-2 text-3xl font-black text-emerald-700">
            {loading
              ? "—"
              : items.filter(
                  (item) =>
                    item.isAvailable !== false,
                ).length}
          </p>
        </div>

        <div className="rounded-2xl border border-neutral-200 bg-white p-5">
          <p className="text-sm font-semibold text-neutral-500">
            Sold out
          </p>

          <p className="mt-2 text-3xl font-black text-neutral-400">
            {loading
              ? "—"
              : items.filter(
                  (item) =>
                    item.isAvailable === false,
                ).length}
          </p>
        </div>
      </section>

      <div className="mt-6 grid items-start gap-6 2xl:grid-cols-[430px_minmax(0,1fr)]">
        <section className="rounded-2xl border border-neutral-200 bg-white p-5 sm:p-6 2xl:sticky 2xl:top-8">
          <div className="flex items-start justify-between gap-4">
            <div>
              <h2 className="text-xl font-black">
                {editingId
                  ? "Edit menu item"
                  : "Add menu item"}
              </h2>

              <p className="mt-1 text-sm text-neutral-500">
                Images are optional. All other core
                details can be managed here.
              </p>
            </div>

            {editingId ? (
              <button
                type="button"
                onClick={resetForm}
                className="rounded-lg border border-neutral-200 p-2 text-neutral-500 hover:bg-neutral-100"
                aria-label="Cancel editing"
              >
                <Icon name="close" />
              </button>
            ) : null}
          </div>

          {categories.length === 0 ? (
            <div className="mt-6 rounded-xl border border-amber-200 bg-amber-50 p-4 text-sm leading-6 text-amber-900">
              Create at least one category before
              adding menu items.
            </div>
          ) : null}

          <form
            onSubmit={handleSubmit}
            className="mt-6 space-y-5"
          >
            <div>
              <label className="mb-2 block text-sm font-bold">
                Item name
              </label>

              <input
                name="name"
                value={form.name}
                onChange={handleChange}
                placeholder="e.g. Chicken Fillet Burger"
                maxLength={100}
                className={inputClass}
              />
            </div>

            <div>
              <label className="mb-2 block text-sm font-bold">
                Description
              </label>

              <textarea
                name="description"
                rows={3}
                value={form.description}
                onChange={handleChange}
                placeholder="Short description of the item..."
                maxLength={350}
                className={inputClass}
              />
            </div>

            <div className="grid gap-4 sm:grid-cols-2">
              <div>
                <label className="mb-2 block text-sm font-bold">
                  Price (£)
                </label>

                <input
                  name="price"
                  type="number"
                  min="0"
                  step="0.01"
                  value={form.price}
                  onChange={handleChange}
                  placeholder="0.00"
                  className={inputClass}
                />
              </div>

              <div>
                <label className="mb-2 block text-sm font-bold">
                  Display order
                </label>

                <input
                  name="order"
                  type="number"
                  min="0"
                  step="1"
                  value={form.order}
                  onChange={handleChange}
                  placeholder="1"
                  className={inputClass}
                />
              </div>
            </div>

            <div>
              <label className="mb-2 block text-sm font-bold">
                Category
              </label>

              <select
                name="categoryId"
                value={form.categoryId}
                onChange={handleChange}
                className={inputClass}
              >
                <option value="">
                  Select category
                </option>

                {categories.map((category) => (
                  <option
                    key={category.id}
                    value={category.id}
                  >
                    {category.name}

                    {category.isActive === false
                      ? " (hidden)"
                      : ""}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="mb-2 block text-sm font-bold">
                Allergens
              </label>

              <input
                name="allergens"
                value={form.allergens}
                onChange={handleChange}
                placeholder="e.g. Gluten, Milk, Egg"
                className={inputClass}
              />

              <p className="mt-2 text-xs text-neutral-500">
                Separate multiple allergens with
                commas.
              </p>
            </div>

            <div>
              <label className="mb-2 block text-sm font-bold">
                Item image{" "}
                <span className="font-normal text-neutral-400">
                  (optional)
                </span>
              </label>

              <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-neutral-300 bg-neutral-50 px-4 py-4 text-sm font-bold text-neutral-700 transition hover:border-red-500 hover:bg-red-50">
                <Icon name="upload" />

                Choose JPG, PNG or WebP

                <input
                  key={fileKey}
                  type="file"
                  accept="image/jpeg,image/png,image/webp"
                  onChange={handleImageSelect}
                  className="hidden"
                />
              </label>

              {previewSource ? (
                <div className="mt-3 overflow-hidden rounded-xl border border-neutral-200">
                  <img
                    src={previewSource}
                    alt="Item preview"
                    className="h-44 w-full object-cover"
                  />

                  <button
                    type="button"
                    onClick={() => {
                      setImageFile(null);
                      setImagePreview("");
                      setRemoveExistingImage(true);

                      setFileKey(
                        (current) => current + 1,
                      );
                    }}
                    className="w-full border-t border-neutral-200 bg-white px-4 py-2.5 text-sm font-bold text-red-700 hover:bg-red-50"
                  >
                    Remove image
                  </button>
                </div>
              ) : null}

              {imageFile ? (
                <p className="mt-2 truncate text-xs text-neutral-500">
                  Selected: {imageFile.name}
                </p>
              ) : null}
            </div>

            <label className="flex cursor-pointer items-start justify-between gap-4 rounded-xl border border-neutral-200 p-4">
              <span>
                <span className="block text-sm font-bold">
                  Available now
                </span>

                <span className="mt-1 block text-xs leading-5 text-neutral-500">
                  Turn off to show a Sold out badge
                  on the public menu.
                </span>
              </span>

              <input
                name="isAvailable"
                type="checkbox"
                checked={form.isAvailable}
                onChange={handleChange}
                className="mt-1 h-5 w-5 shrink-0 accent-red-700"
              />
            </label>

            <button
              type="submit"
              disabled={
                saving ||
                categories.length === 0
              }
              className="flex w-full items-center justify-center gap-2 rounded-xl bg-neutral-950 px-5 py-3.5 font-bold text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:opacity-50"
            >
              <Icon
                name={editingId ? "edit" : "plus"}
              />

              {saving
                ? imageFile
                  ? "Uploading and saving..."
                  : "Saving..."
                : editingId
                  ? "Update menu item"
                  : "Add menu item"}
            </button>
          </form>
        </section>

        <section className="min-w-0 overflow-hidden rounded-2xl border border-neutral-200 bg-white">
          <div className="border-b border-neutral-200 p-5 sm:p-6">
            <div>
              <h2 className="text-xl font-black">
                Menu item list
              </h2>

              <p className="mt-1 text-sm text-neutral-500">
                Search, filter and quickly change
                availability.
              </p>
            </div>

            <div className="mt-5 grid gap-3 md:grid-cols-[minmax(0,1fr)_220px_180px]">
              <div className="relative">
                <Icon
                  name="search"
                  className="absolute left-3 top-1/2 h-5 w-5 -translate-y-1/2 text-neutral-400"
                />

                <input
                  type="search"
                  value={search}
                  onChange={(event) =>
                    setSearch(event.target.value)
                  }
                  placeholder="Search items..."
                  className="w-full rounded-xl border border-neutral-300 py-2.5 pl-10 pr-4 text-sm outline-none focus:border-red-600 focus:ring-2 focus:ring-red-100"
                />
              </div>

              <select
                value={categoryFilter}
                onChange={(event) =>
                  setCategoryFilter(
                    event.target.value,
                  )
                }
                className="rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-red-600 focus:ring-2 focus:ring-red-100"
              >
                <option value="all">
                  All categories
                </option>

                {categories.map((category) => (
                  <option
                    key={category.id}
                    value={category.id}
                  >
                    {category.name}
                  </option>
                ))}
              </select>

              <select
                value={availabilityFilter}
                onChange={(event) =>
                  setAvailabilityFilter(
                    event.target.value,
                  )
                }
                className="rounded-xl border border-neutral-300 bg-white px-4 py-2.5 text-sm outline-none focus:border-red-600 focus:ring-2 focus:ring-red-100"
              >
                <option value="all">
                  All availability
                </option>

                <option value="available">
                  Available
                </option>

                <option value="sold-out">
                  Sold out
                </option>
              </select>
            </div>
          </div>

          {loading ? (
            <div className="space-y-3 p-5 sm:p-6">
              {[1, 2, 3, 4].map((entry) => (
                <div
                  key={entry}
                  className="h-24 animate-pulse rounded-xl bg-neutral-100"
                />
              ))}
            </div>
          ) : filteredItems.length === 0 ? (
            <div className="px-6 py-16 text-center">
              <Icon
                name="menu"
                className="mx-auto h-10 w-10 text-neutral-300"
              />

              <h3 className="mt-3 font-black">
                {items.length === 0
                  ? "No menu items yet"
                  : "No matching items"}
              </h3>

              <p className="mt-1 text-sm text-neutral-500">
                {items.length === 0
                  ? "Use the form to add the first item."
                  : "Change the search or filters."}
              </p>
            </div>
          ) : (
            <div className="divide-y divide-neutral-100">
              {filteredItems.map((item) => {
                const category =
                  categoryMap[item.categoryId];

                const available =
                  item.isAvailable !== false;

                return (
                  <div
                    key={item.id}
                    className="flex flex-col gap-4 p-5 sm:flex-row sm:items-center sm:px-6"
                  >
                    <div className="h-20 w-full shrink-0 overflow-hidden rounded-xl bg-neutral-100 sm:w-24">
                      {item.imageUrl ? (
                        <img
                          src={item.imageUrl}
                          alt={item.name}
                          className="h-full w-full object-cover"
                        />
                      ) : (
                        <div className="grid h-full place-items-center text-neutral-300">
                          <Icon
                            name="image"
                            className="h-7 w-7"
                          />
                        </div>
                      )}
                    </div>

                    <div className="min-w-0 flex-1">
                      <div className="flex flex-wrap items-center gap-2">
                        <h3 className="font-black text-neutral-950">
                          {item.name}
                        </h3>

                        <span
                          className={`rounded-full px-2.5 py-1 text-[10px] font-bold uppercase tracking-wider ${
                            available
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-neutral-100 text-neutral-500"
                          }`}
                        >
                          {available
                            ? "Available"
                            : "Sold out"}
                        </span>
                      </div>

                      <p className="mt-1 text-xs font-semibold text-red-700">
                        {category?.name ||
                          "Missing category"}
                      </p>

                      {item.description ? (
                        <p className="mt-1 line-clamp-2 text-sm leading-5 text-neutral-500">
                          {item.description}
                        </p>
                      ) : null}
                    </div>

                    <div className="flex items-center justify-between gap-4 sm:block sm:text-right">
                      <div>
                        <p className="text-lg font-black">
                          {formatPrice(item.price)}
                        </p>

                        <p className="mt-1 text-xs text-neutral-400">
                          Order{" "}
                          {Number(item.order || 0)}
                        </p>
                      </div>

                      <div className="flex gap-2 sm:mt-3 sm:justify-end">
                        <button
                          type="button"
                          onClick={() =>
                            handleAvailabilityToggle(
                              item,
                            )
                          }
                          disabled={
                            togglingId === item.id
                          }
                          className="rounded-lg border border-neutral-200 px-3 py-2 text-xs font-bold text-neutral-700 hover:border-neutral-400 disabled:opacity-50"
                        >
                          {togglingId === item.id
                            ? "..."
                            : available
                              ? "Sold out"
                              : "Available"}
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleEdit(item)
                          }
                          className="rounded-lg border border-neutral-200 p-2 text-neutral-600 hover:border-neutral-400"
                          aria-label={`Edit ${item.name}`}
                        >
                          <Icon
                            name="edit"
                            className="h-4 w-4"
                          />
                        </button>

                        <button
                          type="button"
                          onClick={() =>
                            handleDelete(item)
                          }
                          disabled={
                            deletingId === item.id
                          }
                          className="rounded-lg border border-red-100 p-2 text-red-600 hover:bg-red-50 disabled:opacity-50"
                          aria-label={`Delete ${item.name}`}
                        >
                          <Icon
                            name="trash"
                            className="h-4 w-4"
                          />
                        </button>
                      </div>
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