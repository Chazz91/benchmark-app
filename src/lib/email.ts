import { Resend } from 'resend';

// Constructed lazily so a missing RESEND_API_KEY only fails an actual send,
// not `next build`'s page-data collection (which imports this module).
let resend: Resend | undefined;
function getResendClient(): Resend {
  if (!resend) {
    resend = new Resend(process.env.RESEND_API_KEY);
  }
  return resend;
}

const FROM = process.env.EMAIL_FROM || 'Benchmark Engineering Inc. <onboarding@resend.dev>';
const APP_URL = process.env.NEXTAUTH_URL || 'http://localhost:3000';
// Comma-separated list of addresses to BCC on every profile invite email, so whoever sends
// invites gets a copy landing in their own inbox. Unset by default - no BCC until configured.
const INVITE_BCC = process.env.EMAIL_BCC
  ? process.env.EMAIL_BCC.split(',').map((e) => e.trim()).filter(Boolean)
  : undefined;

async function send(params: Parameters<InstanceType<typeof Resend>['emails']['send']>[0]) {
  console.log('send() called, about to call Resend API, to:', params.to);
  const { error } = await getResendClient().emails.send(params);
  console.log('Resend API call finished, error:', error);
  if (error) {
    throw new Error(`Resend rejected this email: ${error.message}`);
  }
}
  

export async function sendInviteEmail(to: string, firstName: string, token: string) {
  const link = `${APP_URL}/signup/${token}`;
  await send({
    from: FROM,
    to,
    subject: 'You’re approved — set up your Benchmark Engineering profile',
    html: `
      <p>Hi ${firstName},</p>
      <p>Good news — your application has been accepted. Click the link below to set a password and access your profile:</p>
      <p><a href="${link}">${link}</a></p>
      <p>This link expires in 7 days.</p>
    `,
  });
}

// For an existing consultant record who hasn't set up their own login yet - different wording
// than sendInviteEmail above, which is for a job applicant whose application was just accepted.
export async function sendConsultantProfileInviteEmail(to: string, firstName: string, token: string) {
  const link = `${APP_URL}/signup/${token}`;
  await send({
    from: FROM,
    to,
    bcc: INVITE_BCC,
    subject: 'Set up your Benchmark Portal profile',
    html: `
      <p>Hi ${firstName},</p>
      <p>You're already on file with Benchmark Engineering, and we've set up a profile for you in
      the Benchmark Portal — a simple online portal where you can manage your own information
      any time it's convenient for you.</p>
      <p>Once you're set up, you can:</p>
      <ul>
        <li>Mark yourself Available or Working, and note which rig you're on</li>
        <li>Upload or update your resume any time — the same one we send out to clients</li>
        <li>Keep your tickets and certifications current, including snapping a photo of a new
        one to add it in seconds</li>
        <li>See at a glance when a certification is coming up for renewal, before it lapses</li>
      </ul>
      <p>It takes about a minute to set a password and take a look:</p>
      <p><a href="${link}">${link}</a></p>
      <p>This link expires in 7 days — just let us know if you need a new one.</p>
      <p>This is a new tool we're still rolling out, so please bear with us as we get it fully
      launched and ironed out. If you run into any questions or issues, reach out to Chase
      directly at (403) 373-0344 or chase@benchmarkeng.ca.</p>
    `,
  });
}

export async function sendTicketExpiryEmail(
  to: string,
  firstName: string,
  ticketLabel: string,
  expiryDate: Date,
  windowDays: 60 | 30 = 60
) {
  const formatted = expiryDate.toLocaleDateString('en-CA');
  const urgency = windowDays === 30 ? 'soon — within 30 days' : 'within 60 days';
  const subjectPrefix = windowDays === 30 ? 'Action needed soon' : 'Reminder';

  await send({
    from: FROM,
    to,
    subject: `${subjectPrefix}: your ${ticketLabel} ticket expires ${formatted}`,
    html: `
      <p>Hi ${firstName},</p>
      <p>Your <strong>${ticketLabel}</strong> ticket is set to expire on <strong>${formatted}</strong> —
      that's ${urgency}. Please renew it and update your profile as soon as you can to avoid
      a gap in your eligibility for placements.</p>
      <p><a href="${APP_URL}/my-tickets">Update your tickets</a></p>
    `,
  });
}

export async function sendApplicationRejectedEmail(to: string, firstName: string, reason?: string) {
  await send({
    from: FROM,
    to,
    subject: 'Update on your Benchmark Engineering application',
    html: `
      <p>Hi ${firstName},</p>
      <p>Thank you for your interest in Benchmark Engineering. After review, we're not able to move
      forward with your application at this time.${reason ? ` Note: ${reason}` : ''}</p>
      <p>You're welcome to apply again in the future.</p>
    `,
  });
}

