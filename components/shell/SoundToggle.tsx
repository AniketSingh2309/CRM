"use client";

import { useEffect, useState } from "react";
import { Volume2, VolumeX } from "lucide-react";
import { isMuted, setMuted, playDrop } from "@/lib/fx";

export function SoundToggle() {
  const [muted, setM] = useState(false);

  useEffect(() => {
    setM(isMuted());
    const onChange = () => setM(isMuted());
    window.addEventListener("crm-sound-change", onChange);
    return () => window.removeEventListener("crm-sound-change", onChange);
  }, []);

  return (
    <button
      onClick={() => {
        const next = !muted;
        setMuted(next);
        setM(next);
        if (!next) playDrop(); // quick confirmation blip when turning sound on
      }}
      title={muted ? "Sound off" : "Sound on"}
      className="rounded p-1.5 text-white/90 hover:bg-white/10"
    >
      {muted ? <VolumeX size={18} /> : <Volume2 size={18} />}
    </button>
  );
}
