
export type BookingEngineerPreference =
  | "specific"
  | "no_preference"
  | "own_engineer";

type BookingService = {
  id: string;
  title: string;
  price: number;
};

type EngineerMapping = {
  engineerId: string;
  serviceId: string;
  hourlyRate: number;
};

type BookingEngineer = {
  id: string;
};

const ROOM_ONLY_SERVICES = [
  "studio booking",
  "music room",
  "music room only",
];

export function isRoomOnlyService(title: string) {
  return ROOM_ONLY_SERVICES.includes(
    title.trim().toLowerCase()
  );
}

export function getAvailableBookingServices<
  T extends BookingService
>(
  services: T[],
  engineers: BookingEngineer[],
  mappings: EngineerMapping[],
  preference: BookingEngineerPreference | null,
  engineerId: string | null
): T[] {
  const validEngineerIds = new Set(
    engineers.map((engineer) => engineer.id)
  );

  return services.filter((service) => {
    if (preference === "own_engineer") {
      return isRoomOnlyService(service.title);
    }

    if (preference === "specific") {
      return mappings.some(
        (mapping) =>
          mapping.engineerId === engineerId &&
          validEngineerIds.has(mapping.engineerId) &&
          mapping.serviceId === service.id
      );
    }

    if (preference === "no_preference") {
      return mappings.some(
        (mapping) =>
          mapping.serviceId === service.id &&
          validEngineerIds.has(mapping.engineerId)
      );
    }

    return false;
  });
}

export function getBookingHourlyRate(
  service: BookingService,
  mappings: EngineerMapping[],
  preference: BookingEngineerPreference | null,
  engineerId: string | null
): number | null {
  if (preference === "own_engineer") {
    return isRoomOnlyService(service.title)
      ? service.price
      : null;
  }

  if (preference === "specific") {
    const mapping = mappings.find(
      (item) =>
        item.engineerId === engineerId &&
        item.serviceId === service.id
    );

    return mapping?.hourlyRate ?? null;
  }

  if (preference === "no_preference") {
    const rates = mappings
      .filter(
        (item) => item.serviceId === service.id
      )
      .map((item) => item.hourlyRate);

    if (rates.length === 0) return null;

    return service.price;
  }

  return null;
}
