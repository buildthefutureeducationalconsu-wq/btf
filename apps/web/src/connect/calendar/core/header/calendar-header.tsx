"use client";

import { motion } from "motion/react";
import { Plus } from "lucide-react";

import { Button } from "@/connect/calendar/ui/button";
import {
  slideFromLeft,
  slideFromRight,
  transition,
} from "@/connect/calendar/core/animations";
import { useCalendar } from "@/connect/calendar/core/contexts/calendar-context";
import { AddEditEventDialog } from "@/connect/calendar/core/dialogs/add-edit-event-dialog";
import { CalendarLegend } from "@/connect/calendar/core/header/calendar-legend";
import { DateNavigator } from "@/connect/calendar/core/header/date-navigator";
import FilterEvents from "@/connect/calendar/core/header/filter";
import { TodayButton } from "@/connect/calendar/core/header/today-button";
import { UserSelect } from "@/connect/calendar/core/header/user-select";
import { Settings } from "@/connect/calendar/core/settings/settings";
import Views from "./view-tabs";

export function CalendarHeader() {
  const { view, events } = useCalendar();

  return (
    <div className="flex flex-col">
      <div className="flex flex-col gap-4 p-4 lg:flex-row lg:items-center lg:justify-between">
        <motion.div
          className="flex items-center gap-3"
          variants={slideFromLeft}
          initial="initial"
          animate="animate"
          transition={transition}
        >
          <TodayButton />
          <DateNavigator view={view} events={events} />
        </motion.div>

        <motion.div
          className="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-1.5"
          variants={slideFromRight}
          initial="initial"
          animate="animate"
          transition={transition}
        >
          <div className="options flex-wrap flex items-center gap-4 md:gap-2">
            <FilterEvents />
            <Views />
          </div>

          <div className="flex flex-col gap-4 lg:flex-row lg:items-center lg:gap-1.5">
            <UserSelect />

            <AddEditEventDialog>
              <Button>
                <Plus className="h-4 w-4" />
                Add Event
              </Button>
            </AddEditEventDialog>
          </div>
          <Settings />
        </motion.div>
      </div>

      <CalendarLegend />
    </div>
  );
}
