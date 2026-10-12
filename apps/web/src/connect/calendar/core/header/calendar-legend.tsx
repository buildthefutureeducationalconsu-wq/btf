import { Check, RotateCcw } from "lucide-react";
import { COLORS, EVENT_STAGES } from "@/connect/calendar/core/constants";
import { useCalendar } from "@/connect/calendar/core/contexts/calendar-context";
import { cn } from "@/connect/calendar/utils";

export function CalendarLegend() {
  const { selectedColors, filterEventsBySelectedColors, clearFilter } =
    useCalendar();

  const isAnyFilterActive = selectedColors.length > 0;

  return (
    <div className="flex flex-wrap items-center justify-between gap-2 border-t border-slate-100 bg-[#fbfafd]/80 px-4 py-2.5 text-xs">
      <div className="flex flex-wrap items-center gap-2 sm:gap-2.5">
        <span className="text-[11px] font-bold uppercase tracking-wider text-slate-500">
          Priority Stages:
        </span>
        <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
          {COLORS.map((color) => {
            const stage = EVENT_STAGES[color];
            const isSelected = selectedColors.includes(color);

            return (
              <button
                key={color}
                type="button"
                title={`${stage.label}: ${stage.description} (Click to toggle filter)`}
                onClick={() => filterEventsBySelectedColors(color)}
                className={cn(
                  "group inline-flex items-center gap-1.5 rounded-full border px-2.5 py-1 text-xs font-medium transition-all duration-150",
                  isSelected
                    ? `${stage.badgeClass} ring-2 ring-offset-1 ring-[#6722a2]/40 shadow-sm font-semibold`
                    : isAnyFilterActive
                      ? "border-slate-200 bg-white text-slate-400 opacity-60 hover:opacity-100 hover:text-slate-700 hover:border-slate-300"
                      : "border-slate-200/90 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 shadow-[0_1px_2px_rgba(0,0,0,0.02)]",
                )}
              >
                <span
                  className={cn(
                    "size-2 rounded-full shrink-0 transition-transform group-hover:scale-125",
                    stage.dotClass,
                  )}
                />
                <span>{stage.label}</span>
                {isSelected && (
                  <Check className="size-3 ml-0.5 text-current opacity-80" />
                )}
              </button>
            );
          })}
        </div>
      </div>

      {isAnyFilterActive && (
        <button
          type="button"
          onClick={clearFilter}
          className="inline-flex items-center gap-1 text-[11px] font-semibold text-[#6722a2] hover:text-[#521b82] transition-colors ml-auto"
        >
          <RotateCcw className="size-3" />
          Clear filter ({selectedColors.length})
        </button>
      )}
    </div>
  );
}
