"use client";

import Link from "next/link";
import { FormEvent, useState } from "react";
import { useRouter } from "next/navigation";

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

export default function RegisterPage() {
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirm, setPasswordConfirm] = useState("");
  const [error, setError] = useState("");
  const [isSubmitting, setIsSubmitting] = useState(false);

  const handleSubmit = async (event: FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    setError("");

    if (password !== passwordConfirm) {
      setError("Passwords do not match.");
      return;
    }

    setIsSubmitting(true);

    try {
      const response = await fetch(`${API_BASE_URL}/api/auth/register`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
        },
        body: JSON.stringify({ email, password, passwordConfirm }),
      });

      const data = await response.json();

      if (!response.ok || !data?.accessToken || !data?.refreshToken) {
        setError(data?.message || "Registration failed. Please try again.");
        return;
      }

      localStorage.setItem("accessToken", data.accessToken);
      localStorage.setItem("refreshToken", data.refreshToken);
      router.push("/");
    } catch {
      setError("Unable to connect to the server. Please try again.");
    } finally {
      setIsSubmitting(false);
    }
  };

  return (
    <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-orange-50 via-amber-100 to-rose-100 px-6 py-16">
      <section className="w-full max-w-md rounded-3xl border border-orange-200/80 bg-white/90 p-8 shadow-xl backdrop-blur sm:p-10">
        <p className="mb-4 text-sm font-semibold uppercase tracking-[0.22em] text-orange-600">
          Booker Register
        </p>

        <h1 className="text-3xl font-semibold text-zinc-900">Create account</h1>
        <p className="mt-3 text-zinc-600">Start booking in less than a minute.</p>

        <form onSubmit={handleSubmit} className="mt-8 space-y-4">
          <label className="block">
            <span className="mb-2 block text-sm font-medium text-zinc-700">Email</span>
            <input
              type="email"
              value={email}
              onChange={(event) => setEmail(event.target.value)}
              required
              className="h-12 w-full rounded-xl border border-zinc-300 bg-white px-4 text-zinc-900 outline-none ring-orange-500 transition focus:border-orange-500 focus:ring-2"
              placeholder="you@example.com"
            />
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-zinc-700">Password</span>
            <input
              type="password"
              value={password}
              onChange={(event) => setPassword(event.target.value)}
              required
              minLength={6}
              className="h-12 w-full rounded-xl border border-zinc-300 bg-white px-4 text-zinc-900 outline-none ring-orange-500 transition focus:border-orange-500 focus:ring-2"
              placeholder="At least 6 characters"
            />
          </label>

          <label className="block">
            <span className="mb-2 block text-sm font-medium text-zinc-700">Confirm password</span>
            <input
              type="password"
              value={passwordConfirm}
              onChange={(event) => setPasswordConfirm(event.target.value)}
              required
              minLength={6}
              className="h-12 w-full rounded-xl border border-zinc-300 bg-white px-4 text-zinc-900 outline-none ring-orange-500 transition focus:border-orange-500 focus:ring-2"
              placeholder="Repeat your password"
            />
          </label>

          {error && <p className="text-sm text-red-600">{error}</p>}

          <button
            type="submit"
            disabled={isSubmitting}
            className="inline-flex h-12 w-full items-center justify-center rounded-full bg-orange-600 px-6 font-medium text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
          >
            {isSubmitting ? "Creating account..." : "Register"}
          </button>
        </form>

        <p className="mt-6 text-sm text-zinc-600">
          Already have an account?{" "}
          <Link href="/login" className="font-medium text-orange-700 hover:text-orange-800">
            Sign in
          </Link>
          .
        </p>
      </section>
    </main>
  );
}
