"use client";

import { useState } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { motion, AnimatePresence } from "framer-motion";
import { EngineerReviews } from "@/components/shared/engineer-reviews";
import NextAvailable from "@/components/shared/next-available";
import PortfolioSamples from "@/components/shared/portfolio-samples";
import { STUDIO_FEE, validEngineerRate } from "@/lib/booking-services";
import { User, X } from "lucide-react";

type PublicEngineer = { nextAvailable?: string | null; id:string; firstName:string; lastName:string; imageUrl:string|null; bio:string|null; staffCategory:string|null; specialization:string|null; portfolioLinks:string[]|null; rates:{title:string;hourlyRate:number}[] };
export default function EngineersClient({ engineers }: { engineers: PublicEngineer[] }) {
  const [selectedEngineer, setSelectedEngineer] = useState<PublicEngineer|null>(null);

  return (
    <div className="bg-studio-black min-h-screen py-20 overflow-hidden">
      <div className="container mx-auto px-4 max-w-6xl">
        <motion.div 
          initial={{ opacity: 0, y: -20 }} animate={{ opacity: 1, y: 0 }}
          className="text-center mb-16"
        >
          <h1 className="font-heading text-4xl md:text-5xl font-bold text-white mb-4">Meet Our Engineers</h1>
          <p className="text-lg text-muted-foreground">Skilled professionals. Passionate about sound.</p>
        </motion.div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
          {engineers.map((eng, i) => (
            <motion.div
              key={eng.id}
              initial={{ opacity: 0, y: 30 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: i * 0.1 }}
            >
              <Card className="bg-studio-dark border-border overflow-hidden group hover:border-studio-gold transition-colors duration-300">
                <div className="h-64 relative overflow-hidden bg-studio-panel flex items-center justify-center">
                  {eng.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={eng.imageUrl} alt={eng.firstName} className="object-cover w-full h-full group-hover:scale-105 transition-transform duration-500" />
                  ) : (
                    <User size={80} className="text-studio-gold/20 group-hover:scale-110 transition-transform duration-500" />
                  )}
                </div>
                <CardContent className="p-6 text-center">
                  <h3 className="font-heading text-xl font-bold text-white">{eng.firstName} {eng.lastName}</h3>
                  <p className="text-sm text-studio-gold mt-1 mb-4">{eng.staffCategory === "podcast" ? "Podcast Producer" : eng.staffCategory === "music" ? "Music Engineer" : "Studio Staff"}</p>
                  <NextAvailable value={eng.nextAvailable}/>
                  <Button 
                    variant="outline" 
                    className="w-full group-hover:bg-studio-gold group-hover:text-studio-black transition-colors"
                    onClick={() => setSelectedEngineer(eng)}
                  >
                    View Profile
                  </Button>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>

      {/* View Profile Modal */}
      <AnimatePresence>
        {selectedEngineer && (
          <>
            <motion.div 
              initial={{ opacity: 0 }} animate={{ opacity: 1 }} exit={{ opacity: 0 }}
              onClick={() => setSelectedEngineer(null)}
              className="fixed inset-0 bg-black/80 z-50 backdrop-blur-sm flex items-center justify-center p-4"
            >
              <motion.div 
                initial={{ scale: 0.9, opacity: 0, y: 20 }} 
                animate={{ scale: 1, opacity: 1, y: 0 }} 
                exit={{ scale: 0.9, opacity: 0, y: 20 }}
                onClick={(e) => e.stopPropagation()}
                className="bg-studio-dark border border-border rounded-xl max-w-lg w-full max-h-[90vh] overflow-y-auto shadow-2xl"
              >
                <div className="relative h-48 bg-studio-panel">
                  {selectedEngineer.imageUrl ? (
                    // eslint-disable-next-line @next/next/no-img-element
                    <img src={selectedEngineer.imageUrl} alt={selectedEngineer.firstName} className="w-full h-full object-cover" />
                  ) : (
                    <div className="w-full h-full flex items-center justify-center"><User size={64} className="text-studio-gold/30" /></div>
                  )}
                  <button 
                    onClick={() => setSelectedEngineer(null)}
                    className="absolute top-4 right-4 bg-black/50 hover:bg-black text-white p-2 rounded-full backdrop-blur"
                  >
                    <X size={20} />
                  </button>
                </div>
                <div className="p-6">
                  <h2 className="font-heading text-2xl font-bold text-white mb-1">{selectedEngineer.firstName} {selectedEngineer.lastName}</h2>
                  <p className="text-studio-gold text-sm mb-4">{selectedEngineer.staffCategory === "podcast" ? "Podcast Producer" : selectedEngineer.staffCategory === "music" ? "Music Engineer" : "Studio Staff"}</p>
                  <p className="text-gray-300 text-sm leading-relaxed mb-6">
                    {selectedEngineer.bio || "This engineer hasn't added a bio yet."}
                  </p>
                  <p className="text-sm mb-3">{selectedEngineer.specialization}</p>
                  <div className="space-y-3 mb-5"><h3 className="font-semibold">Session rates (studio included)</h3>{selectedEngineer.rates.filter(r=>validEngineerRate(r.hourlyRate)).map((r,i)=><div key={i} className="flex justify-between gap-3 text-sm"><span>{r.title}</span><span className="text-studio-gold">${((r.hourlyRate+STUDIO_FEE)/100).toFixed(2)}/hr</span></div>)}{!selectedEngineer.rates.some(r=>validEngineerRate(r.hourlyRate)) && <p className="text-sm text-gray-400">No bookable services yet.</p>}<PortfolioSamples links={selectedEngineer.portfolioLinks}/><EngineerReviews engineerId={selectedEngineer.id}/></div>
                  <NextAvailable value={selectedEngineer.nextAvailable}/>
                  <Button className="w-full" onClick={() => window.location.href = "/booking"}>
                    Book a Session
                  </Button>
                </div>
              </motion.div>
            </motion.div>
          </>
        )}
      </AnimatePresence>
    </div>
  );
}