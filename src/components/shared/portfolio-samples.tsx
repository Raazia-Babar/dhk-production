"use client";

export default function PortfolioSamples({ links }: { links?: string[] | null }) {
  const samples = (links ?? []).flatMap(value => {
    try { const url = new URL(value); return url.protocol === 'https:' && !url.username && !url.password ? [url] : []; } catch { return []; }
  }).slice(0, 3);
  return <section className="space-y-3"><h3 className="font-semibold text-white">Work samples</h3>{samples.length === 0 && <p className="text-sm text-gray-400">No work samples added yet.</p>}{samples.map((url, i) => <div key={i} className="rounded-lg border border-white/10 p-3 space-y-2"><a href={url.href} target="_blank" rel="noopener noreferrer" className="text-studio-gold underline text-sm">Open work sample {i + 1}</a>{/\.(jpg|jpeg|png|webp)(?:-[a-z0-9]+)?$/i.test(url.pathname) && <img src={url.href} alt={`Work sample ${i+1}`} className="max-h-64 rounded object-contain"/>}{/\.(mp3|wav|ogg|m4a|aac|flac)$/i.test(url.pathname) && <audio controls preload="none" className="w-full" aria-label={`Audio sample ${i + 1}`}><source src={url.href}/>Your browser does not support audio playback.</audio>}</div>)}</section>;
}
