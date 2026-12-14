import React, { useEffect, useMemo, useState } from 'react';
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
import { GlassButton } from '@/components/ui/glass/GlassButton';
import {
  GlassButtonGroup,
  GlassButtonGroupItem,
  GlassButtonGroupSeparator,
} from '@/components/ui/glass/GlassButtonGroup';
import { StudioCard, SECONDARY_GLASS_BTN } from './StudioCard';
import { GlassInput } from '@/components/ui/glass/GlassInput';
import { GlassSelect, type GlassSelectOption } from '@/components/ui/glass/GlassSelect';
import { GlassTabs } from '@/components/ui/glass/GlassTabs';
import {
  GlassDialog,
  GlassDialogClose,
  GlassDialogContent,
  GlassDialogDescription,
  GlassDialogFooter,
  GlassDialogTitle,
} from '@/components/ui/glass/GlassDialog';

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

  useEffect(() => {
    if (!bankModalOpen) return;
    const id = requestAnimationFrame(() => document.getElementById('bank-name-input')?.focus());
    return () => cancelAnimationFrame(id);
  }, [bankModalOpen]);

  useEffect(() => {
    if (!catModalOpen) return;
    const id = requestAnimationFrame(() => document.getElementById('cat-name-input')?.focus());
    return () => cancelAnimationFrame(id);
  }, [catModalOpen]);

  const nowMs = useMemo(() => Date.now(), [banks, sessions]);
  const categoryMap = useMemo(() => new Map(categories.map((c) => [c.id, c])), [categories]);
  const categorySelectOptions = useMemo<GlassSelectOption[]>(
    () =>
      categories.map((c) => ({
        value: c.id,
        label: (
          <span className="inline-flex items-center gap-2 min-w-0">
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: c.color }}
            />
            <span className="truncate">{c.name}</span>
          </span>
        ),
      })),
    [categories],
  );

  const categoryFilterSelectOptions = useMemo<GlassSelectOption[]>(
    () => [
      { value: 'all', label: 'All Categories' },
      ...categories.map((cat) => ({
        value: cat.id,
        label: (
          <span className="inline-flex items-center gap-2 min-w-0">
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: cat.color }}
            />
            <span>{cat.name}</span>
          </span>
        ),
      })),
    ],
    [categories],
  );

  const categoryTabOptions = useMemo(
    () => [
      { value: 'all', label: 'All Categories' },
      ...categories.map((cat) => ({
        value: cat.id,
        label: (
          <span className="inline-flex items-center gap-1.5">
            <span
              aria-hidden="true"
              className="w-2 h-2 rounded-full shrink-0"
              style={{ backgroundColor: cat.color }}
            />
            <span>{cat.name}</span>
          </span>
        ),
      })),
    ],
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

    const needsAutoGeneralCat = !bankCategoryId && categories.length === 0;
    const targetHours = parseFloat(bankTargetHours);
    const sprintHours = parseFloat(bankSprintHours);
    const err = validateMasteryBankInput({
      name: bankName,
      categoryId: needsAutoGeneralCat ? '__pending_general__' : bankCategoryId,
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
      let effectiveCatId = bankCategoryId;
      if (needsAutoGeneralCat) {
        const created = await createCategory({ name: 'General', color: '#1F5E4B' });
        effectiveCatId = created.id;
      }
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
    <div className="max-w-5xl mx-auto space-y-5 sm:space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-end justify-between gap-4">
        <div className="space-y-1">
          <h1 className="hb-page-title">
            Mastery Banks
          </h1>
          <p className="hb-page-sub">
            Finite hour banks broken into approachable milestone sprints (5h, 10h, or 20h). Below
            50% counts up; from 50% onward counts down.
          </p>
        </div>

        <div className="flex w-full sm:w-auto items-center gap-2.5">
          <GlassButton
            size="md"
            material="tinted"
            icon={<FolderPlus />}
            iconPosition="start"
            onClick={() => openCategoryManager()}
            className={SECONDARY_GLASS_BTN}
          >
            Categories
          </GlassButton>
          <GlassButton
            size="md"
            material="tinted"
            icon={<Plus />}
            iconPosition="start"
            onClick={openCreateBankModal}
            className="flex-1 sm:flex-none bg-[#1F5E4B] text-white dark:bg-[#1E6E56]"
          >
            New Mastery Bank
          </GlassButton>
        </div>
      </div>

      {/* Category Filter Bar + Active/Archived Switch */}
      <div className="flex items-center justify-between gap-2.5 sm:gap-3">
        {/* Compact GlassSelect on mobile so category pills never clip off-screen */}
        <div className="flex-1 min-w-0 sm:hidden">
          <GlassSelect
            label={<span className="sr-only">Filter by category</span>}
            value={selectedCategory}
            options={categoryFilterSelectOptions}
            onValueChange={(val) => setSelectedCategory(val ?? 'all')}
            className="!w-full !gap-0"
          />
        </div>

        {/* Full sliding Liquid Glass category tabs on desktop */}
        <div className="hidden sm:block max-w-full overflow-x-auto no-scrollbar py-0.5">
          <GlassTabs
            key={preferences.theme}
            aria-label="Filter by category"
            size="sm"
            value={selectedCategory}
            onValueChange={setSelectedCategory}
            highlightClassName="bg-white dark:bg-[#2C2A24]"
            options={categoryTabOptions}
          />
        </div>

        <GlassTabs
          key={`${preferences.theme}-status`}
          aria-label="Bank status filter"
          size="sm"
          value={showArchived ? 'archived' : 'active'}
          onValueChange={(val) => setShowArchived(val === 'archived')}
          highlightClassName="bg-white dark:bg-[#2C2A24]"
          className="shrink-0"
          options={[
            { value: 'active', label: 'Active' },
            { value: 'archived', label: 'Archived' },
          ]}
        />
      </div>

      {/* Mastery Bank List */}
      {visibleBanks.length === 0 ? (
        <StudioCard className="px-6 py-12 text-center space-y-3">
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
        </StudioCard>
      ) : (
        <ul className="grid grid-cols-1 gap-4">
          {visibleBanks.map(({ bank, metrics }) => {
            const cat = categoryMap.get(bank.categoryId);
            const targetH = Math.round((bank.targetTotalMinutes / 60) * 10) / 10;
            const sprintH = Math.round((bank.sprintSizeMinutes / 60) * 10) / 10;

            return (
              <li key={bank.id}>
                <StudioCard className="p-5 sm:p-6">
                  <article className="space-y-4">
                  <div className="flex flex-col sm:flex-row sm:items-start justify-between gap-3 sm:gap-4">
                    <div className="space-y-1 min-w-0 flex-1">
                      <div className="flex items-start gap-2.5">
                        <span
                          aria-hidden="true"
                          className="w-2.5 h-2.5 mt-1.5 rounded-full shrink-0"
                          style={{ backgroundColor: bank.color }}
                        />
                        <h2 className="text-base font-semibold text-[#191816] dark:text-[#F2EFE9] leading-snug">
                          {bank.name}
                        </h2>
                      </div>
                      <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1 text-xs text-[#5F5B53] dark:text-[#A39E93] pl-5">
                        <span className="inline-flex items-center gap-1.5 whitespace-nowrap">
                          <span>{cat?.name ?? 'Uncategorized'}</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-display tabular-nums">{targetH}h</span>
                          <span aria-hidden="true">·</span>
                          <span className="font-display tabular-nums">{sprintH}h sprints</span>
                        </span>
                        {metrics.sessionCount > 0 ? (
                          <span className="text-[#15803D] dark:text-[#4ADE80] font-medium font-display tabular-nums whitespace-nowrap">
                            {metrics.stretchRatioPercent}% stretch
                          </span>
                        ) : null}
                      </div>
                    </div>

                    {/* Dynamic Small-Area Hero Metric */}
                    <div className="text-left sm:text-right shrink-0 pl-5 sm:pl-0">
                      <div className="flex items-baseline sm:justify-end gap-1.5 whitespace-nowrap">
                        <span className="text-2xl font-display tabular-nums font-semibold text-[#191816] dark:text-[#F2EFE9]">
                          {metrics.smallArea.heroValue}
                        </span>
                        <span className="text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]">
                          {metrics.smallArea.heroLabel}
                        </span>
                      </div>
                      <div className="flex flex-wrap items-center sm:justify-end gap-x-1.5 gap-y-0.5 text-xs text-[#5F5B53] dark:text-[#A39E93] font-display tabular-nums">
                        <span className="whitespace-nowrap">{metrics.smallArea.progressPercent}%</span>
                        <span aria-hidden="true">·</span>
                        {metrics.smallArea.mode === 'completed' ? (
                          <span className="text-[#15803D] dark:text-[#4ADE80] font-medium whitespace-nowrap">
                            All {metrics.sprints.length} sprints complete
                          </span>
                        ) : metrics.nextSprintIndex !== null && metrics.minutesToNextSprint > 0 ? (
                          <span className="whitespace-nowrap">
                            {formatHours(metrics.minutesToNextSprint)} to Sprint{' '}
                            {metrics.nextSprintIndex}
                          </span>
                        ) : (
                          <span className="whitespace-nowrap">
                            Sprint {Math.min(metrics.completedSprints + 1, metrics.sprints.length)} of{' '}
                            {metrics.sprints.length}
                          </span>
                        )}
                        {metrics.estimatedFinishDate ? (
                          <>
                            <span aria-hidden="true">·</span>
                            <span className="whitespace-nowrap">
                              Est.{' '}
                              {metrics.estimatedFinishDate.toLocaleDateString(undefined, {
                                month: 'short',
                                day: 'numeric',
                              })}
                            </span>
                          </>
                        ) : null}
                      </div>
                    </div>
                  </div>

                  {/* Segmented Milestone Sprint Bar */}
                  <SprintBar sprints={metrics.sprints} color={bank.color} />

                  {/* Bottom Row: Next Tiny Step + Quick Actions */}
                  <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 pt-1">
                    <div className="flex items-start gap-2 text-xs text-[#5F5B53] dark:text-[#A39E93] min-w-0 flex-1">
                      {bank.nextTinyStep ? (
                        <>
                          <CornerDownRight className="w-3.5 h-3.5 mt-0.5 shrink-0 text-[#1F5E4B] dark:text-[#34A07B]" />
                          <span className="leading-snug text-[#191816] dark:text-[#F2EFE9]">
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
                            className="whitespace-nowrap bg-[#1F5E4B] text-white dark:bg-[#1E6E56]"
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
                            className="whitespace-nowrap bg-[#1F5E4B] text-white dark:bg-[#1E6E56]"
                          >
                            Just {preferences.starterMinutes}m
                          </GlassButton>
                        )
                      ) : (
                        <span />
                      )}

                      <GlassButtonGroup
                        size="sm"
                        material="tinted"
                        aria-label={`Actions for ${bank.name}`}
                        className="bg-[#EFECE5] dark:bg-[#262521] text-[#191816] dark:text-[#F2EFE9]"
                      >
                        <GlassButtonGroupItem
                          onClick={() => openEditBankModal(bank)}
                          aria-label={`Edit ${bank.name}`}
                          title="Edit bank"
                          className="!px-0 w-10"
                        >
                          <Pencil />
                        </GlassButtonGroupItem>
                        <GlassButtonGroupSeparator />
                        <GlassButtonGroupItem
                          onClick={() => void toggleArchiveBank(bank.id)}
                          aria-label={bank.archived ? `Restore ${bank.name}` : `Archive ${bank.name}`}
                          title={bank.archived ? 'Restore bank' : 'Archive bank'}
                          className="!px-0 w-10"
                        >
                          {bank.archived ? <ArchiveRestore /> : <Archive />}
                        </GlassButtonGroupItem>
                        <GlassButtonGroupSeparator />
                        <GlassButtonGroupItem
                          onClick={() => setBankToDelete(bank)}
                          aria-label={`Delete ${bank.name}`}
                          title="Delete bank"
                          className="!px-0 w-10 hover:text-[#B91C1C] dark:hover:text-[#F87171]"
                        >
                          <Trash2 />
                        </GlassButtonGroupItem>
                      </GlassButtonGroup>
                    </div>
                  </div>
                  </article>
                </StudioCard>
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
        <GlassDialogContent
          tint={0.86}
          blur={20}
          className="!w-[min(34rem,calc(100%-2rem))] !rounded-[32px] !p-6"
        >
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
            <GlassButton
              size="sm"
              material="tinted"
              icon={<X />}
              aria-label="Close bank modal"
              onClick={() => setBankModalOpen(false)}
              className="shrink-0 w-10 !h-10 !px-0 bg-[#ECEAE3] dark:bg-[#2A2823] text-[#191816] dark:text-[#F2EFE9]"
            />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain pr-0.5">
            <form id="bank-modal-form" noValidate onSubmit={handleSaveBank} className="space-y-4">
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
                  <span className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]">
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
                          className={`text-left px-3 py-2.5 rounded-2xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 ${
                            active
                              ? 'border-[#1F5E4B] dark:border-[#34A07B] bg-[#1F5E4B]/[0.1] dark:bg-[#34A07B]/[0.16]'
                              : 'border-black/10 dark:border-white/12 bg-white/55 dark:bg-black/20 hover:border-black/20 dark:hover:border-white/25'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-1.5">
                            <span className="text-xs font-semibold leading-snug">{bp.title}</span>
                            <span className="text-xs font-display tabular-nums font-semibold text-[#1F5E4B] dark:text-[#34A07B] shrink-0 whitespace-nowrap">
                              {bp.targetHours}h
                            </span>
                          </div>
                          <p className="text-xs opacity-70 mt-0.5 leading-snug">{bp.subtitle}</p>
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
                    <div className="text-xs font-medium uppercase tracking-wide text-[#1F5E4B] dark:text-[#34A07B]">
                      {activeBlueprint && !editingBank ? 'Recommended Timing' : 'Custom Timing'}
                    </div>
                    <div className="text-sm font-semibold font-display tabular-nums mt-0.5">
                      {timingValid
                        ? `${parsedTargetHours}h bank · ${sprintCount} × ${parsedSprintHours}h milestone${sprintCount === 1 ? '' : 's'}`
                        : 'Set custom hour target'}
                    </div>
                  </div>
                  <GlassButton
                    size="sm"
                    material="tinted"
                    onClick={() => setShowHourAdjust((prev) => !prev)}
                    aria-expanded={showHourAdjust}
                    className="shrink-0 bg-[#ECEAE3] dark:bg-[#2A2823] text-[#191816] dark:text-[#F2EFE9]"
                  >
                    {showHourAdjust ? 'Done' : 'Adjust'}
                  </GlassButton>
                </div>

                {/* Session Guide + Estimated Pace */}
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 text-xs">
                  <div className="rounded-xl bg-white/65 dark:bg-black/20 px-3 py-2 border border-black/[0.06] dark:border-white/[0.08]">
                    <div className="text-xs opacity-65">Session target</div>
                    <div className="font-display tabular-nums font-medium mt-0.5">
                      {preferences.starterMinutes}m floor ·{' '}
                      {activeBlueprint?.sessionSweetSpot ?? '45–60m'} ideal
                    </div>
                  </div>
                  <div className="rounded-xl bg-white/65 dark:bg-black/20 px-3 py-2 border border-black/[0.06] dark:border-white/[0.08]">
                    <div className="text-xs opacity-65">Estimated pace</div>
                    <div className="font-display tabular-nums font-medium mt-0.5">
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
                      className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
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
                          className={`py-2 text-xs font-display tabular-nums font-medium rounded-xl border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 ${
                            Number(bankTargetHours) === h
                              ? 'border-[#1F5E4B] bg-[#1F5E4B]/15 text-[#1F5E4B] dark:border-[#34A07B] dark:text-[#34A07B]'
                              : 'border-black/10 dark:border-white/15 bg-white/70 dark:bg-black/25 opacity-80 hover:opacity-100'
                          }`}
                        >
                          {h}h
                        </button>
                      ))}
                      <GlassInput
                        id="bank-target-hours"
                        size="sm"
                        material="tinted"
                        type="number"
                        min={1}
                        max={10000}
                        step="1"
                        clearable={false}
                        end={<span className="text-xs font-display">h</span>}
                        aria-label="Custom target hours"
                        value={bankTargetHours}
                        onValueChange={(nextVal) => {
                          setSelectedBlueprintId(null);
                          setBankTargetHours(nextVal);
                          const parsed = parseFloat(nextVal);
                          if (Number.isFinite(parsed) && parsed > 0 && !showBankDetails) {
                            setBankSprintHours(
                              String(Math.min(parsed, getRecommendedSprintHours(parsed))),
                            );
                          }
                        }}
                        className="!w-full bg-white/95 dark:bg-[#24231E] text-[#191816] dark:text-[#F2EFE9]"
                        inputClassName="text-xs font-display tabular-nums"
                      />
                    </div>
                  </div>
                ) : null}
              </div>

              {/* 3. Name (Blueprint-aware placeholder, never overwrites user input) */}
              <div className="space-y-1.5">
                <label
                  htmlFor="bank-name-input"
                  className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
                >
                  Project or Skill Name
                </label>
                <GlassInput
                  id="bank-name-input"
                  size="md"
                  material="tinted"
                  type="text"
                  maxLength={LIMITS.BANK_NAME_MAX}
                  value={bankName}
                  onValueChange={setBankName}
                  clearLabel="Clear project or skill name"
                  placeholder={
                    activeBlueprint?.namePlaceholder ??
                    'e.g., Piano Improvisation, Client Outreach, Go API'
                  }
                  className="!w-full bg-white/95 dark:bg-[#24231E] text-[#191816] dark:text-[#F2EFE9]"
                />
              </div>

              {/* 4. First Tiny Step (Effortless Entry Point) */}
              <div className="space-y-1.5">
                <label
                  htmlFor="bank-next-step"
                  className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
                >
                  First Tiny Step <span className="font-normal opacity-75">(optional)</span>
                </label>
                <GlassInput
                  id="bank-next-step"
                  size="md"
                  material="tinted"
                  type="text"
                  maxLength={LIMITS.NEXT_TINY_STEP_MAX}
                  value={bankNextStep}
                  onValueChange={setBankNextStep}
                  clearLabel="Clear first tiny step"
                  placeholder="A 2-minute entry point so starting feels effortless"
                  className="!w-full bg-white/95 dark:bg-[#24231E] text-[#191816] dark:text-[#F2EFE9]"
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
                      <GlassSelect
                        label={<span className="text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]">Category</span>}
                        value={bankCategoryId || null}
                        options={categorySelectOptions}
                        onValueChange={(val) => {
                          if (val) setBankCategoryId(val);
                        }}
                        placeholder="Select a category"
                        className="!w-full !gap-1.5"
                      />

                      <div className="space-y-1.5">
                        <span className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]">Kind</span>
                        <GlassTabs
                          key={`${preferences.theme}-kind`}
                          size="lg"
                          aria-label="Bank kind"
                          value={bankKind}
                          onValueChange={(val) => setBankKind(val as BankKind)}
                          highlightClassName="bg-white dark:bg-[#2C2A24]"
                          className="w-full [&_[role=radio]]:flex-1"
                          options={[
                            { value: 'skill', label: 'Skill' },
                            { value: 'project', label: 'Project' },
                          ]}
                        />
                      </div>
                    </div>

                    {/* Milestone Sprint Size */}
                    <div className="space-y-1.5">
                      <label
                        htmlFor="bank-sprint-hours"
                        className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
                      >
                        Milestone Sprint Size
                      </label>
                      <div className="grid grid-cols-4 gap-2 items-center">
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
                              className={`py-2 text-xs font-display tabular-nums font-medium rounded-xl border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                                Number(bankSprintHours) === s
                                  ? 'border-[#1F5E4B] bg-[#1F5E4B]/15 text-[#1F5E4B] dark:border-[#34A07B] dark:text-[#34A07B]'
                                  : 'border-black/10 dark:border-white/15 bg-white/70 dark:bg-black/25 opacity-80 hover:opacity-100'
                              }`}
                            >
                              {s}h
                            </button>
                          );
                        })}
                        <GlassInput
                          id="bank-sprint-hours"
                          size="sm"
                          material="tinted"
                          type="number"
                          min={1}
                          max={1000}
                          step="1"
                          clearable={false}
                          end={<span className="text-xs font-display">h</span>}
                          aria-label="Custom milestone sprint hours"
                          value={bankSprintHours}
                          onValueChange={(val) => {
                            setSelectedBlueprintId(null);
                            setBankSprintHours(val);
                          }}
                          className="!w-full bg-white/95 dark:bg-[#24231E] text-[#191816] dark:text-[#F2EFE9]"
                          inputClassName="text-xs font-display tabular-nums"
                        />
                      </div>
                    </div>

                    {/* Studio Ink Swatch */}
                    <div className="space-y-1.5">
                      <span className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]">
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
            <GlassDialogClose variant="quiet">Cancel</GlassDialogClose>
            <button
              type="submit"
              form="bank-modal-form"
              data-glass-pick=""
              disabled={bankSaving}
              className="inline-flex h-12 cursor-pointer items-center justify-center gap-2 rounded-full px-5 text-[15px] font-semibold whitespace-nowrap outline-none transition-[background-color,scale] duration-150 select-none focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#1F5E4B] active:scale-[0.97] motion-reduce:active:scale-100 disabled:cursor-not-allowed disabled:opacity-40 bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white"
            >
              {bankSaving ? 'Saving...' : editingBank ? 'Save Changes' : 'Create Bank'}
            </button>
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
        <GlassDialogContent
          tint={0.86}
          blur={20}
          className="!w-[min(28rem,calc(100%-2rem))] !rounded-[32px] !p-6"
        >
          <div className="flex items-center justify-between gap-4">
            <GlassDialogTitle className="!text-lg">Manage Categories</GlassDialogTitle>
            <GlassButton
              size="sm"
              material="tinted"
              icon={<X />}
              aria-label="Close categories modal"
              onClick={() => setCatModalOpen(false)}
              className="w-10 !h-10 !px-0 bg-[#ECEAE3] dark:bg-[#2A2823] text-[#191816] dark:text-[#F2EFE9]"
            />
          </div>

          <div className="min-h-0 flex-1 overflow-y-auto overscroll-contain space-y-4 pr-0.5">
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
                <GlassInput
                  id="cat-name-input"
                  size="md"
                  material="tinted"
                  type="text"
                  aria-label="Category name"
                  maxLength={LIMITS.CATEGORY_NAME_MAX}
                  value={catName}
                  onValueChange={setCatName}
                  clearLabel="Clear category name"
                  placeholder="New category name..."
                  className="!w-full flex-1 bg-white/95 dark:bg-[#24231E] text-[#191816] dark:text-[#F2EFE9]"
                />
                <GlassButton
                  type="submit"
                  size="md"
                  material="tinted"
                  className="bg-[#1F5E4B] text-white dark:bg-[#1E6E56] shrink-0"
                >
                  {editingCat ? 'Update' : 'Add'}
                </GlassButton>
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
                      <span className="text-xs opacity-60 font-display tabular-nums">({count})</span>
                    </div>
                    <GlassButtonGroup
                      size="sm"
                      material="tinted"
                      aria-label={`Actions for ${cat.name}`}
                      className={`shrink-0 ${SECONDARY_GLASS_BTN}`}
                    >
                      <GlassButtonGroupItem
                        onClick={() => {
                          setEditingCat(cat);
                          setCatName(cat.name);
                          setCatColor(cat.color);
                        }}
                        aria-label={`Edit category ${cat.name}`}
                        title="Edit category"
                        className="!px-0 w-10"
                      >
                        <Pencil />
                      </GlassButtonGroupItem>
                      <GlassButtonGroupSeparator />
                      <GlassButtonGroupItem
                        onClick={() => void deleteCategory(cat.id)}
                        aria-label={`Delete category ${cat.name}`}
                        title="Delete category"
                        className="!px-0 w-10 hover:text-[#B91C1C] dark:hover:text-[#F87171]"
                      >
                        <Trash2 />
                      </GlassButtonGroupItem>
                    </GlassButtonGroup>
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
