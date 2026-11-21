import { db } from "@/db";
import { services, addOns } from "@/db/schema";
import BookingClient from "./booking-client";

export const instant = false;

export default async function BookingPage() {
  // Fetch services and addons from DB concurrently
  const [allServices, allAddOns] = await Promise.all([
    db.select().from(services),
    db.select().from(addOns)
  ]);

  // Pass the DB data into the interactive client component
  return <BookingClient dbServices={allServices} dbAddOns={allAddOns} />;
}