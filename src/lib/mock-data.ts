export const servicesData = [
  {
    id: "music",
    title: "Music Recording",
    description: "High-quality music recording with professional engineers and top-tier equipment.",
    price: 100,
    features: ["Vocal Recording", "Instrument Recording", "Mixing & Mastering"],
    image: "https://images.unsplash.com/photo-1598488035139-bdbb2231ce04?q=80&w=1000&auto=format&fit=crop",
  },
  {
    id: "podcast",
    title: "Podcast Recording",
    description: "Record your podcast in a professional studio with excellent audio and video quality.",
    price: 80,
    features: ["Multi-Camera Setup", "Professional Audio", "Editing & Post Production"],
    image: "https://images.unsplash.com/photo-1590602847861-f357a9332bbc?q=80&w=1000&auto=format&fit=crop",
  },
  {
    id: "studio",
    title: "Studio Booking",
    description: "Book our studio for your creative projects, meetings, or live sessions.",
    price: 75,
    features: ["Flexible Time Slots", "Various Room Options", "Add-on Services"],
    image: "https://images.unsplash.com/photo-1516280440502-8641e5c26c18?q=80&w=1000&auto=format&fit=crop",
  },
  {
    id: "audio",
    title: "Audio Production",
    description: "Take your sound to the next level with our production services.",
    price: 120,
    features: ["Editing & Cleanup", "Mixing & Mastering", "Sound Design"],
    image: "https://images.unsplash.com/photo-1612480407014-4d5c567e3445?q=80&w=1000&auto=format&fit=crop",
  },
];

export const engineersData = [
  { id: "alex", name: "Alex Carter", role: "Lead Engineer", image: "https://images.unsplash.com/photo-1506794778202-cad84cf45f1d?q=80&w=500&auto=format&fit=crop" },
  { id: "sarah", name: "Sarah Mitchell", role: "Recording Engineer", image: "https://images.unsplash.com/photo-1494790108377-be9c29b29330?q=80&w=500&auto=format&fit=crop" },
  { id: "james", name: "James Wilson", role: "Producer", image: "https://images.unsplash.com/photo-1500648767791-00dcc994a43e?q=80&w=500&auto=format&fit=crop" },
  { id: "emma", name: "Emma Davis", role: "Audio Engineer", image: "https://images.unsplash.com/photo-1438761681033-6461ffad8d80?q=80&w=500&auto=format&fit=crop" },
];

// New additions for the booking flow
export const addOnsData = [
  { id: "audio-eng", title: "Additional Audio Engineer", price: 50 },
  { id: "video-rec", title: "Video Recording Setup", price: 75 },
  { id: "mixing", title: "Mixing & Mastering Service", price: 120 },
];

export const timeSlots = [
  "9:00 AM", "10:00 AM", "11:00 AM", "12:00 PM", 
  "1:00 PM", "2:00 PM", "3:00 PM", "4:00 PM", 
  "5:00 PM", "6:00 PM", "7:00 PM", "8:00 PM"
];