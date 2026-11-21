"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { Music, Mic, Headphones, Radio, Star, Play, Pause } from "lucide-react";
import { motion } from "framer-motion";
import { useRef, useState } from "react";

export default function HomePage() {
  const videoRef = useRef<HTMLVideoElement>(null);
  const [isPlaying, setIsPlaying] = useState(true); // Default true kyunki autoplay on hai

  const togglePlay = () => {
    const video = videoRef.current;
    if (!video) return;

    if (isPlaying) {
      video.pause();
      setIsPlaying(false);
    } else {
      const playPromise = video.play();
      if (playPromise !== undefined) {
        playPromise
          .then(() => setIsPlaying(true))
          .catch(() => setIsPlaying(false));
      }
    }
  };

  return (
    <div className="flex flex-col overflow-hidden bg-studio-black">
      {/* 1. HERO SECTION */}
      <section className="relative flex min-h-screen items-center justify-center overflow-hidden">
        <div className="absolute inset-0 bg-[url('https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?q=80&w=2070&auto=format&fit=crop')] bg-cover bg-center opacity-30 scale-105 animate-[slowZoom_20s_ease-in-out_infinite]" />
        <div className="absolute inset-0 bg-gradient-to-t from-studio-black via-studio-black/60 to-transparent" />
        
        <div className="container relative z-10 mx-auto px-4 text-center">
          <motion.div initial={{ opacity: 0, y: 30 }} animate={{ opacity: 1, y: 0 }} transition={{ duration: 0.8 }}>
            <p className="text-studio-gold font-semibold tracking-widest uppercase mb-4 text-sm">Your Vision. Our Sound.</p>
            <h1 className="font-heading text-5xl md:text-7xl font-bold text-white leading-tight mb-6">
              Professional <br />
              <span className="text-transparent bg-clip-text bg-gradient-to-r from-studio-gold to-yellow-200">Recording & Podcast</span> <br />
              Studio
            </h1>
            <p className="mt-4 text-lg text-gray-300 md:text-xl font-light max-w-2xl mx-auto mb-10">
              DHK Productions offers world-class recording and podcast studio services with experienced engineers.
            </p>
            <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
              <Link href="/booking"><Button size="lg" className="w-full sm:w-auto text-lg px-8 py-6">Book a Session</Button></Link>
              <Link href="/services"><Button size="lg" variant="outline" className="w-full sm:w-auto text-lg px-8 py-6 border-studio-gold text-studio-gold hover:bg-studio-gold hover:text-studio-black">Explore Services</Button></Link>
            </div>
          </motion.div>
        </div>
      </section>

      {/* 2. STATE-OF-THE-ART STUDIO SECTION WITH PLAY/PAUSE */}
      <section className="py-24 bg-studio-dark relative">
        <div className="container mx-auto px-4 grid md:grid-cols-2 gap-12 items-center">
          
          {/* Video Container with overlay */}
          <motion.div 
            initial={{ opacity: 0, x: -30 }} 
            whileInView={{ opacity: 1, x: 0 }} 
            viewport={{ once: true }} 
            className="relative rounded-2xl overflow-hidden aspect-video shadow-2xl shadow-black/50 border border-border group cursor-pointer"
            onClick={togglePlay}
          >
             <video 
               ref={videoRef}
               className="w-full h-full object-cover"
               poster="https://images.unsplash.com/photo-1516280440502-8641e5c26c18?q=80&w=1000&auto=format&fit=crop"
               autoPlay 
               loop 
               muted 
               playsInline
             >
               {/* Aapka local video path */}
               <source src="/studio.mp4" type="video/mp4" />
             </video>
             
             {/* Gradient Overlay */}
             <div className="absolute inset-0 bg-gradient-to-t from-studio-black/60 to-transparent pointer-events-none" />

             {/* Play / Pause Button Overlay */}
             <div className="absolute inset-0 flex items-center justify-center opacity-0 group-hover:opacity-100 transition-opacity duration-300 z-10 pointer-events-none">
               <div className="bg-black/50 backdrop-blur-md p-4 rounded-full text-white border border-white/10 shadow-2xl">
                 {isPlaying ? <Pause size={32} /> : <Play size={32} className="ml-1" />}
               </div>
             </div>
          </motion.div>

          <motion.div initial={{ opacity: 0, x: 30 }} whileInView={{ opacity: 1, x: 0 }} viewport={{ once: true }}>
            <h2 className="font-heading text-3xl md:text-5xl font-bold text-white mb-6">State-of-the-Art <span className="text-studio-gold">Studio</span></h2>
            <p className="text-gray-400 text-lg mb-8 leading-relaxed">
              Our studio is equipped with industry-leading gear and a comfortable environment to help you create your best work. From vintage microphones to modern mixing consoles, we have everything you need.
            </p>
            <ul className="space-y-4 mb-8">
              {["Acoustic Treated Rooms", "Premium Analog Gear", "Industry Standard Plugins", "Comfortable Lounge Area"].map((item, i) => (
                <li key={i} className="flex items-center gap-3 text-white">
                  <div className="bg-studio-gold/20 p-1 rounded-full"><Star size={16} className="text-studio-gold" /></div>
                  {item}
                </li>
              ))}
            </ul>
            <Link href="/contact"><Button variant="outline" className="border-studio-gold text-studio-gold hover:bg-studio-gold hover:text-studio-black">Schedule a Tour</Button></Link>
          </motion.div>
        </div>
      </section>

      {/* 3. SERVICES GRID */}
      <section className="py-24 bg-studio-black relative">
        <div className="container mx-auto px-4">
          <div className="text-center mb-16">
            <h2 className="font-heading text-3xl md:text-4xl font-bold text-white mb-4">Our Services</h2>
            <div className="mt-4 h-1 w-20 bg-studio-gold mx-auto"></div>
          </div>
          
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-6">
            {[
              { title: "Music Recording", icon: Music, desc: "High-quality music recording with professional engineers." },
              { title: "Podcast Recording", icon: Mic, desc: "Record your podcast with excellent audio and video quality." },
              { title: "Studio Booking", icon: Headphones, desc: "Book our studio for your creative projects and live sessions." },
              { title: "Audio Production", icon: Radio, desc: "Take your sound to the next level with our mixing services." },
            ].map((service, i) => (
              <motion.div key={i} initial={{ opacity: 0, y: 30 }} whileInView={{ opacity: 1, y: 0 }} viewport={{ once: true }} transition={{ delay: i * 0.1 }}>
                <Card className="bg-studio-dark border-border hover:border-studio-gold transition-colors h-full group">
                  <CardContent className="p-8 flex flex-col items-center text-center">
                    <div className="mb-6 rounded-full bg-studio-black p-4 text-studio-gold group-hover:scale-110 transition-transform">
                      <service.icon size={32} />
                    </div>
                    <h3 className="font-heading text-xl font-semibold text-white mb-3">{service.title}</h3>
                    <p className="text-sm text-muted-foreground">{service.desc}</p>
                  </CardContent>
                </Card>
              </motion.div>
            ))}
          </div>
        </div>
      </section>

      {/* 4. CTA */}
      <section className="py-24 bg-[url('https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?q=80&w=2070&auto=format&fit=crop')] bg-cover bg-center bg-fixed relative">
        <div className="absolute inset-0 bg-studio-black/80" />
        <div className="container mx-auto px-4 text-center relative z-10">
          <h2 className="font-heading text-4xl md:text-5xl font-bold text-white mb-6">Ready to Record?</h2>
          <p className="text-xl text-gray-300 mb-10 max-w-2xl mx-auto">Book your session today and let's create something amazing together.</p>
          <Link href="/booking"><Button size="lg" className="text-lg px-10 py-6">Book a Session Now</Button></Link>
        </div>
      </section>
    </div>
  );
}