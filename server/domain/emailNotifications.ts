// E-mail notifications (work order 3, decision 6): what is said, to whom it may go, and when. Pure: no database, no clock, no network.
//
// Three kinds: a support ticket was escalated, work is waiting for the recipient's approval, and a daily summary for a project manager.
// Every message is Arabic first with the English under it, carries counts and codes rather than amounts or pay, and links to the app instead of quoting it.

import { roleDisplayName } from "@shared/roleNames";

export type EmailKind = "support_escalation" | "approvals_waiting" | "daily_digest";
export const EMAIL_KINDS: readonly EmailKind[] = ["support_escalation", "approvals_waiting", "daily_digest"];

/** The UTC hour from which the once-a-day mails (reminders and digest) are made. 04:00 UTC is 07:00 in Riyadh. */
export const DAILY_MAIL_HOUR_UTC = 4;

export type BuiltEmail = { subject: string; text: string; html: string };

const escapeHtml = (value: string) => value.replace(/&/g, "&amp;").replace(/</g, "&lt;").replace(/>/g, "&gt;").replace(/"/g, "&quot;");
const clip = (value: string, length: number) => (value.length > length ? `${value.slice(0, length - 1)}…` : value);

/** One line each way; the html is the same lines, escaped, with the link as the only markup that is not text. */
function compose(input: { subject: string; ar: string[]; en: string[]; link: string | null }): BuiltEmail {
  const linkAr = input.link ? [`فتح المنصة: ${input.link}`] : [];
  const linkEn = input.link ? [`Open the platform: ${input.link}`] : [];
  const text = [...input.ar, ...linkAr, "", "—", "", ...input.en, ...linkEn].join("\n");
  const block = (lines: string[], dir: "rtl" | "ltr", link: string | null, label: string) =>
    `<div dir="${dir}" style="font-family:Arial,sans-serif;font-size:15px;line-height:1.7">${lines.map(line => `<p style="margin:0 0 6px">${escapeHtml(line)}</p>`).join("")}${link ? `<p style="margin:10px 0 0"><a href="${escapeHtml(link)}">${escapeHtml(label)}</a></p>` : ""}</div>`;
  const html = `${block(input.ar, "rtl", input.link, "فتح المنصة")}<hr style="margin:18px 0;border:0;border-top:1px solid #ddd"/>${block(input.en, "ltr", input.link, "Open the platform")}`;
  return { subject: input.subject, text, html };
}

const reasonText = {
  urgent: { ar: "طلب عاجل", en: "an urgent request" },
  assistant_could_not_answer: { ar: "لم يستطع المساعد الإجابة", en: "the assistant could not answer" },
  customer_replied: { ar: "ردّ العميل على طلب مصعَّد", en: "the customer replied to an escalated request" },
} as const;

export function supportEscalationEmail(input: { ticketSubject: string; reason: keyof typeof reasonText; link: string | null }): BuiltEmail {
  const subject = clip(input.ticketSubject.trim() || "—", 120);
  const reason = reasonText[input.reason];
  return compose({
    subject: `تصعيد دعم | Support escalation: ${subject}`,
    ar: [`صُعِّد طلب دعم يحتاج متابعتك: «${subject}».`, `السبب: ${reason.ar}.`],
    en: [`A support request needs you: "${subject}".`, `Reason: ${reason.en}.`],
    link: input.link,
  });
}

export type ApprovalQueue = { code: string; ar: string; en: string; count: number };

export function approvalsWaitingEmail(input: { queues: readonly ApprovalQueue[]; link: string | null }): BuiltEmail | null {
  const waiting = input.queues.filter(queue => queue.count > 0);
  if (!waiting.length) return null;
  const total = waiting.reduce((sum, queue) => sum + queue.count, 0);
  return compose({
    subject: `بانتظار اعتمادك (${total}) | Waiting for your approval (${total})`,
    ar: [`لديك ${total} بندًا بانتظار اعتمادك:`, ...waiting.map(queue => `• ${queue.ar}: ${queue.count}`)],
    en: [`${total} item(s) are waiting for your approval:`, ...waiting.map(queue => `• ${queue.en}: ${queue.count}`)],
    link: input.link,
  });
}

export type DigestProject = { code: string; name: string; approvalsWaiting: number; overdueActions: number; openCriticalIssues: number; openNcrs: number; progressLoggedYesterday: number };

/** Null when there is nothing to say: a digest of zeros is noise, and a person who gets noise stops reading the mail that matters. */
export function dailyDigestEmail(input: { date: string; projects: readonly DigestProject[]; link: string | null }): BuiltEmail | null {
  const interesting = input.projects.filter(project => project.approvalsWaiting + project.overdueActions + project.openCriticalIssues + project.openNcrs + project.progressLoggedYesterday > 0);
  if (!interesting.length) return null;
  const line = (project: DigestProject, lang: "ar" | "en") => lang === "ar"
    ? `• ${project.code} · ${clip(project.name, 60)}: بانتظار الاعتماد ${project.approvalsWaiting} · إجراءات متأخرة ${project.overdueActions} · مشكلات حرجة مفتوحة ${project.openCriticalIssues} · عدم مطابقة مفتوح ${project.openNcrs} · تقدم سُجّل أمس ${project.progressLoggedYesterday}`
    : `• ${project.code} · ${clip(project.name, 60)}: awaiting approval ${project.approvalsWaiting} · overdue actions ${project.overdueActions} · open critical issues ${project.openCriticalIssues} · open NCRs ${project.openNcrs} · progress logged yesterday ${project.progressLoggedYesterday}`;
  return compose({
    subject: `الملخص اليومي ${input.date} | Daily summary ${input.date}`,
    ar: [`ملخص مشاريعك ليوم ${input.date}:`, ...interesting.map(project => line(project, "ar"))],
    en: [`Your projects on ${input.date}:`, ...interesting.map(project => line(project, "en"))],
    link: input.link,
  });
}

/** A person's choice wins; with no choice recorded every kind is on. */
export function preferenceAllows(disabled: ReadonlySet<EmailKind>, kind: EmailKind) {
  return !disabled.has(kind);
}

/** The date a once-a-day mail belongs to, and whether the day's mailing hour has come. */
export function dailyMailWindow(now: Date) {
  return { day: now.toISOString().slice(0, 10), open: now.getUTCHours() >= DAILY_MAIL_HOUR_UTC };
}

/** Q-12 (c): the invitation. Arabic first: who invites, to which company and (when the invitation is for a project) which project, as which role; until when; the link. */
/** Bidi (the invitation mail, 2026-12-17): Arabic with an embedded Latin name, code, date or address rendered out of order (a project «VIL-7 · Example Villas»
 * came out as «Example Villas · VIL-7», the full stop jumped to the wrong end). Each value written into an Arabic sentence is isolated: in the html a
 * span whose direction is that of its first strong letter (with `unicode-bidi:isolate`), in the plain text the Unicode isolates FSI…PDI. A Latin run
 * inside fixed Arabic wording (OTP) gets the same span. A link stands on its own line in the text, never wrapped in invisible characters (that would
 * break the mail client's link detection), and is an LTR block in the html. */
const FSI = "\u2068";
const PDI = "\u2069";
const firstStrongDir = (value: string): "rtl" | "ltr" => { const match = value.match(/[A-Za-z\u00C0-\u024F]|[\u0590-\u08FF\uFB1D-\uFDFF\uFE70-\uFEFF]/); return !match || /[A-Za-z\u00C0-\u024F]/.test(match[0]) ? "ltr" : "rtl"; }; // no letter at all (a date, a number, a code of digits): left to right
/** A value in a sentence of the html: its own direction, isolated from the words around it. */
const isolateHtml = (value: string) => `<span dir="${firstStrongDir(value)}" style="unicode-bidi:isolate">${escapeHtml(value)}</span>`;
/** A value in a line of the plain text (and the subject): first-strong isolate … pop directional isolate. */
const isolateText = (value: string) => `${FSI}${value}${PDI}`;
/** Fixed Arabic wording with Latin runs in it (OTP): every run of Latin letters becomes an isolated LTR span; the rest is escaped text. */
const LATIN_RUN = /[A-Za-z][A-Za-z0-9._/@:-]*(?:\s+[A-Za-z0-9][A-Za-z0-9._/@:-]*)*/g;
const arabicHtml = (value: string) => { let out = ""; let at = 0; for (const match of Array.from(value.matchAll(LATIN_RUN))) { out += escapeHtml(value.slice(at, match.index)) + `<span dir="ltr" style="unicode-bidi:isolate">${escapeHtml(match[0])}</span>`; at = match.index! + match[0].length; } return out + escapeHtml(value.slice(at)); };

/** Q-12 (c): the invitation mail, Arabic first with the English under it. The role is named in each part's language from the role's code
 * (shared/roleNames.ts, the names the screens show); a company's own role keeps the name the company gave it, and a role with neither shows «—». */
export function membershipInvitationEmail(input: { companyName: string; projectName: string | null; roleCode?: string | null; roleName: string; link: string; expiresOn: string }): BuiltEmail {
  const company = clip(input.companyName.trim() || "—", 120);
  const project = input.projectName ? clip(input.projectName.trim(), 120) : null;
  const roleFor = (language: "ar" | "en") => clip(roleDisplayName({ code: input.roleCode, name: input.roleName }, language) || "—", 80);
  const roleAr = roleFor("ar");
  const roleEn = roleFor("en");
  const t = isolateText;
  const subject = project ? `دعوة للانضمام إلى ${t(company)} — مشروع ${t(project)}` : `دعوة للانضمام إلى ${t(company)}`;
  // The Arabic sentence, once as text (isolates) and once as html (isolated spans): the same words in the same order.
  const arLeadParts = (wrap: (value: string) => string, words: (value: string) => string) =>
    `${words("دُعيت للانضمام إلى شركة «")}${wrap(company)}${words("»")}${project ? `${words(" في مشروع «")}${wrap(project)}${words("»")}` : ""}${words(" بدور «")}${wrap(roleAr)}${words("».")}`;
  const arLead = arLeadParts(t, value => value);
  const arLeadHtml = arLeadParts(isolateHtml, escapeHtml);
  const enLead = `You are invited to join «${t(company)}»${project ? ` on the project «${t(project)}»` : ""} as «${t(roleEn)}».`;
  const arSteps = ["اضغط «قبول الدعوة».", "سجّل الدخول بهذا البريد نفسه: يصلك رمز دخول (OTP) إلى بريدك، أو ادخل بكلمة مرورك إن كانت لديك.", "ستعود إلى الصفحة نفسها، فاضغط «قبول الدعوة» لتبدأ العمل."];
  const enSteps = ["Press «Accept the invitation».", "Sign in with this same e-mail address: a sign-in code (OTP) is sent to your inbox, or use your password if you have one.", "You come back to the same page: press «Accept the invitation» and you are in."];
  const arNote = "هذا الرابط خاص بك، فلا تشاركه. وإن لم تكن تتوقع هذه الدعوة فتجاهل الرسالة.";
  const enNote = "This link is personal to you: do not share it. If you were not expecting this invitation, ignore the message.";
  const text = [
    arLead, `الدعوة صالحة حتى ${t(input.expiresOn)}.`, "", "الخطوات:", ...arSteps.map((step, index) => `${index + 1}. ${step.replace(LATIN_RUN, run => t(run))}`), "", "قبول الدعوة:", input.link, "", arNote,
    "", "—", "",
    enLead, `The invitation is valid until ${input.expiresOn}.`, "", "Steps:", ...enSteps.map((step, index) => `${index + 1}. ${step}`), "", "Accept the invitation:", input.link, "", enNote,
  ].join("\n");
  const e = escapeHtml;
  const font = "font-family:Tahoma,Arial,'Segoe UI',sans-serif";
  // A details row: the label in the part's language, the value isolated in its own direction and aligned to the part's side.
  const row = (label: string, value: string, side: "right" | "left") => `<tr><td style="padding:8px 0;color:#64748b;font-size:13px;width:34%;vertical-align:top">${e(label)}</td><td style="padding:8px 0;color:#0f172a;font-size:14px;font-weight:600;vertical-align:top;text-align:${side}">${isolateHtml(value)}</td></tr>`;
  const details = (labels: { company: string; project: string; role: string; until: string }, role: string, side: "right" | "left") =>
    `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="margin:18px 0;background:#f8fafc;border:1px solid #e2e8f0;border-radius:10px"><tr><td style="padding:10px 18px"><table role="presentation" width="100%" cellpadding="0" cellspacing="0">${row(labels.company, company, side)}${project ? row(labels.project, project, side) : ""}${row(labels.role, role, side)}${row(labels.until, input.expiresOn, side)}</table></td></tr></table>`;
  const button = (label: string) => `<table role="presentation" cellpadding="0" cellspacing="0" style="margin:22px auto"><tr><td align="center" bgcolor="#123a63" style="border-radius:10px"><a href="${e(input.link)}" style="display:inline-block;padding:14px 38px;${font};font-size:16px;font-weight:700;color:#ffffff;text-decoration:none;border-radius:10px">${e(label)}</a></td></tr></table>`;
  const steps = (items: string[], render: (item: string) => string) => `<table role="presentation" width="100%" cellpadding="0" cellspacing="0">${items.map((item, index) => `<tr><td valign="top" style="padding:5px 0;width:30px"><span style="display:inline-block;width:22px;height:22px;line-height:22px;text-align:center;border-radius:11px;background:#e0e7ff;color:#0d2b4b;font-size:12px;font-weight:700">${index + 1}</span></td><td style="padding:5px 0;color:#334155;font-size:14px;line-height:1.7">${render(item)}</td></tr>`).join("")}</table>`;
  // The link under the fallback words is a left-to-right block of its own in both parts, so an RTL paragraph never reorders its slashes and query.
  const fallback = (label: string) => `<p style="margin:16px 0 0;color:#64748b;font-size:12px;line-height:1.7">${e(label)}</p><p dir="ltr" style="margin:2px 0 0;text-align:left;font-size:12px;line-height:1.7"><a href="${e(input.link)}" dir="ltr" style="color:#123a63;word-break:break-all">${e(input.link)}</a></p>`;
  const ltrWords = (value: string) => `<span dir="ltr" lang="en" style="unicode-bidi:isolate">${e(value)}</span>`;
  const html = `<!DOCTYPE html><html lang="ar" dir="rtl"><head><meta charset="utf-8"/><meta name="viewport" content="width=device-width,initial-scale=1"/><title>${e(subject)}</title></head>`
    + `<body dir="rtl" style="margin:0;padding:0;background:#f1f5f9;${font}">`
    + `<div style="display:none;max-height:0;overflow:hidden;opacity:0;color:transparent">${e(arLead)}</div>`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="background:#f1f5f9"><tr><td align="center" style="padding:24px 12px">`
    + `<table role="presentation" width="100%" cellpadding="0" cellspacing="0" style="max-width:560px;background:#ffffff;border:1px solid #e2e8f0;border-radius:14px;overflow:hidden">`
    + `<tr><td bgcolor="#0d2b4b" align="center" style="padding:22px 24px"><span dir="ltr" style="${font};font-size:24px;font-weight:700;color:#ffffff;letter-spacing:.5px">Dashio</span><br/><span style="${font};font-size:12px;color:#bcd3ee"><span lang="ar">منصة إدارة المشاريع والأداء</span> | ${ltrWords("Project & portfolio performance")}</span></td></tr>`
    + `<tr><td dir="rtl" lang="ar" data-mail-part="ar" style="padding:28px 28px 8px;text-align:right;${font}"><h1 style="margin:0 0 10px;font-size:20px;color:#0f172a">دعوة للانضمام</h1><p style="margin:0;color:#334155;font-size:15px;line-height:1.8">${arLeadHtml}</p>${details({ company: "الشركة", project: "المشروع", role: "الدور", until: "صالحة حتى" }, roleAr, "right")}${button("قبول الدعوة")}<p style="margin:0 0 8px;color:#0f172a;font-size:14px;font-weight:700">كيف تبدأ؟</p>${steps(arSteps, arabicHtml)}${fallback("إن لم يعمل الزر، انسخ هذا الرابط في المتصفح:")}<p style="margin:14px 0 0;color:#b45309;font-size:12px;line-height:1.7">${e(arNote)}</p></td></tr>`
    + `<tr><td style="padding:20px 28px 0"><hr style="margin:0;border:0;border-top:1px solid #e2e8f0"/></td></tr>`
    + `<tr><td dir="ltr" lang="en" data-mail-part="en" style="padding:20px 28px 26px;text-align:left;${font}"><h2 style="margin:0 0 8px;font-size:16px;color:#0f172a">Invitation to join</h2><p style="margin:0;color:#334155;font-size:14px;line-height:1.7">${e("You are invited to join «")}${isolateHtml(company)}${e("»")}${project ? `${e(" on the project «")}${isolateHtml(project)}${e("»")}` : ""}${e(" as «")}${isolateHtml(roleEn)}${e("».")}</p>${details({ company: "Company", project: "Project", role: "Role", until: "Valid until" }, roleEn, "left")}${button("Accept the invitation")}${steps(enSteps, e)}${fallback("If the button does not work, copy this link into your browser:")}<p style="margin:14px 0 0;color:#b45309;font-size:12px;line-height:1.7">${e(enNote)}</p></td></tr>`
    + `<tr><td bgcolor="#f8fafc" align="center" style="padding:14px 24px;border-top:1px solid #e2e8f0;${font};font-size:11px;color:#94a3b8">${ltrWords("Dashio")} · <span lang="ar">رسالة آلية، لا حاجة للرد</span> | ${ltrWords("Automated message, no reply needed")}</td></tr>`
    + `</table></td></tr></table></body></html>`;
  return { subject, text, html };
}

/** Q-14 (b): one villa line in the 7:00 stalled-units digest. */
export type StalledDigestVilla = { villa: string; blockCode: string; workingDays: number; lastActivity: string | null };

/** Q-14 (b): the morning summary of one project's stalled villas: those that crossed the threshold today first, then those still stalled. Nothing stalled means no mail. */
export function stalledUnitsEmail(input: { date: string; projectCode: string; projectName: string; threshold: number; newToday: readonly StalledDigestVilla[]; continuing: readonly StalledDigestVilla[]; link: string | null }): BuiltEmail | null {
  if (!input.newToday.length && !input.continuing.length) return null;
  const project = `${input.projectCode} · ${clip(input.projectName, 60)}`;
  const LIMIT = 30; // a long list is cut: the screen behind the link has every villa
  const lines = (villas: readonly StalledDigestVilla[], lang: "ar" | "en") => [
    ...villas.slice(0, LIMIT).map(v => lang === "ar"
      ? `• فيلا ${v.villa}${v.blockCode ? ` (بلوك ${v.blockCode})` : ""}: ${v.workingDays} يوم عمل بلا حركة${v.lastActivity ? ` · آخر بند: ${clip(v.lastActivity, 60)}` : ""}`
      : `• Villa ${v.villa}${v.blockCode ? ` (block ${v.blockCode})` : ""}: ${v.workingDays} working days without movement${v.lastActivity ? ` · last item: ${clip(v.lastActivity, 60)}` : ""}`),
    ...(villas.length > LIMIT ? [lang === "ar" ? `• و${villas.length - LIMIT} أخرى في الشاشة.` : `• and ${villas.length - LIMIT} more on the screen.`] : []),
  ];
  const total = input.newToday.length + input.continuing.length;
  return compose({
    subject: `الوحدات المتوقفة ${input.date} — ${project}: ${total} | Stalled units ${input.date}: ${total}`,
    ar: [
      `مشروع ${project} — فلل بلا حركة أكثر من ${input.threshold} أيام عمل (${input.date}):`,
      `متوقفة جديدة اليوم: ${input.newToday.length}`, ...lines(input.newToday, "ar"),
      `ما زالت متوقفة: ${input.continuing.length}`, ...lines(input.continuing, "ar"),
    ],
    en: [
      `Project ${project}: villas with no movement for more than ${input.threshold} working days (${input.date}):`,
      `Newly stalled today: ${input.newToday.length}`, ...lines(input.newToday, "en"),
      `Still stalled: ${input.continuing.length}`, ...lines(input.continuing, "en"),
    ],
    link: input.link,
  });
}

/** Q-26 (P-119): one project's overdue items in the daily deadlines mail (server/deadlineAlerts.ts builds them). */
export type DeadlineDigestProject = {
  code: string; name: string;
  activities: ReadonlyArray<{ code: string; name: string; daysLate: number }>;
  actions: ReadonlyArray<{ title: string; daysLate: number }>;
  rfis: ReadonlyArray<{ number: string; title: string; daysLate: number }>;
  submittals: ReadonlyArray<{ number: string; title: string; daysLate: number }>;
};

/** Q-26 (P-119): the one daily mail of what is overdue for this person, project by project. Nothing overdue means no mail. */
export function deadlinesEmail(input: { date: string; projects: readonly DeadlineDigestProject[]; link: string | null }): BuiltEmail | null {
  const count = (p: DeadlineDigestProject) => p.activities.length + p.actions.length + p.rfis.length + p.submittals.length;
  const total = input.projects.reduce((sum, p) => sum + count(p), 0);
  if (!total) return null;
  const LIMIT = 15; // per list: the screen behind the link has every item
  const list = <T,>(items: readonly T[], line: (item: T) => string, lang: "ar" | "en") => [
    ...items.slice(0, LIMIT).map(item => `  • ${line(item)}`),
    ...(items.length > LIMIT ? [lang === "ar" ? `  • و${items.length - LIMIT} أخرى في الشاشة.` : `  • and ${items.length - LIMIT} more on the screen.`] : []),
  ];
  const lines = (lang: "ar" | "en") => input.projects.filter(p => count(p) > 0).flatMap(p => {
    const head = p.code ? `${p.code} · ${clip(p.name, 60)}` : (lang === "ar" ? "مهام الشركة" : "Company actions");
    const late = (days: number) => (lang === "ar" ? `متأخر ${days} يوم` : `${days} day(s) late`);
    return [
      lang === "ar" ? `مشروع ${head}:` : `Project ${head}:`,
      ...(p.activities.length ? [lang === "ar" ? `أنشطة حرجة متأخرة: ${p.activities.length}` : `Late critical activities: ${p.activities.length}`, ...list(p.activities, a => `${a.code} ${clip(a.name, 60)} — ${late(a.daysLate)}`, lang)] : []),
      ...(p.actions.length ? [lang === "ar" ? `مهام متأخرة: ${p.actions.length}` : `Overdue actions: ${p.actions.length}`, ...list(p.actions, a => `${clip(a.title, 80)} — ${late(a.daysLate)}`, lang)] : []),
      ...(p.rfis.length ? [lang === "ar" ? `طلبات معلومات RFI متأخرة: ${p.rfis.length}` : `Overdue RFIs: ${p.rfis.length}`, ...list(p.rfis, r => `${r.number} ${clip(r.title, 60)} — ${late(r.daysLate)}`, lang)] : []),
      ...(p.submittals.length ? [lang === "ar" ? `تقديمات للاستشاري بلا رد: ${p.submittals.length}` : `Submittals awaiting the consultant: ${p.submittals.length}`, ...list(p.submittals, s => `${s.number} ${clip(s.title, 60)} — ${late(s.daysLate)}`, lang)] : []),
    ];
  });
  return compose({
    subject: `المواعيد المتأخرة ${input.date}: ${total} | Overdue ${input.date}: ${total}`,
    ar: [`ما تأخّر عن موعده في مشاريعك (${input.date}):`, ...lines("ar")],
    en: [`What is past its due date in your projects (${input.date}):`, ...lines("en")],
    link: input.link,
  });
}
