import { Injectable, Logger } from "@nestjs/common";
import nodemailer, { type Transporter } from "nodemailer";

export interface NewLeadEmailData {
  id: string;
  fullName: string;
  email: string | null;
  phone: string | null;
  interest: string;
  message: string | null;
  staffName?: string | null;
  staffEmail?: string | null;
  eventName?: string | null;
  source?: string | null;
}

export interface StudentMilestoneEmailData {
  studentName: string;
  studentEmail?: string | null;
  studentPhone?: string | null;
  stage: string;
  previousStage?: string | null;
  serviceType: string;
  subjectArea?: string | null;
  studyLevel?: string | null;
  targetIntake?: string | null;
  destinationCountry?: string | null;
  advisorName?: string | null;
  advisorEmail?: string | null;
}

export interface TaskDeadlineEmailData {
  recipientName: string;
  recipientEmail: string;
  taskId: string;
  taskTitle: string;
  taskPriority: string;
  dueDate: Date | string;
  hoursRemaining: number;
  isOverdue: boolean;
  projectName?: string | null;
  studentCaseName?: string | null;
}

export interface TaskAssignmentEmailData {
  assigneeName: string;
  assigneeEmail: string;
  assignedByName: string;
  taskId: string;
  taskTitle: string;
  taskPriority: string;
  dueDate?: Date | string | null;
  projectName?: string | null;
  studentCaseName?: string | null;
}

const stageLabels: Record<string, string> = {
  ENQUIRY: "Enquiry",
  ASSESSMENT: "Profile Assessment",
  RESEARCH: "University Research",
  APPLICATION: "Application Lodged",
  OFFER: "Admission Offer Received",
  VISA: "Visa Processing",
  ENROLLED: "Enrollment Confirmed",
  CLOSED: "Case Closed",
};

const stageGuidance: Record<
  string,
  { title: string; headline: string; guidance: string; nextSteps: string[] }
> = {
  OFFER: {
    title: "🎉 Congratulations! Admission Offer Received",
    headline: "You have officially received an admission offer!",
    guidance:
      "Congratulations on this milestone! Your target institution has reviewed your credentials and issued an offer of admission. Our advisors are now ready to guide you through acceptance procedures, deposit payments, and visa documentation.",
    nextSteps: [
      "Review offer letter terms, conditions, and response deadlines carefully",
      "Confirm program acceptance and pay required tuition deposit",
      "Prepare financial statements and sponsorship proof for CAS / I-20 issuance",
    ],
  },
  VISA: {
    title: "✈️ Visa Application & Embassy Preparation",
    headline: "Entering the Visa Documentation & Processing Phase",
    guidance:
      "Your student visa application phase has begun. BTF consultants will review all financial proofs, assist with embassy portal applications, and conduct one-on-one mock interview coaching sessions.",
    nextSteps: [
      "Collate verified bank statements, tuberculosis/medical clearance, and police certificate",
      "Complete the embassy online visa application and schedule biometric appointment",
      "Attend scheduled BTF 1-on-1 mock visa interview preparation session",
    ],
  },
  ENROLLED: {
    title: "🎓 Congratulations! University Enrollment Confirmed",
    headline: "Your academic journey is officially underway!",
    guidance:
      "Congratulations! Your student visa and enrollment are confirmed. We are now preparing your pre-departure orientation, arrival logistics, and student onboarding support.",
    nextSteps: [
      "Attend BTF pre-departure orientation and health/safety briefing",
      "Finalize university student accommodation booking and airport pickup",
      "Book student flights, arrange travel insurance, and review campus checklist",
    ],
  },
  APPLICATION: {
    title: "📝 Application Lodged & Under Review",
    headline: "Your university applications have been submitted",
    guidance:
      "Your applications have been submitted to admissions offices. BTF will track incoming communications and ensure any supplementary requests are promptly resolved.",
    nextSteps: [
      "Monitor application tracking portals and institutional email correspondence",
      "Submit any additional portfolio or supplementary documentation requested",
      "Await initial admission decisions and scholarship notifications",
    ],
  },
};

