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

const HOUR_PRESETS = [20, 30, 50, 100];
const SPRINT_PRESETS = [5, 10, 20];

interface GoalBlueprint {
  id: string;
  title: string;
  badge: string;
  subtitle: string;
  kind: BankKind;
  targetHours: number;
  sprintHours: number;
  sampleName: string;
  sampleTinyStep: string;
}

const GOAL_BLUEPRINTS: GoalBlueprint[] = [
  {
    id: 'new_skill',
    title: 'New Skill',
    badge: '20h · 4×5h',
    subtitle: 'Beat the beginner wall',
    kind: 'skill',
    targetHours: 20,
    sprintHours: 5,
    sampleName: '',
    sampleTinyStep: 'Do 15m of hands-on practice on one core drill',
  },
  {
    id: 'client_outreach',
    title: 'Client Outreach',
    badge: '20h · 4×5h',
    subtitle: '60–100 tailored pitches',
    kind: 'project',
    targetHours: 20,
    sprintHours: 5,
    sampleName: 'Client Outreach',
    sampleTinyStep: 'Find 5 ideal prospects or send 2 personalized messages',
  },
  {
    id: 'project_mvp',
    title: 'Project MVP',
    badge: '30h · 6×5h',
    subtitle: 'Ship a focused build',
    kind: 'project',
    targetHours: 30,
    sprintHours: 5,
    sampleName: '',
    sampleTinyStep: 'Build the smallest working skeleton before polishing',
  },
  {
    id: 'deep_craft',
    title: 'Deep Craft',
    badge: '50h · 5×10h',
    subtitle: 'Level up past 20h',
    kind: 'skill',
    targetHours: 50,
    sprintHours: 10,
    sampleName: '',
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

  useEffect(() => {
    if ((!bankModalOpen && !catModalOpen) || bankToDelete) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        if (bankModalOpen) setBankModalOpen(false);
        if (catModalOpen) setCatModalOpen(false);
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [bankModalOpen, catModalOpen, bankToDelete]);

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
    setShowBankDetails(false);
    setBankError(null);
    setBankModalOpen(true);
  };

  const applyBlueprint = (bp: GoalBlueprint) => {
    setSelectedBlueprintId(bp.id);
    setBankKind(bp.kind);
    setBankTargetHours(String(bp.targetHours));
    setBankSprintHours(String(bp.sprintHours));
    if (bp.sampleName && !bankName.trim()) {
      setBankName(bp.sampleName);
    }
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
          <button
            type="button"
            onClick={() => openCategoryManager()}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] bg-white dark:bg-[#1C1B18] text-[#191816] dark:text-[#F2EFE9] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] transition-colors whitespace-nowrap shrink-0"
          >
            <FolderPlus className="w-3.5 h-3.5" />
            <span>Categories</span>
          </button>
          <button
            type="button"
            onClick={openCreateBankModal}
            className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white transition-colors whitespace-nowrap shrink-0"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>New Mastery Bank</span>
          </button>
        </div>
      </div>

      {/* Category Filter Bar + Active/Archived Switch */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          role="group"
          aria-label="Filter by category"
          className="flex flex-nowrap items-center gap-1 p-1 rounded-lg bg-[#F2F0EB] dark:bg-[#24221E] overflow-x-auto no-scrollbar max-w-full"
        >
          <button
            type="button"
            onClick={() => setSelectedCategory('all')}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 ${
              selectedCategory === 'all'
                ? 'bg-white dark:bg-[#1C1B18] text-[#191816] dark:text-[#F2EFE9] shadow-xs'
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
              className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 ${
                selectedCategory === cat.id
                  ? 'bg-white dark:bg-[#1C1B18] text-[#191816] dark:text-[#F2EFE9] shadow-xs'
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

        <div
          role="group"
          aria-label="Bank status filter"
          className="inline-flex items-center gap-1 p-1 rounded-lg bg-[#F2F0EB] dark:bg-[#24221E] shrink-0"
        >
          <button
            type="button"
            onClick={() => setShowArchived(false)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 ${
              !showArchived
                ? 'bg-white dark:bg-[#1C1B18] text-[#191816] dark:text-[#F2EFE9] shadow-xs'
                : 'text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9]'
            }`}
          >
            Active
          </button>
          <button
            type="button"
            onClick={() => setShowArchived(true)}
            className={`px-3 py-1.5 text-xs font-medium rounded-md transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 ${
              showArchived
                ? 'bg-white dark:bg-[#1C1B18] text-[#191816] dark:text-[#F2EFE9] shadow-xs'
                : 'text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9]'
            }`}
          >
            Archived
          </button>
        </div>
      </div>

      {/* Mastery Bank List */}
      {visibleBanks.length === 0 ? (
        <div className="rounded-xl bg-white dark:bg-[#1C1B18] border border-[#E6E3DC] dark:border-[#2D2B26] px-6 py-12 text-center space-y-3">
          <p className="text-sm font-medium text-[#191816] dark:text-[#F2EFE9]">
            {showArchived ? 'No archived Mastery Banks' : 'No Mastery Banks in this view'}
          </p>
          <p className="text-xs text-[#5F5B53] dark:text-[#A39E93] max-w-md mx-auto">
            {showArchived
              ? 'Completed or paused banks you archive appear here with their full history preserved.'
              : 'Create a 20h, 50h, or 100h Mastery Bank to start accumulating deliberate hours.'}
          </p>
          {!showArchived ? (
            <div>
              <button
                type="button"
                onClick={openCreateBankModal}
                className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-medium rounded-lg bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white transition-colors"
              >
                <Plus className="w-3.5 h-3.5" />
                <span>Create Mastery Bank</span>
              </button>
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
                <article className="rounded-xl bg-white dark:bg-[#1C1B18] border border-[#E6E3DC] dark:border-[#2D2B26] p-5 sm:p-6 space-y-4">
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

                  <div className="flex items-center justify-between sm:justify-end gap-2 shrink-0">
                    {!bank.archived ? (
                      metrics.smallArea.mode === 'completed' ? (
                        <button
                          type="button"
                          onClick={() => void startNextRoundBank(bank.id)}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 sm:py-1.5 text-xs font-medium rounded-lg bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors whitespace-nowrap"
                        >
                          <RotateCw className="w-3 h-3" />
                          <span>Start Next Round</span>
                        </button>
                      ) : (
                        <button
                          type="button"
                          onClick={() => launchBankInFocus(bank.id, 'starter15')}
                          className="inline-flex items-center gap-1.5 px-3.5 py-2 sm:py-1.5 text-xs font-medium rounded-lg bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors whitespace-nowrap"
                        >
                          <Play className="w-3 h-3 fill-current" />
                          <span>Just {preferences.starterMinutes}m</span>
                        </button>
                      )
                    ) : (
                      <span />
                    )}

                    <div className="flex items-center gap-2">
                      <button
                        type="button"
                        onClick={() => openEditBankModal(bank)}
                        aria-label={`Edit ${bank.name}`}
                        className="p-2 rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void toggleArchiveBank(bank.id)}
                        aria-label={bank.archived ? `Restore ${bank.name}` : `Archive ${bank.name}`}
                        title={bank.archived ? 'Restore bank' : 'Archive bank'}
                        className="p-2 rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors"
                      >
                        {bank.archived ? (
                          <ArchiveRestore className="w-3.5 h-3.5" />
                        ) : (
                          <Archive className="w-3.5 h-3.5" />
                        )}
                      </button>
                      <button
                        type="button"
                        onClick={() => setBankToDelete(bank)}
                        aria-label={`Delete ${bank.name}`}
                        className="p-2 rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] text-[#5F5B53] dark:text-[#A39E93] hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </div>
                </div>
                </article>
              </li>
            );
          })}
        </ul>
      )}

      {/* Create / Edit Mastery Bank Modal */}
      {bankModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="bank-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setBankModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
        >
          <div className="w-full max-w-lg rounded-xl bg-white dark:bg-[#1C1B18] border border-[#E6E3DC] dark:border-[#2D2B26] p-6 space-y-5 max-h-[90vh] overflow-y-auto">
            <div className="flex items-start justify-between gap-4">
              <div className="space-y-0.5">
                <h2
                  id="bank-modal-title"
                  className="text-lg font-semibold text-[#191816] dark:text-[#F2EFE9]"
                >
                  {editingBank ? 'Edit Mastery Bank' : 'Create Mastery Bank'}
                </h2>
                {!editingBank ? (
                  <p className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
                    Start finite and approachable — every minute banks permanently.
                  </p>
                ) : null}
              </div>
              <button
                type="button"
                onClick={() => setBankModalOpen(false)}
                aria-label="Close bank modal"
                className="p-1.5 rounded-lg text-[#5F5B53] dark:text-[#A39E93] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] shrink-0"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveBank} className="space-y-5">
              {bankError ? (
                <div
                  role="alert"
                  className="px-3.5 py-2.5 rounded-lg bg-[#B91C1C]/8 border border-[#B91C1C]/25 text-xs font-medium text-[#B91C1C] dark:text-[#F87171]"
                >
                  {bankError}
                </div>
              ) : null}

              {/* 1. One-Tap Goal Blueprints (New Bank Only) */}
              {!editingBank ? (
                <div className="space-y-2">
                  <span className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]">
                    Start from a blueprint
                  </span>
                  <div className="grid grid-cols-2 gap-2">
                    {GOAL_BLUEPRINTS.map((bp) => {
                      const active = selectedBlueprintId === bp.id;
                      return (
                        <button
                          key={bp.id}
                          type="button"
                          onClick={() => applyBlueprint(bp)}
                          className={`text-left px-3 py-2.5 rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 ${
                            active
                              ? 'border-[#1F5E4B] dark:border-[#34A07B] bg-[#1F5E4B]/[0.06] dark:bg-[#34A07B]/[0.12]'
                              : 'border-[#E6E3DC] dark:border-[#2D2B26] bg-[#F8F7F4]/70 dark:bg-[#141311]/70 hover:border-[#C9C4B8] dark:hover:border-[#423F38]'
                          }`}
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-[#191816] dark:text-[#F2EFE9] truncate">
                              {bp.title}
                            </span>
                            <span className="text-[11px] font-mono tabular-nums text-[#1F5E4B] dark:text-[#34A07B] shrink-0">
                              {bp.targetHours}h
                            </span>
                          </div>
                          <p className="text-[11px] text-[#5F5B53] dark:text-[#A39E93] mt-0.5 truncate">
                            {bp.subtitle}
                          </p>
                        </button>
                      );
                    })}
                  </div>
                </div>
              ) : null}

              {/* 2. Name */}
              <div className="space-y-1.5">
                <label
                  htmlFor="bank-name-input"
                  className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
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
                  placeholder="e.g., Client Outreach, Piano Improvisation, Go API"
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B] focus:ring-2 focus:ring-[#1F5E4B]/15 dark:focus:ring-[#34A07B]/20 transition-colors"
                />
              </div>

              {/* 3. Finite Hour Bank (Single Clean Row + Auto-Milestone Preview) */}
              <div className="space-y-2">
                <label
                  htmlFor="bank-target-hours"
                  className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
                >
                  Hour Target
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
                      className={`py-2 text-xs font-mono tabular-nums font-medium rounded-lg border transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 ${
                        Number(bankTargetHours) === h
                          ? 'border-[#1F5E4B] bg-[#1F5E4B]/10 text-[#1F5E4B] dark:border-[#34A07B] dark:text-[#34A07B]'
                          : 'border-[#E6E3DC] dark:border-[#2D2B26] text-[#5F5B53] dark:text-[#A39E93] hover:border-[#C9C4B8] dark:hover:border-[#423F38]'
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
                      className="w-full pl-2 pr-5 py-2 text-xs font-mono tabular-nums rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B] transition-colors"
                    />
                    <span
                      aria-hidden="true"
                      className="pointer-events-none absolute right-2 top-1/2 -translate-y-1/2 text-[11px] font-mono text-[#5F5B53] dark:text-[#A39E93]"
                    >
                      h
                    </span>
                  </div>
                </div>

                {(() => {
                  const t = parseFloat(bankTargetHours);
                  const s = parseFloat(bankSprintHours);
                  if (!Number.isFinite(t) || !Number.isFinite(s) || t <= 0 || s <= 0 || s > t) {
                    return null;
                  }
                  const sprintCount = Math.ceil(t / s);
                  const weeklyHrs = Math.max(0.75, preferences.weeklyTargetDays * 0.75);
                  const approxWeeks = Math.max(1, Math.round(t / weeklyHrs));
                  return (
                    <p className="text-xs text-[#5F5B53] dark:text-[#A39E93]">
                      <span className="font-mono tabular-nums text-[#191816] dark:text-[#F2EFE9]">
                        {sprintCount} × {s}h
                      </span>{' '}
                      milestone{sprintCount === 1 ? '' : 's'} · ~{approxWeeks} wk
                      {approxWeeks === 1 ? '' : 's'} at your {preferences.weeklyTargetDays}
                      -day rhythm
                    </p>
                  );
                })()}
              </div>

              {/* 4. First Tiny Step (Effortless Entry Point) */}
              <div className="space-y-1.5">
                <label
                  htmlFor="bank-next-step"
                  className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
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
                  className="w-full px-3.5 py-2.5 text-sm rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B] transition-colors"
                />
              </div>

              {/* 5. Collapsible Secondary Details (Category, Kind, Sprint Size, Color) */}
              <div className="rounded-lg border border-[#E6E3DC] dark:border-[#2D2B26] bg-[#F8F7F4]/55 dark:bg-[#141311]/55">
                <button
                  type="button"
                  onClick={() => setShowBankDetails((prev) => !prev)}
                  aria-expanded={showBankDetails}
                  className="w-full flex items-center justify-between gap-3 px-3.5 py-2.5 text-left rounded-lg hover:bg-[#F2F0EB]/60 dark:hover:bg-[#24221E]/60 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors"
                >
                  <div className="flex items-center gap-2 min-w-0">
                    <span
                      className="w-2.5 h-2.5 rounded-full shrink-0"
                      style={{ backgroundColor: bankColor }}
                      aria-hidden="true"
                    />
                    <span className="text-xs font-medium text-[#191816] dark:text-[#F2EFE9] shrink-0">
                      Customize details
                    </span>
                    <span className="text-xs text-[#5F5B53] dark:text-[#A39E93] truncate">
                      {bankKind === 'skill' ? 'Skill' : 'Project'} ·{' '}
                      {categoryMap.get(bankCategoryId)?.name ?? 'General'} · {bankSprintHours || '5'}h
                      sprints
                    </span>
                  </div>
                  <ChevronDown
                    className={`w-4 h-4 text-[#5F5B53] dark:text-[#A39E93] shrink-0 transition-transform ${
                      showBankDetails ? 'rotate-180' : ''
                    }`}
                  />
                </button>

                {showBankDetails ? (
                  <div className="px-3.5 pb-4 pt-3 border-t border-[#E6E3DC] dark:border-[#2D2B26] space-y-4">
                    <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                      <div className="space-y-1.5">
                        <label
                          id="bank-cat-label"
                          htmlFor="bank-cat-select"
                          className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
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
                        <span className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]">
                          Kind
                        </span>
                        <div className="grid grid-cols-2 gap-1 p-1 min-h-[42px] items-stretch rounded-lg bg-[#EAE7DF] dark:bg-[#24221E]">
                          <button
                            type="button"
                            onClick={() => setBankKind('skill')}
                            className={`flex items-center justify-center text-xs font-medium rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors ${
                              bankKind === 'skill'
                                ? 'bg-white dark:bg-[#1C1B18] text-[#191816] dark:text-[#F2EFE9] shadow-xs'
                                : 'text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9]'
                            }`}
                          >
                            Skill
                          </button>
                          <button
                            type="button"
                            onClick={() => setBankKind('project')}
                            className={`flex items-center justify-center text-xs font-medium rounded-md focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors ${
                              bankKind === 'project'
                                ? 'bg-white dark:bg-[#1C1B18] text-[#191816] dark:text-[#F2EFE9] shadow-xs'
                                : 'text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9]'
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
                        className="block text-xs font-medium text-[#5F5B53] dark:text-[#A39E93]"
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
                              className={`py-2 text-xs font-mono tabular-nums font-medium rounded-lg border transition-colors disabled:opacity-40 disabled:cursor-not-allowed ${
                                Number(bankSprintHours) === s
                                  ? 'border-[#1F5E4B] bg-[#1F5E4B]/10 text-[#1F5E4B] dark:border-[#34A07B] dark:text-[#34A07B]'
                                  : 'border-[#E6E3DC] dark:border-[#2D2B26] bg-white dark:bg-[#1C1B18] text-[#5F5B53] dark:text-[#A39E93]'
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
                            className="w-full pl-2.5 pr-6 py-2 text-xs font-mono tabular-nums rounded-lg bg-white dark:bg-[#1C1B18] border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B] transition-colors"
                          />
                          <span
                            aria-hidden="true"
                            className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 text-[11px] font-mono text-[#5F5B53] dark:text-[#A39E93]"
                          >
                            h
                          </span>
                        </div>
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

              <div className="flex items-center justify-end gap-3 pt-3 border-t border-[#E6E3DC] dark:border-[#2D2B26]">
                <button
                  type="button"
                  onClick={() => setBankModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium rounded-lg text-[#5F5B53] dark:text-[#A39E93] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E]"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  disabled={bankSaving}
                  className="px-5 py-2 text-sm font-medium rounded-lg bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white disabled:opacity-60"
                >
                  {bankSaving ? 'Saving...' : editingBank ? 'Save Changes' : 'Create Bank'}
                </button>
              </div>
            </form>
          </div>
        </div>
      ) : null}

      {/* Manage Categories Modal */}
      {catModalOpen ? (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="cat-modal-title"
          onClick={(e) => {
            if (e.target === e.currentTarget) setCatModalOpen(false);
          }}
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/45 p-4"
        >
          <div className="w-full max-w-md rounded-xl bg-white dark:bg-[#1C1B18] border border-[#E6E3DC] dark:border-[#2D2B26] p-6 space-y-5">
            <div className="flex items-center justify-between">
              <h2
                id="cat-modal-title"
                className="text-lg font-semibold text-[#191816] dark:text-[#F2EFE9]"
              >
                Manage Categories
              </h2>
              <button
                type="button"
                onClick={() => setCatModalOpen(false)}
                aria-label="Close categories modal"
                className="p-1.5 rounded-lg text-[#5F5B53] dark:text-[#A39E93] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E]"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <form onSubmit={handleSaveCategory} className="space-y-3">
              {catError ? (
                <div
                  role="alert"
                  className="px-3 py-2 rounded-lg bg-[#B91C1C]/8 border border-[#B91C1C]/25 text-xs text-[#B91C1C] dark:text-[#F87171]"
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
                  className="flex-1 px-3 py-2 text-sm rounded-lg bg-[#F8F7F4] dark:bg-[#141311] border border-[#E6E3DC] dark:border-[#2D2B26] text-[#191816] dark:text-[#F2EFE9] focus:outline-none focus:border-[#1F5E4B] dark:focus:border-[#34A07B] transition-colors"
                />
                <button
                  type="submit"
                  className="px-3.5 py-2 text-xs font-medium rounded-lg bg-[#1F5E4B] hover:bg-[#184B3C] dark:bg-[#1E6E56] dark:hover:bg-[#248064] text-white whitespace-nowrap"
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
                    className={`w-5 h-5 rounded-full ${
                      catColor === swatch.hex
                        ? 'ring-2 ring-offset-2 ring-[#191816] dark:ring-[#F2EFE9] dark:ring-offset-[#1C1B18]'
                        : ''
                    }`}
                    style={{ backgroundColor: swatch.hex }}
                  />
                ))}
              </div>
            </form>

            <ul className="divide-y divide-[#E6E3DC] dark:divide-[#2D2B26] border-t border-[#E6E3DC] dark:border-[#2D2B26] max-h-60 overflow-y-auto">
              {categories.map((cat) => {
                const count = banks.filter((b) => b.categoryId === cat.id).length;
                return (
                  <li
                    key={cat.id}
                    className="flex items-center justify-between py-2.5 px-2 rounded-md hover:bg-[#F8F7F4]/80 dark:hover:bg-[#24221E]/60 transition-colors gap-2"
                  >
                    <div className="flex items-center gap-2 min-w-0">
                      <span
                        aria-hidden="true"
                        className="w-2.5 h-2.5 rounded-full shrink-0"
                        style={{ backgroundColor: cat.color }}
                      />
                      <span className="text-sm text-[#191816] dark:text-[#F2EFE9] truncate">
                        {cat.name}
                      </span>
                      <span className="text-xs text-[#5F5B53] dark:text-[#A39E93] font-mono tabular-nums">
                        ({count})
                      </span>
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
                        className="p-1.5 rounded-md text-[#5F5B53] dark:text-[#A39E93] hover:text-[#191816] dark:hover:text-[#F2EFE9] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors"
                      >
                        <Pencil className="w-3.5 h-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => void deleteCategory(cat.id)}
                        aria-label={`Delete category ${cat.name}`}
                        className="p-1.5 rounded-md text-[#5F5B53] dark:text-[#A39E93] hover:text-[#B91C1C] dark:hover:text-[#F87171] hover:bg-[#F2F0EB] dark:hover:bg-[#24221E] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-[#1F5E4B]/40 dark:focus-visible:ring-[#34A07B]/40 transition-colors"
                      >
                        <Trash2 className="w-3.5 h-3.5" />
                      </button>
                    </div>
                  </li>
                );
              })}
            </ul>
          </div>
        </div>
      ) : null}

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
