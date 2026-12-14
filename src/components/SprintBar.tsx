import type { SprintSegment } from '../lib/masteryEngine';

interface SprintBarProps {
  sprints: SprintSegment[];
  color: string;
  compact?: boolean;
}

/**
 * Renders the Mastery Bank segmented into discrete milestone sprints (default 20h blocks).
 */
export function SprintBar({ sprints, color, compact = false }: SprintBarProps) {
  const cappedSprints = sprints.slice(0, 12);
  return (
    <div
      className="flex items-center gap-1 w-full"
      role="img"
      aria-label={`${sprints.filter((s) => s.completed).length} of ${sprints.length} milestone sprints completed`}
    >
      {cappedSprints.map((seg) => {
        const pct = Math.min(100, Math.max(0, Math.round(seg.fillRatio * 100)));
        const targetHours = Math.round((seg.targetMinutes / 60) * 10) / 10;
        const filledHours = Math.round((seg.filledMinutes / 60) * 10) / 10;
        return (
          <div
            key={seg.index}
            title={`Sprint ${seg.index}: ${filledHours}h / ${targetHours}h`}
            className={`relative flex-1 overflow-hidden rounded-[2px] bg-[#EAE7DE] dark:bg-[#2C2A24] ${
              compact ? 'h-1' : 'h-1.5'
            }`}
          >
            <div
              className="h-full rounded-[2px] transition-[width] duration-300"
              style={{
                width: `${pct}%`,
                backgroundColor: color,
                opacity: seg.completed ? 1 : 0.85,
              }}
            />
          </div>
        );
      })}
    </div>
  );
}
