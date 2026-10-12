"use client";

import * as React from "react";
import { Clock2Icon } from "lucide-react";

import { Calendar } from "@/components/ui/calendar";
import { Card, CardContent, CardFooter } from "@/components/ui/card";
import { Field, FieldGroup, FieldLabel } from "@/components/ui/field";
import {
  InputGroup,
  InputGroupAddon,
  InputGroupInput,
} from "@/components/ui/input-group";
import { cn } from "@/lib/utils";

export { DayPicker, DayPicker as Calendar, type DayPickerProps, type DayPickerProps as CalendarProps } from "@/connect/calendar/ui/day-picker";

export interface CalendarWithTimeProps {
  startDate?: Date;
  endDate?: Date | null;
  onChange?: (range: { startsAt: Date; endsAt: Date | null }) => void;
  className?: string;
}

function formatTimeString(d?: Date | null): string {
  if (!d || isNaN(d.getTime())) return "10:30:00";
  const hours = String(d.getHours()).padStart(2, "0");
  const minutes = String(d.getMinutes()).padStart(2, "0");
  const seconds = String(d.getSeconds()).padStart(2, "0");
  return `${hours}:${minutes}:${seconds}`;
}

function applyTimeToDate(baseDate: Date, timeStr: string): Date {
  const [hours = "0", minutes = "0", seconds = "0"] = timeStr.split(":");
  const result = new Date(baseDate);
  result.setHours(
    parseInt(hours, 10) || 0,
    parseInt(minutes, 10) || 0,
    parseInt(seconds, 10) || 0,
    0
  );
  return result;
}

export function CalendarWithTime({
  startDate: controlledStartDate,
  endDate: controlledEndDate,
  onChange,
  className,
}: CalendarWithTimeProps = {}) {
  const initialDate = controlledStartDate || new Date();
  const [date, setDate] = React.useState<Date | undefined>(initialDate);
  const [startTime, setStartTime] = React.useState<string>(
    formatTimeString(controlledStartDate || initialDate)
  );
  const [endTime, setEndTime] = React.useState<string>(
    formatTimeString(
      controlledEndDate || new Date(initialDate.getTime() + 60 * 60 * 1000)
    )
  );

  React.useEffect(() => {
    if (controlledStartDate) {
      setDate(controlledStartDate);
      setStartTime(formatTimeString(controlledStartDate));
    }
  }, [controlledStartDate]);

  React.useEffect(() => {
    if (controlledEndDate) {
      setEndTime(formatTimeString(controlledEndDate));
    }
  }, [controlledEndDate]);

  const handleDateSelect = (newDate: Date | undefined) => {
    setDate(newDate);
    if (!newDate) return;
    const nextStart = applyTimeToDate(newDate, startTime);
    const nextEnd = endTime ? applyTimeToDate(newDate, endTime) : null;
    onChange?.({ startsAt: nextStart, endsAt: nextEnd });
  };

  const handleStartTimeChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = event.target.value;
    setStartTime(newTime);
    const base = date || new Date();
    const nextStart = applyTimeToDate(base, newTime);
    const nextEnd = endTime ? applyTimeToDate(base, endTime) : null;
    onChange?.({ startsAt: nextStart, endsAt: nextEnd });
  };

  const handleEndTimeChange = (event: React.ChangeEvent<HTMLInputElement>) => {
    const newTime = event.target.value;
    setEndTime(newTime);
    const base = date || new Date();
    const nextStart = applyTimeToDate(base, startTime);
    const nextEnd = newTime ? applyTimeToDate(base, newTime) : null;
    onChange?.({ startsAt: nextStart, endsAt: nextEnd });
  };

  return (
    <Card size="sm" className={cn("mx-auto w-fit", className)}>
      <CardContent>
        <Calendar
          mode="single"
          selected={date}
          onSelect={handleDateSelect}
          className="p-0"
        />
      </CardContent>
      <CardFooter className="border-t border-slate-100 bg-slate-50/50">
        <FieldGroup>
          <Field>
            <FieldLabel htmlFor="time-from">Start Time</FieldLabel>
            <InputGroup>
              <InputGroupInput
                id="time-from"
                type="time"
                step="1"
                value={startTime}
                onChange={handleStartTimeChange}
                className="appearance-none [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none"
              />
              <InputGroupAddon>
                <Clock2Icon className="text-muted-foreground" />
              </InputGroupAddon>
            </InputGroup>
          </Field>
          <Field>
            <FieldLabel htmlFor="time-to">End Time</FieldLabel>
            <InputGroup>
              <InputGroupInput
                id="time-to"
                type="time"
                step="1"
                value={endTime}
                onChange={handleEndTimeChange}
                className="appearance-none [&::-webkit-calendar-picker-indicator]:hidden [&::-webkit-calendar-picker-indicator]:appearance-none"
              />
              <InputGroupAddon>
                <Clock2Icon className="text-muted-foreground" />
              </InputGroupAddon>
            </InputGroup>
          </Field>
        </FieldGroup>
      </CardFooter>
    </Card>
  );
}
