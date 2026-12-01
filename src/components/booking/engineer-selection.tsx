
"use client";

import { UserRound, Users, Check } from "lucide-react";
import { cn } from "@/lib/utils";

export type Engineer = {
  id: string;
  firstName: string;
  lastName: string;
  imageUrl: string | null;
  bio: string | null;
};

export type EngineerService = {
  id: string;
  engineerId: string;
  serviceId: string;
  hourlyRate: number;
};

export type EngineerPreference =
  | "specific"
  | "no_preference"
  | "own_engineer";

type Props = {
  engineers: Engineer[];
  engineerServices: EngineerService[];
  selectedEngineer: string | null;
  preference: EngineerPreference | null;
  onSelect: (
    preference: EngineerPreference,
    engineerId: string | null
  ) => void;
};

export default function EngineerSelection({
  engineers,
  engineerServices,
  selectedEngineer,
  preference,
  onSelect,
}: Props) {
  const cardClass = (selected: boolean) =>
    cn(
      "relative w-full rounded-xl border p-5 text-left",
      "transition-all duration-200",
      "bg-white/5 hover:border-studio-gold",
      selected
        ? "border-studio-gold bg-studio-gold/10"
        : "border-white/10"
    );

  return (
    <div className="space-y-6">
      <div>
        <h2 className="font-heading text-2xl font-bold text-white">
          Pick Your Engineer
        </h2>

        <p className="mt-2 text-sm text-gray-400">
          Choose an engineer for your studio session.
        </p>
      </div>

      <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
        {engineers.map((engineer) => {
          const rates = engineerServices
            .filter(
              (item) => item.engineerId === engineer.id
            )
            .map((item) => item.hourlyRate);

          const startingRate =
            rates.length > 0 ? Math.min(...rates) : null;

          const isSelected =
            preference === "specific" &&
            selectedEngineer === engineer.id;

          return (
            <button
              type="button"
              key={engineer.id}
              disabled={rates.length === 0}
              onClick={() =>
                onSelect("specific", engineer.id)
              }
              className={cn(
                cardClass(isSelected),
                "disabled:cursor-not-allowed disabled:opacity-50"
              )}
            >
              {isSelected && (
                <Check
                  size={20}
                  className="absolute right-4 top-4 text-studio-gold"
                />
              )}

              <div className="mb-4 flex items-center gap-4">
                {engineer.imageUrl ? (
                  <img
                    src={engineer.imageUrl}
                    alt={`${engineer.firstName} ${engineer.lastName}`}
                    className="h-16 w-16 rounded-full object-cover"
                  />
                ) : (
                  <div className="flex h-16 w-16 items-center justify-center rounded-full bg-white/10">
                    <UserRound className="text-studio-gold" />
                  </div>
                )}

                <div>
                  <h3 className="font-semibold text-white">
                    {engineer.firstName}{" "}
                    {engineer.lastName}
                  </h3>

                  <p className="text-sm text-gray-400">
                    Studio Engineer
                  </p>
                </div>
              </div>

              {engineer.bio && (
                <p className="mb-4 line-clamp-3 text-sm text-gray-400">
                  {engineer.bio}
                </p>
              )}

              <p className="font-semibold text-studio-gold">
                {startingRate !== null
                  ? `From $${(startingRate / 100).toFixed(2)}/hr`
                  : "Currently unavailable"}
              </p>
            </button>
          );
        })}

        {/* No preference */}
        <button
          type="button"
          onClick={() => onSelect("no_preference", null)}
          className={cardClass(
            preference === "no_preference"
          )}
        >
          {preference === "no_preference" && (
            <Check
              size={20}
              className="absolute right-4 top-4 text-studio-gold"
            />
          )}

          <Users className="mb-4 text-studio-gold" size={30} />

          <h3 className="font-semibold text-white">
            No Preference
          </h3>

          <p className="mt-2 text-sm text-gray-400">
            Let us assign an available engineer
            for your session.
          </p>
        </button>

        {/* Own engineer */}
        <button
          type="button"
          onClick={() => onSelect("own_engineer", null)}
          className={cardClass(
            preference === "own_engineer"
          )}
        >
          {preference === "own_engineer" && (
            <Check
              size={20}
              className="absolute right-4 top-4 text-studio-gold"
            />
          )}

          <UserRound
            className="mb-4 text-studio-gold"
            size={30}
          />

          <h3 className="font-semibold text-white">
            Bringing Your Own Engineer?
          </h3>

          <p className="mt-2 text-sm text-gray-400">
            Book studio space and bring your own
            sound engineer.
          </p>
        </button>
      </div>
    </div>
  );
}
