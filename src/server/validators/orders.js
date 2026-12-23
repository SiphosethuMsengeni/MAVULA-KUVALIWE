import { z } from "zod";
import { normalizePhone } from "../../shared/phone.js";

const phoneSchema = z.string()
  .trim()
  .min(7)
  .max(25)
  .regex(/^[+0-9][0-9\s()-]+$/);

const orderPhoneSchema = z.string()
  .trim()
  .max(25)
  .refine((value) => normalizePhone(value) !== null, "Please enter a valid phone number.");

export const createOrderSchema = z.object({
  customerName: z.string().trim().min(2, "Please enter your full name.").max(100, "That name is too long."),
  customerPhone: orderPhoneSchema,
  customerEmail: z.string().trim().email().max(254).optional().or(z.literal("")),
  fulfilment: z.enum(["COLLECTION", "DELIVERY"]),
  deliveryAddress: z.string().trim().max(500).optional(),
  notes: z.string().trim().max(500).optional(),
  privacyConsent: z.literal(true),
  items: z.array(z.object({
    productId: z.string().min(1).max(100),
    quantity: z.number().int().min(1).max(50)
  }).strict()).min(1).max(30)
}).strict().superRefine((value, context) => {
  if (value.fulfilment === "DELIVERY" && !value.deliveryAddress?.trim()) {
    context.addIssue({
      code: z.ZodIssueCode.custom,
      path: ["deliveryAddress"],
      message: "Enter a delivery address."
    });
  }
});

export const trackOrderSchema = z.object({
  orderNumber: z.string().trim().min(6).max(40).transform((value) => value.replace(/\s/g, "").toUpperCase()),
  phone: phoneSchema
});