export async function sendCompleteProfileEmail(to: string, firstName: string, missingItems: string[]) {
  const itemsList = missingItems.map((item) => `<li>${item}</li>`).join('');

  await send({
    from: FROM,
    to,
    subject: 'Please complete your Benchmark Engineering profile',
    html: `
      <p>Hi ${firstName},</p>
      <p>Could you take a couple minutes to update your profile? A few things are still
      missing, including some of the core tickets required to work drilling/completions
      for most companies:</p>
      <ul>${itemsList}</ul>
      <p>
        Contact info and your resume can be updated on
        <a href="${APP_URL}/my-profile">My Profile</a>. Certifications and your driver's license
        can be added on <a href="${APP_URL}/my-tickets">My Tickets</a>.
      </p>
      <p>Keeping this current means you're always ready to show valid tickets on site if
      anyone asks. Thanks for staying on top of it!</p>
    `,
  });
}

export async function sendTicketUploadedAlertEmail(
  adminEmails: string[],
  consultantName: string,
  consultantId: string,
  ticketTypeLabel: string,
  expiryDate: Date | null
) {
  if (adminEmails.length === 0) return;

  const expiryText = expiryDate
    ? `expiring ${expiryDate.toLocaleDateString('en-CA')}`
    : 'no expiry (N/A)';

  await send({
    from: FROM,
    to: adminEmails,
    subject: `${consultantName} added/updated a ticket: ${ticketTypeLabel}`,
    html: `
      <p><strong>${consultantName}</strong> just added or updated a ticket on their profile:</p>
      <p><strong>${ticketTypeLabel}</strong> — ${expiryText}</p>
      <p><a href="${APP_URL}/consultants/${consultantId}">View their profile</a></p>
    `,
  });
}

export async function sendResumeUploadedAlertEmail(
  adminEmails: string[],
  consultantName: string,
  consultantId: string,
  fileName: string
) {
  if (adminEmails.length === 0) return;

  await send({
    from: FROM,
    to: adminEmails,
    subject: `${consultantName} uploaded a new resume`,
    html: `
      <p><strong>${consultantName}</strong> just uploaded a new resume: <strong>${fileName}</strong>.</p>
      <p><a href="${APP_URL}/consultants/${consultantId}">View their profile</a></p>
    `,
  });
}

export async function sendProfileUpdatedAlertEmail(
  adminEmails: string[],
  consultantName: string,
  consultantId: string,
  changedFields: string[]
) {
  if (adminEmails.length === 0 || changedFields.length === 0) return;

  await send({
    from: FROM,
    to: adminEmails,
    subject: `${consultantName} updated their profile`,
    html: `
      <p><strong>${consultantName}</strong> just updated their profile — changed:</p>
      <ul>${changedFields.map((f) => `<li>${f}</li>`).join('')}</ul>
      <p><a href="${APP_URL}/consultants/${consultantId}">View their profile</a></p>
    `,
  });
}

// One summary email for a batch of tickets added via a multi-file upload, rather than
// spamming admins with one email per file.
export async function sendBulkTicketUploadAlertEmail(
  adminEmails: string[],
  consultantName: string,
  consultantId: string,
  ticketLabels: string[]
) {
  if (adminEmails.length === 0 || ticketLabels.length === 0) return;

  const itemsList = ticketLabels.map((label) => `<li>${label}</li>`).join('');

  await send({
    from: FROM,
    to: adminEmails,
    subject: `${consultantName} uploaded ${ticketLabels.length} ticket(s)`,
    html: `
      <p><strong>${consultantName}</strong> just uploaded multiple files, adding or updating
      these tickets:</p>
      <ul>${itemsList}</ul>
      <p><a href="${APP_URL}/consultants/${consultantId}">View their profile</a></p>
    `,
  });
}

const SCORE_LABELS = ['', 'Poor', 'Below Average', 'Average', 'Good', 'Excellent'];

function scoreRow(category: string, score: number, comments?: string | null) {
  return `
    <p style="margin-bottom:4px;"><strong>${category}:</strong> ${score}/5 (${SCORE_LABELS[score] || score})</p>
    ${comments ? `<p style="margin:0 0 12px 16px; color:#475569;">"${comments}"</p>` : ''}
  `;
}

// Sent to admins as soon as a client submits a public evaluation link, so the full results
// land in an inbox immediately instead of only being visible by logging in and checking.
export async function sendEvaluationSubmittedAlertEmail(
  adminEmails: string[],
  consultantName: string,
  consultantId: string,
  evaluationId: string,
  evaluation: {
    evaluatorName: string | null;
    evaluatorCompany?: string | null;
    safetyScore: number;
    safetyComments?: string | null;
    knowledgeScore: number;
    knowledgeComments?: string | null;
    reportingScore: number;
    reportingComments?: string | null;
    professionalismScore: number;
    professionalismComments?: string | null;
    overallScore: number;
    overallComments?: string | null;
    wouldRecommend?: boolean | null;
  }
) {
  if (adminEmails.length === 0) return;

  await send({
    from: FROM,
    to: adminEmails,
    subject: `New evaluation submitted for ${consultantName}`,
    html: `
      <p><strong>${evaluation.evaluatorName || 'Someone'}</strong>${
        evaluation.evaluatorCompany ? ` (${evaluation.evaluatorCompany})` : ''
      } just submitted an evaluation for <strong>${consultantName}</strong>:</p>
      ${scoreRow('Safety', evaluation.safetyScore, evaluation.safetyComments)}
      ${scoreRow('Knowledge', evaluation.knowledgeScore, evaluation.knowledgeComments)}
      ${scoreRow('Reporting', evaluation.reportingScore, evaluation.reportingComments)}
      ${scoreRow('Professionalism', evaluation.professionalismScore, evaluation.professionalismComments)}
      ${scoreRow('Overall', evaluation.overallScore, evaluation.overallComments)}
      ${
        typeof evaluation.wouldRecommend === 'boolean'
          ? `<p><strong>Would recommend:</strong> ${evaluation.wouldRecommend ? 'Yes' : 'No'}</p>`
          : ''
      }
      <p><a href="${APP_URL}/admin/evaluations/${evaluationId}">View the full evaluation</a> ·
      <a href="${APP_URL}/consultants/${consultantId}">View ${consultantName}'s profile</a></p>
    `,
  });
}

