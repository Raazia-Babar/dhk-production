export default function RefundPolicyPage() {
  return (
    <div className="bg-studio-black min-h-screen py-20">
      <div className="container mx-auto px-4 max-w-3xl">
        <h1 className="font-heading text-4xl font-bold text-white mb-4">Cancellation & Refund Policy</h1>
        <p className="text-muted-foreground mb-8">Last updated: November 2026</p>
        
        <div className="space-y-6">
          <div className="bg-studio-dark p-6 rounded-lg border border-border">
            <h2 className="text-white text-lg font-semibold mb-2 flex items-center gap-2">
              <span className="text-green-500">✓</span> 48+ Hours Before Session
            </h2>
            <p className="text-gray-300">Full refund of your deposit. Cancellations can be made directly from your booking lookup page.</p>
          </div>

          <div className="bg-studio-dark p-6 rounded-lg border border-border">
            <h2 className="text-white text-lg font-semibold mb-2 flex items-center gap-2">
              <span className="text-yellow-500">!</span> 24 - 48 Hours Before Session
            </h2>
            <p className="text-gray-300">50% refund of your deposit. Please contact us directly to arrange this.</p>
          </div>

          <div className="bg-studio-dark p-6 rounded-lg border border-border">
            <h2 className="text-white text-lg font-semibold mb-2 flex items-center gap-2">
              <span className="text-red-500">✕</span> Less Than 24 Hours
            </h2>
            <p className="text-gray-300">No refund available. Rescheduling may be possible subject to studio availability.</p>
          </div>

          <div className="bg-studio-dark p-6 rounded-lg border border-border">
            <h2 className="text-white text-lg font-semibold mb-2">No-Shows</h2>
            <p className="text-gray-300">If you do not arrive for your session, you will be charged the full amount.</p>
          </div>

          <div className="bg-studio-dark p-6 rounded-lg border border-border">
            <h2 className="text-white text-lg font-semibold mb-2">Studio-Initiated Cancellations</h2>
            <p className="text-gray-300">If we need to cancel your session for any reason, you will receive a full refund and priority rescheduling.</p>
          </div>
        </div>
      </div>
    </div>
  );
}