export function buildWhatsAppMilestoneMessage(data: StudentMilestoneEmailData): {
  text: string;
  url: string | null;
} {
  const stageName = stageLabels[data.stage] || data.stage;
  const greeting = `Hello ${data.studentName}! 🎉\n\n`;
  const intro = `Great news from *Build the Future Educational Consult*!\n\nYour case status has officially progressed to: *${stageName}*.\n\n`;
  const details =
    `📌 *Dossier Summary:*\n` +
    (data.subjectArea ? `• Program/Field: ${data.subjectArea}\n` : "") +
    (data.studyLevel ? `• Study Level: ${data.studyLevel}\n` : "") +
    (data.destinationCountry ? `• Destination: ${data.destinationCountry}\n` : "") +
    (data.targetIntake ? `• Target Intake: ${data.targetIntake}\n` : "") +
    (data.advisorName ? `• Educational Consultant: ${data.advisorName}\n` : "") +
    `\n`;

  let instructions = "";
  if (data.stage === "OFFER") {
    instructions = `✨ *Next Steps:* Please review your admission offer conditions. We will assist you with acceptance procedures and CAS/I-20 issuance.\n\n`;
  } else if (data.stage === "VISA") {
    instructions = `✨ *Next Steps:* Our team is compiling your visa checklist and preparing you for embassy submission and mock interviews.\n\n`;
  } else if (data.stage === "ENROLLED") {
    instructions = `✨ *Next Steps:* Congratulations! We are scheduling your pre-departure briefing and accommodation guidance.\n\n`;
  } else {
    instructions = `✨ *Next Steps:* We are advancing your dossier. Feel free to reply directly to this message with any questions.\n\n`;
  }

  const signoff = `Warm regards,\n*Build the Future Educational Consult*\n📞 +233 24 659 6371\n🌐 https://www.btfeducationalconsult.com`;
  const fullText = greeting + intro + details + instructions + signoff;

  const phoneDigits = data.studentPhone ? data.studentPhone.replace(/\D/g, "") : "";
  const url = phoneDigits ? `https://wa.me/${phoneDigits}?text=${encodeURIComponent(fullText)}` : null;
  return { text: fullText, url };
}

const interestLabels: Record<string, string> = {
  STUDY_ABROAD: "Study Abroad",
  TEACHER_TRAINING: "Teacher Training",
  SCHOOL_CONSULTING: "School Consulting",
  EDTECH: "EdTech",
  CAREER_GUIDANCE: "Career Guidance",
  OTHER: "General Inquiry",
};

@Injectable()
export class MailService {
  private readonly logger = new Logger(MailService.name);
  private transporter: Transporter | null = null;

  constructor() {
    this.initTransporter();
  }

  private initTransporter(): void {
    const user = process.env.SMTP_USER?.trim() || process.env.BTF_BOOTSTRAP_ADMIN_EMAIL?.trim();
    const pass = process.env.SMTP_PASS?.trim();
    const host = process.env.SMTP_HOST?.trim() || "smtp.gmail.com";
    const port = Number(process.env.SMTP_PORT || (host === "smtp.gmail.com" ? 465 : 587));
    const secure = process.env.SMTP_SECURE === "true" || port === 465;

    if (!user || !pass) {
      this.logger.warn(
        "SMTP credentials not fully set (SMTP_USER/SMTP_PASS). Email notifications will be previewed in server logs.",
      );
      return;
    }

    try {
      this.transporter = nodemailer.createTransport({
        host,
        port,
        secure,
        auth: { user, pass },
      });
      this.logger.log(`MailService ready with SMTP host: ${host}:${port} (${user})`);
    } catch (error) {
      this.logger.error("Failed to initialize SMTP transporter:", error);
    }
  }