export async function sendTwoFactorCodeEmail(to: string, firstName: string, code: string) {
  await send({
    from: FROM,
    to,
    subject: `Your Benchmark Engineering sign-in code: ${code}`,
    html: `
      <p>Hi ${firstName},</p>
      <p>Your sign-in verification code is:</p>
      <p style="font-size: 32px; font-weight: bold; letter-spacing: 4px;">${code}</p>
      <p>This code expires in 10 minutes. If you didn't try to sign in, you can safely ignore
      this email.</p>
    `,
  });
}

export async function sendPasswordResetEmail(to: string, firstName: string, token: string) {
  await send({
    from: FROM,
    to,
    subject: 'Reset your Benchmark Engineering password',
    html: `
      <p>Hi ${firstName},</p>
      <p>We received a request to reset your password. Click below to set a new one:</p>
      <p><a href="${APP_URL}/reset-password/${token}">Reset your password</a></p>
      <p>This link expires in 1 hour. If you didn't request this, you can safely ignore this
      email — your password won't be changed.</p>
    `,
  });
}

// Sends a personalized message to each consultant individually - one email per person, with
// their actual first name substituted in wherever {name} appears in the subject or message.
// Since each email only ever lists that one person, this keeps the exact same privacy
// guarantee as BCC (nobody sees who else got it) while actually allowing personalization,
// which true BCC can never support - everyone in a BCC group gets an identical copy.
export async function sendPersonalizedConsultantEmails(
  recipients: { email: string; firstName: string }[],
  subjectTemplate: string,
  bodyTemplate: string,
  senderName: string,
  senderEmail: string,
  ccEmails?: string[]
) {
  const results: { email: string; success: boolean; error?: string }[] = [];

  for (const recipient of recipients) {
    const personalize = (text: string) => text.replace(/\{\s*name\s*\}/gi, recipient.firstName);

    const subject = personalize(subjectTemplate);
    const bodyHtml = personalize(bodyTemplate)
      .split('\n\n')
      .map((para) => `<p>${para.replace(/\n/g, '<br>')}</p>`)
      .join('');

    const html = `
      ${bodyHtml}
      <p style="color: #94a3b8; font-size: 12px; margin-top: 24px;">
        — ${senderName}, Benchmark Engineering Inc.
      </p>
    `;

    try {
      // Sent from the actual staff member's own @benchmarkeng.ca address (not the generic
      // FROM) so a reply goes straight to them and looks like a real person reached out.
      await send({
        from: `${senderName} <${senderEmail}>`,
        to: recipient.email,
        cc: ccEmails && ccEmails.length > 0 ? ccEmails : undefined,
        subject,
        html,
      });
      results.push({ email: recipient.email, success: true });
    } catch (err) {
      // One bad address shouldn't block everyone else in the group from getting theirs.
      results.push({ email: recipient.email, success: false, error: (err as Error).message });
    }

    // Small pause between sends to stay comfortably under Resend's rate limits when
    // messaging a larger group - has no noticeable effect on how fast this feels to use.
    await new Promise((resolve) => setTimeout(resolve, 250));
  }

  return results;
}

// Emails a consultant their generated Consulting Services Agreement as a .docx attachment,
// with instructions to sign and upload the signed copy back on their profile.
export async function sendCsaForSignatureEmail(
  to: string,
  firstName: string,
  documentBuffer: Buffer,
  fileName: string
) {
  await send({
    from: FROM,
    to,
    subject: 'Your Consulting Services Agreement - please sign and return',
    html: `
      <p>Hi ${firstName},</p>
      <p>Attached is your Consulting Services Agreement with Benchmark Engineering. Please
      review it, sign where indicated, and upload the signed copy back on your
      <a href="${APP_URL}/my-profile">My Profile</a> page under Business Info.</p>
      <p>If you run into any questions, reach out to Chase directly at (403) 373-0344 or
      chase@benchmarkeng.ca.</p>
    `,
    attachments: [{ filename: fileName, content: documentBuffer }],
  });
}
