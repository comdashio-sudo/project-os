import { CheckedForm } from "@/components/CheckedForm";
import { LanguageToggle } from "@/components/LanguageToggle";
import { Badge, Button, Card, DirectionProvider, Field, PageIntro, Select, TextArea, TextInput, formatRiyadhDateTime, formatWeekday, type BadgeTone } from "@/components/ds";
import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import { getLocalizedProjectError } from "@/lib/projectErrors";
import { trpc } from "@/lib/trpc";
import React, { useEffect, useRef, useState } from "react";
import { Link } from "wouter";
import "./Products.store.css";

// Owner, 2027-01-02: the customer of the marketing worker joins their accounts once on the platform's own page, sees each finished post, and approves it; it is
// published at its hour and this page shows the link, or the reason. The server decides everything (server/storePublishing.ts).
// The first post of all is DASHIO's own, on its own two accounts: the owner sees it here, and only his press publishes it.
const FIRST_POST = { image: "/publishing/first-post.jpg", tall: "/publishing/first-post-tall.jpg", caption: "قبل أن تنشر منشور متجرك، راجع فيه ثلاثة أشياء:\n\n1. السعر واضح في الصورة، فلا يسألك عنه كل زبون.\n2. مكانك وساعات عملك، ليعرف أين يجدك ومتى.\n3. خطوة واحدة فقط: يزورك، أو يراسلك، أو يطلب من الرابط.\n\nاحفظها لمنشورك القادم.\n\n#مغناطيس #موظف_تسويق #تسويق_الكتروني #اصحاب_المشاريع #الرياض #2027" };
async function pictureText(path: string): Promise<string> {
  const response = await fetch(path);
  if (!response.ok) throw new Error("picture");
  const bytes = new Uint8Array(await response.arrayBuffer());
  let text = "";
  for (let at = 0; at < bytes.length; at += 8192) text += String.fromCharCode(...Array.from(bytes.subarray(at, at + 8192)));
  return btoa(text);
}
type Platform = "instagram" | "tiktok";
const PLATFORMS: Platform[] = ["instagram", "tiktok"];
const TONES: Record<string, BadgeTone> = { waiting: "info", sending: "info", scheduled: "info", published: "success", failed: "warning", cancelled: "neutral" };
/** Riyadh's clock in a date-and-time field, whatever the phone's own zone. */
const toField = (iso: string) => new Date(Date.parse(iso) + 3 * 3_600_000).toISOString().slice(0, 16);
const fromField = (value: string) => `${value}:00+03:00`;

