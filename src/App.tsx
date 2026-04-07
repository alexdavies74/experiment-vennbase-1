import { useState } from "react";
import { useAcceptInviteFromUrl, useCurrentUser, useSession, useSavedRow } from "@vennbase/react";
import { db } from "./db";
import type { Schema } from "./schema";
import type { RowHandle } from "@vennbase/core";
import { OwnerView } from "./components/OwnerView";
import { CustomerView } from "./components/CustomerView";
import { useCreateStudio } from "./hooks/useCreateStudio";

const wrap: React.CSSProperties = { maxWidth: 640, margin: "0 auto", padding: "32px 16px" };

export function App() {
  const session = useSession(db);

  if (session.status === "loading") {
    return <div style={wrap}><p>Loading...</p></div>;
  }

  if (!session.session?.signedIn) {
    return (
      <div style={wrap}>
        <h1 style={{ marginTop: 0 }}>Studio Booking</h1>
        <p>Sign in to continue.</p>
        <button style={btnStyle} onClick={() => void session.signIn()}>
          Sign in with Puter
        </button>
      </div>
    );
  }

  return <StudioLoader />;
}

function StudioLoader() {
  const saved = useSavedRow(db, { key: "studio", collection: "studios" });

  useAcceptInviteFromUrl(db, {
    clearInviteParams: true,
    onOpen: async (row) => {
      await saved.save(row as RowHandle<Schema, "studios">);
    },
  });

  if (saved.isLoading) {
    return <div style={wrap}><p>Loading...</p></div>;
  }

  const studio = saved.row as RowHandle<Schema, "studios"> | undefined;

  if (!studio) {
    return <WelcomePage onStudioCreated={(studio) => void saved.save(studio)} />;
  }

  return <StudioApp studio={studio} />;
}

function StudioApp({ studio }: { studio: RowHandle<Schema, "studios"> }) {
  const currentUser = useCurrentUser(db);

  if (currentUser.isLoading) {
    return <div style={wrap}><p>Loading...</p></div>;
  }

  if (currentUser.user?.username === studio.owner) {
    return <OwnerView studio={studio} />;
  }
  return <CustomerView studio={studio} />;
}

function WelcomePage({ onStudioCreated }: { onStudioCreated: (row: RowHandle<Schema, "studios">) => void }) {
  const [name, setName] = useState("");
  const [pasteLink, setPasteLink] = useState("");
  const { create, isCreating, error } = useCreateStudio();

  function handleCreate(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    if (!name.trim()) return;
    void create(name.trim()).then(onStudioCreated);
  }

  function handleJoin(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const link = pasteLink.trim();
    if (!link) return;
    window.location.href = link;
  }

  return (
    <div style={wrap}>
      <h1 style={{ marginTop: 0 }}>Studio Booking</h1>

      <div style={{ marginBottom: 40 }}>
        <h2 style={{ fontSize: 17, marginBottom: 12 }}>Create a studio</h2>
        <form onSubmit={handleCreate} style={{ display: "flex", gap: 8 }}>
          <input
            value={name}
            onChange={(e) => setName(e.target.value)}
            placeholder="Studio name"
            style={inputStyle}
            disabled={isCreating}
            autoFocus
          />
          <button type="submit" style={btnStyle} disabled={isCreating || !name.trim()}>
            {isCreating ? "Creating..." : "Create"}
          </button>
        </form>
        {error != null && <p style={{ color: "red", marginTop: 8 }}>{String(error)}</p>}
      </div>

      <div>
        <h2 style={{ fontSize: 17, marginBottom: 12 }}>Join a studio as customer</h2>
        <form onSubmit={handleJoin} style={{ display: "flex", gap: 8 }}>
          <input
            value={pasteLink}
            onChange={(e) => setPasteLink(e.target.value)}
            placeholder="Paste customer link here"
            style={{ ...inputStyle, width: "auto", flex: 1 }}
          />
          <button type="submit" style={btnStyle} disabled={!pasteLink.trim()}>
            Open
          </button>
        </form>
      </div>
    </div>
  );
}

export const btnStyle: React.CSSProperties = {
  padding: "8px 16px",
  background: "#111",
  color: "#fff",
  border: "none",
  borderRadius: 6,
  fontWeight: 500,
  whiteSpace: "nowrap",
};

export const inputStyle: React.CSSProperties = {
  padding: "8px 10px",
  border: "1px solid #ccc",
  borderRadius: 6,
  width: 220,
};
