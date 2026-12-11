import React, { useEffect, useMemo, useRef, useState } from 'react';
import {
  Plus,
  Play,
  Archive,
  ArchiveRestore,
  Pencil,
  Trash2,
  CornerDownRight,
  FolderPlus,
  RotateCw,
  ChevronDown,
  X,
} from 'lucide-react';
import { useCadence } from '../context/CadenceContext';
import { computeBankMetrics, getRecommendedSprintHours } from '../lib/masteryEngine';
import { formatHours } from '../lib/timerEngine';
import {
  LIMITS,
  validateCategoryInput,
  validateMasteryBankInput,
} from '../lib/validation';
import {
  STUDIO_SWATCHES,
  type BankKind,
  type Category,
  type MasteryBank,
} from '../types/cadence';
import { SprintBar } from './SprintBar';
import { ConfirmDialog } from './ConfirmDialog';
import { StudioSelect, type StudioSelectOption } from './StudioSelect';
import { GlassButton } from '@/components/liquid-glass/glass-button';
import {
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
} from '@/components/liquid-glass/glass-button-group';
import { GlassTabs } from '@/components/liquid-glass/glass-tabs';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/liquid-glass/glass-dialog';

const HOUR_PRESETS = [20, 30, 50, 100];
const SPRINT_PRESETS = [5, 10, 20];

interface GoalBlueprint {
  id: string;
  title: string;
  subtitle: string;
  kind: BankKind;
  targetHours: number;
  sprintHours: number;
  sessionSweetSpot: string;
  avgSessionMinutes: number;
  rationale: string;
  namePlaceholder: string;
  sampleTinyStep: string;
}

const GOAL_BLUEPRINTS: GoalBlueprint[] = [
  {
    id: 'new_skill',
    title: 'New Skill',
    subtitle: 'Beat the beginner wall',
    kind: 'skill',
    targetHours: 20,
    sprintHours: 5,
    sessionSweetSpot: '30–45m',
    avgSessionMinutes: 45,
    rationale: 'Crosses the awkward beginner wall fast, with a 5h milestone win every ~2 weeks.',
    namePlaceholder: 'e.g., Piano Improvisation, Spanish Reading, Rust',
    sampleTinyStep: 'Do 15m of hands-on practice on one core drill',
  },
  {
    id: 'client_outreach',
    title: 'Client Outreach',
    subtitle: '60–100 tailored pitches',
    kind: 'project',
    targetHours: 20,
    sprintHours: 5,
    sessionSweetSpot: '30–45m',
    avgSessionMinutes: 35,
    rationale: 'Short blocks prevent rejection fatigue; 20h equals ~60–100 tailored pitches.',
    namePlaceholder: 'e.g., Freelance Design Outreach, Agency Cold Pitches',
    sampleTinyStep: 'Find 5 ideal prospects or send 2 personalized messages',
  },
  {
    id: 'project_mvp',
    title: 'Project / MVP',
    subtitle: 'Ship a focused build',
    kind: 'project',
    targetHours: 30,
    sprintHours: 5,
    sessionSweetSpot: '45–60m',
    avgSessionMinutes: 50,
    rationale: 'Small enough to finish v1; each 5h sprint ships one concrete piece.',
    namePlaceholder: 'e.g., Portfolio Site v1, SaaS Prototype, Course Draft',
    sampleTinyStep: 'Build the smallest working skeleton before polishing',
  },
  {
    id: 'deep_craft',
    title: 'Deep Craft',
    subtitle: 'Level up past 20h',
    kind: 'skill',
    targetHours: 50,
    sprintHours: 10,
    sessionSweetSpot: '45–60m',
    avgSessionMinutes: 55,
    rationale: 'Best once you pass the basics and want steady 10h mastery checkpoints.',
    namePlaceholder: 'e.g., Advanced TypeScript, Watercolor Landscapes',
    sampleTinyStep: 'Pick one weak sub-skill and drill it for 15m',
  },
];

