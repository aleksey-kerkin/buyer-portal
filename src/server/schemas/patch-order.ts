import { z } from "zod";
import type { ProcessingStatus } from "@/domain/types";

export type PatchOrderBody =
  | { action: "set_lifecycle"; preset: ProcessingStatus }
  | { action: "complete_pending_item" }
  | { action: "mark_payment_checking" }
  | { action: "mark_paid" };

const processingStatusSchema = z.enum([
  "received",
  "matching",
  "ready_partial",
  "ready_complete",
  "shipped",
]);

export const patchOrderSchema: z.ZodType<PatchOrderBody> =
  z.discriminatedUnion("action", [
    z.object({
      action: z.literal("set_lifecycle"),
      preset: processingStatusSchema,
    }),
    z.object({
      action: z.literal("complete_pending_item"),
    }),
    z.object({
      action: z.literal("mark_payment_checking"),
    }),
    z.object({
      action: z.literal("mark_paid"),
    }),
  ]);
