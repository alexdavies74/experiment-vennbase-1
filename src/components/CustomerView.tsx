import { useEffect, useState, useRef } from "react";
import { useQuery } from "@vennbase/react";
import { CURRENT_USER } from "@vennbase/core";
import { db } from "../db";
import type { Schema } from "../schema";
import type { DbIndexKeyProjection, RowHandle, RowRef } from "@vennbase/core";
import { btnStyle } from "../App";

const COOLOFF_MS = 5000;

interface Props {
  studio: RowHandle<Schema, "studios">;
}

export function CustomerView({ studio }: Props) {
  const [bookingRootRef, setBookingRootRef] = useState<RowRef<"bookingRoots"> | undefined>();
  const [now, setNow] = useState(Date.now());

  // Join the booking inbox (idempotent — safe to call on every mount)
  useEffect(() => {
    db.joinInvite(studio.fields.bookingSubmitterLink).then((r) => {
      setBookingRootRef(r.ref as RowRef<"bookingRoots">);
    });
  }, [studio.id]);

  // Tick every second during cooloff windows so pending states resolve
  const tickRef = useRef<ReturnType<typeof setInterval> | null>(null);
  useEffect(() => {
    tickRef.current = setInterval(() => setNow(Date.now()), 1000);
    return () => { if (tickRef.current) clearInterval(tickRef.current); };
  }, []);

  const { rows: classes = [], isLoading: classesLoading } = useQuery(db, "classes", {
    in: studio,
    orderBy: "startMs",
    order: "asc",
  });

  const { rows: bookingProjections = [] } = useQuery(
    db,
    "bookings",
    bookingRootRef ? { in: bookingRootRef, select: "indexKeys", orderBy: "bookedAtMs", order: "asc" } : null
  );

  const { rows: myBookings = [] } = useQuery(db, "myBookings", {
    in: CURRENT_USER,
    orderBy: "bookedAtMs",
    order: "desc",
  });

  function book(cls: RowHandle<Schema, "classes">) {
    if (!bookingRootRef) return;

    // Optimistic write — both are synchronous, UI updates immediately
    const bookingReceipt = db.create(
      "bookings",
      { classId: cls.id, bookedAtMs: Date.now() },
      { in: bookingRootRef }
    );

    db.create(
      "myBookings",
      {
        classId: cls.id,
        bookingRef: bookingReceipt.value.ref,
        status: "active",
        bookedAtMs: Date.now(),
      },
      { in: CURRENT_USER }
    );
  }

  function cancel(myBooking: RowHandle<Schema, "myBookings">) {
    if (!bookingRootRef) return;
    // Remove booking from the inbox — customer owns the row they created
    db.removeParent(myBooking.fields.bookingRef, bookingRootRef);
    // Mark private record cancelled — optimistic
    db.update("myBookings", myBooking, { status: "cancelled" });
  }

  if (classesLoading || !bookingRootRef) {
    return (
      <div style={{ maxWidth: 640, margin: "0 auto", padding: "32px 16px" }}>
        <h1 style={{ marginTop: 0 }}>{studio.fields.name}</h1>
        <p>Loading classes...</p>
      </div>
    );
  }

  return (
    <div style={{ maxWidth: 640, margin: "0 auto", padding: "32px 16px" }}>
      <h1 style={{ marginTop: 0 }}>{studio.fields.name}</h1>

      {classes.length === 0 ? (
        <p style={{ color: "#888" }}>No classes scheduled yet.</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {classes.map((cls) => {
            const slotInfo = getSlotInfo(bookingProjections, cls.id, cls.fields.limit, now);
            const myActiveBooking = myBookings.find(
              (b) => b.fields.classId === cls.id && b.fields.status === "active"
            );
            const alreadyBooked = myActiveBooking !== undefined;

            return (
              <div key={cls.id} style={cardStyle}>
                <div style={{ flex: 1 }}>
                  <div style={{ fontWeight: 600, marginBottom: 4 }}>{cls.fields.name}</div>
                  <div style={{ color: "#555", fontSize: 13 }}>
                    {formatTime(cls.fields.startMs)} – {formatTime(cls.fields.endMs)}
                  </div>
                  <div style={{ marginTop: 6, fontSize: 13, color: slotInfo.isFull ? "#c00" : "#2a7" }}>
                    {slotInfo.isPending
                      ? "Checking availability..."
                      : slotInfo.isFull
                      ? "Full"
                      : `${slotInfo.available} spot${slotInfo.available === 1 ? "" : "s"} left`}
                  </div>
                </div>

                <div style={{ marginLeft: 16 }}>
                  {alreadyBooked ? (
                    <button
                      style={{ ...btnStyle, background: "#888" }}
                      onClick={() => cancel(myActiveBooking)}
                    >
                      Cancel
                    </button>
                  ) : (
                    <button
                      style={{
                        ...btnStyle,
                        background: slotInfo.isFull || slotInfo.isPending ? "#ccc" : "#111",
                        color: slotInfo.isFull || slotInfo.isPending ? "#555" : "#fff",
                      }}
                      disabled={slotInfo.isFull || slotInfo.isPending}
                      onClick={() => book(cls)}
                    >
                      Book
                    </button>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function getSlotInfo(
  projections: DbIndexKeyProjection<Schema, "bookings">[],
  classId: string,
  limit: number,
  nowMs: number
) {
  const forClass = projections
    .filter((p) => p.fields.classId === classId)
    .sort((a, b) => a.fields.bookedAtMs - b.fields.bookedAtMs || (a.id < b.id ? -1 : 1));

  const count = forClass.length;
  const latestBookedAt = forClass[count - 1]?.fields.bookedAtMs ?? 0;
  const isPending = count > 0 && nowMs < latestBookedAt + COOLOFF_MS;

  return {
    count,
    available: Math.max(0, limit - count),
    isFull: count >= limit,
    isPending,
  };
}

function formatTime(ms: number) {
  return new Date(ms).toLocaleString(undefined, {
    month: "short",
    day: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });
}

const cardStyle: React.CSSProperties = {
  display: "flex",
  justifyContent: "space-between",
  alignItems: "center",
  padding: "14px 16px",
  background: "#fff",
  border: "1px solid #e0e0e0",
  borderRadius: 8,
};