  async sendNewLeadAlert(lead: NewLeadEmailData): Promise<void> {
    const recipient =
      process.env.NOTIFICATION_EMAIL?.trim() ||
      process.env.SMTP_USER?.trim() ||
      process.env.BTF_BOOTSTRAP_ADMIN_EMAIL?.trim() ||
      "buildthefutureeducationalconsu@gmail.com";

    const interestTitle = interestLabels[lead.interest] || lead.interest.replaceAll("_", " ");
    const subject = `🔔 New BTF Lead: ${lead.fullName} (${interestTitle})`;

    const phoneDigits = lead.phone ? lead.phone.replace(/\D/g, "") : "";
    const whatsappLink = phoneDigits ? `https://wa.me/${phoneDigits}` : null;
    const fromAddress =
      process.env.EMAIL_FROM?.trim() ||
      `"BTF Connect" <${process.env.SMTP_USER || "buildthefutureeducationalconsu@gmail.com"}>`;

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 24px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f7f5f9; color: #1e1b24;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 18px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06); border: 1px solid #ede8f2;">
    <tr>
      <td style="background: linear-gradient(135deg, #6722a2 0%, #8a42c4 100%); padding: 28px 32px; text-align: left;">
        <span style="display: inline-block; background-color: rgba(255,255,255,0.18); color: #ffffff; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.14em; padding: 4px 10px; border-radius: 20px; margin-bottom: 10px;">New Inbound Inquiry</span>
        <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 700; line-height: 1.3;">${lead.fullName}</h1>
        <p style="margin: 6px 0 0 0; color: #e9d5f7; font-size: 14px;">Interested in <strong style="color: #ffffff;">${interestTitle}</strong></p>
      </td>
    </tr>
    <tr>
      <td style="padding: 28px 32px;">
        <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="margin-bottom: 24px;">
          <tr>
            <td style="padding: 8px 0; font-size: 13px; font-weight: 600; color: #736b7c; width: 130px;">Name</td>
            <td style="padding: 8px 0; font-size: 15px; font-weight: 600; color: #1e1b24;">${lead.fullName}</td>
          </tr>
          ${
            lead.email
              ? `<tr>
            <td style="padding: 8px 0; font-size: 13px; font-weight: 600; color: #736b7c;">Email</td>
            <td style="padding: 8px 0; font-size: 15px; font-weight: 500; color: #6722a2;"><a href="mailto:${lead.email}" style="color: #6722a2; text-decoration: none; font-weight: 600;">${lead.email}</a></td>
          </tr>`
              : ""
          }
          ${
            lead.phone
              ? `<tr>
            <td style="padding: 8px 0; font-size: 13px; font-weight: 600; color: #736b7c;">Phone / WhatsApp</td>
            <td style="padding: 8px 0; font-size: 15px; font-weight: 500; color: #1e1b24;">
              <a href="tel:${lead.phone}" style="color: #1e1b24; text-decoration: none; font-weight: 600;">${lead.phone}</a>
              ${
                whatsappLink
                  ? `<span style="margin-left: 10px;"><a href="${whatsappLink}" style="background-color: #25D366; color: #ffffff; padding: 3px 9px; border-radius: 6px; font-size: 12px; font-weight: 700; text-decoration: none;">WhatsApp</a></span>`
                  : ""
              }
            </td>
          </tr>`
              : ""
          }
          <tr>
            <td style="padding: 8px 0; font-size: 13px; font-weight: 600; color: #736b7c;">Interest</td>
            <td style="padding: 8px 0; font-size: 14px; font-weight: 600; color: #6722a2;"><span style="background-color: #f3ebfa; color: #6722a2; padding: 4px 10px; border-radius: 12px;">${interestTitle}</span></td>
          </tr>
          ${
            lead.staffName
              ? `<tr>
            <td style="padding: 8px 0; font-size: 13px; font-weight: 600; color: #736b7c;">Staff Member</td>
            <td style="padding: 8px 0; font-size: 14px; color: #1e1b24;">${lead.staffName}</td>
          </tr>`
              : ""
          }
          ${
            lead.eventName
              ? `<tr>
            <td style="padding: 8px 0; font-size: 13px; font-weight: 600; color: #736b7c;">Event</td>
            <td style="padding: 8px 0; font-size: 14px; color: #1e1b24;">${lead.eventName}</td>
          </tr>`
              : ""
          }
          ${
            lead.source
              ? `<tr>
            <td style="padding: 8px 0; font-size: 13px; font-weight: 600; color: #736b7c;">Channel</td>
            <td style="padding: 8px 0; font-size: 13px; color: #736b7c;">${lead.source.replaceAll("_", " ")}</td>
          </tr>`
              : ""
          }
        </table>

        ${
          lead.message
            ? `
        <div style="background-color: #faf8fc; border-left: 4px solid #6722a2; border-radius: 8px; padding: 16px 20px; margin-bottom: 24px;">
          <p style="margin: 0 0 6px 0; font-size: 12px; font-weight: 700; text-transform: uppercase; color: #736b7c; letter-spacing: 0.08em;">Message from lead</p>
          <p style="margin: 0; font-size: 14px; line-height: 1.6; color: #332f38;">${lead.message}</p>
        </div>
        `
            : ""
        }

        <table role="presentation" cellspacing="0" cellpadding="0" style="margin-top: 10px;">
          <tr>
            ${
              lead.email
                ? `<td style="padding-right: 12px;">
              <a href="mailto:${lead.email}?subject=${encodeURIComponent(`Re: Your inquiry to BTF Educational Consult - ${interestTitle}`)}" style="display: inline-block; background-color: #6722a2; color: #ffffff; font-size: 14px; font-weight: 700; text-decoration: none; padding: 12px 22px; border-radius: 10px;">Reply via Email</a>
            </td>`
                : ""
            }
            ${
              whatsappLink
                ? `<td>
              <a href="${whatsappLink}?text=${encodeURIComponent(`Hello ${lead.fullName}, thank you for reaching out to Build the Future Educational Consult regarding ${interestTitle}.`)}" style="display: inline-block; background-color: #25D366; color: #ffffff; font-size: 14px; font-weight: 700; text-decoration: none; padding: 12px 22px; border-radius: 10px;">Open WhatsApp</a>
            </td>`
                : ""
            }
          </tr>
        </table>
      </td>
    </tr>
    <tr>
      <td style="background-color: #faf8fc; padding: 18px 32px; border-top: 1px solid #ede8f2; text-align: center; font-size: 12px; color: #8e8796;">
        Build the Future Educational Consult · BTF Connect Lead Alert
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    const cc = lead.staffEmail && lead.staffEmail !== recipient ? lead.staffEmail : undefined;

    if (!this.transporter) {
      this.logger.log(`[Mail Preview] Alert for lead "${lead.fullName}" (${interestTitle}) -> To: ${recipient}, CC: ${cc || "none"}`);
      return;
    }

    try {
      await this.transporter.sendMail({
        from: fromAddress,
        to: recipient,
        cc,
        subject,
        html,
      });
      this.logger.log(`Lead notification sent to ${recipient} for ${lead.fullName}`);
    } catch (error) {
      this.logger.error("Failed to send lead alert email:", error);
    }
  }

