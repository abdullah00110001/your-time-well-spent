import { Camera, X } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { useLanguage } from '@/contexts/LanguageContext';

interface Props {
  open: boolean;
  onClose: () => void;
  onAllow: () => Promise<void> | void;
  deniedWarning?: boolean;
}

export function ExercisePermissionSheet({ open, onClose, onAllow, deniedWarning }: Props) {
  const { language } = useLanguage();
  const bn = language === 'bn';

  if (!open) return null;

  return (
    <div className="fixed inset-0 z-[100000] flex items-end justify-center bg-black/60 p-4">
      <div className="w-full max-w-md rounded-2xl border border-border bg-background p-5 text-foreground shadow-xl">
        <div className="flex items-start justify-between gap-3">
          <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-xl bg-primary/15 text-primary">
            <Camera className="h-5 w-5" />
          </div>
          <Button variant="ghost" size="icon" onClick={onClose} aria-label="Close">
            <X className="h-4 w-4" />
          </Button>
        </div>

        <h3 className="mt-3 text-lg font-bold">
          {bn ? 'ক্যামেরা দিয়ে AI কাউন্টিং' : 'AI Exercise Detection'}
        </h3>
        <ul className="mt-2 space-y-1.5 text-sm text-muted-foreground">
          <li>
            • {bn ? 'এই ব্যায়ামটি রেপ গুনতে আপনার ক্যামেরা ব্যবহার করবে।' : 'This exercise uses your camera to count reps.'}
          </li>
          <li>
            • {bn ? 'ভালো ফলাফল: ফোন মেঝেতে রাখুন, পাশ থেকে ধরুন, ভালো আলো রাখুন।' : 'Best setup: phone on the floor, side view, good lighting.'}
          </li>
          <li>
            • {bn ? 'কোনো ভিডিও সেভ বা আপলোড হয় না — সব হিসাব ফোনের ভেতরেই হয়।' : 'No video is saved or uploaded — everything runs offline on-device.'}
          </li>
        </ul>

        {deniedWarning && (
          <p className="mt-3 rounded-lg bg-amber-500/10 px-3 py-2 text-xs text-amber-400">
            {bn
              ? 'ক্যামেরা দরকার — অ্যালার্ম বাজার সময় আবার অনুমতি চাওয়া হবে।'
              : 'Camera needed — you will be asked again when the alarm rings.'}
          </p>
        )}

        <div className="mt-4 flex gap-2">
          <Button variant="outline" className="flex-1" onClick={onClose}>
            {bn ? 'পরে' : 'Not now'}
          </Button>
          <Button className="flex-1" onClick={onAllow}>
            {bn ? 'ক্যামেরা অনুমতি দিন' : 'Allow camera'}
          </Button>
        </div>
      </div>
    </div>
  );
}
