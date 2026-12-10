import React, { useEffect, useState } from 'react';
import {
  X,
  ArrowRight,
  Timer,
  Layers,
  ListChecks,
  BarChart3,
  Settings,
  Flame,
  Smartphone,
  Sparkles,
  BookOpen,
} from 'lucide-react';
import { useCadence } from '../context/CadenceContext';
import type { AppView } from '../types/cadence';

interface GuideDrawerProps {
  open: boolean;
  onClose: () => void;
}

type GuideTab = 'start' | 'concepts' | 'tips';

export function GuideDrawer({ open, onClose }: GuideDrawerProps) {
  const { setActiveView, openManualModal, openTutorial } = useCadence();
  const [tab, setTab] = useState<GuideTab>('start');

  useEffect(() => {
    if (!open) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  if (!open) return null;

  const jumpTo = (view: AppView) => {
    setActiveView(view);
    onClose();
  };

  const openLogModal = () => {
    onClose();
    openManualModal(null);
  };

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-labelledby="guide-drawer-title"
      className="fixed inset-0 z-50 flex justify-end"
    >
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/40"
        onClick={onClose}
        aria-hidden="true"
      />

      {/* Slide-over Panel */}
      <div className="relative z-10 w-full max-w-md bg-white dark:bg-[#1C1B18] border-l border-[#E6E3DC] dark:border-[#2D2B26] h-full flex flex-col">
        {/* Header */}
        <div className="px-5 py-4 border-b border-[#E6E3DC] dark:border-[#2D2B26] flex items-center justify-between gap-3 shrink-0">
          <div className="flex items-center gap-2 min-w-0">
            <BookOpen className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
            <h2
              id="guide-drawer-title"
              className="text-base font-semibold text-[#191816] dark:text-[#F2EFE9] truncate"
            >
              HourBank Guide &amp; Quick Help
            </h2>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="p-1.5 rounded-lg text-[#5F5B53] dark:text-[#A39E93] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] transition-colors shrink-0"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Section Tabs */}
        <div className="px-5 pt-3.5 pb-3 border-b border-[#E6E3DC] dark:border-[#2D2B26] shrink-0">
          <div
            role="tablist"
            aria-label="Guide topics"
            className="grid grid-cols-3 gap-1 p-1 rounded-lg bg-[#F2F0EB] dark:bg-[#24221E]"
          >
            {(
              [
                { id: 'start', label: 'Start Here' },
                { id: 'concepts', label: 'How It Works' },
                { id: 'tips', label: 'Tips & Phone' },
              ] as const
            ).map((item) => (
              <button
                key={item.id}
                type="button"
                role="tab"
                aria-selected={tab === item.id}
                onClick={() => setTab(item.id)}
                className={`py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap ${
                  tab === item.id
                    ? 'bg-white dark:bg-[#1C1B18] text-[#191816] dark:text-[#F2EFE9] shadow-xs'
                    : 'text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9]'
                }`}
              >
                {item.label}
              </button>
            ))}
          </div>
        </div>

        {/* Scrollable Content */}
        <div className="flex-1 overflow-y-auto px-5 py-5 space-y-4">
          {tab === 'start' ? (
            <>
              <div className="rounded-lg border border-[#1F5E4B]/25 dark:border-[#34A07B]/30 bg-[#1F5E4B]/[0.04] dark:bg-[#34A07B]/[0.08] p-3.5 flex items-center justify-between gap-3">
                <div className="min-w-0 space-y-0.5">
                  <div className="text-xs font-semibold text-[#191816] dark:text-[#F2EFE9]">
                    New to HourBank?
                  </div>
                  <p className="text-[11px] text-[#5F5B53] dark:text-[#A39E93]">
                    Take the 5-step interactive walkthrough anytime.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    openTutorial();
                  }}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors whitespace-nowrap shrink-0"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Replay Tutorial</span>
                </button>
              </div>

              <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                HourBank replaces stressful daily streaks with finite hour banks. Every focused
                minute permanently builds toward your goal — no resets, no guilt.
              </p>

              {/* Step 1 */}
              <div className="rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] bg-[#F8F7F4] dark:bg-[#141311] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                  <Layers className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                  <span>1. Create a Mastery Bank</span>
                </div>
                <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                  Group your projects or learning skills into categories and choose a finite hour
                  target (<strong className="text-[#191816] dark:text-[#F2EFE9]">20h</strong> for a
                  quick skill sprint, <strong className="text-[#191816] dark:text-[#F2EFE9]">50h</strong>{' '}
                  for a project, or <strong className="text-[#191816] dark:text-[#F2EFE9]">100h</strong>{' '}
                  for deep craft).
                </p>
                <button
                  type="button"
                  onClick={() => jumpTo('banks')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F5E4B] dark:text-[#34A07B] hover:underline"
                >
                  <span>Go to Mastery Banks</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Step 2 */}
              <div className="rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] bg-[#F8F7F4] dark:bg-[#141311] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                  <Timer className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                  <span>2. Start with 15m Starter, Stopwatch, or Pomodoro</span>
                </div>
                <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                  Feeling resistance? Pick <strong className="text-[#191816] dark:text-[#F2EFE9]">15m Starter</strong>{' '}
                  for a low-pressure entry. When the 15 minutes finish, tap{' '}
                  <strong className="text-[#191816] dark:text-[#F2EFE9]">Keep Going</strong> to roll
                  directly into Stopwatch mode without losing a second.
                </p>
                <button
                  type="button"
                  onClick={() => jumpTo('focus')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F5E4B] dark:text-[#34A07B] hover:underline"
                >
                  <span>Open Focus Studio</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              {/* Step 3 */}
              <div className="rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] bg-[#F8F7F4] dark:bg-[#141311] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                  <Flame className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                  <span>3. Finish with the 5-Second Wrap-Up</span>
                </div>
                <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                  Tag whether the block was <strong className="text-[#15803D] dark:text-[#4ADE80]">Stretch Work</strong>{' '}
                  or <strong className="text-[#B45309] dark:text-[#FBBF24]">Passive</strong>, and
                  leave a <strong className="text-[#191816] dark:text-[#F2EFE9]">Next Tiny Step</strong>{' '}
                  breadcrumb so future you knows exactly where to pick up in 2 minutes.
                </p>
              </div>

              {/* Step 4 */}
              <div className="rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] bg-[#F8F7F4] dark:bg-[#141311] p-4 space-y-2.5">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                  <BarChart3 className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                  <span>4. Track Logs &amp; Guilt-Free Insights</span>
                </div>
                <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                  Inspect, edit, or export your history in <strong className="text-[#191816] dark:text-[#F2EFE9]">Time Log</strong>,
                  and watch your milestone sprints, Weekly Rhythm, Stretch Ratio, Bounce-Backs, and
                  estimated finish dates in <strong className="text-[#191816] dark:text-[#F2EFE9]">Insights</strong>.
                </p>
                <div className="flex flex-wrap items-center gap-4">
                  <button
                    type="button"
                    onClick={() => jumpTo('timelog')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F5E4B] dark:text-[#34A07B] hover:underline"
                  >
                    <span>Open Time Log</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                  <button
                    type="button"
                    onClick={() => jumpTo('insights')}
                    className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F5E4B] dark:text-[#34A07B] hover:underline"
                  >
                    <span>Open Insights</span>
                    <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>
            </>
          ) : null}

          {tab === 'concepts' ? (
            <div className="space-y-3.5">
              <div className="rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] p-4 space-y-1.5">
                <h3 className="text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                  Small-Area Progress Framing
                </h3>
                <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                  Based on Koo &amp; Fishbach&apos;s Small-Area Hypothesis: below 50%, HourBank
                  highlights hours <strong className="text-[#191816] dark:text-[#F2EFE9]">banked</strong>{' '}
                  so early wins feel encouraging. At 50% onward, it flips to hours{' '}
                  <strong className="text-[#191816] dark:text-[#F2EFE9]">remaining</strong> so the
                  shrinking finish line pulls you forward.
                </p>
              </div>

              <div className="rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] p-4 space-y-1.5">
                <h3 className="text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                  Small Milestone Sprints (5h, 10h, 20h)
                </h3>
                <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                  Inspired by Josh Kaufman&apos;s <em>First 20 Hours</em>: 20 focused hours pushes
                  you past the early &ldquo;frustration barrier&rdquo; into functional competence—or
                  completes a full outreach campaign. Breaking a 20h bank into four{' '}
                  <strong className="text-[#191816] dark:text-[#F2EFE9]">5h sprints</strong> (and
                  larger 50h–100h banks into 10h–20h sprints) gives you fast, motivating checkpoints.
                </p>
              </div>

              <div className="rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] p-4 space-y-1.5">
                <h3 className="text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                  Purposeful Practice: Stretch vs. Passive
                </h3>
                <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                  Rooted in K. Anders Ericsson&apos;s research on expertise:{' '}
                  <strong className="text-[#15803D] dark:text-[#4ADE80]">Stretch Work</strong>{' '}
                  combines a specific micro-goal, working just beyond comfort, and active
                  self-correction/feedback.{' '}
                  <strong className="text-[#B45309] dark:text-[#FBBF24]">Passive / Maintenance</strong>{' '}
                  covers tutorials, light reading, or comfortable repetition—useful, but tracked
                  separately so you don&apos;t plateau.
                </p>
              </div>

              <div className="rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] p-4 space-y-1.5">
                <h3 className="text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                  Bounce-Backs &amp; Recovery Speed
                </h3>
                <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                  Habit research (Lally et al., 2009) shows missing a single day barely affects
                  long-term habits—rigid streaks backfire by triggering the{' '}
                  <em>Abstinence Violation Effect</em> (&ldquo;I broke it, so I quit&rdquo;).
                  HourBank never resets your hours: returning after{' '}
                  <strong className="text-[#191816] dark:text-[#F2EFE9]">2+ missed days</strong>{' '}
                  earns a <strong className="text-[#191816] dark:text-[#F2EFE9]">Bounce-Back</strong>,
                  and <strong className="text-[#191816] dark:text-[#F2EFE9]">Recovery Speed</strong>{' '}
                  measures how quickly you return after pauses.
                </p>
              </div>

              <div className="rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] p-4 space-y-1.5">
                <h3 className="text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                  Next Tiny Step (Hemingway Bridge)
                </h3>
                <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                  End each session—live or manual—by noting one concrete 2-minute starting action.
                  Combining the <em>Hemingway Bridge</em> with the <em>Zeigarnik Effect</em> removes
                  blank-page friction and appears right above your Start button next time.
                </p>
              </div>
            </div>
          ) : null}

          {tab === 'tips' ? (
            <div className="space-y-3.5">
              <div className="rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] bg-[#F8F7F4] dark:bg-[#141311] p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                  <ListChecks className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                  <span>Logging Offline or Late-Night Blocks</span>
                </div>
                <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                  Forgot to start the timer? Tap <strong className="text-[#191816] dark:text-[#F2EFE9]">+ Log Time</strong>{' '}
                  in the top bar. You can also update your bank&apos;s Next Tiny Step there, and
                  midnight-crossing blocks (like 11:30 PM to 12:45 AM) wrap cleanly into the next day.
                </p>
                <button
                  type="button"
                  onClick={openLogModal}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F5E4B] dark:text-[#34A07B] hover:underline"
                >
                  <span>Log a session manually now</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] bg-[#F8F7F4] dark:bg-[#141311] p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                  <Smartphone className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                  <span>Using HourBank on Android &amp; Offline</span>
                </div>
                <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                  Install HourBank to your home screen via Chrome&apos;s{' '}
                  <strong className="text-[#191816] dark:text-[#F2EFE9]">Install app</strong>{' '}
                  option or inside Settings. Your timer tracks real clock time across screen locks,
                  supports <strong className="text-[#191816] dark:text-[#F2EFE9]">Keep Screen Awake</strong>{' '}
                  and <strong className="text-[#191816] dark:text-[#F2EFE9]">Timer Notifications</strong>,
                  and queues signed-in offline sessions to sync automatically once reconnected.
                </p>
              </div>

              <div className="rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] bg-[#F8F7F4] dark:bg-[#141311] p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                  <Settings className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                  <span>Custom Intervals, Cloud Sync &amp; CSV</span>
                </div>
                <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] leading-relaxed">
                  Customize Starter and Pomodoro durations, toggle dark mode, audio chimes, screen
                  wake lock, or notifications, sign in with Google to sync across devices, or export
                  all sessions to CSV anytime.
                </p>
                <button
                  type="button"
                  onClick={() => jumpTo('settings')}
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#1F5E4B] dark:text-[#34A07B] hover:underline"
                >
                  <span>Open Settings</span>
                  <ArrowRight className="w-3.5 h-3.5" />
                </button>
              </div>

              <div className="rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] p-4 space-y-2">
                <div className="flex items-center gap-2 text-sm font-semibold text-[#191816] dark:text-[#F2EFE9]">
                  <Sparkles className="w-4 h-4 text-[#1F5E4B] dark:text-[#34A07B] shrink-0" />
                  <span>Quick Keyboard Shortcuts (Desktop)</span>
                </div>
                <ul className="space-y-1.5 text-xs text-[#5F5B53] dark:text-[#A39E93]">
                  <li className="flex items-center justify-between gap-2">
                    <span>Start or pause timer in Focus Studio</span>
                    <kbd className="px-1.5 py-0.5 rounded bg-[#F2F0EB] dark:bg-[#24221E] font-mono text-[11px] text-[#191816] dark:text-[#F2EFE9]">
                      Space
                    </kbd>
                  </li>
                  <li className="flex items-center justify-between gap-2">
                    <span>Close any modal or guide</span>
                    <kbd className="px-1.5 py-0.5 rounded bg-[#F2F0EB] dark:bg-[#24221E] font-mono text-[11px] text-[#191816] dark:text-[#F2EFE9]">
                      Esc
                    </kbd>
                  </li>
                  <li className="flex items-center justify-between gap-2">
                    <span>Bank session inside Wrap-Up</span>
                    <kbd className="px-1.5 py-0.5 rounded bg-[#F2F0EB] dark:bg-[#24221E] font-mono text-[11px] text-[#191816] dark:text-[#F2EFE9]">
                      Ctrl / ⌘ + Enter
                    </kbd>
                  </li>
                  <li className="flex items-center justify-between gap-2">
                    <span>Save edited interval in Settings</span>
                    <kbd className="px-1.5 py-0.5 rounded bg-[#F2F0EB] dark:bg-[#24221E] font-mono text-[11px] text-[#191816] dark:text-[#F2EFE9]">
                      Enter
                    </kbd>
                  </li>
                </ul>
              </div>
            </div>
          ) : null}
        </div>
      </div>
    </div>
  );
}
