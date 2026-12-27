import { useState, useRef } from "react";
import { Type, Check, AlertCircle } from "lucide-react";
import { Haptics, ImpactStyle } from "@capacitor/haptics";
import { isNative } from "@/lib/capacitor/platform";

interface TypingMissionProps {
  onComplete: () => void;
  phrase?: string;
  requiredCount?: number;
  difficulty?: "easy" | "medium" | "hard";
}

export function TypingMission({
  onComplete,
  phrase = "I am ready for today",
  requiredCount = 1,
}: TypingMissionProps) {
  const [input, setInput] = useState("");
  const [doneCount, setDoneCount] = useState(0);
  const [isSuccess, setIsSuccess] = useState(false);
  const inputRef = useRef<HTMLInputElement>(null);

  const progress = (doneCount / requiredCount) * 100;
  const remaining = requiredCount - doneCount;

  const handleChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const val = e.target.value;
    setInput(val);

    if (isSuccess) return;

    // Strict Case Enforcement: exact match required
    if (val === phrase) {
      const next = doneCount + 1;
      setDoneCount(next);
      setInput("");

      if (isNative) Haptics.impact({ style: ImpactStyle.Medium }).catch(() => {});

      if (next >= requiredCount) {
        setIsSuccess(true);
        setTimeout(onComplete, 400);
      }
    }
  };

  return (
    <div className="flex flex-col items-center justify-between h-full max-w-sm mx-auto p-6 select-none">
      <div className="w-full text-center space-y-2">
        <div className="inline-flex items-center gap-1.5 px-3 py-1 rounded-full bg-primary/10 text-primary text-xs font-semibold">
          <Type className="h-3.5 w-3.5" />
          Strict Case Typing
        </div>
        <p className="text-xs text-muted-foreground">
          Type exactly with matching uppercase and lowercase letters.
        </p>
      </div>

      <div className="w-full my-auto space-y-4">
        {/* Target Phrase with live character diff */}
        <div className="p-4 rounded-2xl bg-card border shadow-sm text-center">
          <p className="text-xs text-muted-foreground mb-1 uppercase tracking-wider font-semibold">Target Phrase</p>
          <div className="text-lg font-mono font-bold tracking-wide">
            {phrase.split("").map((char, i) => {
              let color = "text-foreground";
              if (i < input.length) {
                color = input[i] === char ? "text-emerald-500" : "text-destructive underline";
              }
              return (
                <span key={i} className={color}>
                  {char}
                </span>
              );
            })}
          </div>
        </div>

        {/* Input Box */}
        <div className="relative">
          <input
            ref={inputRef}
            type="text"
            value={input}
            onChange={handleChange}
            autoFocus
            autoCapitalize="off"
            autoCorrect="off"
            spellCheck={false}
            placeholder="Type here..."
            className="w-full text-center text-lg font-mono font-medium py-3 px-4 rounded-xl border bg-background focus:outline-none focus:ring-2 focus:ring-primary shadow-inner"
          />
        </div>

        {/* Counter */}
        <div className="flex justify-between text-xs text-muted-foreground px-1">
          <span>Remaining: {remaining}</span>
          <span>{doneCount} / {requiredCount} done</span>
        </div>
      </div>

      {/* Progress Bar */}
      <div className="w-full h-2 bg-muted rounded-full overflow-hidden">
        <div
          className="h-full bg-primary transition-all duration-300"
          style={{ width: `${progress}%` }}
        />
      </div>
    </div>
  );
}
