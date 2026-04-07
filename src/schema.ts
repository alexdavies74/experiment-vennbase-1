import { collection, defineSchema, field } from "@vennbase/core";

export const schema = defineSchema({
  studios: collection({
    fields: {
      name: field.string(),
      bookingSubmitterLink: field.string(),
      createdAt: field.number().indexKey(),
    },
  }),

  classes: collection({
    in: ["studios"],
    fields: {
      name: field.string(),
      startMs: field.number().indexKey(),
      endMs: field.number().indexKey(),
      limit: field.number().indexKey(),
      createdAt: field.number().indexKey(),
    },
  }),

  bookingRoots: collection({
    fields: {
      createdAt: field.number(),
    },
  }),

  bookings: collection({
    in: ["bookingRoots"],
    fields: {
      classId: field.string().indexKey(),
      bookedAtMs: field.number().indexKey(),
    },
  }),

  myBookings: collection({
    in: ["user"],
    fields: {
      classId: field.string().indexKey(),
      bookingRef: field.ref("bookings").indexKey(),
      status: field.string().indexKey(),
      bookedAtMs: field.number().indexKey(),
    },
  }),
});

export type Schema = typeof schema;
