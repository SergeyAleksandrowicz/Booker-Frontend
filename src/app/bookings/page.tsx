"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useEffect, useMemo, useState } from "react";

type AuthStatus = "checking" | "authenticated" | "unauthenticated";

type Service = {
  id: number;
  name: string;
  description: string;
  duration: number;
  price: number;
};

type Availability = {
  id: number;
  date: string;
  startTime: string;
  endTime: string;
  slotsAvailable: number;
};

type Booking = {
  id: number;
  status: string;
  notes?: string | null;
  createdAt: string;
  Availability?: {
    id: number;
    date: string;
    startTime: string;
    endTime: string;
    Service?: {
      id: number;
      name: string;
      duration: number;
      price: number;
    };
  };
};

type RawBooking = Booking & {
  availability?: {
    id: number;
    date: string;
    startTime: string;
    endTime: string;
    service?: {
      id: number;
      name: string;
      duration: number;
      price: number;
    };
  };
};

type Toast = {
  id: number;
  kind: "success" | "error";
  text: string;
};

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || "http://localhost:5000";

function todayIsoDate() {
  const now = new Date();
  return now.toISOString().slice(0, 10);
}

function formatTime(value: string) {
  return value.slice(0, 5);
}

function formatDate(value: string) {
  return new Date(value).toLocaleDateString();
}

function plusDaysIsoDate(days: number) {
  const date = new Date();
  date.setDate(date.getDate() + days);
  return date.toISOString().slice(0, 10);
}

async function refreshIfNeeded(accessToken: string, refreshToken: string | null) {
  const profileResponse = await fetch(`${API_BASE_URL}/api/protected/profile`, {
    headers: { Authorization: `Bearer ${accessToken}` },
  });

  if (profileResponse.status !== 401) {
    return accessToken;
  }

  if (!refreshToken) {
    return null;
  }

  const refreshResponse = await fetch(`${API_BASE_URL}/api/auth/refresh`, {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ refreshToken }),
  });

  if (!refreshResponse.ok) {
    return null;
  }

  const refreshData = await refreshResponse.json();
  if (!refreshData?.accessToken || !refreshData?.refreshToken) {
    return null;
  }

  localStorage.setItem("accessToken", refreshData.accessToken);
  localStorage.setItem("refreshToken", refreshData.refreshToken);
  return refreshData.accessToken as string;
}

function normalizeBooking(rawBooking: RawBooking): Booking {
  if (rawBooking.Availability) {
    return rawBooking;
  }

  if (!rawBooking.availability) {
    return rawBooking;
  }

  return {
    ...rawBooking,
    Availability: {
      id: rawBooking.availability.id,
      date: rawBooking.availability.date,
      startTime: rawBooking.availability.startTime,
      endTime: rawBooking.availability.endTime,
      Service: rawBooking.availability.service
        ? {
            id: rawBooking.availability.service.id,
            name: rawBooking.availability.service.name,
            duration: rawBooking.availability.service.duration,
            price: rawBooking.availability.service.price,
          }
        : undefined,
    },
  };
}

