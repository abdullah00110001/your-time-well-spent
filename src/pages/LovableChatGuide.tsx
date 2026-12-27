import { useState } from 'react';
import { ArrowDown, ArrowRight, Check, Clipboard, Compass, FileImage, MessageSquare, MousePointer2, PanelsTopLeft, Plan, Send, Sparkles, WandSparkles } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { toast } from 'sonner';

type Mode = 'build' | 'plan' | 'chat';

const modes: Record<Mode, {
  label: string;
  icon: typeof WandSparkles;
  headline: string;
  description: string;
  useWhen: string;
  example: string;
}> = {
  build: {
    label: 'Build',
    icon: WandSparkles,
    headline: 'Describe the result. Lovable makes the change.',
    description: 'Use plain language to create a page, adjust a flow, fix a bug, or refine what is already there. You can follow up naturally until it feels right.',
    useWhen: 'You know what you want changed and are ready to make it.',
    example: 'Make the group commitments form easier to use on a phone. Keep its current save behavior, and improve the edit and check-in flow.',
  },
  plan: {
    label: 'Plan',
    icon: Compass,
    headline: 'Explore the approach before changing code.',
    description: 'Lovable investigates the project and prepares an editable plan. Review the steps, clarify trade-offs, and approve before implementation starts.',
    useWhen: 'The request is broad, touches several screens, or needs careful sequencing.',
    example: 'Review the Rise group wake flow from sending a nudge through receiving it. Map the current flow, list gaps, and propose a minimal fix. Do not change code yet.',
  },
  chat: {
    label: 'Chat',
    icon: MessageSquare,
    headline: 'Ask, investigate, and decide without code changes.',
    description: 'Discuss how the project works, compare options, or ask for an explanation. Chat mode is for understanding and advice, not editing app files.',
    useWhen: 'You have a question or want to think through choices first.',
    example: 'Explain how the current wake-up reminder reaches a group member, and what must be configured for it to work when their phone is locked.',
  },
};

const steps = [
  {
    number: '01',
    title: 'Say what outcome you want',
    body: 'Describe the goal in everyday words. Mention who it is for, what should happen, and what must stay unchanged.',
  },
  {
    number: '02',
    title: 'Add useful context',
    body: 'Attach a screenshot or file, or use Chat actions → Add context. Type @ to reference available project details, code, designs, or connected services.',
  },
  {
    number: '03',
    title: 'Review and steer',
    body: 'Try the live preview, describe what still feels off, and send a follow-up. Lovable uses the project and conversation context as it works.',
  },
];

