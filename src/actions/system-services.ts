"use server";
import { defineFormAction } from "@omer-x/next-form-actions";
import { refresh } from "next/cache";
import z from "zod";
import db from "~/database";
import setShowSystemServices from "~/operations/setShowSystemServices";
import { adminMiddleware } from "./middlewares/admin";

export const setShowSystemServicesAction = defineFormAction({
  middlewares: [adminMiddleware],
  schema: z.object({
    show: z.boolean(),
  }),
  action: ({ show }) => async () => {
    await setShowSystemServices(db, show);
    refresh();
    return "saved" as const;
  },
});
