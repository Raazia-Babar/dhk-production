"use server";

import { db } from "@/db";
import { users, bookings, services, bookingAddOns, addOns, promoCodes } from "@/db/schema"; // 👈 Added promoCodes
import { createBookingSchema } from "@/lib/validators";
import { generateBookingReference } from "@/lib/utils";
import { eq, and } from "drizzle-orm";
import { stripe } from "@/lib/stripe";

export async function createBookingAction(formData: any) {
  try {
    const parsed = createBookingSchema.safeParse(formData);
    if (!parsed.success) return { success: false, error: "Invalid form data." };

    // 👈 Added promoCode to destructuring
    const { serviceId, date, timeSlot, firstName, lastName, email, phone, addOnIds, promoCode } = parsed.data;

    // 1. Check for conflicts
    const [conflict] = await db.select().from(bookings)
      .where(and(eq(bookings.date, new Date(date)), eq(bookings.timeSlot, timeSlot), eq(bookings.status, "confirmed")))
      .limit(1);
    if (conflict) return { success: false, error: "This time slot is already booked." };

    // 2. Find or create user
    let [user] = await db.select().from(users).where(eq(users.email, email)).limit(1);
    if (!user) {
      [user] = await db.insert(users).values({ email, firstName, lastName, phone, role: "customer" }).returning();
    }

    // 3. Fetch service and calculate price
    const [service] = await db.select().from(services).where(eq(services.id, serviceId)).limit(1);
    if (!service) return { success: false, error: "Service not found." };

    let addOnsTotal = 0;
    if (addOnIds.length > 0) {
      const dbAddOns = await db.select().from(addOns);
      addOnsTotal = dbAddOns.filter(a => addOnIds.includes(a.id)).reduce((sum, a) => sum + a.price, 0);
    }
    
    let totalPrice = service.price + addOnsTotal;

    // 👈 4. Apply Promo Code
    if (promoCode) {
      const [promo] = await db.select().from(promoCodes)
        .where(and(eq(promoCodes.code, promoCode.toUpperCase()), eq(promoCodes.isActive, true)))
        .limit(1);
      
      if (promo) {
        const discountAmount = Math.round(totalPrice * (promo.discountPercent / 100));
        totalPrice -= discountAmount;
      }
    }

    const depositAmount = Math.round(totalPrice * 0.5); // 50% deposit

    // 5. Create booking in DB (Status: pending)
    const [booking] = await db.insert(bookings).values({
      referenceCode: generateBookingReference(),
      customerId: user.id,
      serviceId: service.id,
      date: new Date(date),
      timeSlot,
      status: "pending",
      totalPrice: totalPrice,
      depositPaid: 0,
    }).returning();

    // 6. Save Add-ons
    if (addOnIds.length > 0) {
      const dbAddOns = await db.select().from(addOns);
      const selectedAddOns = dbAddOns.filter(a => addOnIds.includes(a.id));
      await db.insert(bookingAddOns).values(
        selectedAddOns.map(a => ({ bookingId: booking.id, addOnId: a.id, priceAtBooking: a.price }))
      );
    }

    // 7. Create Stripe Checkout Session
    const session = await stripe.checkout.sessions.create({
      customer_email: email,
      line_items: [
        {
          price_data: {
            currency: "usd",
            product_data: {
              name: `Deposit for ${service.title}`,
              description: `Booking Ref: ${booking.referenceCode}`,
            },
            unit_amount: depositAmount,
          },
          quantity: 1,
        },
      ],
      mode: "payment",
      metadata: {
        bookingId: booking.id,
      },
      success_url: `${process.env.NEXT_PUBLIC_APP_URL}/booking/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${process.env.NEXT_PUBLIC_APP_URL}/booking?cancelled=true`,
    });

    return { success: true, checkoutUrl: session.url };
  } catch (error) {
    console.error("Booking failed:", error);
    return { success: false, error: "An unexpected error occurred." };
  }
}

// ─── LOOKUP ACTION ──────────────────────────────────
export async function lookupBookingAction(referenceCode: string, email: string) {
  try {
    const result = await db.select({
      booking: bookings,
      customer: users,
      service: services,
    })
    .from(bookings)
    .innerJoin(users, eq(bookings.customerId, users.id))
    .innerJoin(services, eq(bookings.serviceId, services.id))
    .where(
      and(
        eq(bookings.referenceCode, referenceCode.toUpperCase()),
        eq(users.email, email)
      )
    )
    .limit(1);

    if (result.length === 0) {
      return { success: false, error: "No booking found with that reference code and email. Please check your details." };
    }

    const { booking, customer, service } = result[0];

    const attachedAddOns = await db.select({
      title: addOns.title,
      price: bookingAddOns.priceAtBooking,
    })
    .from(bookingAddOns)
    .innerJoin(addOns, eq(bookingAddOns.addOnId, addOns.id))
    .where(eq(bookingAddOns.bookingId, booking.id));

    return { 
      success: true, 
      data: { 
        booking, 
        customer, 
        service,
        addOns: attachedAddOns
      } 
    };
  } catch (error) {
    console.error("Lookup failed:", error);
    return { success: false, error: "An unexpected error occurred." };
  }
}