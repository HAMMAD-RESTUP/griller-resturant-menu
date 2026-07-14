"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { onAuthStateChanged, signInWithEmailAndPassword } from "firebase/auth";
import { auth } from "@/app/firebase";
import BrandLogo from "@/app/components/BrandLogo";
import Icon from "@/app/components/Icon";

function safeNextPath(value) {
  if (typeof value !== "string" || !value.startsWith("/admin/") || value.startsWith("/admin/login")) {
    return "/admin/dashboard";
  }
  return value;
}

export default function AdminLoginPage() {
  const router = useRouter();
  const [nextPath, setNextPath] = useState("/admin/dashboard");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [showPassword, setShowPassword] = useState(false);
  const [error, setError] = useState("");
  const [loading, setLoading] = useState(false);
  const [checking, setChecking] = useState(true);

  useEffect(() => {
    const resolvedNextPath = safeNextPath(new URLSearchParams(window.location.search).get("next"));
    setNextPath(resolvedNextPath);

    const unsubscribe = onAuthStateChanged(auth, (user) => {
      if (user) {
        router.replace(resolvedNextPath);
        return;
      }
      setChecking(false);
    });
    return unsubscribe;
  }, [router]);

  const submit = async (event) => {
    event.preventDefault();
    if (!email.trim() || !password) {
      setError("Enter your admin email and password.");
      return;
    }

    try {
      setLoading(true);
      setError("");
      await signInWithEmailAndPassword(auth, email.trim(), password);
      router.replace(nextPath);
    } catch (loginError) {
      console.error("Admin login error:", loginError);
      setError("The email or password is incorrect, or this account is not enabled.");
    } finally {
      setLoading(false);
    }
  };

  if (checking) {
    return (
      <main className="grid min-h-screen place-items-center bg-white">
        <div className="h-8 w-8 animate-spin rounded-full border-2 border-neutral-200 border-t-[#d91f4a]" />
      </main>
    );
  }

  return (
    <main className="flex min-h-screen items-center justify-center bg-[#fafafa] px-4 py-10">
      <div className="w-full max-w-md overflow-hidden rounded-2xl border border-neutral-200 bg-white">
        <div className="h-2 bg-gradient-to-r from-[#d91f4a] to-[#f35b67]" />
        <div className="p-6 sm:p-8">
          <BrandLogo className="mx-auto h-auto w-48" priority />

          <div className="mt-7 text-center">
            <h1 className="text-2xl font-extrabold tracking-tight">Admin login</h1>
            <p className="mt-1.5 text-sm leading-6 text-neutral-500">Sign in to manage categories, menu items and restaurant settings.</p>
          </div>

          <form onSubmit={submit} className="mt-7 space-y-4">
            <div>
              <label htmlFor="email" className="mb-1.5 block text-sm font-semibold text-neutral-700">Email address</label>
              <input
                id="email"
                type="email"
                value={email}
                onChange={(event) => setEmail(event.target.value)}
                autoComplete="email"
                placeholder="admin@example.com"
                className="w-full rounded-xl border border-neutral-300 px-4 py-3 text-neutral-900 outline-none transition focus:border-[#d91f4a] focus:ring-2 focus:ring-[#d91f4a]/10"
              />
            </div>

            <div>
              <label htmlFor="password" className="mb-1.5 block text-sm font-semibold text-neutral-700">Password</label>
              <div className="relative">
                <input
                  id="password"
                  type={showPassword ? "text" : "password"}
                  value={password}
                  onChange={(event) => setPassword(event.target.value)}
                  autoComplete="current-password"
                  placeholder="Enter your password"
                  className="w-full rounded-xl border border-neutral-300 px-4 py-3 pr-12 text-neutral-900 outline-none transition focus:border-[#d91f4a] focus:ring-2 focus:ring-[#d91f4a]/10"
                />
                <button
                  type="button"
                  onClick={() => setShowPassword((current) => !current)}
                  className="absolute right-3 top-1/2 -translate-y-1/2 rounded-lg p-2 text-neutral-400 hover:bg-neutral-50"
                  aria-label={showPassword ? "Hide password" : "Show password"}
                >
                  <Icon name={showPassword ? "eyeOff" : "eye"} className="h-4 w-4" />
                </button>
              </div>
            </div>

            {error ? <p className="rounded-xl border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p> : null}

            <button
              type="submit"
              disabled={loading}
              className="flex w-full items-center justify-center rounded-xl bg-[#d91f4a] px-4 py-3 font-bold text-white transition hover:bg-[#bf173b] disabled:cursor-not-allowed disabled:opacity-60"
            >
              {loading ? "Signing in..." : "Sign in"}
            </button>
          </form>
        </div>
      </div>
    </main>
  );
}
