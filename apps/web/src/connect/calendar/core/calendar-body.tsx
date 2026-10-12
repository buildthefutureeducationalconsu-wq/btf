"use client";

import { isSameDay, parseISO } from "date-fns";
import { motion } from "motion/react";
import { fadeIn, transition } from "@/connect/calendar/core/animations";
import { useCalendar } from "@/connect/calendar/core/contexts/calendar-context";
import { AgendaEvents } from "@/connect/calendar/core/views/agenda-view/agenda-events";
import { CalendarMonthView } from "@/connect/calendar/core/views/month-view/calendar-month-view";
import { CalendarDayView } from "@/connect/calendar/core/views/week-and-day-view/calendar-day-view";
import { CalendarWeekView } from "@/connect/calendar/core/views/week-and-day-view/calendar-week-view";
import { CalendarYearView } from "@/connect/calendar/core/views/year-view/calendar-year-view";

export function CalendarBody() {
  const { view, events } = useCalendar();

  const singleDayEvents = events.filter((event) => {
    const startDate = parseISO(event.startDate);
    const endDate = parseISO(event.endDate);
    return isSameDay(startDate, endDate);
  });

  const multiDayEvents = events.filter((event) => {
    const startDate = parseISO(event.startDate);
    const endDate = parseISO(event.endDate);
    return !isSameDay(startDate, endDate);
  });

  return (
    <div className="w-full h-full overflow-scroll relative">
      <motion.div
        key={view}
        initial="initial"
        animate="animate"
        exit="exit"
        variants={fadeIn}
        transition={transition}
      >
        {view === "month" && (
          <CalendarMonthView
            singleDayEvents={singleDayEvents}
            multiDayEvents={multiDayEvents}
          />
        )}
        {view === "week" && (
          <CalendarWeekView
            singleDayEvents={singleDayEvents}
            multiDayEvents={multiDayEvents}
          />
        )}
        {view === "day" && (
          <CalendarDayView
            singleDayEvents={singleDayEvents}
            multiDayEvents={multiDayEvents}
          />
        )}
        {view === "year" && (
          <CalendarYearView
            singleDayEvents={singleDayEvents}
            multiDayEvents={multiDayEvents}
          />
        )}
        {view === "agenda" && (
          <motion.div
            key="agenda"
            initial="initial"
            animate="animate"
            exit="exit"
            variants={fadeIn}
            transition={transition}
          >
            <AgendaEvents />
          </motion.div>
        )}
      </motion.div>
    </div>
  );
}
