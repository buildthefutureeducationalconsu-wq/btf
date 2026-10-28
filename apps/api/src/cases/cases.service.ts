import { BadRequestException, ConflictException, Injectable, NotFoundException } from "@nestjs/common";
import { CaseProgramStatus, CrmServiceType, ResearchStatus, StudentCaseStage } from "../generated/prisma/client.js";
import type { Prisma } from "../generated/prisma/client.js";
import type { AdminIdentity } from "../auth/auth.types.js";
import { PrismaService } from "../prisma/prisma.service.js";
import type { AddCaseProgramDto, CreateStudentCaseDto, UpdateCaseProgramDto, UpdateStudentCaseDto } from "./cases.dto.js";
import { TasksService } from "../tasks/tasks.service.js";
import type { CreateTaskDto } from "../tasks/tasks.dto.js";
import { MailService, buildWhatsAppMilestoneMessage } from "../mail/mail.service.js";

const programInclude = {
  researchEntry: { include: { fundingOptions: { orderBy: { type: "asc" } } } },
} satisfies Prisma.CaseProgramInclude;
const caseInclude = {
  owner: { select: { id: true, displayName: true, email: true } },
  createdBy: { select: { id: true, displayName: true } },
  programs: { orderBy: [{ applicationDeadline: "asc" }, { createdAt: "asc" }], include: programInclude },
  _count: { select: { programs: true, tasks: true } },
} satisfies Prisma.StudentCaseInclude;

const caseListInclude = {
  ...caseInclude,
  tasks: { select: { id: true, title: true, status: true, priority: true } },
} satisfies Prisma.StudentCaseInclude;

