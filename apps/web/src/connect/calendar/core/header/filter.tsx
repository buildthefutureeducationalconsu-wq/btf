import { Check, Filter, RotateCcw } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/connect/calendar/ui/dropdown-menu";
import { Separator } from "@/connect/calendar/ui/separator";
import { COLORS, EVENT_STAGES } from "@/connect/calendar/core/constants";
import { useCalendar } from "@/connect/calendar/core/contexts/calendar-context";
import { cn } from "@/connect/calendar/utils";

export default function FilterEvents() {
  const { selectedColors, filterEventsBySelectedColors, clearFilter } =
    useCalendar();

  const isAnyFilterActive = selectedColors.length > 0;

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <button
          type="button"
          aria-label="Filter events by priority stage"
          className={cn(
            "inline-flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors",
            isAnyFilterActive
              ? "border-[#6722a2] bg-[#fbf5fe] text-[#6722a2] shadow-sm"
              : "border-slate-200 bg-white text-slate-700 hover:bg-slate-50",
          )}
        >
          <Filter className="h-3.5 w-3.5" />
          <span>Priority Filter</span>
          {isAnyFilterActive && (
            <span className="flex size-4 items-center justify-center rounded-full bg-[#6722a2] text-[10px] font-bold text-white">
              {selectedColors.length}
            </span>
          )}
        </button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-72 p-2 shadow-lg">
        <div className="px-2 py-1.5">
          <p className="text-xs font-bold text-slate-900">
            Filter by Priority Stage
          </p>
          <p className="text-[11px] text-slate-500">
            Select stages to highlight matching events
          </p>
        </div>
        <Separator className="my-1.5" />
        <div className="space-y-0.5">
          {COLORS.map((color) => {
            const stage = EVENT_STAGES[color];
            const isSelected = selectedColors.includes(color);

            return (
              <DropdownMenuItem
                key={color}
                className={cn(
                  "flex items-center justify-between gap-2.5 rounded-lg px-2.5 py-2 cursor-pointer transition-colors",
                  isSelected ? "bg-purple-50/70" : "hover:bg-slate-50",
                )}
                onClick={(e) => {
                  e.preventDefault();
                  filterEventsBySelectedColors(color);
                }}
              >
                <div className="flex items-start gap-2.5 min-w-0">
                  <span
                    className={cn(
                      "size-3 rounded-full shrink-0 mt-0.5",
                      stage.dotClass,
                    )}
                  />
                  <div className="flex flex-col min-w-0">
                    <span className="text-xs font-medium text-slate-900 leading-tight">
                      {stage.label}
                    </span>
                    <span className="text-[10px] text-slate-500 leading-tight line-clamp-1">
                      {stage.description}
                    </span>
                  </div>
                </div>
                {isSelected ? (
                  <span className="size-4 shrink-0 rounded-full bg-[#6722a2] text-white flex items-center justify-center">
                    <Check className="size-2.5 stroke-[3]" />
                  </span>
                ) : (
                  <span className="size-4 shrink-0 rounded-full border border-slate-300" />
                )}
              </DropdownMenuItem>
            );
          })}
        </div>
        <Separator className="my-1.5" />
        <DropdownMenuItem
          disabled={!isAnyFilterActive}
          className="flex items-center justify-center gap-1.5 py-1.5 text-xs font-semibold text-slate-600 disabled:opacity-40 cursor-pointer"
          onClick={(e) => {
            e.preventDefault();
            clearFilter();
          }}
        >
          <RotateCcw className="size-3.5" />
          Clear All Filters {isAnyFilterActive && `(${selectedColors.length})`}
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
