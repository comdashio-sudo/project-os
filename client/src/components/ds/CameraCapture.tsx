import React from "react";
import { Camera, Images } from "lucide-react";
import { cn } from "@/lib/utils";

/**
 * "Take a photo" on a phone: a button-sized label that opens the camera (capture="environment"). The file input is hidden and lives here, in the
 * component library, like the one in FileDropzone (the browser's own "Choose File" is never shown). The label's text names the input.
 */
export function CameraCapture({ label, onFile, onFiles, disabled, className }: { label: string; onFile?: (file: File) => void; onFiles?: (files: File[]) => void; disabled?: boolean; className?: string }) {
  const Icon = onFiles ? Images : Camera;
  return (
    <label aria-disabled={disabled || undefined} className={cn("flex min-h-12 cursor-pointer items-center justify-center gap-2 rounded-[var(--radius)] border border-input bg-card px-3 text-base font-medium text-primary hover:bg-muted focus-within:outline-2 focus-within:outline-offset-2 focus-within:outline-ring", disabled && "pointer-events-none opacity-50", className)}>
      <Icon className="h-5 w-5" aria-hidden="true" />{label}
      <input type="file" accept="image/*" capture={onFiles ? undefined : "environment"} multiple={Boolean(onFiles)} className="sr-only" disabled={disabled} onChange={event => { const files = Array.from(event.currentTarget.files ?? []); event.currentTarget.value = ""; if (files.length) { if (onFiles) onFiles(files); else onFile?.(files[0]); } }} />
    </label>
  );
}
