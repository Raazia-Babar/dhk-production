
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

export const STUDIO_FEE = 3000;
export const MIN_ENGINEER_RATE = 2000;
export const MAX_ENGINEER_RATE = 5000;
export function validEngineerRate(rate: number) {
  return Number.isInteger(rate) && rate >= MIN_ENGINEER_RATE && rate <= MAX_ENGINEER_RATE;
}
export function choosePricedEngineer<T extends EngineerMapping>(mappings: T[], serviceId: string, eligibleIds?: string[]): T | undefined {
  return mappings.filter(m => m.serviceId === serviceId && validEngineerRate(m.hourlyRate) && (!eligibleIds || eligibleIds.includes(m.engineerId)))
    .sort((a,b) => a.hourlyRate - b.hourlyRate || a.engineerId.localeCompare(b.engineerId))[0];
}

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
          mapping.serviceId === service.id && validEngineerRate(mapping.hourlyRate)
      );
    }

    if (preference === "no_preference") {
      return mappings.some(
        (mapping) =>
          mapping.serviceId === service.id && validEngineerRate(mapping.hourlyRate) &&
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
  engineerId: string | null,
  eligibleIds?: string[]
): number | null {
  if (preference === "own_engineer") {
    return isRoomOnlyService(service.title)
      ? STUDIO_FEE
      : null;
  }

  if (preference === "specific") {
    const mapping = mappings.find(
      (item) =>
        item.engineerId === engineerId &&
        item.serviceId === service.id
    );

    return mapping && validEngineerRate(mapping.hourlyRate) ? STUDIO_FEE + mapping.hourlyRate : null;
  }

  if (preference === "no_preference") {
    const mapping = choosePricedEngineer(mappings, service.id, eligibleIds);
    return mapping ? STUDIO_FEE + mapping.hourlyRate : null;
  }

  return null;
}
