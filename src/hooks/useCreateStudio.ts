import { useState } from "react";
import { db } from "../db";
import type { Schema } from "../schema";
import type { RowHandle } from "@vennbase/core";

export function useCreateStudio() {
  const [isCreating, setIsCreating] = useState(false);
  const [error, setError] = useState<unknown>(null);

  async function create(name: string): Promise<RowHandle<Schema, "studios">> {
    setIsCreating(true);
    setError(null);
    try {
      // Create the hidden booking inbox first
      const bookingRootReceipt = db.create("bookingRoots", { createdAt: Date.now() });
      const bookingRoot = bookingRootReceipt.value;

      // Generate submitter link for the inbox (optimistic value is already a valid URL)
      const submitterLinkReceipt = db.createShareLink(bookingRoot, "submitter");

      // Create the studio, embedding the submitter link so customers can find the inbox
      const studioReceipt = db.create("studios", {
        name,
        bookingSubmitterLink: submitterLinkReceipt.value!,
        createdAt: Date.now(),
      });

      // Wait for all three to be remotely confirmed before the share link can work for others
      await Promise.all([
        bookingRootReceipt.committed,
        submitterLinkReceipt.committed,
        studioReceipt.committed,
      ]);

      return studioReceipt.value;
    } catch (err) {
      setError(err);
      throw err;
    } finally {
      setIsCreating(false);
    }
  }

  return { create, isCreating, error };
}
