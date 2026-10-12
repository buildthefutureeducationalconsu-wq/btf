import { zodResolver } from "@hookform/resolvers/zod";
import { addMinutes, set } from "date-fns";
import { type ReactNode, useEffect, useMemo } from "react";
import { useForm } from "react-hook-form";
import { toast } from "sonner";
import { Button } from "@/connect/calendar/ui/button";
import { CalendarWithTime } from "@/connect/calendar/ui/calendar";
import {
  Form,
  FormControl,
  FormField,
  FormItem,
  FormLabel,
  FormMessage,
} from "@/connect/calendar/ui/form";
import { Input } from "@/connect/calendar/ui/input";
import {
  Modal,
  ModalClose,
  ModalContent,
  ModalDescription,
  ModalFooter,
  ModalHeader,
  ModalTitle,
  ModalTrigger,
} from "@/connect/calendar/ui/responsive-modal";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/connect/calendar/ui/select";
import { Textarea } from "@/connect/calendar/ui/textarea";
import { COLORS, EVENT_STAGES } from "@/connect/calendar/core/constants";
import { cn } from "@/connect/calendar/utils";
import { useCalendar } from "@/connect/calendar/core/contexts/calendar-context";
import { useDisclosure } from "@/connect/calendar/core/hooks";
import type { IEvent } from "@/connect/calendar/core/interfaces";
import { eventSchema, type TEventFormData } from "@/connect/calendar/core/schemas";

interface IProps {
  children: ReactNode;
  startDate?: Date;
  startTime?: { hour: number; minute: number };
  event?: IEvent;
}

