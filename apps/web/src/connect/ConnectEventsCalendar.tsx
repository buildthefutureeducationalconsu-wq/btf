import { CalendarBody } from "./calendar/core/calendar-body";
import { CalendarProvider } from "./calendar/core/contexts/calendar-context";
import { DndProvider } from "./calendar/core/contexts/dnd-context";
import { CalendarHeader } from "./calendar/core/header/calendar-header";
import { Toaster } from "./calendar/ui/sonner";
import { cleanEventDescription, extractEventColor } from "./calendar/core/constants.js";
import type { IEvent, IUser } from "./calendar/core/interfaces";
import type { TEventColor } from "./calendar/core/types";
import type { AdminStaff } from "./types.js";

type EventStatus = "PLANNED" | "ACTIVE" | "COMPLETED" | "CANCELLED";
export type CalendarApiEvent = {
  id: string; name: string; description: string | null; location: string | null;
  startsAt: string; endsAt: string | null; status: EventStatus;
  staff: Array<{ id: string; fullName: string; jobTitle: string; isActive: boolean }>;
};
type Props = {
  events: CalendarApiEvent[];
  staff: Pick<AdminStaff, "id" | "fullName" | "jobTitle" | "isActive">[];
  onCreate: (event: IEvent) => Promise<IEvent>;
  onUpdate: (event: IEvent) => Promise<IEvent>;
  onCancel: (id: string) => Promise<void>;
};

export function toCalendarEvent(event: CalendarApiEvent): IEvent {
  const assignments = event.staff;
  const start = new Date(event.startsAt);
  const end = event.endsAt ? new Date(event.endsAt) : new Date(start.getTime() + 60 * 60 * 1000);
  const color: TEventColor = extractEventColor(event.description, event.status);
  const description = cleanEventDescription(event.description);
  return {
    id: event.id,
    title: event.name,
    startDate: start.toISOString(),
    endDate: end.toISOString(),
    description,
    location: event.location ?? "",
    color,
    staffProfileIds: assignments.map((staffer) => staffer.id),
    user: assignments[0]
      ? { id: assignments[0].id, name: assignments[0].fullName, picturePath: null }
      : { id: "", name: "Unassigned", picturePath: null },
  };
}

export function ConnectEventsCalendar({ events, staff, onCreate, onUpdate, onCancel }: Props) {
  const users: IUser[] = staff.filter((person) => person.isActive).map((person) => ({
    id: person.id,
    name: person.fullName,
    picturePath: null,
  }));
  const calendarEvents = events.filter((event) => event.status !== "CANCELLED").map(toCalendarEvent);

  return (
    <CalendarProvider events={calendarEvents} users={users} view="month" onCreate={onCreate} onUpdate={onUpdate} onCancel={onCancel}>
      <DndProvider>
        <Toaster position="top-right" />
        <div className="overflow-hidden rounded-2xl border border-[#efebe7] bg-white [&_button]:transition-colors">
          <CalendarHeader />
          <CalendarBody />
        </div>
      </DndProvider>
    </CalendarProvider>
  );
}
