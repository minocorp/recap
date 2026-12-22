"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { RecapSchema, type RecapData } from "@minocorp/recap-schema";
import { RecapExperience } from "@/components/recap-experience";

export default function LocalPreviewPage() {
  const [recap, setRecap] = useState<RecapData | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    try {
      const saved = sessionStorage.getItem("recap_local_preview");
      if (!saved) return;
      const parsed = RecapSchema.safeParse(JSON.parse(saved));
      if (parsed.success) setRecap(parsed.data);
    } catch {
      // ignore corrupted sessionStorage
    }
  }, []);

  const handleFile = async (file: File | undefined) => {
    if (!file) return;
    setError(null);
    try {
      const parsed = RecapSchema.safeParse(JSON.parse(await file.text()));
      if (!parsed.success) {
        setError("Invalid Recap 1.0 JSON schema.");
        return;
      }
      sessionStorage.setItem("recap_local_preview", JSON.stringify(parsed.data));
      setRecap(parsed.data);
    } catch {
      setError("Failed to parse JSON file.");
    }
  };

  if (recap) {
    return <RecapExperience recap={recap} />;
  }

  return (
    <div className="min-h-screen bg-[#09090B] text-white flex flex-col items-center justify-center px-5">
      <div className="max-w-md w-full space-y-6 text-center">
        <div className="space-y-2">
          <h1 className="text-2xl font-semibold tracking-tight">Local Offline Preview</h1>
          <p className="text-xs text-white/55 leading-relaxed">
            Open your local recap.json file to explore your Story, Full Report, and export 1080×1920 PNGs entirely inside your browser without uploading.
          </p>
        </div>

        <label className="block w-full py-10 px-6 rounded-xl border border-dashed border-white/25 hover:border-white/50 bg-white/[0.02] cursor-pointer text-xs text-white/75">
          Select recap.json
          <input
            type="file"
            accept=".json,application/json"
            onChange={(e) => void handleFile(e.target.files?.[0])}
            className="hidden"
          />
        </label>

        {error && <p className="text-xs text-[#E07A5F]">{error}</p>}

        <Link href="/" className="inline-block text-xs text-white/50 hover:text-white underline underline-offset-4">
          ← Back to home
        </Link>
      </div>
    </div>
  );
}