export default function BookingsPage() {
  const router = useRouter();
  const [authStatus, setAuthStatus] = useState<AuthStatus>("checking");
  const [accessToken, setAccessToken] = useState<string | null>(null);

  const [services, setServices] = useState<Service[]>([]);
  const [selectedServiceId, setSelectedServiceId] = useState<number | null>(null);
  const [availability, setAvailability] = useState<Availability[]>([]);
  const [bookings, setBookings] = useState<Booking[]>([]);

  const [isLoadingServices, setIsLoadingServices] = useState(true);
  const [isLoadingAvailability, setIsLoadingAvailability] = useState(false);
  const [isLoadingBookings, setIsLoadingBookings] = useState(false);
  const [busySlotId, setBusySlotId] = useState<number | null>(null);
  const [busyBookingAction, setBusyBookingAction] = useState<string | null>(null);

  const [startDate, setStartDate] = useState(todayIsoDate());
  const [endDate, setEndDate] = useState(plusDaysIsoDate(7));
  const [toasts, setToasts] = useState<Toast[]>([]);

  const selectedService = useMemo(
    () => services.find((service) => service.id === selectedServiceId) || null,
    [services, selectedServiceId]
  );

  const pushToast = (kind: Toast["kind"], text: string) => {
    const id = Date.now() + Math.floor(Math.random() * 1000);
    setToasts((prev) => [...prev, { id, kind, text }]);
    window.setTimeout(() => {
      setToasts((prev) => prev.filter((toast) => toast.id !== id));
    }, 3500);
  };

  useEffect(() => {
    const init = async () => {
      const token = localStorage.getItem("accessToken");
      const refreshToken = localStorage.getItem("refreshToken");

      if (!token) {
        setAuthStatus("unauthenticated");
        router.replace("/login");
        return;
      }

      try {
        const validToken = await refreshIfNeeded(token, refreshToken);

        if (!validToken) {
          localStorage.removeItem("accessToken");
          localStorage.removeItem("refreshToken");
          setAuthStatus("unauthenticated");
          router.replace("/login");
          return;
        }

        setAccessToken(validToken);
        setAuthStatus("authenticated");
      } catch {
        setAuthStatus("unauthenticated");
        router.replace("/login");
      }
    };

    init();
  }, [router]);

  useEffect(() => {
    const loadServices = async () => {
      if (authStatus !== "authenticated") {
        return;
      }

      setIsLoadingServices(true);

      try {
        const response = await fetch(`${API_BASE_URL}/api/services`);
        const data = await response.json();

        if (!response.ok || !Array.isArray(data?.services)) {
          pushToast("error", data?.message || "Failed to load services.");
          return;
        }

        setServices(data.services);
        if (data.services.length > 0) {
          setSelectedServiceId(data.services[0].id);
        }
      } catch {
        pushToast("error", "Unable to load services.");
      } finally {
        setIsLoadingServices(false);
      }
    };

    loadServices();
  }, [authStatus]);

  useEffect(() => {
    const loadBookings = async () => {
      if (!accessToken) {
        return;
      }

      setIsLoadingBookings(true);

      try {
        const response = await fetch(`${API_BASE_URL}/api/bookings`, {
          headers: {
            Authorization: `Bearer ${accessToken}`,
          },
        });
        const data = await response.json();

        if (!response.ok || !Array.isArray(data?.bookings)) {
          pushToast("error", data?.message || "Failed to load your bookings.");
          return;
        }

        setBookings(data.bookings.map((booking: RawBooking) => normalizeBooking(booking)));
      } catch {
        pushToast("error", "Unable to load your bookings.");
      } finally {
        setIsLoadingBookings(false);
      }
    };

    loadBookings();
  }, [accessToken]);

  useEffect(() => {
    const loadAvailability = async () => {
      if (!selectedServiceId) {
        setAvailability([]);
        return;
      }

      if (startDate > endDate) {
        setAvailability([]);
        pushToast("error", "Start date must be before or equal to end date.");
        return;
      }

      setIsLoadingAvailability(true);

      try {
        const response = await fetch(
          `${API_BASE_URL}/api/services/${selectedServiceId}/availability/dates/${startDate}/${endDate}`
        );
        const data = await response.json();

        if (!response.ok || !Array.isArray(data?.availability)) {
          pushToast("error", data?.message || "Failed to load availability.");
          setAvailability([]);
          return;
        }

        setAvailability(data.availability);
      } catch {
        pushToast("error", "Unable to load availability.");
      } finally {
        setIsLoadingAvailability(false);
      }
    };

    loadAvailability();
  }, [selectedServiceId, startDate, endDate]);

  const handleCreateBooking = async (availabilityId: number) => {
    if (!accessToken) {
      return;
    }

    setBusySlotId(availabilityId);

    try {
      const response = await fetch(`${API_BASE_URL}/api/bookings`, {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ availabilityId }),
      });

      const data = await response.json();

      if (!response.ok) {
        pushToast("error", data?.message || "Failed to create booking.");
        return;
      }

      pushToast("success", "Booking created successfully.");

      // Refresh bookings and availability after successful booking.
      const normalized = normalizeBooking(data.booking as RawBooking);
      setBookings((prev) => [normalized, ...prev]);
      setAvailability((prev) =>
        prev.map((slot) =>
          slot.id === availabilityId
            ? { ...slot, slotsAvailable: Math.max(0, slot.slotsAvailable - 1) }
            : slot
        )
      );
    } catch {
      pushToast("error", "Unable to create booking.");
    } finally {
      setBusySlotId(null);
    }
  };

  const handleCancelBooking = async (bookingId: number) => {
    if (!accessToken) {
      return;
    }

    setBusyBookingAction(`${bookingId}:cancel`);

    try {
      const response = await fetch(`${API_BASE_URL}/api/bookings/${bookingId}`, {
        method: "DELETE",
        headers: {
          Authorization: `Bearer ${accessToken}`,
        },
      });
      const data = await response.json();

      if (!response.ok) {
        pushToast("error", data?.message || "Failed to cancel booking.");
        return;
      }

      pushToast("success", "Booking cancelled.");
      setBookings((prev) =>
        prev.map((booking) =>
          booking.id === bookingId ? { ...booking, status: "cancelled" } : booking
        )
      );
      if (selectedServiceId) {
        setAvailability((prev) =>
          prev.map((slot) =>
            slot.id === data?.booking?.Availability?.id
              ? { ...slot, slotsAvailable: slot.slotsAvailable + 1 }
              : slot
          )
        );
      }
    } catch {
      pushToast("error", "Unable to cancel booking.");
    } finally {
      setBusyBookingAction(null);
    }
  };

  const handleUpdateBookingStatus = async (
    bookingId: number,
    status: "confirmed" | "completed"
  ) => {
    if (!accessToken) {
      return;
    }

    setBusyBookingAction(`${bookingId}:${status}`);

    try {
      const response = await fetch(`${API_BASE_URL}/api/bookings/${bookingId}`, {
        method: "PATCH",
        headers: {
          "Content-Type": "application/json",
          Authorization: `Bearer ${accessToken}`,
        },
        body: JSON.stringify({ status }),
      });
      const data = await response.json();

      if (!response.ok) {
        pushToast("error", data?.message || "Failed to update booking status.");
        return;
      }

      setBookings((prev) =>
        prev.map((booking) =>
          booking.id === bookingId
            ? { ...booking, status: data?.booking?.status || status }
            : booking
        )
      );
      pushToast("success", `Booking marked as ${status}.`);
    } catch {
      pushToast("error", "Unable to update booking status.");
    } finally {
      setBusyBookingAction(null);
    }
  };

  if (authStatus === "checking") {
    return (
      <main className="flex min-h-screen items-center justify-center bg-gradient-to-br from-amber-100 via-orange-50 to-rose-100 px-6 py-16">
        <div className="w-full max-w-lg rounded-3xl border border-orange-200/80 bg-white/90 p-8 shadow-xl">
          <p className="text-zinc-700">Checking session...</p>
        </div>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-gradient-to-br from-amber-100 via-orange-50 to-rose-100 px-6 py-10">
      <div className="pointer-events-none fixed right-4 top-4 z-50 flex w-full max-w-sm flex-col gap-2">
        {toasts.map((toast) => (
          <div
            key={toast.id}
            className={`rounded-xl border px-4 py-3 text-sm shadow-lg ${
              toast.kind === "success"
                ? "border-green-200 bg-green-50 text-green-800"
                : "border-red-200 bg-red-50 text-red-700"
            }`}
          >
            {toast.text}
          </div>
        ))}
      </div>

      <section className="mx-auto grid w-full max-w-6xl gap-6 lg:grid-cols-2">
        <div className="rounded-3xl border border-orange-200/80 bg-white/90 p-6 shadow-xl sm:p-8">
          <div className="mb-6 flex items-center justify-between gap-3">
            <h1 className="text-2xl font-semibold text-zinc-900 sm:text-3xl">Book appointment</h1>
            <Link href="/" className="text-sm font-medium text-orange-700 hover:text-orange-800">
              Home
            </Link>
          </div>

          <div className="mb-5 grid gap-3 sm:grid-cols-2">
            <label className="block">
              <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-zinc-600">
                Start date
              </span>
              <input
                type="date"
                value={startDate}
                onChange={(event) => setStartDate(event.target.value)}
                className="h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-zinc-900 outline-none ring-orange-500 transition focus:border-orange-500 focus:ring-2"
              />
            </label>
            <label className="block">
              <span className="mb-1 block text-xs font-medium uppercase tracking-wide text-zinc-600">
                End date
              </span>
              <input
                type="date"
                value={endDate}
                onChange={(event) => setEndDate(event.target.value)}
                className="h-11 w-full rounded-xl border border-zinc-300 bg-white px-3 text-zinc-900 outline-none ring-orange-500 transition focus:border-orange-500 focus:ring-2"
              />
            </label>
          </div>

          {isLoadingServices ? (
            <div className="mb-6 flex flex-wrap gap-2">
              <div className="h-9 w-24 animate-pulse rounded-full bg-orange-100" />
              <div className="h-9 w-28 animate-pulse rounded-full bg-orange-100" />
              <div className="h-9 w-32 animate-pulse rounded-full bg-orange-100" />
            </div>
          ) : (
            <div className="mb-6 flex flex-wrap gap-2">
              {services.map((service) => (
                <button
                  key={service.id}
                  type="button"
                  onClick={() => setSelectedServiceId(service.id)}
                  className={`rounded-full px-4 py-2 text-sm font-medium transition ${
                    selectedServiceId === service.id
                      ? "bg-orange-600 text-white"
                      : "border border-orange-200 bg-white text-orange-700 hover:bg-orange-50"
                  }`}
                >
                  {service.name}
                </button>
              ))}
            </div>
          )}

          {selectedService && (
            <div className="mb-5 rounded-2xl border border-orange-100 bg-orange-50/70 p-4">
              <p className="font-medium text-zinc-900">{selectedService.name}</p>
              <p className="mt-1 text-sm text-zinc-700">{selectedService.description}</p>
              <p className="mt-2 text-sm text-zinc-700">
                {selectedService.duration} min · ${selectedService.price}
              </p>
            </div>
          )}

          <h2 className="mb-3 text-lg font-semibold text-zinc-900">Available slots</h2>

          {isLoadingAvailability && (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={`availability-skeleton-${index}`}
                  className="h-20 animate-pulse rounded-2xl border border-zinc-200 bg-zinc-100"
                />
              ))}
            </div>
          )}

          {!isLoadingAvailability && availability.length === 0 && (
            <p className="text-zinc-600">No slots available for this service right now.</p>
          )}

          <div className="space-y-3">
            {availability.map((slot) => {
              const disabled = slot.slotsAvailable <= 0 || busySlotId === slot.id;
              return (
                <div
                  key={slot.id}
                  className="flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-zinc-200 bg-white p-4"
                >
                  <div>
                    <p className="font-medium text-zinc-900">{formatDate(slot.date)}</p>
                    <p className="text-sm text-zinc-600">
                      {formatTime(slot.startTime)} - {formatTime(slot.endTime)} · {slot.slotsAvailable} slots left
                    </p>
                  </div>
                  <button
                    type="button"
                    disabled={disabled}
                    onClick={() => handleCreateBooking(slot.id)}
                    className="inline-flex h-10 items-center justify-center rounded-full bg-orange-600 px-4 text-sm font-medium text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
                  >
                    {busySlotId === slot.id ? "Booking..." : "Book"}
                  </button>
                </div>
              );
            })}
          </div>
        </div>

        <div className="rounded-3xl border border-orange-200/80 bg-white/90 p-6 shadow-xl sm:p-8">
          <h2 className="mb-4 text-2xl font-semibold text-zinc-900">My bookings</h2>

          {isLoadingBookings && (
            <div className="space-y-3">
              {Array.from({ length: 3 }).map((_, index) => (
                <div
                  key={`booking-skeleton-${index}`}
                  className="h-28 animate-pulse rounded-2xl border border-zinc-200 bg-zinc-100"
                />
              ))}
            </div>
          )}

          {!isLoadingBookings && bookings.length === 0 && (
            <p className="text-zinc-600">No bookings yet. Pick a slot to create your first booking.</p>
          )}

          <div className="space-y-3">
            {bookings.map((booking) => {
              const serviceName = booking.Availability?.Service?.name || "Service";
              const dateLabel = booking.Availability?.date
                ? formatDate(booking.Availability.date)
                : "Unknown date";
              const timeLabel = booking.Availability
                ? `${formatTime(booking.Availability.startTime)} - ${formatTime(booking.Availability.endTime)}`
                : "Unknown time";
              const canCancel = booking.status !== "cancelled" && booking.status !== "completed";
              const canConfirm = booking.status === "pending";
              const canComplete = booking.status === "confirmed";

              return (
                <div key={booking.id} className="rounded-2xl border border-zinc-200 bg-white p-4">
                  <div className="flex items-start justify-between gap-2">
                    <div>
                      <p className="font-medium text-zinc-900">{serviceName}</p>
                      <p className="text-sm text-zinc-600">{dateLabel} · {timeLabel}</p>
                    </div>
                    <span className="rounded-full border border-zinc-300 px-3 py-1 text-xs font-medium uppercase tracking-wide text-zinc-700">
                      {booking.status}
                    </span>
                  </div>

                  {booking.notes && (
                    <p className="mt-2 text-sm text-zinc-600">Notes: {booking.notes}</p>
                  )}

                  <div className="mt-3 flex flex-wrap gap-2">
                    {canConfirm && (
                      <button
                        type="button"
                        onClick={() => handleUpdateBookingStatus(booking.id, "confirmed")}
                        disabled={busyBookingAction === `${booking.id}:confirmed`}
                        className="inline-flex h-9 items-center justify-center rounded-full bg-orange-600 px-4 text-sm font-medium text-white transition hover:bg-orange-700 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {busyBookingAction === `${booking.id}:confirmed`
                          ? "Updating..."
                          : "Mark confirmed"}
                      </button>
                    )}

                    {canComplete && (
                      <button
                        type="button"
                        onClick={() => handleUpdateBookingStatus(booking.id, "completed")}
                        disabled={busyBookingAction === `${booking.id}:completed`}
                        className="inline-flex h-9 items-center justify-center rounded-full bg-zinc-800 px-4 text-sm font-medium text-white transition hover:bg-zinc-900 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {busyBookingAction === `${booking.id}:completed`
                          ? "Updating..."
                          : "Mark completed"}
                      </button>
                    )}

                    {canCancel && (
                      <button
                        type="button"
                        onClick={() => handleCancelBooking(booking.id)}
                        disabled={busyBookingAction === `${booking.id}:cancel`}
                        className="inline-flex h-9 items-center justify-center rounded-full border border-orange-300 px-4 text-sm font-medium text-orange-700 transition hover:bg-orange-50 disabled:cursor-not-allowed disabled:opacity-60"
                      >
                        {busyBookingAction === `${booking.id}:cancel`
                          ? "Cancelling..."
                          : "Cancel booking"}
                      </button>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>
    </main>
  );
}