export default function LovableChatGuide() {
  const [mode, setMode] = useState<Mode>('build');
  const [copied, setCopied] = useState(false);
  const selectedMode = modes[mode];
  const ModeIcon = selectedMode.icon;

  async function copyPrompt() {
    const prompt = modes.plan.example;
    try {
      await navigator.clipboard.writeText(prompt);
      setCopied(true);
      toast.success('Starter prompt copied');
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      toast.error('Clipboard access is unavailable in this browser');
    }
  }

  return (
    <main className="min-h-screen overflow-hidden bg-background text-foreground">
      <header className="sticky top-0 z-30 border-b border-border/70 bg-background/85 backdrop-blur-xl">
        <div className="mx-auto flex h-14 max-w-6xl items-center justify-between px-4 sm:h-16 sm:px-6">
          <a href="#top" className="flex items-center gap-2.5 rounded-lg outline-none focus-visible:ring-2 focus-visible:ring-ring">
            <span className="grid h-8 w-8 place-items-center rounded-xl bg-primary text-primary-foreground shadow-sm">
              <Sparkles className="h-4 w-4" aria-hidden="true" />
            </span>
            <span className="text-sm font-bold tracking-tight sm:text-base">Lovable <span className="font-medium text-muted-foreground">/ Chat guide</span></span>
          </a>
          <a href="#first-try" className="inline-flex items-center gap-1.5 rounded-full border border-border bg-card px-3 py-2 text-xs font-semibold transition-colors hover:bg-accent hover:text-accent-foreground sm:text-sm">
            Try a prompt <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
          </a>
        </div>
      </header>

      <section id="top" className="relative scroll-mt-20 px-4 pb-14 pt-12 sm:px-6 sm:pb-20 sm:pt-20">
        <div className="pointer-events-none absolute -right-24 -top-20 h-72 w-72 rounded-full bg-primary/10 blur-3xl sm:h-96 sm:w-96" />
        <div className="pointer-events-none absolute -left-32 top-48 h-64 w-64 rounded-full bg-accent/10 blur-3xl" />
        <div className="relative mx-auto grid max-w-6xl items-center gap-10 lg:grid-cols-[1.05fr_.95fr] lg:gap-16">
          <div>
            <div className="mb-6 inline-flex items-center gap-2 rounded-full border border-primary/20 bg-primary/5 px-3 py-1.5 text-xs font-semibold text-primary">
              <span className="h-1.5 w-1.5 rounded-full bg-primary" />
              A practical guide to Lovable chat
            </div>
            <h1 className="max-w-3xl text-[2.6rem] font-bold leading-[1.04] tracking-[-0.055em] sm:text-6xl lg:text-7xl">
              Your idea is the <span className="text-primary">starting point.</span>
            </h1>
            <p className="mt-5 max-w-xl text-base leading-7 text-muted-foreground sm:mt-6 sm:text-lg sm:leading-8">
              Build and improve apps by chatting in plain language. Choose whether to make a change, plan it first, or simply ask a question.
            </p>
            <div className="mt-8 flex flex-wrap items-center gap-3">
              <Button asChild className="h-11 rounded-full px-5 shadow-sm">
                <a href="#modes">Explore the three modes <ArrowDown className="ml-1 h-4 w-4" aria-hidden="true" /></a>
              </Button>
              <span className="text-xs text-muted-foreground">No special prompt syntax required</span>
            </div>
            <div className="mt-9 flex items-center gap-3 border-t border-border/70 pt-5 text-xs text-muted-foreground sm:text-sm">
              <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-muted"><MessageSquare className="h-4 w-4" aria-hidden="true" /></span>
              Say the outcome, add context, then refine together.
            </div>
          </div>

          <div className="relative mx-auto w-full max-w-[500px]">
            <div className="absolute -inset-4 rounded-[2rem] bg-primary/5 blur-xl" />
            <div className="relative overflow-hidden rounded-[1.6rem] border border-border bg-card shadow-2xl shadow-primary/10">
              <div className="flex items-center gap-2 border-b border-border/80 px-4 py-3">
                <span className="h-2.5 w-2.5 rounded-full bg-destructive/70" />
                <span className="h-2.5 w-2.5 rounded-full bg-warning/80" />
                <span className="h-2.5 w-2.5 rounded-full bg-success/80" />
                <span className="ml-2 text-[11px] font-medium text-muted-foreground">Project chat</span>
                <span className="ml-auto rounded-full bg-primary/10 px-2 py-1 text-[10px] font-semibold text-primary">BUILD</span>
              </div>
              <div className="space-y-4 p-4 sm:p-5">
                <div className="ml-auto max-w-[88%] rounded-2xl rounded-br-md bg-primary px-4 py-3 text-sm leading-6 text-primary-foreground shadow-sm">
                  Make the morning plan easier to edit on a phone. Keep the existing data and make the save action clear.
                </div>
                <div className="flex gap-3">
                  <span className="grid h-8 w-8 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary"><Sparkles className="h-4 w-4" aria-hidden="true" /></span>
                  <div className="min-w-0 flex-1 rounded-2xl rounded-tl-md border border-border bg-background p-4">
                    <p className="text-sm font-semibold">I’ll make the editing flow clearer.</p>
                    <p className="mt-1.5 text-xs leading-5 text-muted-foreground">I’ll keep the current information and check the page in the live preview.</p>
                    <div className="mt-4 flex items-center gap-2 rounded-xl border border-border/70 bg-muted/50 p-2.5 text-[11px] text-muted-foreground">
                      <PanelsTopLeft className="h-4 w-4 text-primary" aria-hidden="true" />
                      Live preview updates as the app changes
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2 rounded-2xl border border-input bg-background px-3 py-2.5 text-xs text-muted-foreground">
                  <span className="flex-1">Ask for a change or a next step…</span>
                  <span className="grid h-7 w-7 place-items-center rounded-lg bg-primary text-primary-foreground"><Send className="h-3.5 w-3.5" aria-hidden="true" /></span>
                </div>
              </div>
            </div>
            <div className="relative mt-3 flex items-center justify-center gap-2 text-[11px] text-muted-foreground">
              <MousePointer2 className="h-3.5 w-3.5" aria-hidden="true" />
              A conversation that turns into a working app
            </div>
          </div>
        </div>
      </section>

      <section id="modes" className="scroll-mt-20 border-y border-border/70 bg-card/45 px-4 py-14 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <div className="max-w-2xl">
            <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">Pick your intent</p>
            <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">Three modes. One conversation.</h2>
            <p className="mt-3 text-sm leading-6 text-muted-foreground sm:text-base">Switch modes whenever you need. The conversation carries across them.</p>
          </div>
          <div className="mt-7 grid gap-2 sm:grid-cols-3 sm:gap-3" role="tablist" aria-label="Lovable chat modes">
            {(Object.keys(modes) as Mode[]).map((key) => {
              const item = modes[key];
              const Icon = item.icon;
              const active = mode === key;
              return (
                <button
                  key={key}
                  role="tab"
                  id={`mode-tab-${key}`}
                  aria-selected={active}
                  aria-controls="mode-panel"
                  onClick={() => setMode(key)}
                  className={`flex min-h-14 items-center gap-3 rounded-2xl border px-4 text-left transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-ring ${active ? 'border-primary/40 bg-primary/10 shadow-sm' : 'border-border bg-background hover:bg-muted/70'}`}
                >
                  <span className={`grid h-9 w-9 place-items-center rounded-xl ${active ? 'bg-primary text-primary-foreground' : 'bg-muted text-muted-foreground'}`}><Icon className="h-4 w-4" aria-hidden="true" /></span>
                  <span className="font-semibold">{item.label}</span>
                  {active && <Check className="ml-auto h-4 w-4 text-primary" aria-hidden="true" />}
                </button>
              );
            })}
          </div>
          <article id="mode-panel" role="tabpanel" aria-labelledby={`mode-tab-${mode}`} className="mt-4 grid gap-6 rounded-[1.6rem] border border-border bg-background p-5 sm:p-8 lg:grid-cols-[1fr_.85fr] lg:items-center">
            <div>
              <div className="flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-primary"><ModeIcon className="h-4 w-4" aria-hidden="true" /> {selectedMode.label} mode</div>
              <h3 className="mt-3 text-2xl font-bold tracking-tight sm:text-3xl">{selectedMode.headline}</h3>
              <p className="mt-3 max-w-2xl text-sm leading-6 text-muted-foreground sm:text-base">{selectedMode.description}</p>
            </div>
            <div className="rounded-2xl border border-border/80 bg-card p-4 sm:p-5">
              <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">A good time to use it</p>
              <p className="mt-2 text-sm leading-6">{selectedMode.useWhen}</p>
              <div className="mt-4 border-t border-border pt-4">
                <p className="text-[11px] font-bold uppercase tracking-wider text-muted-foreground">Example</p>
                <p className="mt-2 text-sm leading-6 text-muted-foreground">“{selectedMode.example}”</p>
              </div>
            </div>
          </article>
        </div>
      </section>

      <section id="how-it-works" className="scroll-mt-20 px-4 py-14 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-6xl">
          <div className="grid gap-8 lg:grid-cols-[.8fr_1.2fr] lg:gap-16">
            <div>
              <p className="text-xs font-bold uppercase tracking-[0.18em] text-primary">From message to app</p>
              <h2 className="mt-3 text-3xl font-bold tracking-tight sm:text-4xl">How the chat works</h2>
              <p className="mt-4 text-sm leading-6 text-muted-foreground sm:text-base">Lovable reads the conversation and project context, takes the requested action, and responds with what changed so you can review and steer the result.</p>
              <div className="mt-6 flex items-start gap-3 rounded-2xl border border-primary/20 bg-primary/5 p-4">
                <FileImage className="mt-0.5 h-5 w-5 shrink-0 text-primary" aria-hidden="true" />
                <p className="text-xs leading-5 text-muted-foreground sm:text-sm">Screenshots and files can make visual or content requests more precise. On the Lovable mobile app, you can also prompt by voice or attach a photo.</p>
              </div>
            </div>
            <div className="space-y-3">
              {steps.map((step) => (
                <div key={step.number} className="flex gap-4 rounded-2xl border border-border bg-card p-4 sm:gap-5 sm:p-5">
                  <span className="grid h-10 w-10 shrink-0 place-items-center rounded-xl bg-primary/10 font-mono text-xs font-bold text-primary">{step.number}</span>
                  <div>
                    <h3 className="font-semibold">{step.title}</h3>
                    <p className="mt-1.5 text-sm leading-6 text-muted-foreground">{step.body}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      <section className="border-y border-border/70 bg-card/45 px-4 py-14 sm:px-6 sm:py-18">
        <div className="mx-auto grid max-w-6xl gap-5 md:grid-cols-2">
          <div className="rounded-[1.5rem] border border-border bg-background p-5 sm:p-7">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary"><PanelsTopLeft className="h-5 w-5" aria-hidden="true" /></div>
            <h2 className="mt-4 text-xl font-bold">Try it before you publish</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">The live preview lets you use the app like a visitor while it is being built. On larger screens, you can select page elements, edit text, add annotations, and pin comments.</p>
          </div>
          <div className="rounded-[1.5rem] border border-border bg-background p-5 sm:p-7">
            <div className="grid h-10 w-10 place-items-center rounded-xl bg-primary/10 text-primary"><ArrowRight className="h-5 w-5" aria-hidden="true" /></div>
            <h2 className="mt-4 text-xl font-bold">Publishing is a separate step</h2>
            <p className="mt-2 text-sm leading-6 text-muted-foreground">Publishing puts a copy online at a shareable web address. Later edits do not appear on the published site until you publish those changes.</p>
          </div>
        </div>
      </section>

      <section id="first-try" className="scroll-mt-20 px-4 py-14 sm:px-6 sm:py-20">
        <div className="mx-auto max-w-4xl overflow-hidden rounded-[1.75rem] border border-primary/20 bg-card shadow-xl shadow-primary/5">
          <div className="grid lg:grid-cols-[1fr_1.1fr]">
            <div className="relative overflow-hidden bg-primary p-6 text-primary-foreground sm:p-9">
              <div className="pointer-events-none absolute -right-14 -top-14 h-44 w-44 rounded-full border border-primary-foreground/15" />
              <div className="pointer-events-none absolute -right-5 -top-5 h-28 w-28 rounded-full border border-primary-foreground/15" />
              <div className="relative">
                <div className="inline-flex items-center gap-2 rounded-full border border-primary-foreground/25 bg-primary-foreground/10 px-3 py-1.5 text-xs font-semibold"><Sparkles className="h-3.5 w-3.5" aria-hidden="true" /> One thing to try</div>
                <h2 className="mt-5 text-3xl font-bold tracking-tight sm:text-4xl">Plan one tricky flow before you change it.</h2>
                <p className="mt-4 text-sm leading-6 text-primary-foreground/80">For your Rise group feature, use Plan mode to map the wake-up journey first. You can confirm the steps and edge cases before any code changes begin.</p>
              </div>
            </div>
            <div className="p-5 sm:p-8">
              <p className="text-xs font-bold uppercase tracking-[0.16em] text-muted-foreground">Copy this into Plan mode</p>
              <div className="mt-3 rounded-2xl border border-border bg-background p-4 text-sm leading-6 text-foreground/85">
                {modes.plan.example}
              </div>
              <Button onClick={copyPrompt} className="mt-4 h-10 w-full rounded-xl sm:w-auto" variant="outline">
                {copied ? <Check className="mr-2 h-4 w-4" aria-hidden="true" /> : <Clipboard className="mr-2 h-4 w-4" aria-hidden="true" />}
                {copied ? 'Copied' : 'Copy starter prompt'}
              </Button>
              <p className="mt-4 text-xs leading-5 text-muted-foreground">This asks for an investigation and plan only; it explicitly says not to change code yet.</p>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-border/70 px-4 py-8 sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-col gap-4 text-xs text-muted-foreground sm:flex-row sm:items-center sm:justify-between">
          <p>Lovable chat guide · Built for reading on a phone or desktop</p>
          <div className="flex flex-wrap gap-x-4 gap-y-2">
            <a className="underline-offset-4 hover:text-foreground hover:underline" href="https://docs.lovable.dev/features/projects/chat" target="_blank" rel="noreferrer">Project chat docs</a>
            <a className="underline-offset-4 hover:text-foreground hover:underline" href="https://docs.lovable.dev/integrations/lovable-mobile-app" target="_blank" rel="noreferrer">Lovable mobile app docs</a>
            <a className="underline-offset-4 hover:text-foreground hover:underline" href="https://docs.lovable.dev/features/publish" target="_blank" rel="noreferrer">Publishing docs</a>
          </div>
        </div>
      </footer>
    </main>
  );
}