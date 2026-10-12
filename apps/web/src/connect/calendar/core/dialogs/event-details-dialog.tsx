"use client";

import { format, parseISO } from "date-fns";
import { Calendar, Clock, MapPin, Text, User, Users } from "lucide-react";
import type { ReactNode } from "react";
import { toast } from "sonner";
import { Button } from "@/connect/calendar/ui/button";
import {
  Dialog,
  DialogClose,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogTrigger,
} from "@/connect/calendar/ui/dialog";
import { ScrollArea } from "@/connect/calendar/ui/scroll-area";
import { useCalendar } from "@/connect/calendar/core/contexts/calendar-context";
import { AddEditEventDialog } from "@/connect/calendar/core/dialogs/add-edit-event-dialog";
import { formatTime } from "@/connect/calendar/core/helpers";
import { EVENT_STAGES, cleanEventDescription } from "@/connect/calendar/core/constants";
import { cn } from "@/connect/calendar/utils";
import type { IEvent } from "@/connect/calendar/core/interfaces";

interface IProps {
  event: IEvent;
  children: ReactNode;
}

export function EventDetailsDialog({ event, children }: IProps) {
  const startDate = parseISO(event.startDate);
  const endDate = parseISO(event.endDate);
  const { use24HourFormat, removeEvent, users } = useCalendar();

  const cancelEvent = async (eventId: string) => {
    try {
      await removeEvent(eventId);
      toast.success("Event cancelled.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not cancel event.");
    }
  };

  return (
    <Dialog>
      <DialogTrigger asChild>{children}</DialogTrigger>
      <DialogContent>
        <DialogHeader>
          <div className="flex flex-col gap-1.5">
            <DialogTitle>{event.title}</DialogTitle>
            {EVENT_STAGES[event.color] && (
              <span
                className={cn(
                  "inline-flex w-fit items-center gap-1.5 rounded-full border px-2.5 py-0.5 text-xs font-semibold",
                  EVENT_STAGES[event.color].badgeClass,
                )}
              >
                <span
                  className={cn(
                    "size-2 rounded-full shrink-0",
                    EVENT_STAGES[event.color].dotClass,
                  )}
                />
                {EVENT_STAGES[event.color].label}
              </span>
            )}
          </div>
        </DialogHeader>

        <ScrollArea className="max-h-[80vh]">
          <div className="space-y-4 p-4">
            <div className="flex items-start gap-2">
              <User className="mt-1 size-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">Responsible</p>
                <p className="text-sm text-muted-foreground">
                  {event.user.name}
                </p>
              </div>
            </div>

            {event.location && <div className="flex items-start gap-2"><MapPin className="mt-1 size-4 shrink-0 text-muted-foreground" /><div><p className="text-sm font-medium">Location</p><p className="text-sm text-muted-foreground">{event.location}</p></div></div>}
            {(event.staffProfileIds?.length ?? 0) > 1 && <div className="flex items-start gap-2"><Users className="mt-1 size-4 shrink-0 text-muted-foreground" /><div><p className="text-sm font-medium">Assigned staff</p><p className="text-sm text-muted-foreground">{event.staffProfileIds?.map((id) => users.find((user) => user.id === id)?.name).filter(Boolean).join(", ")}</p></div></div>}

            <div className="flex items-start gap-2">
              <Calendar className="mt-1 size-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">Start Date</p>
                <p className="text-sm text-muted-foreground">
                  {format(startDate, "EEEE dd MMMM")}
                  <span className="mx-1">at</span>
                  {formatTime(parseISO(event.startDate), use24HourFormat)}
                </p>
              </div>
            </div>

            <div className="flex items-start gap-2">
              <Clock className="mt-1 size-4 shrink-0 text-muted-foreground" />
              <div>
                <p className="text-sm font-medium">End Date</p>
                <p className="text-sm text-muted-foreground">
                  {format(endDate, "EEEE dd MMMM")}
                  <span className="mx-1">at</span>
                  {formatTime(parseISO(event.endDate), use24HourFormat)}
                </p>
              </div>
            </div>

            {cleanEventDescription(event.description) && (
              <div className="flex items-start gap-2">
                <Text className="mt-1 size-4 shrink-0 text-muted-foreground" />
                <div>
                  <p className="text-sm font-medium">Description</p>
                  <p className="text-sm text-muted-foreground whitespace-pre-line">
                    {cleanEventDescription(event.description)}
                  </p>
                </div>
              </div>
            )}
          </div>
        </ScrollArea>
        <div className="flex justify-end gap-2">
          <AddEditEventDialog event={event}>
            <Button variant="outline">Edit</Button>
          </AddEditEventDialog>
          <Button
            variant="destructive"
            onClick={() => void cancelEvent(event.id)}
          >
            Cancel event
          </Button>
        </div>
        <DialogClose />
      </DialogContent>
    </Dialog>
  );
}
