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
}
