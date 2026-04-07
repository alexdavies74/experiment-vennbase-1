import { useEffect, useState } from "react";
import { useQuery, useShareLink } from "@vennbase/react";
import { db } from "../db";
import type { Schema } from "../schema";
import type { RowHandle, RowRef } from "@vennbase/core";
import { btnStyle, inputStyle } from "../App";

interface Props {
  studio: RowHandle<Schema, "studios">;
}

export function OwnerView({ studio }: Props) {
  const [bookingRootRef, setBookingRootRef] = useState<RowRef<"bookingRoots"> | undefined>();
  const [copied, setCopied] = useState(false);

  // Recover the bookingRoot ref via the embedded submitter link (idempotent)
  useEffect(() => {
    db.joinInvite(studio.fields.bookingSubmitterLink).then((r) => {
      setBookingRootRef(r.ref as RowRef<"bookingRoots">);
    });
  }, [studio.id]);

  const { shareLink } = useShareLink(db, studio, "viewer");

  const { rows: classes = [] } = useQuery(db, "classes", {
    in: studio,
    orderBy: "startMs",
    order: "asc",
  });

  const { rows: bookings = [] } = useQuery(
    db,
    "bookings",
    bookingRootRef ? { in: bookingRootRef, orderBy: "bookedAtMs", order: "asc" } : null
  );

  function copyLink() {
    if (!shareLink) return;
    navigator.clipboard.writeText(shareLink).then(() => {
      setCopied(true);
      setTimeout(() => setCopied(false), 2000);
    });
  }

  return (
    <div style={{ maxWidth: 640, margin: "0 auto", padding: "32px 16px" }}>
      <div style={{ display: "flex", alignItems: "center", justifyContent: "space-between", marginBottom: 24 }}>
        <h1 style={{ margin: 0 }}>{studio.fields.name}</h1>
        <button
          style={{ ...btnStyle, background: copied ? "#2a7" : "#111" }}
          onClick={copyLink}
          disabled={!shareLink}
        >
          {copied ? "Copied!" : "Copy customer link"}
        </button>
      </div>

      <AddClassForm studio={studio} />

      <h2 style={{ fontSize: 17, marginTop: 32, marginBottom: 12 }}>Classes</h2>
      {classes.length === 0 ? (
        <p style={{ color: "#888" }}>No classes yet. Add one above.</p>
      ) : (
        <div style={{ display: "flex", flexDirection: "column", gap: 10 }}>
          {classes.map((cls) => {
            const count = bookings.filter((b) => b.fields.classId === cls.id).length;
            return (
              <div key={cls.id} style={cardStyle}>
                <div>
                  <strong>{cls.fields.name}</strong>
                  <span style={{ color: "#555", marginLeft: 12 }}>
                    {formatTime(cls.fields.startMs)} – {formatTime(cls.fields.endMs)}
                  </span>
                </div>
                <div style={{ color: count >= cls.fields.limit ? "#c00" : "#555" }}>
                  {count} / {cls.fields.limit} booked
                </div>
              </div>
            );
          })}
        </div>
      )}
    </div>
  );
}

function AddClassForm({ studio }: { studio: RowHandle<Schema, "studios"> }) {
  const [name, setName] = useState("");
  const [start, setStart] = useState("");
  const [end, setEnd] = useState("");
  const [limit, setLimit] = useState("10");

  function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const startMs = new Date(start).getTime();
    const endMs = new Date(end).getTime();
    const limitNum = parseInt(limit, 10);
    if (!name.trim() || isNaN(startMs) || isNaN(endMs) || isNaN(limitNum)) return;

    // Optimistic — no await needed
    db.create(
      "classes",
      { name: name.trim(), startMs, endMs, limit: limitNum, createdAt: Date.now() },
      { in: studio }
    );

    setName("");
    setStart("");
    setEnd("");
    setLimit("10");
  }

  return (
    <form onSubmit={handleSubmit} style={{ display: "flex", flexWrap: "wrap", gap: 8, alignItems: "flex-end" }}>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <label style={labelStyle}>Class name</label>
        <input
          value={name}
          onChange={(e) => setName(e.target.value)}
          placeholder="e.g. Morning Yoga"
          style={inputStyle}
        />
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <label style={labelStyle}>Start</label>
        <input
          type="datetime-local"
          value={start}
          onChange={(e) => setStart(e.target.value)}
          style={inputStyle}
        />
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <label style={labelStyle}>End</label>
        <input
          type="datetime-local"
          value={end}
          onChange={(e) => setEnd(e.target.value)}
          style={inputStyle}
        />
      </div>
      <div style={{ display: "flex", flexDirection: "column", gap: 4 }}>
        <label style={labelStyle}>Limit</label>
        <input
          type="number"
          value={limit}
          onChange={(e) => setLimit(e.target.value)}
          min={1}
          style={{ ...inputStyle, width: 70 }}
        />
      </div>
      <button
        type="submit"
        style={btnStyle}
        disabled={!name.trim() || !start || !end}
      >
        Add class
      </button>
    </form>
  );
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
  padding: "12px 14px",
  background: "#fff",
  border: "1px solid #e0e0e0",
  borderRadius: 8,
};

const labelStyle: React.CSSProperties = {
  fontSize: 12,
  color: "#666",
  fontWeight: 500,
};