  async sendLeadAutoReply(lead: NewLeadEmailData): Promise<void> {
    if (!lead.email || !lead.email.includes("@")) return;

    const interestTitle = interestLabels[lead.interest] || lead.interest.replaceAll("_", " ");
    const subject = `Thank you for contacting Build the Future Educational Consult`;
    const fromAddress =
      process.env.EMAIL_FROM?.trim() ||
      `"Build the Future Educational Consult" <${process.env.SMTP_USER || "buildthefutureeducationalconsu@gmail.com"}>`;

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 24px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f7f5f9; color: #1e1b24;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 18px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06); border: 1px solid #ede8f2;">
    <tr>
      <td style="background: linear-gradient(135deg, #6722a2 0%, #8a42c4 100%); padding: 32px; text-align: left;">
        <h1 style="margin: 0; color: #ffffff; font-size: 22px; font-weight: 700;">Build the Future</h1>
        <p style="margin: 4px 0 0 0; color: #f0a000; font-size: 13px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.12em;">Educational Consult</p>
      </td>
    </tr>
    <tr>
      <td style="padding: 32px;">
        <h2 style="margin: 0 0 16px 0; font-size: 18px; font-weight: 700; color: #1e1b24;">Hello ${lead.fullName},</h2>
        <p style="margin: 0 0 16px 0; font-size: 15px; line-height: 1.6; color: #433d4d;">
          Thank you for reaching out to Build the Future Educational Consult regarding <strong>${interestTitle}</strong>.
        </p>
        <p style="margin: 0 0 24px 0; font-size: 15px; line-height: 1.6; color: #433d4d;">
          Our advisory team has received your information and one of our educational consultants will contact you shortly to assist you with your goals.
        </p>
        <div style="background-color: #faf8fc; border-radius: 12px; padding: 20px; margin-bottom: 24px; border: 1px solid #eee8f4;">
          <p style="margin: 0 0 8px 0; font-size: 13px; font-weight: 700; color: #6722a2;">Need immediate assistance?</p>
          <p style="margin: 0 0 16px 0; font-size: 14px; color: #534c5c;">You can book a 1-on-1 consultation directly on our calendar or chat with us on WhatsApp.</p>
          <a href="https://www.btfeducationalconsult.com/schedule" style="display: inline-block; background-color: #f0a000; color: #1e1b24; font-size: 14px; font-weight: 700; text-decoration: none; padding: 10px 20px; border-radius: 8px;">Book a Consultation</a>
        </div>
        <p style="margin: 0; font-size: 14px; line-height: 1.6; color: #736b7c;">
          Warm regards,<br />
          <strong style="color: #1e1b24;">The BTF Educational Consult Team</strong><br />
          <a href="https://www.btfeducationalconsult.com/" style="color: #6722a2; text-decoration: none;">www.btfeducationalconsult.com</a>
        </p>
      </td>
    </tr>
    <tr>
      <td style="background-color: #faf8fc; padding: 16px 32px; border-top: 1px solid #ede8f2; text-align: center; font-size: 12px; color: #8e8796;">
        Build the Future Educational Consult · Empowering Global Learning
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    if (!this.transporter) {
      this.logger.log(`[Mail Preview] Auto-reply to lead -> To: ${lead.email}`);
      return;
    }

    try {
      await this.transporter.sendMail({
        from: fromAddress,
        to: lead.email,
        subject,
        html,
      });
      this.logger.log(`Lead auto-reply sent to ${lead.email}`);
    } catch (error) {
      this.logger.error(`Failed to send auto-reply to ${lead.email}:`, error);
    }
  }

