import { z } from "zod";

export const createBookingSchema = z.object({
  serviceId: z.string().uuid(),
  date: z.string(),
  timeSlot: z.string(),
  firstName: z.string().min(2),
  lastName: z.string().min(2),
  email: z.string().email(),
  phone: z.string().optional(),
  addOnIds: z.array(z.string().uuid()),
  promoCode: z.string().optional(), // 👈 NEW
});