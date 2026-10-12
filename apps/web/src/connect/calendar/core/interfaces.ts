import type { TEventColor } from "@/connect/calendar/core/types";

export interface IUser {
	id: string;
	name: string;
	picturePath: string | null;
}

export interface IEvent {
	id: string;
	startDate: string;
	endDate: string;
	title: string;
	color: TEventColor;
	description: string;
	user: IUser;
	location?: string;
	staffProfileIds?: string[];
}

export interface ICalendarCell {
	day: number;
	currentMonth: boolean;
	date: Date;
}
