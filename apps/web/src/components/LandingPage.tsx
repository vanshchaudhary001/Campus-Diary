import React from 'react';
import { ArrowDown, ArrowRight, Check, Clock3, MessageSquareText, Sparkles } from 'lucide-react';

interface LandingPageProps {
  onOpenDemo: () => void;
  onOpenLogin: () => void;
  onOpenRegister: () => void;
}

const steps = [
  {
    number: '01',
    title: 'Bring a campus message',
    body: 'Paste text from a class group or load the example. A screenshot works with Live AI.',
    icon: MessageSquareText,
  },
  {
    number: '02',
    title: 'Check what matters',
    body: 'Review the dates and events Campus Diary found. Correct details or leave out anything you do not need.',
    icon: Check,
  },
  {
    number: '03',
    title: 'Save and make a plan',
    body: 'Save the items you chose, then make a study plan around your classes and deadlines.',
    icon: Clock3,
  },
];

export const LandingPage: React.FC<LandingPageProps> = ({
  onOpenDemo,
  onOpenLogin,
  onOpenRegister,
}) => (
  <div className="min-h-screen bg-[#f5f1e8] text-[#18352f] font-sans">
    <header className="border-b border-[#18352f]/10 bg-[#f5f1e8]/95">
      <div className="max-w-6xl mx-auto px-5 sm:px-8 h-[72px] flex items-center justify-between">
        <a href="/" className="flex items-center gap-2.5" aria-label="Campus Diary home">
          <img src="/brand/mark.svg" alt="" className="w-8 h-8" />
          <span className="text-lg font-bold tracking-tight">Campus Diary</span>
        </a>
        <nav className="hidden sm:flex items-center gap-7 text-sm text-[#49645d]" aria-label="Page">
          <a href="#how-it-works" className="hover:text-[#18352f]">How it works</a>
          <a href="#your-data" className="hover:text-[#18352f]">Your data</a>
        </nav>
        <div className="flex items-center gap-2 sm:gap-4">
          <button onClick={onOpenLogin} className="px-2 py-2 text-sm font-semibold text-[#49645d] hover:text-[#18352f]">Sign in</button>
          <button onClick={onOpenDemo} className="rounded-full bg-[#18352f] px-4 sm:px-5 py-2.5 text-sm font-semibold text-white hover:bg-[#28554a] transition-colors">
            Try the example
          </button>
        </div>
      </div>
    </header>

    <main>
      <section className="max-w-6xl mx-auto px-5 sm:px-8 pt-12 pb-16 lg:pt-20 lg:pb-24 grid lg:grid-cols-[0.9fr_1.1fr] gap-10 lg:gap-14 items-center">
        <div className="max-w-xl">
          <p className="text-sm font-semibold tracking-wide text-[#527766]">A calmer way to keep up with campus</p>
          <h1 className="mt-4 text-[2.7rem] leading-[1.05] sm:text-6xl font-semibold tracking-[-0.045em] text-[#18352f]">
            That class message? Turn it into a plan.
          </h1>
          <p className="mt-5 text-lg leading-8 text-[#50625c] max-w-lg">
            Bring in an announcement. Check the dates. Choose what to save. Campus Diary helps you keep the next steps in one place.
          </p>
          <div className="mt-7 flex flex-col sm:flex-row gap-3">
            <button onClick={onOpenDemo} className="inline-flex items-center justify-center gap-2 rounded-full bg-[#d86e4b] px-6 py-3.5 text-sm font-bold text-white hover:bg-[#bf593b] transition-colors">
              Try a worked example <ArrowRight size={17} aria-hidden="true" />
            </button>
            <button onClick={onOpenRegister} className="rounded-full border border-[#18352f]/25 px-6 py-3.5 text-sm font-semibold text-[#18352f] hover:bg-white/60 transition-colors">
              Create an account
            </button>
          </div>
          <p className="mt-4 text-xs leading-5 text-[#68756e]">The example uses made-up campus notices. Nothing is saved until you choose to save it.</p>
        </div>

        <div className="relative [perspective:1000px]">
          <div className="campus-art-float relative overflow-hidden rounded-[2rem] shadow-[0_30px_80px_-36px_rgba(24,53,47,.45)] transition-transform duration-500 hover:[transform:rotateY(-3deg)_rotateX(2deg)]">
            <img
              src="/images/campus-study-hero.jpg"
              alt="A warm campus study desk with a paper planner, tablet, notebook, and afternoon light"
              className="aspect-[4/3] w-full object-cover"
            />
            <div className="absolute left-4 bottom-4 sm:left-6 sm:bottom-6 rounded-2xl border border-white/70 bg-[#fffdf7]/95 px-4 py-3 shadow-lg backdrop-blur-sm">
              <div className="text-[10px] uppercase tracking-[.16em] text-[#688078]">Your next step</div>
              <div className="mt-1 font-semibold text-[#18352f]">One message. A clearer week.</div>
            </div>
          </div>
          <div className="absolute -top-4 -right-2 sm:-right-5 flex items-center gap-2 rounded-full bg-[#e9c56a] px-4 py-2 text-xs font-semibold text-[#463b1f] shadow-md">
            <Sparkles size={14} aria-hidden="true" /> Start with a real message
          </div>
        </div>
      </section>

      <section id="how-it-works" className="bg-[#fffdf7] border-y border-[#18352f]/10">
        <div className="max-w-6xl mx-auto px-5 sm:px-8 py-14 lg:py-20">
          <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-9">
            <div>
              <p className="text-sm font-semibold text-[#d86e4b]">Three small steps</p>
              <h2 className="mt-2 text-3xl sm:text-4xl font-semibold tracking-tight">You stay in control all the way.</h2>
            </div>
            <a href="#steps" className="inline-flex items-center gap-2 text-sm font-semibold text-[#527766] hover:text-[#18352f]">See the steps <ArrowDown size={15} aria-hidden="true" /></a>
          </div>
          <div id="steps" className="grid md:grid-cols-3 gap-0 md:divide-x divide-[#18352f]/10">
            {steps.map(({ number, title, body, icon: Icon }) => (
              <article key={number} className="py-5 md:px-7 first:pl-0 last:pr-0 border-b md:border-b-0 border-[#18352f]/10 last:border-0">
                <div className="flex items-center justify-between text-[#d86e4b]">
                  <span className="text-xs font-bold tracking-[.18em]">{number}</span>
                  <Icon size={19} strokeWidth={1.7} aria-hidden="true" />
                </div>
                <h3 className="mt-5 text-lg font-semibold text-[#18352f]">{title}</h3>
                <p className="mt-2 text-sm leading-6 text-[#64736d]">{body}</p>
              </article>
            ))}
          </div>
        </div>
      </section>

      <section id="your-data" className="max-w-6xl mx-auto px-5 sm:px-8 py-14 lg:py-18 flex flex-col md:flex-row md:items-center justify-between gap-7">
        <div className="max-w-2xl">
          <p className="text-sm font-semibold text-[#527766]">No mystery buttons</p>
          <h2 className="mt-2 text-2xl sm:text-3xl font-semibold tracking-tight">Try it first. Save only what you want.</h2>
          <p className="mt-3 text-sm leading-6 text-[#64736d]">The example works offline with sample text. Live AI is a separate choice and sends the notice you submit to the configured provider.</p>
        </div>
        <button onClick={onOpenDemo} className="shrink-0 inline-flex items-center justify-center gap-2 rounded-full bg-[#18352f] px-6 py-3.5 text-sm font-semibold text-white hover:bg-[#28554a]">
          Open the example <ArrowRight size={16} aria-hidden="true" />
        </button>
      </section>
    </main>

    <footer className="border-t border-[#18352f]/10 px-5 sm:px-8 py-6 text-center text-xs text-[#77817b]">
      Campus Diary · Your campus week, in your hands.
    </footer>
  </div>
);
