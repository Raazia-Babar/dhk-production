"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Check } from "lucide-react";
import { motion } from "framer-motion";

export default function ServicesClient({ services }: { services: any[] }) {
  return (
    <div className="bg-studio-black min-h-screen py-20 overflow-hidden">
      <div className="container mx-auto px-4 max-w-5xl">
        <motion.div 
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.6 }}
          className="mb-16"
        >
          <h1 className="font-heading text-4xl md:text-5xl font-bold text-white mb-4">Our Services</h1>
          <p className="text-lg text-muted-foreground">
            Professional services for all your recording and production needs.
          </p>
        </motion.div>

        <div className="flex flex-col gap-8">
          {services.map((service, i) => (
            <motion.div
              key={service.id}
              initial={{ opacity: 0, y: 40 }}
              whileInView={{ opacity: 1, y: 0 }}
              viewport={{ once: true }}
              transition={{ duration: 0.5, delay: i * 0.1 }}
            >
              <Card className="overflow-hidden bg-studio-dark border-border flex flex-col md:flex-row hover:border-studio-gold transition-colors duration-300">
                <div className="md:w-1/3 h-64 md:h-auto relative group overflow-hidden">
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={service.imageUrl || ""}
                    alt={service.title}
                    className="object-cover w-full h-full transition-transform duration-500 group-hover:scale-110"
                  />
                </div>
                <CardContent className="p-8 md:w-2/3 flex flex-col justify-between">
                  <div>
                    <h2 className="font-heading text-2xl font-bold text-white mb-2">{service.title}</h2>
                    <p className="text-muted-foreground mb-6">{service.description}</p>
                    <ul className="grid grid-cols-1 sm:grid-cols-2 gap-3 mb-8">
                      {service.features?.map((feature: string, idx: number) => (
                        <li key={idx} className="flex items-center text-sm text-gray-300">
                          <Check className="text-studio-gold mr-2 h-4 w-4 shrink-0" />
                          {feature}
                        </li>
                      ))}
                    </ul>
                  </div>
                  <div className="flex items-center justify-between mt-auto pt-6 border-t border-border">
                    <div>
                      <span className="text-sm text-muted-foreground">Starting from</span>
                      <div className="text-2xl font-bold text-studio-gold">${service.price / 100}/hr</div>
                    </div>
                    <Link href={`/booking?service=${service.id}`}>
                      <Button className="transition-transform hover:scale-105">Book Now</Button>
                    </Link>
                  </div>
                </CardContent>
              </Card>
            </motion.div>
          ))}
        </div>
      </div>
    </div>
  );
}