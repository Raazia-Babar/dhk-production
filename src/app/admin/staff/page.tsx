
"use client";

import {
  useState,
  useEffect,
  useTransition,
} from "react";

import {
  DashboardLayout,
} from "@/components/shared/dashboard-layout";

import {
  Card,
  CardContent,
} from "@/components/ui/card";

import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

import {
  Loader2,
  Plus,
  Trash2,
  X,
  User,
  Settings2,
} from "lucide-react";

import {
  getStaffAction,
  createStaffAction,
  deleteStaffAction,
} from "@/server/actions/staff";

import {
  motion,
  AnimatePresence,
} from "framer-motion";

import EngineerServicesManager from
  "@/components/admin/engineer-services-manager";

type StaffMember = {
  id: string;
  firstName: string;
  lastName: string;
  email: string;
};

export default function AdminStaffPage() {
  const [staff, setStaff] =
    useState<StaffMember[]>([]);

  const [loading, setLoading] =
    useState(true);

  const [showForm, setShowForm] =
    useState(false);

  const [error, setError] =
    useState("");

  const [isPending, startTransition] =
    useTransition();

  const [
    selectedEngineer,
    setSelectedEngineer,
  ] = useState<StaffMember | null>(null);

  async function loadStaff() {
    try {
      const data = await getStaffAction();

      setStaff(data);
    } catch {
      setError(
        "Unable to load staff members."
      );
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    void loadStaff();
  }, []);

  function handleCreate(
    event: React.FormEvent<HTMLFormElement>
  ) {
    event.preventDefault();

    setError("");

    const formData = new FormData(
      event.currentTarget
    );

    startTransition(async () => {
      try {
        const result =
          await createStaffAction(formData);

        if (result.success) {
          setShowForm(false);

          await loadStaff();
        } else {
          setError(
            result.error ||
              "Something went wrong."
          );
        }
      } catch {
        setError(
          "Unable to create staff member."
        );
      }
    });
  }

  function handleDelete(id: string) {
    if (
      !confirm(
        "Remove this staff member? Existing bookings may prevent deletion."
      )
    ) {
      return;
    }

    setError("");

    startTransition(async () => {
      try {
        const result =
          await deleteStaffAction(id);

        if (
          result &&
          "success" in result &&
          !result.success
        ) {
          setError(
            "Unable to remove this staff member. Check existing bookings and service assignments."
          );

          return;
        }

        await loadStaff();
      } catch {
        setError(
          "Unable to remove staff member. Existing records may depend on this account."
        );
      }
    });
  }

  return (
    <DashboardLayout role="admin">

      <div className="space-y-6">

        <div className="flex flex-wrap justify-between items-center gap-4">

          <div>

            <h1 className="font-heading text-2xl md:text-3xl font-bold text-white">
              Staff
            </h1>

            <p className="text-muted-foreground mt-1 text-sm">
              Manage engineers, producers,
              services and hourly rates.
            </p>

          </div>

          <Button
            onClick={() =>
              setShowForm(!showForm)
            }
          >

            {showForm ? (
              <>
                <X size={16} className="mr-2" />
                Cancel
              </>
            ) : (
              <>
                <Plus size={16} className="mr-2" />
                Add Staff
              </>
            )}

          </Button>

        </div>

        {error && (
          <div
            role="alert"
            className="rounded-lg border border-red-500/20 bg-red-500/10 p-4 text-sm text-red-400"
          >
            {error}
          </div>
        )}

        <AnimatePresence>

          {showForm && (
            <motion.div
              initial={{
                opacity: 0,
                height: 0,
              }}
              animate={{
                opacity: 1,
                height: "auto",
              }}
              exit={{
                opacity: 0,
                height: 0,
              }}
            >

              <Card className="bg-studio-dark border-studio-gold/50">

                <CardContent className="p-6">

                  <form
                    onSubmit={handleCreate}
                    className="space-y-4"
                  >

                    <div className="grid md:grid-cols-2 gap-4">

                      <div className="space-y-2">

                        <Label>First Name</Label>

                        <Input
                          name="firstName"
                          required
                          className="bg-studio-black"
                        />

                      </div>

                      <div className="space-y-2">

                        <Label>Last Name</Label>

                        <Input
                          name="lastName"
                          required
                          className="bg-studio-black"
                        />

                      </div>

                    </div>

                    <div className="space-y-2">

                      <Label>Email</Label>

                      <Input
                        name="email"
                        type="email"
                        required
                        className="bg-studio-black"
                      />

                    </div>

                    <div className="grid md:grid-cols-2 gap-4">

                      <div className="space-y-2">

                        <Label>Phone</Label>

                        <Input
                          name="phone"
                          className="bg-studio-black"
                        />

                      </div>

                      <div className="space-y-2">

                        <Label>Password</Label>

                        <Input
                          name="password"
                          type="password"
                          required
                          className="bg-studio-black"
                        />

                      </div>

                    </div>

                    <Button
                      type="submit"
                      disabled={isPending}
                    >
                      {isPending
                        ? "Creating..."
                        : "Create Staff"}
                    </Button>

                  </form>

                </CardContent>

              </Card>

            </motion.div>
          )}

        </AnimatePresence>

        {loading ? (
          <div className="flex justify-center py-20">

            <Loader2 className="animate-spin text-studio-gold" />

          </div>
        ) : (
          <div className="grid gap-4 md:grid-cols-2">

            {staff.map((member) => (
              <Card
                key={member.id}
                className="bg-studio-dark border-border"
              >

                <CardContent className="p-5">

                  <div className="flex items-center justify-between gap-3">

                    <div className="flex items-center gap-3 min-w-0">

                      <div className="w-12 h-12 shrink-0 rounded-full bg-studio-panel flex items-center justify-center">

                        <User
                          className="text-studio-gold"
                          size={20}
                        />

                      </div>

                      <div className="min-w-0">

                        <p className="text-white font-medium">
                          {member.firstName}{" "}
                          {member.lastName}
                        </p>

                        <p className="text-xs text-muted-foreground break-all">
                          {member.email}
                        </p>

                        <p className="text-xs text-studio-gold mt-1">
                          Studio Engineer
                        </p>

                      </div>

                    </div>

                    <Button
                      variant="ghost"
                      size="icon"
                      aria-label="Remove staff member"
                      onClick={() =>
                        handleDelete(member.id)
                      }
                      disabled={isPending}
                    >

                      <Trash2
                        size={16}
                        className="text-red-400"
                      />

                    </Button>

                  </div>

                  <div className="mt-5 pt-4 border-t border-border">

                    <Button
                      variant="outline"
                      className="w-full"
                      disabled={isPending}
                      onClick={() =>
                        setSelectedEngineer(member)
                      }
                    >

                      <Settings2 className="w-4 h-4 mr-2" />

                      Manage Services & Rates

                    </Button>

                  </div>

                </CardContent>

              </Card>
            ))}

            {staff.length === 0 && (
              <p className="text-muted-foreground text-sm">
                No staff members found.
              </p>
            )}

          </div>
        )}

      </div>

      {selectedEngineer && (
        <EngineerServicesManager
          key={selectedEngineer.id}
          engineerId={selectedEngineer.id}
          engineerName={
            `${selectedEngineer.firstName} ${selectedEngineer.lastName}`
          }
          onClose={() =>
            setSelectedEngineer(null)
          }
        />
      )}

    </DashboardLayout>
  );
}