  async sendStudentMilestoneEmail(data: StudentMilestoneEmailData): Promise<boolean> {
    const stageName = stageLabels[data.stage] || data.stage;
    const stageInfo = stageGuidance[data.stage] || {
      title: `📋 Milestone Update: ${stageName}`,
      headline: `Your case status has updated to ${stageName}`,
      guidance: `Your educational consulting dossier with Build the Future Educational Consult has advanced to the ${stageName} stage. Our advisory team is actively guiding your next steps.`,
      nextSteps: [
        "Review your case roadmap with your assigned educational consultant",
        "Submit any pending academic or financial documents",
        "Contact BTF directly if you have any questions",
      ],
    };

    const recipient = data.studentEmail?.trim() || "";
    const btfNotifyEmail =
      process.env.NOTIFICATION_EMAIL?.trim() ||
      process.env.SMTP_USER?.trim() ||
      "buildthefutureeducationalconsu@gmail.com";

    const toAddress = recipient && recipient.includes("@") ? recipient : btfNotifyEmail;
    const ccAddress =
      data.advisorEmail && data.advisorEmail !== toAddress
        ? data.advisorEmail
        : recipient && toAddress === recipient
        ? btfNotifyEmail
        : undefined;

    const subject = `${stageInfo.title} - ${data.studentName} | BTF Consult`;
    const fromAddress =
      process.env.EMAIL_FROM?.trim() ||
      `"Build the Future Educational Consult" <${process.env.SMTP_USER || "buildthefutureeducationalconsu@gmail.com"}>`;

    const btfPhone = process.env.BTF_Whatsapp || "+233246596371";
    const cleanBtfPhone = btfPhone.replace(/\D/g, "");
    const btfWhatsAppUrl = `https://wa.me/${cleanBtfPhone}?text=${encodeURIComponent(
      `Hello BTF team, I am ${data.studentName}. Regarding my milestone update for ${stageName}...`,
    )}`;

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 24px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f7f5f9; color: #1e1b24;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 620px; margin: 0 auto; background-color: #ffffff; border-radius: 18px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06); border: 1px solid #ede8f2;">
    <tr>
      <td style="background: linear-gradient(135deg, #6722a2 0%, #8a42c4 100%); padding: 32px; text-align: left;">
        <span style="display: inline-block; background-color: rgba(255,255,255,0.22); color: #ffffff; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.14em; padding: 4px 12px; border-radius: 20px; margin-bottom: 12px;">Student Milestone Transition</span>
        <h1 style="margin: 0; color: #ffffff; font-size: 24px; font-weight: 800; line-height: 1.3;">${stageInfo.headline}</h1>
        <p style="margin: 8px 0 0 0; color: #fdf2d6; font-size: 14px; font-weight: 600;">Build the Future Educational Consult</p>
      </td>
    </tr>
    <tr>
      <td style="padding: 32px;">
        <p style="margin: 0 0 16px 0; font-size: 16px; font-weight: 700; color: #1e1b24;">Hello ${data.studentName},</p>
        <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 1.6; color: #433d4d;">
          ${stageInfo.guidance}
        </p>

        <!-- Dossier Details Card -->
        <div style="background-color: #faf8fc; border-radius: 14px; padding: 20px; margin-bottom: 24px; border: 1px solid #eee8f4;">
          <h3 style="margin: 0 0 12px 0; font-size: 13px; font-weight: 700; text-transform: uppercase; color: #6722a2; letter-spacing: 0.08em;">Case Dossier Overview</h3>
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr>
              <td style="padding: 5px 0; font-size: 13px; color: #736b7c; width: 140px;">Current Milestone:</td>
              <td style="padding: 5px 0; font-size: 13px; font-weight: 700; color: #6722a2;"><span style="background-color: #eeddfa; padding: 3px 8px; border-radius: 8px;">${stageName}</span></td>
            </tr>
            ${data.subjectArea ? `<tr>
              <td style="padding: 5px 0; font-size: 13px; color: #736b7c;">Subject / Course:</td>
              <td style="padding: 5px 0; font-size: 13px; font-weight: 600; color: #1e1b24;">${data.subjectArea}</td>
            </tr>` : ""}
            ${data.destinationCountry ? `<tr>
              <td style="padding: 5px 0; font-size: 13px; color: #736b7c;">Destination Country:</td>
              <td style="padding: 5px 0; font-size: 13px; font-weight: 600; color: #1e1b24;">${data.destinationCountry}</td>
            </tr>` : ""}
            ${data.targetIntake ? `<tr>
              <td style="padding: 5px 0; font-size: 13px; color: #736b7c;">Target Intake:</td>
              <td style="padding: 5px 0; font-size: 13px; font-weight: 600; color: #1e1b24;">${data.targetIntake}</td>
            </tr>` : ""}
            ${data.advisorName ? `<tr>
              <td style="padding: 5px 0; font-size: 13px; color: #736b7c;">Assigned Consultant:</td>
              <td style="padding: 5px 0; font-size: 13px; font-weight: 600; color: #1e1b24;">${data.advisorName}</td>
            </tr>` : ""}
          </table>
        </div>

        <!-- Next Steps Checklist -->
        <div style="background-color: #ffffff; border: 1px solid #e2d9eb; border-radius: 14px; padding: 20px; margin-bottom: 24px;">
          <h3 style="margin: 0 0 12px 0; font-size: 13px; font-weight: 700; text-transform: uppercase; color: #1e1b24; letter-spacing: 0.08em;">What Happens Next</h3>
          <ul style="margin: 0; padding-left: 20px; color: #433d4d; font-size: 14px; line-height: 1.7;">
            ${stageInfo.nextSteps.map((step) => `<li style="margin-bottom: 6px;">${step}</li>`).join("")}
          </ul>
        </div>

        <!-- Action Buttons -->
        <table role="presentation" cellspacing="0" cellpadding="0" style="margin: 28px 0 16px 0;">
          <tr>
            <td style="padding-right: 12px;">
              <a href="${btfWhatsAppUrl}" target="_blank" rel="noreferrer" style="display: inline-block; background-color: #25D366; color: #ffffff; font-size: 14px; font-weight: 700; text-decoration: none; padding: 12px 22px; border-radius: 10px;">Chat on WhatsApp</a>
            </td>
            <td>
              <a href="https://www.btfeducationalconsult.com/schedule" target="_blank" rel="noreferrer" style="display: inline-block; background-color: #6722a2; color: #ffffff; font-size: 14px; font-weight: 700; text-decoration: none; padding: 12px 22px; border-radius: 10px;">Book Advisor Call</a>
            </td>
          </tr>
        </table>

        <p style="margin: 24px 0 0 0; font-size: 13px; line-height: 1.6; color: #736b7c;">
          Questions? You can reply directly to this email or contact us at <a href="mailto:buildthefutureeducationalconsu@gmail.com" style="color: #6722a2; text-decoration: none;">buildthefutureeducationalconsu@gmail.com</a>.
        </p>
      </td>
    </tr>
    <tr>
      <td style="background-color: #faf8fc; padding: 18px 32px; border-top: 1px solid #ede8f2; text-align: center; font-size: 12px; color: #8e8796;">
        Build the Future Educational Consult · Accra, Ghana · <a href="https://www.btfeducationalconsult.com" style="color: #6722a2; text-decoration: none;">www.btfeducationalconsult.com</a>
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    if (!this.transporter) {
      this.logger.log(`[Mail Preview] Milestone alert for "${data.studentName}" -> ${toAddress} (CC: ${ccAddress || "none"})`);
      return false;
    }

    try {
      await this.transporter.sendMail({
        from: fromAddress,
        to: toAddress,
        cc: ccAddress,
        subject,
        html,
      });
      this.logger.log(`Milestone alert successfully dispatched for ${data.studentName} (${stageName}) to ${toAddress}`);
      return true;
    } catch (error) {
      this.logger.error(`Failed to send milestone alert for ${data.studentName}:`, error);
      return false;
    }
  }