export default function MyPosts() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "منشوراتك", summary: "توافق على المنشور، وننشره لك في موعده.", first: "اعرض منشور التجربة", firstAfter: "اربط حساباً، ثم يظهر منشور التجربة هنا.", off: "النشر من هنا لم يُفتح بعد.", notYours: "هذه الصفحة لمشتركي مغناطيس في شهرهم المدفوع.", accounts: "حساباتك", instagram: "إنستغرام", tiktok: "تيك توك", join: "اربط الحساب", again: "اربطه من جديد", unlink: "افصل الحساب", linked: "مربوط", notLinked: "غير مربوط", how: "تفتح صفحة المنصة نفسها وتوافق هناك على النشر فقط. لا نطلب كلمة سرك ولا نراها. إنستغرام يحتاج حساباً تجارياً أو حساب صانع محتوى.", notJoined: "لم يكتمل الربط، ولم يتغير شيء في حسابك. اضغط «اربط الحساب» لتعيد المحاولة.", taken: "هذا الحساب مربوط عند عميل آخر. راسلنا إن كان حسابك.", waitingJoin: "ننتظر موافقتك في صفحة المنصة.",
      empty: "لا منشور ينتظرك الآن. يظهر هنا كل منشور نجهّزه لك.", at: "الموعد", ok: "وافق وانشره في موعده", edit: "عدّل", stop: "لا تنشره", save: "احفظ التعديل", cancel: "رجوع", text: "نص المنشور", time: "الموعد بتوقيت الرياض", audience: "من يراه على تيك توك؟", choose: "اختر", terms: "بموافقتك تؤكد أن الصورة والنص لمتجرك، وأنك تقبل نشرهما على حساباتك.", open: "افتح المنشور", edited: "حفظنا التعديل. وافق عليه لننشره.", confirmUnlink: "افصله وأوقف منشوراته المنتظرة",
      states: { waiting: "نرسله الآن", sending: "نرسله الآن", scheduled: "مجدول", published: "نُشر", failed: "لم يُنشر", cancelled: "متوقف" }, needs: "ينتظر موافقتك",
      reasons: { reconnect: "انتهى إذن النشر على حسابك. اربطه من جديد، ثم عدّل الموعد ووافق.", duplicate: "النص نفسه نُشر على حسابك اليوم. غيّر جملة ثم وافق.", picture: "المنصة لم تقبل الصورة. نجهّز لك بديلة.", limit: "وصل حسابك إلى حد المنصة اليوم. اختر موعداً غداً.", refused: "المنصة رفضت المنشور. نراجعه ونضع لك نسخة معدّلة.", unsure: "لم تؤكد المنصة نشره. افتح حسابك وتأكد قبل أن توافق مرة ثانية.", unlinked: "الحساب غير مربوط. اربطه ثم وافق من جديد.", ours: "تعطل النشر من عندنا، وليس من حسابك. نصلحه ونخبرك." },
      audiences: { PUBLIC_TO_EVERYONE: "الجميع", MUTUAL_FOLLOW_FRIENDS: "الأصدقاء", FOLLOWER_OF_CREATOR: "المتابعون", SELF_ONLY: "أنا فقط" } },
    en: { title: "Your posts", summary: "You approve a post, and we publish it for you at its time.", first: "Show the trial post", firstAfter: "Link an account, then the trial post appears here.", off: "Publishing from here is not open yet.", notYours: "This page is for Magnet subscribers during their paid month.", accounts: "Your accounts", instagram: "Instagram", tiktok: "TikTok", join: "Link the account", again: "Link it again", unlink: "Unlink", linked: "Linked", notLinked: "Not linked", how: "The platform's own page opens and you agree there to publishing only. We never ask for or see your password. Instagram needs a business or creator account.", notJoined: "The linking was not completed and nothing changed on your account. Press Link the account to try again.", taken: "This account is linked by another customer. Write to us if it is yours.", waitingJoin: "Waiting for you to agree on the platform's page.",
      empty: "No post is waiting for you. Every post we prepare for you appears here.", at: "Time", ok: "Approve and publish at its time", edit: "Edit", stop: "Don't publish", save: "Save the change", cancel: "Back", text: "Post text", time: "Time in Riyadh", audience: "Who can see it on TikTok?", choose: "Choose", terms: "By approving you confirm the picture and text are your shop's and agree to publish them on your accounts.", open: "Open the post", edited: "Saved. Approve it so we can publish it.", confirmUnlink: "Unlink and stop its waiting posts",
      states: { waiting: "Being sent", sending: "Being sent", scheduled: "Scheduled", published: "Published", failed: "Not published", cancelled: "Stopped" }, needs: "Waiting for your approval",
      reasons: { reconnect: "The publishing permission on your account ended. Link it again, change the time and approve.", duplicate: "The same text was published on your account today. Change a sentence, then approve.", picture: "The platform did not accept the picture. We are preparing another.", limit: "Your account reached the platform's limit today. Choose a time tomorrow.", refused: "The platform refused the post. We will check it and prepare a changed one.", unsure: "The platform did not confirm it. Check your account before you approve it again.", unlinked: "The account is not linked. Link it, then approve again.", ours: "Publishing failed on our side, not your account. We are fixing it and will tell you." },
      audiences: { PUBLIC_TO_EVERYONE: "Everyone", MUTUAL_FOLLOW_FRIENDS: "Friends", FOLLOWER_OF_CREATOR: "Followers", SELF_ONLY: "Only me" } },
    ur: { title: "آپ کی پوسٹس", summary: "آپ پوسٹ منظور کرتے ہیں، اور ہم اسے وقت پر شائع کرتے ہیں۔", first: "آزمائشی پوسٹ دکھائیں", firstAfter: "ایک اکاؤنٹ منسلک کریں، پھر آزمائشی پوسٹ یہاں آئے گی۔", off: "یہاں سے پوسٹ کرنا ابھی شروع نہیں ہوا۔", notYours: "یہ صفحہ مقناطیس کے سبسکرائبرز کے لیے ان کے ادا شدہ مہینے میں ہے۔", accounts: "آپ کے اکاؤنٹس", instagram: "انسٹاگرام", tiktok: "ٹک ٹاک", join: "اکاؤنٹ منسلک کریں", again: "دوبارہ منسلک کریں", unlink: "الگ کریں", linked: "منسلک", notLinked: "منسلک نہیں", how: "پلیٹ فارم کا اپنا صفحہ کھلتا ہے اور آپ وہاں صرف پوسٹ کرنے کی اجازت دیتے ہیں۔ ہم آپ کا پاس ورڈ نہ مانگتے ہیں نہ دیکھتے ہیں۔ انسٹاگرام کے لیے بزنس یا کریئیٹر اکاؤنٹ چاہیے۔", notJoined: "منسلک کرنا مکمل نہیں ہوا اور آپ کے اکاؤنٹ میں کچھ نہیں بدلا۔ دوبارہ کوشش کے لیے «اکاؤنٹ منسلک کریں» دبائیں۔", taken: "یہ اکاؤنٹ کسی اور گاہک کے پاس منسلک ہے۔ اگر آپ کا ہے تو ہمیں لکھیں۔", waitingJoin: "پلیٹ فارم کے صفحے پر آپ کی اجازت کا انتظار ہے۔",
      empty: "ابھی کوئی پوسٹ آپ کی منتظر نہیں۔ ہماری تیار کردہ ہر پوسٹ یہاں آتی ہے۔", at: "وقت", ok: "منظور کریں اور وقت پر شائع کریں", edit: "تبدیل کریں", stop: "شائع نہ کریں", save: "تبدیلی محفوظ کریں", cancel: "واپس", text: "پوسٹ کا متن", time: "ریاض کا وقت", audience: "ٹک ٹاک پر کون دیکھے؟", choose: "چنیں", terms: "منظوری سے آپ تصدیق کرتے ہیں کہ تصویر اور متن آپ کی دکان کے ہیں اور انہیں اپنے اکاؤنٹس پر شائع کرنے پر راضی ہیں۔", open: "پوسٹ کھولیں", edited: "محفوظ ہو گیا۔ شائع کرنے کے لیے منظور کریں۔", confirmUnlink: "الگ کریں اور منتظر پوسٹس روکیں",
      states: { waiting: "بھیجی جا رہی ہے", sending: "بھیجی جا رہی ہے", scheduled: "طے شدہ", published: "شائع ہو گئی", failed: "شائع نہیں ہوئی", cancelled: "رکی ہوئی" }, needs: "آپ کی منظوری کی منتظر",
      reasons: { reconnect: "آپ کے اکاؤنٹ پر پوسٹ کی اجازت ختم ہو گئی۔ دوبارہ منسلک کریں، وقت بدلیں اور منظور کریں۔", duplicate: "یہی متن آج آپ کے اکاؤنٹ پر شائع ہوا۔ ایک جملہ بدل کر منظور کریں۔", picture: "پلیٹ فارم نے تصویر قبول نہیں کی۔ ہم دوسری تیار کر رہے ہیں۔", limit: "آپ کا اکاؤنٹ آج کی حد تک پہنچ گیا۔ کل کا وقت چنیں۔", refused: "پلیٹ فارم نے پوسٹ رد کر دی۔ ہم دیکھ کر بدلی ہوئی پوسٹ رکھیں گے۔", unsure: "پلیٹ فارم نے تصدیق نہیں کی۔ دوبارہ منظوری سے پہلے اپنا اکاؤنٹ دیکھ لیں۔", unlinked: "اکاؤنٹ منسلک نہیں۔ منسلک کر کے دوبارہ منظور کریں۔", ours: "پوسٹ ہماری طرف سے رکی، آپ کے اکاؤنٹ سے نہیں۔ ہم ٹھیک کر کے بتائیں گے۔" },
      audiences: { PUBLIC_TO_EVERYONE: "سب", MUTUAL_FOLLOW_FRIENDS: "دوست", FOLLOWER_OF_CREATOR: "فالوورز", SELF_ONLY: "صرف میں" } },
  });
  const utils = trpc.useUtils();
  const mine = trpc.storePublishing.mine.useQuery(undefined, { retry: false });
  const refresh = () => { void utils.storePublishing.mine.invalidate(); };
  const look = trpc.storePublishing.look.useMutation({ onSuccess: refresh });
  const join = trpc.storePublishing.join.useMutation({ onSuccess: result => { window.location.assign(result.consentUrl); } });
  const joined = trpc.storePublishing.joined.useMutation({ onSettled: refresh });
  const unlink = trpc.storePublishing.unlink.useMutation({ onSuccess: () => { setLeaving(null); refresh(); } });
  const prepare = trpc.storePublishing.prepare.useMutation({ onSuccess: refresh });
  const firstPost = async (platforms: Platform[]) => prepare.mutate({ caption: FIRST_POST.caption, image: await pictureText(FIRST_POST.image), imageTall: await pictureText(FIRST_POST.tall), platforms, publishAt: new Date(Date.now() + 15 * 60_000).toISOString() });
  const [leaving, setLeaving] = useState<Platform | null>(null);
  const started = useRef(false);
  useEffect(() => {
    if (started.current) return; // once per opening: what became of the posts, and of a consent just given
    started.current = true;
    const back = new URLSearchParams(window.location.search).get("joined");
    if (back === "instagram" || back === "tiktok") { joined.mutate({ platform: back }); window.history.replaceState(null, "", "/my-posts"); }
    look.mutate();
  });
  const data = mine.data, anyLinked = Boolean(data?.links.some(link => link.status === "linked"));
  const problem = mine.error ?? prepare.error ?? join.error ?? joined.error ?? unlink.error;
  const joinNote = joined.data?.status === "not_joined" ? t.notJoined : joined.data?.status === "taken" ? t.taken : joined.data?.status === "waiting" ? t.waitingJoin : "";
  return (
    <DirectionProvider direction="a">
      <main className="store-c min-h-screen bg-background text-foreground" data-page="my-posts">
        <header className="border-b border-border bg-background"><div className="mx-auto flex max-w-xl items-center justify-between gap-3 px-4 py-3">
          <Link href="/products" className="flex min-h-11 items-center gap-2.5"><img src="/brand/icon-primary.svg" alt="" width={32} height={32} className="rounded-[10px] ring-1 ring-border" /><span dir="ltr" className="text-lg font-bold">Dashio</span></Link><LanguageToggle dark />
        </div></header>
        <div className="mx-auto flex max-w-xl flex-col gap-4 px-4 py-6">
          <PageIntro title={t.title} summary={t.summary} />
          {problem ? <p role="alert" className="rounded-[var(--radius)] bg-warning-soft p-3 text-sm text-warning-soft-foreground">{getLocalizedProjectError(problem, language)}</p> : null}
          {data && (!data.ready || !data.allowed) ? <p role="status" className="rounded-[var(--radius)] bg-warning-soft p-3 text-sm text-warning-soft-foreground" data-closed>{data.ready ? t.notYours : t.off}</p> : null}
          {data ? (
            <Card className="flex flex-col gap-3 p-4" aria-label={t.accounts}>
              <h2 className="text-base font-semibold">{t.accounts}</h2>
              {joinNote ? <p role="status" className="text-sm">{joinNote}</p> : null}
              {PLATFORMS.map(platform => {
                const link = data.links.find(item => item.platform === platform), on = link?.status === "linked";
                return (
                  <div key={platform} className="flex flex-wrap items-center justify-between gap-2" data-account={platform}>
                    <span className="flex flex-col"><span className="text-sm font-semibold">{t[platform]}</span><span className="text-sm text-muted-foreground">{on ? <>{t.linked}{link?.handle ? <> <bdi dir="ltr">@{link.handle}</bdi></> : null}</> : t.notLinked}</span></span>
                    {on ? (leaving === platform
                      ? <span className="flex flex-wrap gap-2"><Button variant="secondary" className="min-h-11" disabled={unlink.isPending} onClick={() => unlink.mutate({ platform })}>{t.confirmUnlink}</Button><Button variant="ghost" className="min-h-11" onClick={() => setLeaving(null)}>{t.cancel}</Button></span>
                      : <Button variant="ghost" className="min-h-11" onClick={() => setLeaving(platform)}>{t.unlink}</Button>)
                      : <Button className="min-h-11" data-cta={`join-${platform}`} disabled={!data.ready || !data.allowed || join.isPending} onClick={() => join.mutate({ platform })}>{link?.status === "broken" ? t.again : t.join}</Button>}
                  </div>
                );
              })}
              <p className="text-sm text-muted-foreground">{t.how}</p>
            </Card>
          ) : null}
          {data?.trial && anyLinked ? <Button className="min-h-12 w-full" data-cta="first-post" loading={prepare.isPending} onClick={() => void firstPost(data.links.filter(link => link.status === "linked").map(link => link.platform)).catch(() => undefined)}>{t.first}</Button> : null}
          {data && !data.posts.length && !(data.trial && anyLinked) ? <p className="text-sm text-muted-foreground" data-empty>{data.trial ? t.firstAfter : t.empty}</p> : null}
          {data?.posts.map(post => <PostCard key={`${post.id}-${post.seen}`} post={post} audiences={data.audiences} t={t} language={language} onDone={refresh} />)}
        </div>
      </main>
    </DirectionProvider>
  );
}

