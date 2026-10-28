import { Injectable } from "@nestjs/common";
import { PrismaService } from "../prisma/prisma.service.js";
import type { AdminIdentity } from "../auth/auth.types.js";
import { StudentCaseStage, TaskStatus, UserRole } from "../generated/prisma/client.js";

@Injectable()
export class HomeService {
  constructor(private readonly prisma: PrismaService) {}

  async getHomeSummary(identity: AdminIdentity) {
    const now = new Date();
    const startOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const endOfToday = new Date(now.getFullYear(), now.getMonth(), now.getDate(), 23, 59, 59, 999);
    const canView = (module: string) => identity.role === UserRole.ADMIN ||
      identity.permissions.includes(`${module}_VIEW`) || identity.permissions.includes(`${module}_MANAGE`);
    const canViewTasks = canView("TASKS");
    const canViewCases = canView("CASES");
    const canViewChat = canView("CHAT");

    const [
      myTasks,
      todayTimeEntries,
      urgentCases,
      recentActivities,
      activeTeamMembers,
      recentChatMessages,
    ] = await Promise.all([
      // 1. User's pending tasks (or all active tasks if admin)
      canViewTasks ? this.prisma.task.findMany({
        where: {
          status: { not: TaskStatus.READY },
          ...(identity.role === UserRole.STAFF
            ? { assignees: { some: { userId: identity.id } } }
            : {}),
        },
        orderBy: [{ dueDate: "asc" }, { priority: "desc" }],
        take: 20,
        include: {
          project: { select: { id: true, name: true } },
          studentCase: { select: { id: true, fullName: true } },
          assignees: { include: { user: { select: { id: true, displayName: true } } } },
          subtasks: { orderBy: { position: "asc" } },
        },
      }) : Promise.resolve([] as any[]),

      // 2. Time logged today by current user
      canViewTasks ? this.prisma.taskTimeEntry.findMany({
        where: {
          userId: identity.id,
          createdAt: { gte: startOfToday, lte: endOfToday },
        },
        include: {
          task: { select: { id: true, title: true, project: { select: { name: true } } } },
        },
        orderBy: { createdAt: "desc" },
      }) : Promise.resolve([] as any[]),

      // 3. Student cases requiring active attention
      canViewCases ? this.prisma.studentCase.findMany({
        where: {
          stage: {
            in: [
              StudentCaseStage.APPLICATION,
              StudentCaseStage.OFFER,
              StudentCaseStage.VISA,
              StudentCaseStage.ASSESSMENT,
            ],
          },
          ...(identity.role === UserRole.STAFF
            ? {
                OR: [
                  { ownerId: identity.id },
                  { tasks: { some: { assignees: { some: { userId: identity.id } } } } },
                ],
              }
            : {}),
        },
        orderBy: [{ updatedAt: "desc" }],
        take: 6,
        include: {
          owner: { select: { id: true, displayName: true } },
          tasks: { select: { id: true, status: true } },
        },
      }) : Promise.resolve([] as any[]),

      // 4. Recent team activities
      canViewTasks ? this.prisma.taskActivity.findMany({
        orderBy: { createdAt: "desc" },
        take: 8,
        include: {
          actor: { select: { id: true, displayName: true } },
          task: { select: { id: true, title: true, project: { select: { name: true } } } },
        },
      }) : Promise.resolve([] as any[]),

      // 5. Active team members & their workload
      canViewTasks ? this.prisma.userProfile.findMany({
        where: { isActive: true },
        select: {
          id: true,
          displayName: true,
          role: true,
          email: true,
          taskAssignments: {
            where: { task: { status: { not: TaskStatus.READY } } },
            select: { taskId: true },
          },
        },
        orderBy: { displayName: "asc" },
      }) : Promise.resolve([] as any[]),

      // 6. Recent public scrum / general messages
      canViewChat ? this.prisma.chatMessage.findMany({
        where: {
          channel: { isDirect: false },
        },
        orderBy: { createdAt: "desc" },
        take: 4,
        include: {
          sender: { select: { displayName: true } },
          channel: { select: { name: true } },
        },
      }) : Promise.resolve([] as any[]),
    ]);

    const myMinutesToday = todayTimeEntries.reduce((sum, te) => sum + te.durationMinutes, 0);
    const todayStr = now.toISOString().slice(0, 10);
    const overdueTasks = myTasks.filter(
      (t) => t.dueDate && t.dueDate.toISOString().slice(0, 10) < todayStr
    );
    const todayTasks = myTasks.filter(
      (t) => t.dueDate && t.dueDate.toISOString().slice(0, 10) === todayStr
    );

    return {
      stats: {
        myPendingCount: myTasks.length,
        myOverdueCount: overdueTasks.length,
        myTodayCount: todayTasks.length,
        myMinutesToday,
        myHoursToday: Math.round((myMinutesToday / 60) * 10) / 10,
        urgentCasesCount: urgentCases.length,
      },
      myTasks,
      todayTasks,
      overdueTasks,
      todayTimeEntries,
      urgentCases,
      recentActivities,
      teamMembers: activeTeamMembers.map((m) => ({
        id: m.id,
        displayName: m.displayName,
        email: m.email,
        role: m.role,
        activeTasksCount: m.taskAssignments.length,
      })),
      recentChatMessages,
    };
  }
}