export function AddEditEventDialog({
  children,
  startDate,
  startTime,
  event,
}: IProps) {
  const { isOpen, onClose, onToggle } = useDisclosure();
  const { addEvent, updateEvent, users } = useCalendar();
  const isEditing = !!event;

  const initialDates = useMemo(() => {
    if (!isEditing && !event) {
      if (!startDate) {
        const now = new Date();
        return { startDate: now, endDate: addMinutes(now, 30) };
      }
      const start = startTime
        ? set(new Date(startDate), {
            hours: startTime.hour,
            minutes: startTime.minute,
            seconds: 0,
          })
        : new Date(startDate);
      const end = addMinutes(start, 30);
      return { startDate: start, endDate: end };
    }

    return {
      startDate: new Date(event.startDate),
      endDate: new Date(event.endDate),
    };
  }, [startDate, startTime, event, isEditing]);

  const form = useForm<TEventFormData>({
    resolver: zodResolver(eventSchema),
    defaultValues: {
      title: event?.title ?? "",
      description: event?.description ?? "",
      startDate: initialDates.startDate,
      endDate: initialDates.endDate,
      color: event?.color ?? "blue",
      location: event?.location ?? "",
      staffProfileIds: event?.staffProfileIds ?? [],
    },
  });

  useEffect(() => {
    form.reset({
      title: event?.title ?? "",
      description: event?.description ?? "",
      startDate: initialDates.startDate,
      endDate: initialDates.endDate,
      color: event?.color ?? "blue",
      location: event?.location ?? "",
      staffProfileIds: event?.staffProfileIds ?? [],
    });
  }, [event, initialDates, form]);

  const onSubmit = async (values: TEventFormData) => {
    try {
      const formattedEvent: IEvent = {
        ...values,
        description: values.description ?? "",
        location: values.location ?? "",
        staffProfileIds: values.staffProfileIds ?? [],
        startDate: values.startDate.toISOString(),
        endDate: values.endDate.toISOString(),
        id: isEditing ? event.id : "",
        user: users.find((user) => (values.staffProfileIds ?? []).includes(user.id)) ?? { id: "", name: "Unassigned", picturePath: null },
        color: values.color,
      };

      if (isEditing) {
        await updateEvent(formattedEvent);
        toast.success("Event updated successfully");
      } else {
        await addEvent(formattedEvent);
        toast.success("Event created successfully");
      }

      onClose();
      form.reset();
    } catch (error) {
      console.error(`Error ${isEditing ? "editing" : "adding"} event:`, error);
      toast.error(`Failed to ${isEditing ? "edit" : "add"} event`);
    }
  };

  return (
    <Modal open={isOpen} onOpenChange={onToggle} modal={false}>
      <ModalTrigger asChild>{children}</ModalTrigger>
      <ModalContent>
        <ModalHeader>
          <ModalTitle>{isEditing ? "Edit Event" : "Add New Event"}</ModalTitle>
          <ModalDescription>
            {isEditing
              ? "Modify your existing event."
              : "Create a new event for your calendar."}
          </ModalDescription>
        </ModalHeader>

        <Form {...form}>
          <form
            id="event-form"
            onSubmit={form.handleSubmit(onSubmit)}
            className="grid gap-4 py-4"
          >
            <FormField
              control={form.control}
              name="title"
              render={({ field, fieldState }) => (
                <FormItem>
                  <FormLabel htmlFor="title" className="required">
                    Title
                  </FormLabel>
                  <FormControl>
                    <Input
                      id="title"
                      placeholder="Enter a title"
                      {...field}
                      className={fieldState.invalid ? "border-red-500" : ""}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <div className="flex flex-col gap-1.5">
              <span className="text-sm font-medium">Date &amp; Time</span>
              <CalendarWithTime
                startDate={form.watch("startDate")}
                endDate={form.watch("endDate")}
                onChange={({ startsAt, endsAt }) => {
                  form.setValue("startDate", startsAt);
                  if (endsAt) form.setValue("endDate", endsAt);
                }}
              />
            </div>
            <FormField
              control={form.control}
              name="color"
              render={({ field, fieldState }) => {
                const selectedStage = field.value ? EVENT_STAGES[field.value] : null;
                return (
                  <FormItem>
                    <FormLabel className="required">Priority Stage</FormLabel>
                    <FormControl>
                      <Select value={field.value} onValueChange={field.onChange}>
                        <SelectTrigger
                          className={`w-full ${
                            fieldState.invalid ? "border-red-500" : ""
                          }`}
                        >
                          <SelectValue placeholder="Select priority stage">
                            {selectedStage && (
                              <div className="flex items-center gap-2">
                                <span
                                  className={cn(
                                    "size-2.5 rounded-full shrink-0",
                                    selectedStage.dotClass,
                                  )}
                                />
                                <span className="font-medium text-slate-800">
                                  {selectedStage.label}
                                </span>
                              </div>
                            )}
                          </SelectValue>
                        </SelectTrigger>
                        <SelectContent>
                          {COLORS.map((color) => {
                            const stage = EVENT_STAGES[color];
                            return (
                              <SelectItem value={color} key={color}>
                                <div className="flex items-center gap-2.5 py-1">
                                  <span
                                    className={cn(
                                      "size-3 rounded-full shrink-0",
                                      stage.dotClass,
                                    )}
                                  />
                                  <div className="flex flex-col text-left">
                                    <span className="font-semibold text-xs leading-tight text-slate-900">
                                      {stage.label}
                                    </span>
                                    <span className="text-[11px] text-muted-foreground leading-tight">
                                      {stage.description}
                                    </span>
                                  </div>
                                </div>
                              </SelectItem>
                            );
                          })}
                        </SelectContent>
                      </Select>
                    </FormControl>
                    <FormMessage />
                  </FormItem>
                );
              }}
            />
            <FormField
              control={form.control}
              name="description"
              render={({ field, fieldState }) => (
                <FormItem>
                  <FormLabel className="required">Description</FormLabel>
                  <FormControl>
                    <Textarea
                      {...field}
                      placeholder="Enter a description"
                      className={fieldState.invalid ? "border-red-500" : ""}
                    />
                  </FormControl>
                  <FormMessage />
                </FormItem>
              )}
            />
            <FormField control={form.control} name="location" render={({ field }) => (
              <FormItem>
                <FormLabel>Location</FormLabel>
                <FormControl><Input placeholder="Venue or online" {...field} value={field.value ?? ""} /></FormControl>
                <FormMessage />
              </FormItem>
            )} />
            <FormField control={form.control} name="staffProfileIds" render={({ field }) => (
              <FormItem>
                <FormLabel>Assigned staff</FormLabel>
                <div className="grid max-h-32 gap-2 overflow-y-auto rounded-md border p-3 sm:grid-cols-2">
                  {users.map((user) => <label key={user.id} className="flex items-center gap-2 text-sm">
                    <input type="checkbox" checked={(field.value ?? []).includes(user.id)} onChange={(change) => field.onChange(change.target.checked ? [...(field.value ?? []), user.id] : (field.value ?? []).filter((id) => id !== user.id))} />
                    {user.name}
                  </label>)}
                  {users.length === 0 && <span className="text-sm text-muted-foreground">No active staff profiles.</span>}
                </div>
                <FormMessage />
              </FormItem>
            )} />
          </form>
        </Form>
        <ModalFooter className="flex justify-end gap-2">
          <ModalClose asChild>
            <Button type="button" variant="outline">
              Cancel
            </Button>
          </ModalClose>
          <Button form="event-form" type="submit">
            {isEditing ? "Save Changes" : "Create Event"}
          </Button>
        </ModalFooter>
      </ModalContent>
    </Modal>
  );
}
