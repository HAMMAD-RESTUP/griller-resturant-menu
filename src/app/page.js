"use client";

import { useEffect, useMemo, useState } from "react";
import {
  collection,
  doc,
  onSnapshot,
} from "firebase/firestore";

import { db } from "@/app/firebase";
import Icon from "@/app/components/Icon";

import {
  formatPrice,
  sortByOrderThenName,
} from "@/app/lib/format";

const defaultSettings = {
  restaurantName: "Griller Newbury",
  tagline:
    "Freshly prepared favourites, made for every appetite.",
  announcement: "",
  address: "Newbury, London",
  phone: "",
  openingHours: "Open daily",
  currency: "GBP",
  showImages: true,
  showAllergens: true,
  showSoldOut: true,
};

function MenuSkeleton() {
  return (
    <div className="space-y-10">
      {[1, 2].map((section) => (
        <section key={section}>
          <div className="h-8 w-44 animate-pulse rounded bg-neutral-200" />

          <div className="mt-4 grid gap-4 md:grid-cols-2">
            {[1, 2, 3, 4].map((item) => (
              <div
                key={item}
                className="flex min-h-[180px] overflow-hidden rounded-2xl border border-neutral-200 bg-white"
              >
                <div className="flex-1 space-y-3 p-5">
                  <div className="h-5 w-2/3 animate-pulse rounded bg-neutral-200" />
                  <div className="h-4 w-20 animate-pulse rounded bg-neutral-100" />
                  <div className="h-4 w-full animate-pulse rounded bg-neutral-100" />
                  <div className="h-4 w-4/5 animate-pulse rounded bg-neutral-100" />
                </div>

                <div className="w-[42%] min-w-[150px] animate-pulse bg-neutral-100 sm:w-[190px]" />
              </div>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}

export default function HomePage() {
  const [categories, setCategories] = useState([]);
  const [items, setItems] = useState([]);
  const [settings, setSettings] = useState(defaultSettings);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  useEffect(() => {
    let categoriesReady = false;
    let itemsReady = false;
    let settingsReady = false;

    const finishLoading = () => {
      if (
        categoriesReady &&
        itemsReady &&
        settingsReady
      ) {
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
        console.error(
          "Public categories error:",
          snapshotError,
        );

        setError(
          "The menu could not be loaded right now. Please try again shortly.",
        );

        categoriesReady = true;
        finishLoading();
      },
    );

    const unsubscribeItems = onSnapshot(
      collection(db, "menuItems"),

      (snapshot) => {
        const menuItemData = snapshot.docs
          .map((entry) => ({
            id: entry.id,
            ...entry.data(),
          }))
          .sort(sortByOrderThenName);

        setItems(menuItemData);

        itemsReady = true;
        finishLoading();
      },

      (snapshotError) => {
        console.error(
          "Public menu items error:",
          snapshotError,
        );

        setError(
          "The menu could not be loaded right now. Please try again shortly.",
        );

        itemsReady = true;
        finishLoading();
      },
    );

    const unsubscribeSettings = onSnapshot(
      doc(db, "settings", "restaurant"),

      (snapshot) => {
        if (snapshot.exists()) {
          setSettings({
            ...defaultSettings,
            ...snapshot.data(),
          });
        } else {
          setSettings(defaultSettings);
        }

        settingsReady = true;
        finishLoading();
      },

      (snapshotError) => {
        console.error(
          "Public settings error:",
          snapshotError,
        );

        setSettings(defaultSettings);

        settingsReady = true;
        finishLoading();
      },
    );

    return () => {
      unsubscribeCategories();
      unsubscribeItems();
      unsubscribeSettings();
    };
  }, []);

  const visibleCategories = useMemo(() => {
    return categories.filter(
      (category) => category.isActive !== false,
    );
  }, [categories]);

  const groupedMenu = useMemo(() => {
    return visibleCategories
      .map((category) => {
        const categoryItems = items.filter((item) => {
          if (item.categoryId !== category.id) {
            return false;
          }

          if (
            !settings.showSoldOut &&
            item.isAvailable === false
          ) {
            return false;
          }

          return true;
        });

        return {
          ...category,
          items: categoryItems,
        };
      })
      .filter(
        (category) => category.items.length > 0,
      );
  }, [
    visibleCategories,
    items,
    settings.showSoldOut,
  ]);

  const phoneHref = settings.phone
    ? `tel:${String(settings.phone).replace(
        /[^+\d]/g,
        "",
      )}`
    : "";

  return (
    <div className="min-h-screen bg-white text-neutral-900">
      {/* Banner */}

      <section
        style={{
          position: "relative",
          width: "100%",
          height: "250px",
          backgroundColor: "#e5e5e5",
          overflow: "visible",
        }}
      >
        <div
          style={{
            position: "absolute",
            inset: 0,
            overflow: "hidden",
          }}
        >
          <img
            src="/images/banner.png"
            alt="Griller Newbury food banner"
            style={{
              display: "block",
              width: "100%",
              height: "100%",
              objectFit: "cover",
              objectPosition: "center",
            }}
          />

          <div
            style={{
              position: "absolute",
              inset: 0,
              backgroundColor:
                "rgba(0, 0, 0, 0.08)",
            }}
          />
        </div>

        {/* Logo */}

        <div
          style={{
            position: "absolute",
            left: "50%",
            bottom: "0",
            transform: "translate(-50%, 50%)",
            zIndex: 50,
            width: "160px",
            height: "160px",
          }}
        >
          <div
            style={{
              display: "grid",
              placeItems: "center",
              width: "100%",
              height: "100%",
              overflow: "hidden",
              borderRadius: "50%",
              border: "5px solid #ffffff",
              backgroundColor: "#ffffff",
              boxShadow:
                "0 10px 30px rgba(0, 0, 0, 0.22)",
            }}
          >
            <img
              src="/images/griller-logo.png"
              alt="Griller Newbury logo"
              style={{
                display: "block",
                width: "100%",
                height: "100%",
                objectFit: "contain",
                objectPosition: "center",
                borderRadius: "50%",
              }}
            />
          </div>
        </div>
      </section>

      {/* Main content */}

      <main
        className="mx-auto max-w-6xl px-4 pb-16 sm:px-6 lg:px-8"
        style={{
          paddingTop: "110px",
        }}
      >
        {/* Restaurant details */}

        <section className="text-center">
          <h1 className="text-3xl font-extrabold tracking-tight text-black sm:text-4xl">
            {settings.restaurantName}
          </h1>

          {settings.tagline ? (
            <p className="mx-auto mt-2 max-w-2xl text-sm leading-6 text-neutral-500 sm:text-base">
              {settings.tagline}
            </p>
          ) : null}

          <div className="mt-4 flex flex-wrap items-center justify-center gap-x-5 gap-y-2 text-xs text-neutral-600 sm:text-sm">
            {settings.openingHours ? (
              <span className="flex items-center gap-1.5">
                <Icon
                  name="clock"
                  className="h-4 w-4 text-red-600"
                />

                {settings.openingHours}
              </span>
            ) : null}

            {settings.phone ? (
              <a
                href={phoneHref}
                className="flex items-center gap-1.5 font-semibold transition hover:text-red-600"
              >
                <Icon
                  name="phone"
                  className="h-4 w-4 text-red-600"
                />

                {settings.phone}
              </a>
            ) : null}

            {settings.address ? (
              <span className="flex items-center gap-1.5">
                <Icon
                  name="location"
                  className="h-4 w-4 text-red-600"
                />

                {settings.address}
              </span>
            ) : null}
          </div>
        </section>

        {/* Category navigation */}

        {visibleCategories.length > 0 ? (
          <section className="sticky top-0 z-30 -mx-4 mt-8 border-y border-neutral-200 bg-white/95 px-4 py-3 backdrop-blur sm:-mx-6 sm:px-6 lg:-mx-8 lg:px-8">
            <div className="mx-auto flex max-w-6xl gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
              {visibleCategories.map(
                (category) => (
                  <a
                    key={category.id}
                    href={`#category-${category.id}`}
                    className="shrink-0 whitespace-nowrap rounded-full border border-neutral-200 bg-white px-4 py-2 text-xs font-semibold text-neutral-700 transition hover:border-red-600 hover:bg-red-50 hover:text-red-600"
                  >
                    {category.name}
                  </a>
                ),
              )}
            </div>
          </section>
        ) : null}

        {/* Menu area */}

        <div className="mt-10">
          {loading ? <MenuSkeleton /> : null}

          {!loading && error ? (
            <div className="rounded-2xl border border-red-200 bg-red-50 p-6 text-center text-sm text-red-700">
              {error}
            </div>
          ) : null}

          {!loading &&
          !error &&
          groupedMenu.length === 0 ? (
            <div className="rounded-2xl border border-dashed border-neutral-300 bg-white px-6 py-14 text-center">
              <Icon
                name="menu"
                className="mx-auto h-9 w-9 text-neutral-300"
              />

              <h2 className="mt-3 text-lg font-bold">
                Menu coming soon
              </h2>

              <p className="mt-1 text-sm text-neutral-500">
                The restaurant is preparing its
                digital menu.
              </p>
            </div>
          ) : null}

          {!loading && !error ? (
            <div className="space-y-12">
              {groupedMenu.map((category) => (
                <section
                  key={category.id}
                  id={`category-${category.id}`}
                  className="scroll-mt-24"
                >
                  {/* Category heading */}

                  <div className="mb-4 flex items-end justify-between gap-4">
                    <div>
                      <h2 className="text-2xl font-extrabold tracking-tight text-black">
                        {category.name}
                      </h2>

                      {category.description ? (
                        <p className="mt-1 text-sm text-neutral-500">
                          {category.description}
                        </p>
                      ) : null}
                    </div>

                    <span className="shrink-0 text-xs font-medium text-neutral-400">
                      {category.items.length}{" "}
                      {category.items.length === 1
                        ? "item"
                        : "items"}
                    </span>
                  </div>

                  {/* Cards */}

                  <div className="grid gap-4 md:grid-cols-2">
                    {category.items.map((item) => {
                      const soldOut =
                        item.isAvailable === false;

                      const hasImage =
                        settings.showImages !== false &&
                        Boolean(item.imageUrl);

                      return (
                        <article
                          key={item.id}
                          className={`flex min-h-[180px] overflow-hidden rounded-2xl border border-neutral-200 bg-white transition duration-200 hover:border-neutral-300 hover:shadow-md ${
                            soldOut
                              ? "opacity-60"
                              : ""
                          }`}
                        >
                          {/* Information */}

                          <div className="min-w-0 flex-1 p-4 sm:p-5">
                            <h3 className="text-base font-bold leading-5 text-black sm:text-lg">
                              {item.name}
                            </h3>

                            <p className="mt-1 text-sm font-medium text-neutral-900">
                              {formatPrice(
                                item.price,
                                settings.currency ||
                                  "GBP",
                              )}
                            </p>

                            {item.description ? (
                              <p
                                className="mt-2 text-sm leading-5 text-neutral-500"
                                style={{
                                  display:
                                    "-webkit-box",
                                  WebkitLineClamp: 3,
                                  WebkitBoxOrient:
                                    "vertical",
                                  overflow: "hidden",
                                }}
                              >
                                {item.description}
                              </p>
                            ) : null}

                            <div className="mt-3 flex flex-wrap items-center gap-1.5">
                              {soldOut ? (
                                <span className="rounded-full bg-neutral-100 px-2.5 py-1 text-[10px] font-bold uppercase tracking-wide text-neutral-600">
                                  Sold out
                                </span>
                              ) : null}

                              {settings.showAllergens !==
                                false &&
                              Array.isArray(
                                item.allergens,
                              )
                                ? item.allergens.map(
                                    (allergen) => (
                                      <span
                                        key={`${item.id}-${allergen}`}
                                        className="rounded-full bg-amber-50 px-2.5 py-1 text-[10px] font-semibold text-amber-700"
                                      >
                                        {allergen}
                                      </span>
                                    ),
                                  )
                                : null}
                            </div>
                          </div>

                          {/* Bigger food image */}

                          {hasImage ? (
                            <div className="relative w-[42%] min-w-[150px] shrink-0 overflow-hidden bg-neutral-100 sm:w-[190px]">
                              <img
                                src={item.imageUrl}
                                alt={item.name}
                                className="absolute inset-0 h-full w-full object-cover object-center"
                                loading="lazy"
                              />

                              {!soldOut ? (
                                <button
                                  type="button"
                                  aria-label={`Add ${item.name}`}
                                  className="absolute bottom-3 right-3 grid h-11 w-11 place-items-center rounded-full border border-neutral-200 bg-white text-2xl font-semibold leading-none text-black shadow-lg transition hover:scale-105 hover:bg-neutral-50"
                                >
                                  +
                                </button>
                              ) : null}
                            </div>
                          ) : null}
                        </article>
                      );
                    })}
                  </div>
                </section>
              ))}
            </div>
          ) : null}
        </div>
      </main>
    </div>
  );
}