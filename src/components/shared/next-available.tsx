export default function NextAvailable({ value }: { value?: string | null }) {
  return <div className="mt-3 text-xs text-gray-400">
    <p className={value ? "text-emerald-400 font-medium" : "text-gray-400"}>
      {value ? `Next available: ${value}` : value === null ? "No available session in the next 30 days" : "Availability preview unavailable"}
    </p>
    <p className="mt-1">2-hour session · Studio local time · Subject to confirmation</p>
  </div>;
}
