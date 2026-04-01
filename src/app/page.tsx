"use client";

import Link from "next/link";
import { useEffect, useState } from "react";

type AuthStatus = "checking" | "authenticated" | "unauthenticated";

type ProfileResponse = {
  success: boolean;
  user?: {
    id: number;
    email: string;
  };
};

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

async function fetchProfile(accessToken: string) {
  const response = await fetch(`${API_BASE_URL}/api/protected/profile`, {
    headers: {
      Authorization: `Bearer ${accessToken}`,
    },
  });

  return response;
}

export default function Home() {
  const [status, setStatus] = useState<AuthStatus>("checking");
  const [email, setEmail] = useState("");

  useEffect(() => {
    const checkAuth = async () => {
      const accessToken = localStorage.getItem("accessToken");
      const refreshToken = localStorage.getItem("refreshToken");

      if (!accessToken) {
        setStatus("unauthenticated");
        return;
      }

      try {
        let profileResponse = await fetchProfile(accessToken);

        if (profileResponse.status === 401 && refreshToken) {
          const refreshResponse = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
            method: "POST",
            headers: {
              "Content-Type": "application/json",
            },
            body: JSON.stringify({ refreshToken }),
          });

          if (refreshResponse.ok) {
            const refreshData = await refreshResponse.json();

            if (refreshData?.accessToken && refreshData?.refreshToken) {
              localStorage.setItem("accessToken", refreshData.accessToken);
              localStorage.setItem("refreshToken", refreshData.refreshToken);
              profileResponse = await fetchProfile(refreshData.accessToken);
            }
          }
        }

        if (!profileResponse.ok) {
          localStorage.removeItem("accessToken");
          localStorage.removeItem("refreshToken");
          setStatus("unauthenticated");
          return;
        }

        const profileData: ProfileResponse = await profileResponse.json();
        setEmail(profileData.user?.email || "");
        setStatus("authenticated");
      } catch {
        setStatus("unauthenticated");
      }
    };

    checkAuth();
  }, []);

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-amber-100 via-orange-50 to-rose-100 px-6 py-16">
      <section className="w-full max-w-xl rounded-3xl border border-orange-200/80 bg-white/85 p-8 shadow-xl backdrop-blur sm:p-10">
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.22em] text-orange-600">
          Booker
        </p>

        {status === "checking" && (
          <>
            <h1 className="text-3xl font-semibold text-zinc-900 sm:text-4xl">Checking session...</h1>
            <p className="mt-4 text-zinc-600">
              Please wait while we verify your login status.
            </p>
          </>
        )}

        {status === "unauthenticated" && (
          <>
            <h1 className="text-3xl font-semibold text-zinc-900 sm:text-4xl">
              You are logged out
            </h1>
            <p className="mt-4 text-zinc-600">
              To continue with bookings, please log in to your account.
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/login"
                className="inline-flex h-12 items-center justify-center rounded-full bg-orange-600 px-6 font-medium text-white transition hover:bg-orange-700"
              >
                Go to Login
              </Link>
              <Link
                href="/register"
                className="inline-flex h-12 items-center justify-center rounded-full border border-orange-300 px-6 font-medium text-orange-700 transition hover:bg-orange-50"
              >
                Create account
              </Link>
            </div>
          </>
        )}

        {status === "authenticated" && (
          <>
            <h1 className="text-3xl font-semibold text-zinc-900 sm:text-4xl">
              Welcome back
            </h1>
            <p className="mt-4 text-zinc-600">
              {email ? `Logged in as ${email}.` : "You are successfully logged in."}
            </p>
            <div className="mt-8 flex flex-col gap-3 sm:flex-row">
              <Link
                href="/bookings"
                className="inline-flex h-12 items-center justify-center rounded-full bg-orange-600 px-6 font-medium text-white transition hover:bg-orange-700"
              >
                Go to Bookings
              </Link>
              <button
                type="button"
                onClick={() => {
                  localStorage.removeItem("accessToken");
                  localStorage.removeItem("refreshToken");
                  setEmail("");
                  setStatus("unauthenticated");
                }}
                className="inline-flex h-12 items-center justify-center rounded-full border border-orange-300 px-6 font-medium text-orange-700 transition hover:bg-orange-50"
              >
                Log Out
              </button>
            </div>
          </>
        )}
      </section>
    </main>
  );
}