  async sendTaskDeadlineAlertEmail(data: TaskDeadlineEmailData): Promise<boolean> {
    if (!data.recipientEmail || !data.recipientEmail.includes("@")) return false;

    const isOverdue = data.isOverdue;
    const subject = isOverdue
      ? `⚠️ URGENT: Task Overdue - "${data.taskTitle}"`
      : `⏰ Approaching Deadline (${data.hoursRemaining}h remaining) - "${data.taskTitle}"`;

    const fromAddress =
      process.env.EMAIL_FROM?.trim() ||
      `"BTF Workspace Alerts" <${process.env.SMTP_USER || "buildthefutureeducationalconsu@gmail.com"}>`;

    const webOrigin = (process.env.WEB_ORIGIN || "http://localhost:5173").split(",")[0]?.trim();
    const taskLink = `${webOrigin}/admin/tasks`;

    const formattedDue = new Date(data.dueDate).toLocaleDateString(undefined, {
      weekday: "short",
      year: "numeric",
      month: "short",
      day: "numeric",
    });

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 24px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f7f5f9; color: #1e1b24;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 18px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06); border: 1px solid #ede8f2;">
    <tr>
      <td style="background: ${isOverdue ? "linear-gradient(135deg, #be123c 0%, #e11d48 100%)" : "linear-gradient(135deg, #d97706 0%, #f59e0b 100%)"}; padding: 28px 32px; text-align: left;">
        <span style="display: inline-block; background-color: rgba(255,255,255,0.22); color: #ffffff; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.14em; padding: 4px 10px; border-radius: 20px; margin-bottom: 10px;">
          ${isOverdue ? "Overdue Task Alert" : "Deadline Approaching"}
        </span>
        <h1 style="margin: 0; color: #ffffff; font-size: 22px; font-weight: 700; line-height: 1.3;">${data.taskTitle}</h1>
        <p style="margin: 6px 0 0 0; color: rgba(255,255,255,0.9); font-size: 13px;">Due Date: <strong>${formattedDue}</strong></p>
      </td>
    </tr>
    <tr>
      <td style="padding: 28px 32px;">
        <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e1b24;">Hello <strong>${data.recipientName}</strong>,</p>
        <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 1.6; color: #433d4d;">
          ${isOverdue
            ? "This task has passed its designated due date and requires immediate attention to keep operations on schedule."
            : `This assigned task is approaching its deadline in approximately <strong>${data.hoursRemaining} hours</strong>.`}
        </p>

        <div style="background-color: #faf8fc; border-radius: 12px; padding: 18px; margin-bottom: 24px; border: 1px solid #eee8f4;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr>
              <td style="padding: 6px 0; font-size: 13px; color: #736b7c; width: 120px;">Priority:</td>
              <td style="padding: 6px 0; font-size: 13px; font-weight: 700; color: #1e1b24;">${data.taskPriority}</td>
            </tr>
            ${data.projectName ? `<tr>
              <td style="padding: 6px 0; font-size: 13px; color: #736b7c;">Project:</td>
              <td style="padding: 6px 0; font-size: 13px; font-weight: 600; color: #1e1b24;">${data.projectName}</td>
            </tr>` : ""}
            ${data.studentCaseName ? `<tr>
              <td style="padding: 6px 0; font-size: 13px; color: #736b7c;">Student Case:</td>
              <td style="padding: 6px 0; font-size: 13px; font-weight: 600; color: #6722a2;">${data.studentCaseName}</td>
            </tr>` : ""}
          </table>
        </div>

        <div style="margin-top: 10px;">
          <a href="${taskLink}" target="_blank" rel="noreferrer" style="display: inline-block; background-color: #6722a2; color: #ffffff; font-size: 14px; font-weight: 700; text-decoration: none; padding: 12px 24px; border-radius: 10px;">Open Task in Workspace</a>
        </div>
      </td>
    </tr>
    <tr>
      <td style="background-color: #faf8fc; padding: 16px 32px; border-top: 1px solid #ede8f2; text-align: center; font-size: 12px; color: #8e8796;">
        Build the Future Educational Consult · Task Delivery Alerts
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    if (!this.transporter) {
      this.logger.log(`[Mail Preview] Deadline alert for "${data.taskTitle}" -> ${data.recipientEmail}`);
      return false;
    }

    try {
      await this.transporter.sendMail({
        from: fromAddress,
        to: data.recipientEmail,
        subject,
        html,
      });
      this.logger.log(`Deadline alert sent to ${data.recipientEmail} for task "${data.taskTitle}"`);
      return true;
    } catch (error) {
      this.logger.error(`Failed to send deadline alert to ${data.recipientEmail}:`, error);
      return false;
    }
  }

  async sendTaskAssignmentEmail(data: TaskAssignmentEmailData): Promise<boolean> {
    if (!data.assigneeEmail || !data.assigneeEmail.includes("@")) return false;

    const subject = `📋 Task Assigned: "${data.taskTitle}" (${data.taskPriority})`;
    const fromAddress =
      process.env.EMAIL_FROM?.trim() ||
      `"BTF Workspace" <${process.env.SMTP_USER || "buildthefutureeducationalconsu@gmail.com"}>`;

    const webOrigin = (process.env.WEB_ORIGIN || "http://localhost:5173").split(",")[0]?.trim();
    const taskLink = `${webOrigin}/admin/tasks`;

    const html = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="utf-8" />
  <meta name="viewport" content="width=device-width, initial-scale=1.0" />
  <title>${subject}</title>
</head>
<body style="margin: 0; padding: 24px; font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, Helvetica, Arial, sans-serif; background-color: #f7f5f9; color: #1e1b24;">
  <table role="presentation" width="100%" cellspacing="0" cellpadding="0" style="max-width: 600px; margin: 0 auto; background-color: #ffffff; border-radius: 18px; overflow: hidden; box-shadow: 0 4px 20px rgba(0,0,0,0.06); border: 1px solid #ede8f2;">
    <tr>
      <td style="background: linear-gradient(135deg, #6722a2 0%, #8a42c4 100%); padding: 28px 32px; text-align: left;">
        <span style="display: inline-block; background-color: rgba(255,255,255,0.22); color: #ffffff; font-size: 11px; font-weight: 700; text-transform: uppercase; letter-spacing: 0.14em; padding: 4px 10px; border-radius: 20px; margin-bottom: 10px;">New Task Assignment</span>
        <h1 style="margin: 0; color: #ffffff; font-size: 22px; font-weight: 700; line-height: 1.3;">${data.taskTitle}</h1>
        <p style="margin: 6px 0 0 0; color: #e9d5f7; font-size: 13px;">Assigned by <strong>${data.assignedByName}</strong></p>
      </td>
    </tr>
    <tr>
      <td style="padding: 28px 32px;">
        <p style="margin: 0 0 16px 0; font-size: 15px; color: #1e1b24;">Hello <strong>${data.assigneeName}</strong>,</p>
        <p style="margin: 0 0 20px 0; font-size: 14px; line-height: 1.6; color: #433d4d;">
          You have been assigned to a new task in the BTF Workspace.
        </p>

        <div style="background-color: #faf8fc; border-radius: 12px; padding: 18px; margin-bottom: 24px; border: 1px solid #eee8f4;">
          <table role="presentation" width="100%" cellspacing="0" cellpadding="0">
            <tr>
              <td style="padding: 6px 0; font-size: 13px; color: #736b7c; width: 120px;">Priority:</td>
              <td style="padding: 6px 0; font-size: 13px; font-weight: 700; color: #1e1b24;">${data.taskPriority}</td>
            </tr>
            ${data.dueDate ? `<tr>
              <td style="padding: 6px 0; font-size: 13px; color: #736b7c;">Due Date:</td>
              <td style="padding: 6px 0; font-size: 13px; font-weight: 600; color: #1e1b24;">${new Date(data.dueDate).toLocaleDateString()}</td>
            </tr>` : ""}
            ${data.projectName ? `<tr>
              <td style="padding: 6px 0; font-size: 13px; color: #736b7c;">Project:</td>
              <td style="padding: 6px 0; font-size: 13px; font-weight: 600; color: #1e1b24;">${data.projectName}</td>
            </tr>` : ""}
            ${data.studentCaseName ? `<tr>
              <td style="padding: 6px 0; font-size: 13px; color: #736b7c;">Student Case:</td>
              <td style="padding: 6px 0; font-size: 13px; font-weight: 600; color: #6722a2;">${data.studentCaseName}</td>
            </tr>` : ""}
          </table>
        </div>

        <div style="margin-top: 10px;">
          <a href="${taskLink}" target="_blank" rel="noreferrer" style="display: inline-block; background-color: #6722a2; color: #ffffff; font-size: 14px; font-weight: 700; text-decoration: none; padding: 12px 24px; border-radius: 10px;">View Task in Workspace</a>
        </div>
      </td>
    </tr>
    <tr>
      <td style="background-color: #faf8fc; padding: 16px 32px; border-top: 1px solid #ede8f2; text-align: center; font-size: 12px; color: #8e8796;">
        Build the Future Educational Consult · Workspace Task Management
      </td>
    </tr>
  </table>
</body>
</html>
    `;

    if (!this.transporter) {
      this.logger.log(`[Mail Preview] Task assignment email for "${data.taskTitle}" -> ${data.assigneeEmail}`);
      return false;
    }

    try {
      await this.transporter.sendMail({
        from: fromAddress,
        to: data.assigneeEmail,
        subject,
        html,
      });
      this.logger.log(`Task assignment email sent to ${data.assigneeEmail} for "${data.taskTitle}"`);
      return true;
    } catch (error) {
      this.logger.error(`Failed to send task assignment email to ${data.assigneeEmail}:`, error);
      return false;
    }
  }
}