type Words = { [key: string]: unknown } & Record<"at" | "ok" | "edit" | "stop" | "save" | "cancel" | "text" | "time" | "audience" | "choose" | "terms" | "open" | "needs" | Platform, string> & { states: Record<string, string>; reasons: Record<string, string>; audiences: Record<string, string> };
type PostView = { id: string; caption: string; platforms: Platform[]; publishAt: string; seen: string; status: string; targets: { platform: Platform; status: string; url: string | null; reason: string | null }[] };
function PostCard({ post, audiences, t, language, onDone }: { post: PostView; audiences: string[]; t: Words; language: "ar" | "en" | "ur"; onDone: () => void }) {
  const picture = trpc.storePublishing.picture.useQuery({ postId: post.id }, { staleTime: Infinity });
  const approve = trpc.storePublishing.approve.useMutation({ onSuccess: onDone, onError: onDone });
  const change = trpc.storePublishing.change.useMutation({ onSuccess: () => { setEditing(false); onDone(); } });
  const [audience, setAudience] = useState(""); // TikTok's rule: nothing is chosen for the person
  const [editing, setEditing] = useState(false);
  const [draft, setDraft] = useState({ caption: post.caption, at: toField(post.publishAt) });
  const waiting = post.status === "waiting", tiktok = post.platforms.includes("tiktok"), out = post.targets.some(target => target.status === "published");
  const when = `${formatWeekday(toField(post.publishAt).slice(0, 10), language)} ${formatRiyadhDateTime(post.publishAt, language)}`;
  const problem = approve.error ?? picture.error ?? (editing ? null : change.error);
  return (
    <Card as="article" className="flex flex-col gap-3 p-4" data-post={post.status}>
      <div className="flex flex-wrap items-center gap-2">
        {waiting ? <Badge tone="warning">{t.needs}</Badge> : post.targets.map(target => <Badge key={target.platform} tone={TONES[target.status]}>{t[target.platform]}: {t.states[target.status]}</Badge>)}
        {waiting ? <span className="text-sm text-muted-foreground">{post.platforms.map(platform => t[platform]).join(" · ")}</span> : null}
      </div>
      {picture.error ? null : picture.data?.dataUrl ? <img src={picture.data.dataUrl} alt="" className="w-full rounded-[var(--radius)]" /> : picture.data ? null : <div className="aspect-[4/5] w-full rounded-[var(--radius)] bg-muted" aria-hidden="true" />}
      {editing ? null : <p className="whitespace-pre-line text-base">{post.caption}</p>}
      <p className="text-sm"><span className="font-semibold">{t.at}:</span> {when}</p>
      {post.targets.map(target => target.status === "published" && target.url ? <a key={target.platform} href={target.url} target="_blank" rel="noreferrer" className="inline-flex min-h-11 w-fit items-center text-primary underline">{t.open}: {t[target.platform]}</a> : target.status === "failed" ? <p key={target.platform} role="status" className="rounded-[var(--radius)] bg-warning-soft p-3 text-sm text-warning-soft-foreground">{t.reasons[target.reason ?? "refused"]}</p> : null)}
      {problem ? <p role="alert" className="rounded-[var(--radius)] bg-warning-soft p-3 text-sm text-warning-soft-foreground">{getLocalizedProjectError(problem, language)}</p> : null}
      {editing ? (
        <CheckedForm className="flex flex-col gap-3" serverError={change.error} aria-label={t.edit} onSubmit={(event: React.FormEvent) => { event.preventDefault(); change.mutate({ postId: post.id, caption: draft.caption, publishAt: fromField(draft.at) }); }}>
          <Field label={t.text}>{props => <TextArea {...props} rows={6} maxLength={2200} value={draft.caption} onChange={event => setDraft(now => ({ ...now, caption: event.target.value }))} />}</Field>
          <Field label={t.time}>{props => <TextInput {...props} type="datetime-local" dir="ltr" value={draft.at} onChange={event => setDraft(now => ({ ...now, at: event.target.value }))} />}</Field>
          <div className="flex flex-wrap gap-2"><Button type="submit" className="min-h-11" disabled={change.isPending || !draft.caption.trim() || !draft.at}>{t.save}</Button><Button variant="ghost" className="min-h-11" onClick={() => setEditing(false)}>{t.cancel}</Button></div>
        </CheckedForm>
      ) : (
        <>
          {waiting && tiktok && audiences.length ? <Field label={t.audience} required>{props => <Select {...props} placeholder={t.choose} value={audience} onValueChange={setAudience} options={audiences.map(value => ({ value, label: t.audiences[value] ?? value }))} />}</Field> : null}
          {waiting ? <><p className="text-sm text-muted-foreground">{t.terms}</p><Button className="min-h-12 w-full" data-cta="approve" loading={approve.isPending} disabled={approve.isPending || (tiktok && audiences.length > 0 && !audience)} onClick={() => approve.mutate({ postId: post.id, seen: post.seen, tiktokPrivacy: audience || null })}>{t.ok}</Button></> : null}
          {out ? null : <div className="flex flex-wrap gap-2"><Button variant="secondary" className="min-h-11" onClick={() => setEditing(true)}>{t.edit}</Button><Button variant="ghost" className="min-h-11" disabled={change.isPending} onClick={() => change.mutate({ postId: post.id, stop: true })}>{t.stop}</Button></div>}
        </>
      )}
    </Card>
  );
}