export function MasteryBanksView() {
  const {
    categories,
    banks,
    sessions,
    preferences,
    createCategory,
    updateCategory,
    deleteCategory,
    createBank,
    updateBank,
    toggleArchiveBank,
    startNextRoundBank,
    deleteBank,
    launchBankInFocus,
  } = useCadence();

  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [showArchived, setShowArchived] = useState(false);

  // Bank Modal state
  const [bankModalOpen, setBankModalOpen] = useState(false);
  const [editingBank, setEditingBank] = useState<MasteryBank | null>(null);
  const [selectedBlueprintId, setSelectedBlueprintId] = useState<string | null>('new_skill');
  const [bankName, setBankName] = useState('');
  const [bankCategoryId, setBankCategoryId] = useState('');
  const [bankKind, setBankKind] = useState<BankKind>('skill');
  const [bankColor, setBankColor] = useState(STUDIO_SWATCHES[0].hex);
  const [bankTargetHours, setBankTargetHours] = useState('20');
  const [bankSprintHours, setBankSprintHours] = useState('5');
  const [bankNextStep, setBankNextStep] = useState('');
  const [showHourAdjust, setShowHourAdjust] = useState(false);
  const [showBankDetails, setShowBankDetails] = useState(false);
  const [bankError, setBankError] = useState<string | null>(null);
  const [bankSaving, setBankSaving] = useState(false);

  // Category Modal state
  const [catModalOpen, setCatModalOpen] = useState(false);
  const [editingCat, setEditingCat] = useState<Category | null>(null);
  const [catName, setCatName] = useState('');
  const [catColor, setCatColor] = useState(STUDIO_SWATCHES[0].hex);
  const [catError, setCatError] = useState<string | null>(null);

  const [bankToDelete, setBankToDelete] = useState<MasteryBank | null>(null);
  const bankNameInputRef = useRef<HTMLInputElement>(null);
  const catNameInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    if (!bankModalOpen) return;
    const id = requestAnimationFrame(() => bankNameInputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [bankModalOpen]);

  useEffect(() => {
    if (!catModalOpen) return;
    const id = requestAnimationFrame(() => catNameInputRef.current?.focus());
    return () => cancelAnimationFrame(id);
  }, [catModalOpen]);

  const nowMs = Date.now();
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const categorySelectOptions = useMemo<StudioSelectOption[]>(
    () =>
      categories.map((c) => ({
        value: c.id,
        label: c.name,
        color: c.color,
      })),
    [categories],
  );

  const activeBlueprint = useMemo(
    () => GOAL_BLUEPRINTS.find((bp) => bp.id === selectedBlueprintId) ?? null,
    [selectedBlueprintId],
  );

  const visibleBanks = useMemo(() => {
    return banks
      .filter((b) => (showArchived ? b.archived : !b.archived))
      .filter((b) => selectedCategory === 'all' || b.categoryId === selectedCategory)
      .map((bank) => ({
        bank,
        metrics: computeBankMetrics(bank, sessions, nowMs),
      }));
  }, [banks, sessions, showArchived, selectedCategory, nowMs]);

  const openCreateBankModal = () => {
    setEditingBank(null);
    setSelectedBlueprintId('new_skill');
    setBankName('');
    setBankCategoryId(categories[0]?.id ?? '');
    setBankKind('skill');
    setBankColor(STUDIO_SWATCHES[0].hex);
    setBankTargetHours('20');
    setBankSprintHours('5');
    setBankNextStep('');
    setShowHourAdjust(false);
    setShowBankDetails(false);
    setBankError(null);
    setBankModalOpen(true);
  };

  const applyBlueprint = (bp: GoalBlueprint) => {
    setSelectedBlueprintId(bp.id);
    setBankKind(bp.kind);
    setBankTargetHours(String(bp.targetHours));
    setBankSprintHours(String(bp.sprintHours));
    const isDefaultBlueprintStep = GOAL_BLUEPRINTS.some((g) => g.sampleTinyStep === bankNextStep);
    if (!bankNextStep.trim() || isDefaultBlueprintStep) {
      setBankNextStep(bp.sampleTinyStep);
    }
  };

  const openEditBankModal = (bank: MasteryBank) => {
    setEditingBank(bank);
    setSelectedBlueprintId(null);
    setBankName(bank.name);
    setBankCategoryId(bank.categoryId);
    setBankKind(bank.kind);
    setBankColor(bank.color);
    setBankTargetHours(String(Math.round((bank.targetTotalMinutes / 60) * 10) / 10));
    setBankSprintHours(String(Math.round((bank.sprintSizeMinutes / 60) * 10) / 10));
    setBankNextStep(bank.nextTinyStep);
    setShowHourAdjust(true);
    setShowBankDetails(true);
    setBankError(null);
    setBankModalOpen(true);
  };

  const handleSaveBank = async (e: React.FormEvent) => {
    e.preventDefault();
    setBankError(null);

    let effectiveCatId = bankCategoryId;
    if (!effectiveCatId && categories.length === 0) {
      const created = await createCategory({ name: 'General', color: '#1F5E4B' });
      effectiveCatId = created.id;
    }

    const targetHours = parseFloat(bankTargetHours);
    const sprintHours = parseFloat(bankSprintHours);
    const err = validateMasteryBankInput({
      name: bankName,
      categoryId: effectiveCatId,
      kind: bankKind,
      color: bankColor,
      targetHours,
      sprintHours,
      nextTinyStep: bankNextStep,
    });
    if (err) {
      setBankError(err);
      if (/target|hour/i.test(err)) {
        setShowHourAdjust(true);
      }
      if (/sprint|category|color/i.test(err)) {
        setShowBankDetails(true);
      }
      return;
    }

    setBankSaving(true);
    try {
      if (editingBank) {
        await updateBank(editingBank.id, {
          name: bankName,
          categoryId: effectiveCatId,
          kind: bankKind,
          color: bankColor,
          targetHours,
          sprintHours,
          nextTinyStep: bankNextStep,
          archived: editingBank.archived,
        });
      } else {
        await createBank({
          name: bankName,
          categoryId: effectiveCatId,
          kind: bankKind,
          color: bankColor,
          targetHours,
          sprintHours,
          nextTinyStep: bankNextStep,
        });
      }
      setBankModalOpen(false);
    } finally {
      setBankSaving(false);
    }
  };

  const openCategoryManager = (cat?: Category) => {
    setEditingCat(cat ?? null);
    setCatName(cat?.name ?? '');
    setCatColor(cat?.color ?? STUDIO_SWATCHES[1].hex);
    setCatError(null);
    setCatModalOpen(true);
  };

  const handleSaveCategory = async (e: React.FormEvent) => {
    e.preventDefault();
    const err = validateCategoryInput({ name: catName, color: catColor });
    if (err) {
      setCatError(err);
      return;
    }
    if (editingCat) {
      await updateCategory(editingCat.id, { name: catName, color: catColor });
    } else {
      await createCategory({ name: catName, color: catColor });
    }
    setCatName('');
    setEditingCat(null);
    setCatError(null);
  };

  // Timing guide derived values
  const parsedTargetHours = parseFloat(bankTargetHours);
  const parsedSprintHours = parseFloat(bankSprintHours);
  const timingValid =
    Number.isFinite(parsedTargetHours) &&
    Number.isFinite(parsedSprintHours) &&
    parsedTargetHours > 0 &&
    parsedSprintHours > 0 &&
    parsedSprintHours <= parsedTargetHours;
  const sprintCount = timingValid ? Math.ceil(parsedTargetHours / parsedSprintHours) : 4;
  const avgSessionMin = activeBlueprint?.avgSessionMinutes ?? 45;
  const weeklyHoursAtRhythm = Math.max(0.75, (preferences.weeklyTargetDays * avgSessionMin) / 60);
  const approxWeeks = timingValid ? Math.max(1, Math.round(parsedTargetHours / weeklyHoursAtRhythm)) : 7;
  const bufferDays = Math.max(0, 7 - preferences.weeklyTargetDays);

  return (
    <div className="max-w-5xl mx-auto space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="text-2xl font-semibold text-[#191816] dark:text-[#F2EFE9]">
            Mastery Banks
          </h1>
          <p className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
            Finite hour banks broken into approachable milestone sprints (5h, 10h, or 20h). Below
            50% counts up; from 50% onward counts down.
          </p>
        </div>

        <div className="flex items-center gap-2.5">
          <GlassButton
            size="md"
            material="clear"
            icon={<FolderPlus />}
            iconPosition="start"
            onClick={() => openCategoryManager()}
          >
            Categories
          </GlassButton>
          <GlassButton
            size="md"
            material="tinted"
            icon={<Plus />}
            iconPosition="start"
            onClick={openCreateBankModal}
            className="bg-[#1F5E4B] text-white dark:bg-[#1E6E56]"
          >
            New Mastery Bank
          </GlassButton>
        </div>
      </div>

      {/* Category Filter Bar + Active/Archived Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter by category"
          className="flex flex-nowrap items-center gap-1 p-1 rounded-full bg-black/[0.05] dark:bg-white/[0.08] overflow-x-auto no-scrollbar max-w-full"
        >
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 ${
              selectedCategory === 'all'
                ? 'bg-white dark:bg-[#2C2A24] text-[#191816] dark:text-[#F2EFE9] shadow-xs'
                : 'text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9]'
            }`}
          >
            All Categories
          </button>
          {categories.map((cat) => (
            <button
              key={cat.id}
              type="button"
              onClick={() => setSelectedCategory(cat.id)}
              className={`inline-flex items-center gap-1.5 px-3.5 py-1.5 text-xs font-medium rounded-full transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 ${
                selectedCategory === cat.id
                  ? 'bg-white dark:bg-[#2C2A24] text-[#191816] dark:text-[#F2EFE9] shadow-xs'
                  : 'text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9]'
              }`}
            >
              <span
                aria-hidden="true"
                className="w-2 h-2 rounded-full shrink-0"
                style={{ backgroundColor: cat.color }}
              />
              <span>{cat.name}</span>
            </button>
          ))}
        </div>

        <GlassTabs
          aria-label="Bank status filter"
          size="sm"
          value={showArchived ? 'archived' : 'active'}
          onValueChange={(val) => setShowArchived(val === 'archived')}
          highlightClassName="bg-white dark:bg-[#2C2A24]"
          options={[
            { value: 'active', label: 'Active' },
            { value: 'archived', label: 'Archived' },
          ]}
        />
      </div>

      {/* Mastery Bank List */}
      {visibleBanks.length === 0 ? (
        <div className="rounded-2xl bg-white/86 dark:bg-[#1C1B18]/86 backdrop-blur-sm border border-[#E6E3DC]/90 dark:border-[#2D2B26]/90 px-6 py-12 text-center space-y-3">
          <p className="text-sm font-medium text-[#191816] dark:text-[#F2EFE9]">
            {showArchived ? 'No archived Mastery Banks' : 'No Mastery Banks in this view'}
          </p>
          <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] max-w-md mx-auto">
            {showArchived
              ? 'Completed or paused banks you archive appear here with their full history preserved.'
              : 'Create a 20h, 30h, or 50h Mastery Bank to start accumulating deliberate hours.'}
          </p>
          {!showArchived ? (
            <div className="flex justify-center pt-1">
              <GlassButton
                size="md"
                material="tinted"
                icon={<Plus />}
                iconPosition="start"
                onClick={openCreateBankModal}
                className="bg-[#1F5E4B] text-white dark:bg-[#1E6E56]"
              >
                Create Mastery Bank
              </GlassButton>
            </div>
          ) : null}
        </div>
      ) : (
        <ul className="grid grid-cols-1 gap-4">
          {visibleBanks.map(({ bank, metrics }) => {
            const cat = categoryMap.get(bank.categoryId);
            const targetH = Math.round((bank.targetTotalMinutes / 60) * 10) / 10;
            const sprintH = Math.round((bank.sprintSizeMinutes / 60) * 10) / 10;

            return (
              <li key={bank.id}>
                <article className="rounded-2xl bg-white/86 dark:bg-[#1C1B18]/86 backdrop-blur-sm border border-[#E6E3DC]/90 dark:border-[#2D2B26]/90 p-5 sm:p-6 space-y-4">
                  <div className="flex flex-wrap items-start justify-between gap-4">
                    <div className="space-y-1 min-w-0">
                      <div className="flex items-center gap-2.5">
                        <span
                          aria-hidden="true"
                          className="w-2.5 h-2.5 rounded-full shrink-0"
                          style={{ backgroundColor: bank.color }}
                        />
                        <h2 className="text-base font-semibold text-[#191816] dark:text-[#F2EFE9] truncate">
                          {bank.name}
                        </h2>
                      </div>
                      <div className="flex flex-wrap items-center gap-1.5 text-xs text-[#5F5B53] dark:text-[#A39E93] pl-5">
                        <span>{cat?.name ?? 'Uncategorized'}</span>
                        <span aria-hidden="true">·</span>
                        <span className="capitalize">{bank.kind}</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{targetH}h bank</span>
                        <span aria-hidden="true">·</span>
                        <span className="font-mono tabular-nums">{sprintH}h sprints</span>
                        {metrics.sessionCount > 0 ? (
                          <>
                            <span aria-hidden="true" className="hidden sm:inline">
                              ·
                            </span>
                            <span className="w-full sm:w-auto text-[#15803D] dark:text-[#4ADE80] font-medium font-mono tabular-nums">
                              {metrics.stretchRatioPercent}% stretch
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>

                    {/* Dynamic Small-Area Hero Metric */}
                    <div className="text-left sm:text-right shrink-0">
                      <div className="flex items-baseline sm:justify-end gap-1.5">
                        <span className="text-2xl font-mono tabular-nums font-semibold text-[#191816] dark:text-[#F2EFE9]">
                          {metrics.smallArea.heroValue}
                        </span>
                        <span className="text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]">
                          {metrics.smallArea.heroLabel}
                        </span>
                      </div>
                      <div className="text-xs text-[#5F5B53] dark:text-[#A39E93] font-mono tabular-nums">
                        {metrics.smallArea.progressPercent}%
                        {metrics.smallArea.mode === 'completed' ? (
                          <span className="text-[#15803D] dark:text-[#4ADE80] font-medium">
                            {' '}
                            · All {metrics.sprints.length} sprints complete
                          </span>
                        ) : metrics.nextSprintIndex !== null && metrics.minutesToNextSprint > 0 ? (
                          <>
                            {' '}
                            · {formatHours(metrics.minutesToNextSprint)} to Sprint{' '}
                            {metrics.nextSprintIndex}
                          </>
                        ) : (
                          <>
                            {' '}
                            · Sprint{' '}
                            {Math.min(metrics.completedSprints + 1, metrics.sprints.length)} of{' '}
                            {metrics.sprints.length}
                          </>
                        )}
                        {metrics.estimatedFinishDate ? (
                          <span>
                            {' '}
                            · Est.{' '}
                            {metrics.estimatedFinishDate.toLocaleDateString(undefined, {
                              month: 'short',
                              day: 'numeric',
                            })}
                          </span>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {/* Segmented Milestone Sprint Bar */}
                  <SprintBar sprints={metrics.sprints} color={bank.color} />

                  {/* Bottom Row: Next Tiny Step + Quick Actions */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <div className="flex items-start sm:items-center gap-2 text-xs text-[#5F5B53] dark:text-[#A39E93] min-w-0 flex-1">
                      {bank.nextTinyStep ? (
                        <>
                          <CornerDownRight className="w-3.5 h-3.5 mt-0.5 sm:mt-0 shrink-0 text-[#1F5E4B] dark:text-[#34A07B]" />
                          <span className="line-clamp-2 sm:line-clamp-1 text-[#191816] dark:text-[#F2EFE9]">
                            {bank.nextTinyStep}
                          </span>
                        </>
                      ) : (
                        <span>No Next Tiny Step saved yet</span>
                      )}
                    </div>

                    <div className="flex items-center justify-between sm:justify-end gap-2.5 shrink-0">
                      {!bank.archived ? (
                        metrics.smallArea.mode === 'completed' ? (
                          <GlassButton
                            size="sm"
                            material="tinted"
                            icon={<RotateCw />}
                            iconPosition="start"
                            onClick={() => void startNextRoundBank(bank.id)}
                            className="bg-[#1F5E4B] text-white dark:bg-[#1E6E56]"
                          >
                            Start Next Round
                          </GlassButton>
                        ) : (
                          <GlassButton
                            size="sm"
                            material="tinted"
                            icon={<Play className="fill-current" />}
                            iconPosition="start"
                            onClick={() => launchBankInFocus(bank.id, 'starter15')}
                            className="bg-[#1F5E4B] text-white dark:bg-[#1E6E56]"
                          >
                            Just {preferences.starterMinutes}m
                          </GlassButton>
                        )
                      ) : (
                        <span />
                      )}

                      <GlassButtonGroup
                        size="sm"
                        material="clear"
                        aria-label={`Actions for ${bank.name}`}
                      >
                        <GlassButtonGroupItem
                          onClick={() => openEditBankModal(bank)}
                          aria-label={`Edit ${bank.name}`}
                          title="Edit bank"
                          className="!px-0 w-7"
                        >
                          <Pencil />
                        </GlassButtonGroupItem>
                        <GlassButtonGroupSeparator />
                        <GlassButtonGroupItem
                          onClick={() => void toggleArchiveBank(bank.id)}
                          aria-label={bank.archived ? `Restore ${bank.name}` : `Archive ${bank.name}`}
                          title={bank.archived ? 'Restore bank' : 'Archive bank'}
                          className="!px-0 w-7"
                        >
                          {bank.archived ? <ArchiveRestore /> : <Archive />}
                        </GlassButtonGroupItem>
                        <GlassButtonGroupSeparator />
                        <GlassButtonGroupItem
                          onClick={() => setBankToDelete(bank)}
                          aria-label={`Delete ${bank.name}`}
                          title="Delete bank"
                          className="!px-0 w-7 hover:text-[#B91C1C] dark:hover:text-[#F87171]"
                        >
                          <Trash2 />
                        </GlassButtonGroupItem>
                      </GlassButtonGroup>
                    </div>
                  </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}

      {/* Create / Edit Mastery Bank GlassDialog */}
      <GlassDialog
        open={bankModalOpen}
        onOpenChange={(next) => {
          if (!next) setBankModalOpen(false);
        }}
      >
        <GlassDialogContent className="!w-[min(34rem,calc(100%-2rem))] !rounded-[32px] !p-6">
          <div className="flex items-start justify-between gap-4">
            <div className="space-y-0.5 min-w-0">
              <GlassDialogTitle className="!text-lg">
                {editingBank ? 'Edit Mastery Bank' : 'Create Mastery Bank'}
              </GlassDialogTitle>
              {!editingBank ? (
                <GlassDialogDescription className="!mt-0 !text-xs">
                  Pick a goal shape — we&apos;ll recommend the right target, sprints, and session
                  rhythm.
                </GlassDialogDescription>
              ) : null}
            </div>
            <button
              type="button"
              onClick={() => setBankModalOpen(false)}
              aria-label="Close bank modal"
              className="p-1.5 rounded-full text-current/60 hover:text-current hover:bg-current/10 shrink-0 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto pr-0.5">
            <form id="bank-modal-form" onSubmit={handleSaveBank} className="space-y-4">
              {bankError ? (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 rounded-xl bg-[#B91C1C]/10 border border-[#B91C1C]/25 text-xs font-medium text-[#B91C1C] dark:text-[#F87171]"
                >
                  {bankError}
                </div>
              ) : null}

              {/* 1. Goal Blueprints (New Bank Only) */}
              {!editingBank ? (
                <div className="space-y-2">
                  <span className="block text-xs font-medium opacity-70">
                    What are you starting?
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {GOAL_BLUEPRINTS.map((bp) => {
                      const active = selectedBlueprintId === bp.id;
                      return (
                        <button
                          key={bp.id}
                          type="button"
                          onClick={() => applyBlueprint(bp)}
                          aria-pressed={active}
                          className={`text-left px-3.5 py-2.5 rounded-2xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 ${
                            active
                              ? 'border-[#1F5E4B] dark:border-[#34A07B] bg-[#1F5E4B]/[0.1] dark:bg-[#34A07B]/[0.16]'
                              : 'border-black/10 dark:border-white/12 bg-white/55 dark:bg-black/20 hover:border-black/20 dark:hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold truncate">{bp.title}</span>
                            <span className="text-[11px] font-mono tabular-nums font-semibold text-[#1F5E4B] dark:text-[#34A07B] shrink-0">
                              {bp.targetHours}h
                            </span>
                          </div>
                          <p className="text-[11px] opacity-70 mt-0.5 truncate">{bp.subtitle}</p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {/* 2. Blueprint Timing Guide Card (with inline Adjust toggle) */}
              <div className="rounded-2xl border border-[#1F5E4B]/20 dark:border-[#34A07B]/25 bg-[#1F5E4B]/[0.05] dark:bg-[#34A07B]/[0.08] p-3.5 space-y-3">
                <div className="flex items-center justify-between gap-2">
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium uppercase tracking-wide text-[#1F5E4B] dark:text-[#34A07B]">
                      {activeBlueprint && !editingBank ? 'Recommended Timing' : 'Custom Timing'}
                    </div>
                    <div className="text-sm font-semibold font-mono tabular-nums mt-0.5">
                      {timingValid
                        ? `${parsedTargetHours}h bank · ${sprintCount} × ${parsedSprintHours}h milestone${sprintCount === 1 ? '' : 's'}`
                        : 'Set custom hour target'}
                    </div>
                  </div>
                  <button
                    type="button"
                    onClick={() => setShowHourAdjust((prev) => !prev)}
                    aria-expanded={showHourAdjust}
                    className="px-3 py-1 text-xs font-semibold rounded-full bg-white/80 dark:bg-black/30 border border-black/10 dark:border-white/15 hover:bg-white dark:hover:bg-black/45 transition-colors shrink-0"
                  >
                    {showHourAdjust ? 'Done' : 'Adjust'}
                  </button>
                </div>

                {/* Session Guide + Estimated Pace */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-white/65 dark:bg-black/20 px-3 py-2 border border-black/[0.06] dark:border-white/[0.08]">
                    <div className="text-[11px] opacity-65">Session target</div>
                    <div className="font-mono tabular-nums font-medium mt-0.5">
                      {preferences.starterMinutes}m floor ·{' '}
                      {activeBlueprint?.sessionSweetSpot ?? '45–60m'} ideal
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/65 dark:bg-black/20 px-3 py-2 border border-black/[0.06] dark:border-white/[0.08]">
                    <div className="text-[11px] opacity-65">Estimated pace</div>
                    <div className="font-mono tabular-nums font-medium mt-0.5">
                      ~{approxWeeks} wk{approxWeeks === 1 ? '' : 's'} at {preferences.weeklyTargetDays}d/wk
                      {bufferDays > 0 ? ` · ${bufferDays} rest` : ''}
                    </div>
                  </div>
                </div>

                <p className="text-xs opacity-75 leading-relaxed">
                  {activeBlueprint
                    ? activeBlueprint.rationale
                    : 'Progress banks permanently across sprints — stopping at your comeback floor always counts.'}
                </p>

                {/* Collapsible Hour Presets & Custom Target */}
                {showHourAdjust ? (
                  <div className="pt-2.5 border-t border-black/[0.08] dark:border-white/[0.1] space-y-2">
                    <label
                      htmlFor="bank-target-hours"
                      className="block text-xs font-medium opacity-70"
                    >
                      Adjust Total Hour Target
                    </label>
                    <div className="grid grid-cols-[repeat(4,minmax(0,1fr))_minmax(66px,1.2fr)] gap-1.5 sm:gap-2">
                      {HOUR_PRESETS.map((h) => (
                        <button
                          key={h}
                          type="button"
                          onClick={() => {
                            setSelectedBlueprintId(null);
                            setBankTargetHours(String(h));
                            setBankSprintHours(String(getRecommendedSprintHours(h)));
                          }}
                          className={`py-2 text-xs font-mono tabular-nums font-medium rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 ${
                            Number(bankTargetHours) === h
                              ? 'border-[#1F5E4B] bg-[#1F5E4B]/15 text-[#1F5E4B] dark:border-[#34A07B] dark:text-[#34A07B]'
                              : 'border-black/10 dark:border-white/15 bg-white/70 dark:bg-black/25 opacity-80 hover:opacity-100'
                          }`}
                        >
                          {h}h
                        </button>
                      ))}
                      <div className="relative">
                        <input
                          id="bank-target-hours"
                          type="number"
                          min={1}
                          max={10000}
                          step="1"
                          aria-label="Custom target hours"
                          value={bankTargetHours}
                          onChange={(e) => {
                            setSelectedBlueprintId(null);
                            const nextVal = e.target.value;
                            setBankTargetHours(nextVal);
                            const parsed = parseFloat(nextVal);
                            if (Number.isFinite(parsed) && parsed > 0 && !showBankDetails) {
                              setBankSprintHours(
                                String(Math.min(parsed, getRecommendedSprintHours(parsed))),
                              );
                            }
                          }}
                          className="w-full pl-2 pr-5 py-2 text-xs font-mono tabular-nums rounded-xl bg-white/85 dark:bg-black/30 border border-black/10 dark:border-white/15 text-[#191816] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B] transition-colors"
                        />
                        <span
                          aria-hidden="true"
                          className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-mono opacity-65"
                        >
                          h
                        </span>
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>

              {/* 3. Name (Blueprint-aware placeholder, never overwrites user input) */}
              <div className="space-y-1.5">
                <label
                  htmlFor="bank-name-input"
                  className="block text-xs font-medium opacity-70"
                >
                  Project or Skill Name
                </label>
                <input
                  ref={bankNameInputRef}
                  id="bank-name-input"
                  type="text"
                  maxLength={LIMITS.BANK_NAME_MAX}
                  value={bankName}
                  onChange={(e) => setBankName(e.target.value)}
                  placeholder={
                    activeBlueprint?.namePlaceholder ??
                    'e.g., Piano Improvisation, Client Outreach, Go API'
                  }
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white/75 dark:bg-black/25 border border-black/10 dark:border-white/15 text-[#191816] dark:text-[#F2EFE9] placeholder:text-[#8E897F] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B] focus:ring-2 focus:ring-[#1F5E4B]/15 dark:focus:ring-[#34A07B]/20 transition-colors"
                />
              </div>

              {/* 4. First Tiny Step (Effortless Entry Point) */}
              <div className="space-y-1.5">
                <label
                  htmlFor="bank-next-step"
                  className="block text-xs font-medium opacity-70"
                >
                  First Tiny Step <span className="font-normal opacity-75">(optional)</span>
                </label>
                <input
                  id="bank-next-step"
                  type="text"
                  maxLength={LIMITS.NEXT_TINY_STEP_MAX}
                  value={bankNextStep}
                  onChange={(e) => setBankNextStep(e.target.value)}
                  placeholder="A 2-minute entry point so starting feels effortless"
                  className="w-full px-3.5 py-2.5 text-sm rounded-xl bg-white/75 dark:bg-black/25 border border-black/10 dark:border-white/15 text-[#191816] dark:text-[#F2EFE9] placeholder:text-[#8E897F] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B] transition-colors"
                />
              </div>

              {/* 5. Collapsible Secondary Details (Category, Kind, Sprint Size, Color) */}
              <div className="rounded-2xl border border-black/10 dark:border-white/12 bg-white/45 dark:bg-black/20">
                <button
                  type="button"
                  onClick={() => setShowBankDetails((prev) => !prev)}
                  aria-expanded={showBankDetails}
                  className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left rounded-2xl hover:bg-black/[0.03] dark:hover:bg-white/[0.04] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: bankColor }}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-semibold shrink-0">Customize details</span>
                    <span className="text-xs opacity-65 truncate">
                      {bankKind === 'skill' ? 'Skill' : 'Project'} ·{' '}
                      {categoryMap.get(bankCategoryId)?.name ?? 'General'} · {bankSprintHours || '5'}h
                      sprints
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 opacity-65 shrink-0 transition-transform ${
                      showBankDetails ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {showBankDetails ? (
                  <div className="px-3.5 pb-4 pt-3 border-t border-black/[0.08] dark:border-white/[0.1] space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label
                          id="bank-cat-label"
                          htmlFor="bank-cat-select"
                          className="block text-xs font-medium opacity-70"
                        >
                          Category
                        </label>
                        <StudioSelect
                          id="bank-cat-select"
                          ariaLabelledBy="bank-cat-label"
                          value={bankCategoryId}
                          options={categorySelectOptions}
                          onChange={setBankCategoryId}
                          placeholder="Select a category"
                          emptyMessage="No categories yet"
                        />
                      </div>

                      <div className="space-y-1.5">
                        <span className="block text-xs font-medium opacity-70">Kind</span>
                        <div className="grid grid-cols-2 gap-1 p-1 min-h-[42px] items-stretch rounded-full bg-black/[0.06] dark:bg-white/[0.08]">
                          <button
                            type="button"
                            onClick={() => setBankKind('skill')}
                            className={`flex items-center justify-center text-xs font-semibold rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors ${
                              bankKind === 'skill'
                                ? 'bg-white dark:bg-[#2C2A24] text-[#191816] dark:text-[#F2EFE9] shadow-xs'
                                : 'opacity-70 hover:opacity-100'
                            }`}
                          >
                            Skill
                          </button>
                          <button
                            type="button"
                            onClick={() => setBankKind('project')}
                            className={`flex items-center justify-center text-xs font-semibold rounded-full focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors ${
                              bankKind === 'project'
                                ? 'bg-white dark:bg-[#2C2A24] text-[#191816] dark:text-[#F2EFE9] shadow-xs'
                                : 'opacity-70 hover:opacity-100'
                            }`}
                          >
                            Project
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Milestone Sprint Size */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="bank-sprint-hours"
                        className="block text-xs font-medium opacity-70"
                      >
                        Milestone Sprint Size
                      </label>
                      <div className="grid grid-cols-4 gap-2">
                        {SPRINT_PRESETS.map((s) => {
                          const targetNum = parseFloat(bankTargetHours) || 20;
                          const disabled = s > targetNum;
                          return (
                            <button
                              key={s}
                              type="button"
                              disabled={disabled}
                              onClick={() => {
                                setSelectedBlueprintId(null);
                                setBankSprintHours(String(s));
                              }}
                              className={`py-2 text-xs font-mono tabular-nums font-medium rounded-xl border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                                Number(bankSprintHours) === s
                                  ? 'border-[#1F5E4B] bg-[#1F5E4B]/15 text-[#1F5E4B] dark:border-[#34A07B] dark:text-[#34A07B]'
                                  : 'border-black/10 dark:border-white/15 bg-white/70 dark:bg-black/25 opacity-80 hover:opacity-100'
                              }`}
                            >
                              {s}h
                            </button>
                          );
                        })}
                        <div className="relative">
                          <input
                            id="bank-sprint-hours"
                            type="number"
                            min={1}
                            max={1000}
                            step="1"
                            aria-label="Custom milestone sprint hours"
                            value={bankSprintHours}
                            onChange={(e) => {
                              setSelectedBlueprintId(null);
                              setBankSprintHours(e.target.value);
                            }}
                            className="w-full pl-2.5 pr-6 py-2 text-xs font-mono tabular-nums rounded-xl bg-white/85 dark:bg-black/30 border border-black/10 dark:border-white/15 text-[#191816] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B] transition-colors"
                          />
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-mono opacity-65"
                          >
                            h
                          </span>
                        </div>
                      </div>
                    </div>

                    {/* Studio Ink Swatch */}
                    <div className="space-y-1.5">
                      <span className="block text-xs font-medium opacity-70">
                        Studio Ink Swatch
                      </span>
                      <div className="flex flex-wrap items-center gap-2">
                        {STUDIO_SWATCHES.map((swatch) => (
                          <button
                            key={swatch.hex}
                            type="button"
                            onClick={() => setBankColor(swatch.hex)}
                            aria-label={swatch.name}
                            title={swatch.name}
                            className={`w-6 h-6 rounded-full transition-transform ${
                              bankColor === swatch.hex
                                ? 'ring-2 ring-offset-2 ring-[#191816] dark:ring-[#F2EFE9] dark:ring-offset-[#141311] scale-105'
                                : 'hover:scale-105'
                            }`}
                            style={{ backgroundColor: swatch.hex }}
                          />
                        ))}
                      </div>
                    </div>
                  </div>
                ) : null}
              </div>
            </form>
          </div>

          <GlassDialogFooter>
            <GlassDialogClose variant="quiet" onClick={() => setBankModalOpen(false)}>
              Cancel
            </GlassDialogClose>
            <GlassDialogClose
              type="submit"
              form="bank-modal-form"
              variant="solid"
              disabled={bankSaving}
              className="!bg-[#1F5E4B] hover:!bg-[#184B3C] dark:!bg-[#1E6E56] dark:hover:!bg-[#248064] !text-white"
            >
              {bankSaving ? 'Saving...' : editingBank ? 'Save Changes' : 'Create Bank'}
            </GlassDialogClose>
          </GlassDialogFooter>
        </GlassDialogContent>
      </GlassDialog>

      {/* Manage Categories GlassDialog */}
      <GlassDialog
        open={catModalOpen}
        onOpenChange={(next) => {
          if (!next) setCatModalOpen(false);
        }}
      >
        <GlassDialogContent className="!w-[min(28rem,calc(100%-2rem))] !rounded-[32px] !p-6">
          <div className="flex items-center justify-between gap-4">
            <GlassDialogTitle className="!text-lg">Manage Categories</GlassDialogTitle>
            <button
              type="button"
              onClick={() => setCatModalOpen(false)}
              aria-label="Close categories modal"
              className="p-1.5 rounded-full text-current/60 hover:text-current hover:bg-current/10 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto space-y-4 pr-0.5">
            <form onSubmit={handleSaveCategory} className="space-y-3">
              {catError ? (
                <div
                  role="alert"
                  className="px-3 py-2 rounded-xl bg-[#B91C1C]/10 border border-[#B91C1C]/25 text-xs text-[#B91C1C] dark:text-[#F87171]"
                >
                  {catError}
                </div>
              ) : null}
              <div className="flex items-center gap-2">
                <input
                  ref={catNameInputRef}
                  type="text"
                  aria-label="Category name"
                  maxLength={LIMITS.CATEGORY_NAME_MAX}
                  value={catName}
                  onChange={(e) => setCatName(e.target.value)}
                  placeholder="New category name..."
                  className="flex-1 px-3.5 py-2 text-sm rounded-xl bg-white/75 dark:bg-black/25 border border-black/10 dark:border-white/15 text-[#191816] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B] transition-colors"
                />
                <button
                  type="submit"
                  className="h-9 px-4 text-xs font-semibold rounded-full bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white whitespace-nowrap transition-colors"
                >
                  {editingCat ? 'Update' : 'Add'}
                </button>
              </div>
              <div className="flex items-center gap-2">
                {STUDIO_SWATCHES.map((swatch) => (
                  <button
                    key={swatch.hex}
                    type="button"
                    onClick={() => setCatColor(swatch.hex)}
                    aria-label={swatch.name}
                    className={`w-5 h-5 rounded-full transition-transform ${
                      catColor === swatch.hex
                        ? 'ring-2 ring-offset-2 ring-[#191816] dark:ring-[#F2EFE9] dark:ring-offset-[#1C1B18] scale-105'
                        : 'hover:scale-105'
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  />
                ))}
              </div>
            </form>

            <ul className="divide-y divide-black/[0.08] dark:divide-white/[0.1] border-t border-black/[0.08] dark:border-white/[0.1] max-h-60 overflow-y-auto">
              {categories.map((cat) => {
                const count = banks.filter((b) => b.categoryId === cat.id).length;
                return (
                  <li
                    key={cat.id}
                    className="flex items-center justify-between py-2.5 px-2 rounded-lg hover:bg-current/[0.05] transition-colors gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        aria-hidden="true"
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="text-sm truncate">{cat.name}</span>
                      <span className="text-xs opacity-60 font-mono tabular-nums">({count})</span>
                    </div>
                    <div className="flex items-center gap-1 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCat(cat);
                          setCatName(cat.name);
                          setCatColor(cat.color);
                        }}
                        aria-label={`Edit category ${cat.name}`}
                        className="p-1.5 rounded-full opacity-70 hover:opacity-100 hover:bg-current/10 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteCategory(cat.id)}
                        aria-label={`Delete category ${cat.name}`}
                        className="p-1.5 rounded-full opacity-70 hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:bg-current/10 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </GlassDialogContent>
      </GlassDialog>

      <ConfirmDialog
        open={Boolean(bankToDelete)}
        title={`Delete "${bankToDelete?.name ?? ''}"?`}
        description="This deletes the Mastery Bank and all sessions logged under it. Consider archiving instead if you want to preserve your history."
        confirmLabel="Delete Bank"
        destructive
        onCancel={() => setBankToDelete(null)}
        onConfirm={() => {
          if (bankToDelete) {
            void deleteBank(bankToDelete.id);
          }
          setBankToDelete(null);
        }}
      />
    </div>
  );
}
