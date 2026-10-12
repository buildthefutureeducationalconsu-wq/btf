import { TrashIcon } from "lucide-react";
import { toast } from "sonner";
import {
  AlertDialog,
  AlertDialogAction,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
  AlertDialogTrigger,
} from "@/connect/calendar/ui/alert-dialog";
import { Button } from "@/connect/calendar/ui/button";
import { useCalendar } from "@/connect/calendar/core/contexts/calendar-context";

interface DeleteEventDialogProps {
  eventId: string;
}

export default function DeleteEventDialog({ eventId }: DeleteEventDialogProps) {
  const { removeEvent } = useCalendar();

  const deleteEvent = async () => {
    try {
      await removeEvent(eventId);
      toast.success("Event cancelled.");
    } catch (error) {
      toast.error(error instanceof Error ? error.message : "Could not cancel event.");
    }
  };

  if (!eventId) {
    return null;
  }

  return (
    <AlertDialog>
      <AlertDialogTrigger asChild>
        <Button variant="destructive">
          <TrashIcon />
          Delete
        </Button>
      </AlertDialogTrigger>
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Cancel this event?</AlertDialogTitle>
          <AlertDialogDescription>
            The event will be marked cancelled and hidden from the calendar. Its tracking and lead history will be kept.
          </AlertDialogDescription>
        </AlertDialogHeader>
        <AlertDialogFooter>
          <AlertDialogCancel>Cancel</AlertDialogCancel>
          <AlertDialogAction onClick={() => void deleteEvent()}>Cancel event</AlertDialogAction>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  );
}