@Injectable()
export class CasesService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly tasksService: TasksService,
    private readonly mailService: MailService,
  ) {}

  list(filters: { query?: string; service?: string; stage?: string }) {
    const service = Object.values(CrmServiceType).includes(filters.service as CrmServiceType) ? filters.service as CrmServiceType : undefined;
    const stage = Object.values(StudentCaseStage).includes(filters.stage as StudentCaseStage) ? filters.stage as StudentCaseStage : undefined;
    const query = filters.query?.trim();
    return this.prisma.studentCase.findMany({
      where: {
        ...(service ? { serviceType: service } : {}), ...(stage ? { stage } : {}),
        ...(query ? { OR: [
          { fullName: { contains: query, mode: "insensitive" } },
          { email: { contains: query, mode: "insensitive" } },
          { subjectArea: { contains: query, mode: "insensitive" } },
          { targetIntake: { contains: query, mode: "insensitive" } },
        ] } : {}),
      },
      orderBy: [{ updatedAt: "desc" }], include: caseListInclude,
    });
  }

  async options() {
    const [members, research] = await Promise.all([
      this.prisma.userProfile.findMany({ where: { isActive: true }, orderBy: { displayName: "asc" }, select: { id: true, displayName: true } }),
      this.prisma.researchEntry.findMany({ where: { status: { not: ResearchStatus.ARCHIVED } }, orderBy: [{ institutionName: "asc" }, { title: "asc" }], take: 1000, include: { fundingOptions: { orderBy: { type: "asc" } } } }),
    ]);
    return { members, research };
  }

  async get(id: string) {
    const studentCase = await this.prisma.studentCase.findUnique({ where: { id }, include: {
      ...caseInclude,
      tasks: { orderBy: [{ dueDate: "asc" }, { createdAt: "desc" }], include: {
        project: { select: { id: true, name: true } },
        createdBy: { select: { id: true, displayName: true } },
        assignees: { include: { user: { select: { id: true, displayName: true, email: true } } } },
        _count: { select: { attachments: true, comments: true, subtasks: true } },
      } },
    } });
    if (!studentCase) throw new NotFoundException("Student case not found.");
    return studentCase;
  }

  createTask(identity: AdminIdentity, caseId: string, dto: CreateTaskDto) {
    return this.tasksService.createCaseTask(identity, caseId, dto);
  }

  async create(identity: AdminIdentity, dto: CreateStudentCaseDto) {
    const ownerId = dto.ownerId || identity.id;
    await this.ensureActiveOwner(ownerId);
    return this.prisma.studentCase.create({
      data: {
        fullName: dto.fullName, email: dto.email || null, phone: dto.phone || null,
        serviceType: dto.serviceType, stage: dto.stage ?? StudentCaseStage.ENQUIRY,
        destinationCountry: dto.destinationCountry?.toUpperCase() || null, subjectArea: dto.subjectArea || null,
        studyLevel: dto.studyLevel || null, targetIntake: dto.targetIntake || null,
        budgetAmount: dto.budgetAmount ?? null, budgetCurrency: dto.budgetCurrency?.toUpperCase() || null,
        notes: dto.notes || null, ownerId, createdById: identity.id,
      }, include: caseInclude,
    });
  }

  async update(id: string, dto: UpdateStudentCaseDto) {
    const exists = await this.prisma.studentCase.findUnique({
      where: { id },
      include: { owner: { select: { displayName: true, email: true } } },
    });
    if (!exists) throw new NotFoundException("Student case not found.");
    if (dto.ownerId) await this.ensureActiveOwner(dto.ownerId);

    const isStageTransition = dto.stage && dto.stage !== exists.stage;

    const updated = await this.prisma.studentCase.update({
      where: { id },
      data: {
        fullName: dto.fullName,
        email: dto.email || null,
        phone: dto.phone || null,
        serviceType: dto.serviceType,
        stage: dto.stage ?? StudentCaseStage.ENQUIRY,
        destinationCountry: dto.destinationCountry?.toUpperCase() || null,
        subjectArea: dto.subjectArea || null,
        studyLevel: dto.studyLevel || null,
        targetIntake: dto.targetIntake || null,
        budgetAmount: dto.budgetAmount ?? null,
        budgetCurrency: dto.budgetCurrency?.toUpperCase() || null,
        notes: dto.notes || null,
        ownerId: dto.ownerId || null,
        ...(isStageTransition ? { lastMilestoneAlertSentAt: new Date() } : {}),
      },
      include: caseInclude,
    });

    if (isStageTransition) {
      void this.mailService.sendStudentMilestoneEmail({
        studentName: updated.fullName,
        studentEmail: updated.email,
        studentPhone: updated.phone,
        stage: updated.stage,
        previousStage: exists.stage,
        serviceType: updated.serviceType,
        subjectArea: updated.subjectArea,
        studyLevel: updated.studyLevel,
        targetIntake: updated.targetIntake,
        destinationCountry: updated.destinationCountry,
        advisorName: updated.owner?.displayName,
        advisorEmail: updated.owner?.email,
      });
    }

    return updated;
  }

  async getWhatsAppLink(id: string) {
    const studentCase = await this.prisma.studentCase.findUnique({
      where: { id },
      include: { owner: { select: { displayName: true, email: true } } },
    });
    if (!studentCase) throw new NotFoundException("Student case not found.");

    const { text, url } = buildWhatsAppMilestoneMessage({
      studentName: studentCase.fullName,
      studentEmail: studentCase.email,
      studentPhone: studentCase.phone,
      stage: studentCase.stage,
      serviceType: studentCase.serviceType,
      subjectArea: studentCase.subjectArea,
      studyLevel: studentCase.studyLevel,
      targetIntake: studentCase.targetIntake,
      destinationCountry: studentCase.destinationCountry,
      advisorName: studentCase.owner?.displayName,
      advisorEmail: studentCase.owner?.email,
    });

    return { text, url, phone: studentCase.phone };
  }

  async sendMilestoneAlert(id: string) {
    const studentCase = await this.prisma.studentCase.findUnique({
      where: { id },
      include: { owner: { select: { displayName: true, email: true } } },
    });
    if (!studentCase) throw new NotFoundException("Student case not found.");

    const sent = await this.mailService.sendStudentMilestoneEmail({
      studentName: studentCase.fullName,
      studentEmail: studentCase.email,
      studentPhone: studentCase.phone,
      stage: studentCase.stage,
      serviceType: studentCase.serviceType,
      subjectArea: studentCase.subjectArea,
      studyLevel: studentCase.studyLevel,
      targetIntake: studentCase.targetIntake,
      destinationCountry: studentCase.destinationCountry,
      advisorName: studentCase.owner?.displayName,
      advisorEmail: studentCase.owner?.email,
    });

    if (sent) {
      await this.prisma.studentCase.update({
        where: { id },
        data: { lastMilestoneAlertSentAt: new Date() },
      });
    }

    const { text, url } = buildWhatsAppMilestoneMessage({
      studentName: studentCase.fullName,
      studentEmail: studentCase.email,
      studentPhone: studentCase.phone,
      stage: studentCase.stage,
      serviceType: studentCase.serviceType,
      subjectArea: studentCase.subjectArea,
      studyLevel: studentCase.studyLevel,
      targetIntake: studentCase.targetIntake,
      destinationCountry: studentCase.destinationCountry,
      advisorName: studentCase.owner?.displayName,
      advisorEmail: studentCase.owner?.email,
    });

    return { success: sent, whatsappUrl: url, whatsappText: text };
  }

  async addProgram(caseId: string, dto: AddCaseProgramDto) {
    await this.ensureCase(caseId);
    const research = await this.prisma.researchEntry.findUnique({ where: { id: dto.researchEntryId }, select: { id: true, status: true } });
    if (!research || research.status === ResearchStatus.ARCHIVED) throw new BadRequestException("Choose an active research record.");
    try {
      return await this.prisma.caseProgram.create({
        data: { studentCaseId: caseId, researchEntryId: research.id, applicationDeadline: this.toDate(dto.applicationDeadline), notes: dto.notes || null },
        include: programInclude,
      });
    } catch (error) {
      if (isPrismaCode(error, "P2002")) throw new ConflictException("This program is already attached to the case.");
      throw error;
    }
  }

  async updateProgram(caseId: string, programId: string, dto: UpdateCaseProgramDto) {
    const current = await this.prisma.caseProgram.findFirst({ where: { id: programId, studentCaseId: caseId }, select: { id: true } });
    if (!current) throw new NotFoundException("Case program not found.");
    return this.prisma.caseProgram.update({ where: { id: programId }, data: {
      ...(dto.status !== undefined ? { status: dto.status } : {}),
      ...(dto.applicationDeadline !== undefined ? { applicationDeadline: this.toDate(dto.applicationDeadline) } : {}),
      ...(dto.submittedAt !== undefined ? { submittedAt: this.toDate(dto.submittedAt) } : {}),
      ...(dto.notes !== undefined ? { notes: dto.notes || null } : {}),
    }, include: programInclude });
  }

  async removeProgram(caseId: string, programId: string): Promise<void> {
    const result = await this.prisma.caseProgram.deleteMany({ where: { id: programId, studentCaseId: caseId } });
    if (!result.count) throw new NotFoundException("Case program not found.");
  }

  private async ensureCase(id: string) {
    const found = await this.prisma.studentCase.findUnique({ where: { id }, select: { id: true } });
    if (!found) throw new NotFoundException("Student case not found.");
  }

  private async ensureActiveOwner(id: string) {
    const member = await this.prisma.userProfile.findFirst({ where: { id, isActive: true }, select: { id: true } });
    if (!member) throw new BadRequestException("Case owner must be an active team member.");
  }

  private toDate(value?: string | null) { return value ? new Date(`${value.slice(0, 10)}T00:00:00.000Z`) : null; }
}

function isPrismaCode(error: unknown, code: string): boolean {
  return typeof error === "object" && error !== null && "code" in error && error.code === code;
}
