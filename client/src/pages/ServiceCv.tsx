import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import React from "react";
import { FlatPage, type FlatPageWords } from "./ServiceFlat";

// «سيرة ذاتية جاهزة للتقديم» on a page of its own (owner, 2026-12-26: 79 for one language and 129 for two, with VAT). The two samples are orders run from the old CV to
// the files on invented people (marketing/marketplaces/cv-service): the line they wrote, what we asked, what they answered, and the line we wrote from it.

export default function ServiceCv() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "سيرتك الذاتية، مكتوبة من خبرتك أنت", name: "للباحث عن عمل وللمعلم، بالعربية أو الإنجليزية", lead: "نسألك أسئلة قليلة عن عملك، ونحوّل «العمل تحت الضغط» إلى أرقام يفهمها مسؤول التوظيف. وكل رقم من إجابتك أنت.", see: "شاهد قبل وبعد", price: "ما تستلمه وسعره", back: "خدمات الذكاء الاصطناعي", foot: "داشيو. الشخصيتان في هذه الصفحة وبياناتهما مختلقة.",
      honestTitle: "ما نلتزم به، وما لا نعد به", honest: ["كل رقم في سيرتك من سيرتك القديمة أو من إجاباتك. إن لم تعرف الرقم كتبنا السطر بلا رقم.", "لا نضيف خبرة لم تذكرها، ولا نرفع مسمى وظيفتك.", "الشهادة المنتهية أو الدورة غير المكتملة لا تظهر إلا إن أردت، وحالها مكتوبة بجانبها.", "لا نعد بوظيفة ولا بمقابلة.", "نستخدم أدوات ذكاء اصطناعي في الصياغة، ونراجع كل سطر على إجاباتك.", "فتحنا ملفات العينتين في LibreOffice، ولم نجربها بعد في Microsoft Word نفسه ولا في موقع توظيف يقرأ السيرة آلياً."],
      sample: "سطر كتبه صاحبه، وما صار إليه", made: "مثالان على شخصيتين مختلقتين، نفذنا لكل منهما طلباً كاملاً من السيرة القديمة إلى الملفات.", old: "في السيرة القديمة", ask: "سألنا", answer: "الإجابة", now: "في السيرة الجديدة",
      rows: [["موظف خدمة عملاء", "الرد على العملاء وحل المشاكل والعمل تحت الضغط", "كم كان ذلك تقريباً في اليوم؟", "نحو 60 مكالمة يومياً عن الفواتير والأعطال، بالعربية والإنجليزية", "أجبت عن نحو 60 مكالمة يومياً عن الفواتير والأعطال، بالعربية والإنجليزية."], ["معلمة رياضيات", "تدريس المرحلة المتوسطة وتحضير الدروس والاختبارات", "ما الذي تحسّن وأنت هناك؟ من كم إلى كم، ومتى؟", "نسبة الطالبات فوق 80% زادت من 41% إلى 63% بين الفصل الأول والثالث في 2024، بعد حصص علاجية", "رفعت نسبة الطالبات فوق 80% من 41% إلى 63% بين الفصلين الأول والثالث من 2024، بحصص علاجية."], ["معلمة رياضيات", "الرخصة المهنية للمعلمين (منتهية)", "متى انتهت؟ وهل نُظهرها وحالها مكتوبة بجانبها، أم نتركها؟", "انتهت في مارس 2025، أظهروها بتاريخ انتهائها", "الرخصة المهنية للمعلمين (انتهت في مارس 2025)"]],
      pictures: ["موظف خدمة عملاء: السيرة القديمة، وبجانبها السيرة بعد أسئلتنا", "معلمة رياضيات: السيرة القديمة، وبجانبها السيرة بعد أسئلتنا"], enlarge: "افتح الصورة كاملة", pdf: "افتح سيرة المعلمة (PDF)", word: "نزّل ملف Word نفسه" },
    en: { title: "Your CV, written from your own experience", name: "For job seekers and teachers, in Arabic or English", lead: "We ask you a few questions about your work, and turn “working under pressure” into figures a recruiter understands. Every figure comes from your own answer.", see: "See before and after", price: "What you receive, and its price", back: "AI services", foot: "DASHIO. The two people on this page and their details are invented.",
      honestTitle: "What we hold to, and what we do not promise", honest: ["Every figure in your CV comes from your old CV or your answers. If you do not know the figure, we write the line without one.", "We add no experience you did not mention, and never raise your job title.", "A lapsed certificate or an unfinished course is shown only if you want it, with its state written beside it.", "We promise no job and no interview.", "We use AI tools while drafting, and check every line against your answers.", "We opened the sample files in LibreOffice. We have not yet tried them in Microsoft Word itself, or on a job site that reads CVs by machine."],
      sample: "A line as its owner wrote it, and what it became", made: "Two examples on invented people. We ran a full order for each, from the old CV to the files. They wrote in Arabic; their words are translated here.", old: "In the old CV", ask: "We asked", answer: "The answer", now: "In the new CV",
      rows: [["Customer service employee", "Answering customers, solving problems and working under pressure", "Roughly how much was that in a day?", "About 60 calls a day on bills and faults, in Arabic and English", "Answered about 60 calls a day on billing and faults, in Arabic and English."], ["Mathematics teacher", "Teaching middle school, preparing lessons and tests", "What improved while you were there? From what to what, and when?", "The share of students above 80% went from 41% to 63% between the first and third terms of 2024, after remedial lessons", "Raised the share of students above 80% from 41% to 63% between the first and third terms of 2024 through remedial lessons."], ["Mathematics teacher", "Professional Teaching Licence (expired)", "When did it expire? Do we show it with its state beside it, or leave it out?", "It expired in March 2025. Show it with its expiry date", "Professional Teaching Licence (expired March 2025)"]],
      pictures: ["The customer service employee's CV in English", "The mathematics teacher's CV in English"], enlarge: "Open the full picture", pdf: "Open the teacher's CV (PDF)", word: "Download the Word file itself" },
    ur: { title: "آپ کی سی وی، آپ کے اپنے تجربے سے لکھی ہوئی", name: "ملازمت ڈھونڈنے والوں اور اساتذہ کے لیے، عربی یا انگریزی میں", lead: "ہم آپ کے کام کے بارے میں چند سوال پوچھتے ہیں، اور ”دباؤ میں کام“ کو ایسے اعداد میں بدلتے ہیں جو بھرتی کرنے والا سمجھے۔ ہر عدد آپ کے اپنے جواب سے ہے۔", see: "پہلے اور بعد دیکھیں", price: "آپ کو کیا ملتا ہے، اور قیمت", back: "AI خدمات", foot: "داشیو۔ اس صفحے کے دونوں افراد اور ان کی معلومات فرضی ہیں۔",
      honestTitle: "ہم کس بات کے پابند ہیں، اور کس کا وعدہ نہیں", honest: ["سی وی کا ہر عدد آپ کی پرانی سی وی یا آپ کے جوابات سے ہے۔ عدد معلوم نہ ہو تو ہم سطر بغیر عدد کے لکھتے ہیں۔", "جو تجربہ آپ نے نہیں بتایا وہ ہم نہیں لکھتے، اور آپ کا عہدہ بڑھا کر نہیں لکھتے۔", "ختم شدہ سند یا نامکمل کورس صرف آپ کی مرضی سے دکھایا جاتا ہے، اور اس کی حالت ساتھ لکھی ہوتی ہے۔", "ہم ملازمت یا انٹرویو کا وعدہ نہیں کرتے۔", "لکھنے میں ہم AI ٹولز استعمال کرتے ہیں، اور ہر سطر آپ کے جوابات سے ملاتے ہیں۔", "نمونے کی فائلیں ہم نے LibreOffice میں کھولیں۔ خود Microsoft Word میں، یا سی وی مشین سے پڑھنے والی ملازمت کی سائٹ پر ابھی نہیں آزمائیں۔"],
      sample: "مالک کی لکھی سطر، اور وہ کیا بنی", made: "فرضی افراد کی دو مثالیں۔ ہر ایک کے لیے پرانی سی وی سے فائلوں تک پورا آرڈر چلایا۔ انہوں نے عربی میں لکھا تھا، یہاں ترجمہ ہے۔", old: "پرانی سی وی میں", ask: "ہم نے پوچھا", answer: "جواب", now: "نئی سی وی میں",
      rows: [["کسٹمر سروس ملازم", "گاہکوں کو جواب دینا، مسائل حل کرنا اور دباؤ میں کام", "ایک دن میں تقریباً کتنا؟", "روزانہ تقریباً 60 کالیں، بلوں اور خرابیوں کے بارے میں، عربی اور انگریزی میں", "روزانہ تقریباً 60 کالوں کا جواب دیا، بلوں اور خرابیوں پر، عربی اور انگریزی میں۔"], ["ریاضی کی استانی", "مڈل اسکول پڑھانا، اسباق اور امتحانات کی تیاری", "آپ کے ہوتے ہوئے کیا بہتر ہوا؟ کتنے سے کتنا، اور کب؟", "80% سے اوپر طالبات کا تناسب 2024 کی پہلی اور تیسری ٹرم کے درمیان 41% سے 63% ہوا، اصلاحی اسباق کے بعد", "اصلاحی اسباق سے 80% سے اوپر طالبات کا تناسب 2024 کی پہلی اور تیسری ٹرم کے درمیان 41% سے 63% تک پہنچایا۔"], ["ریاضی کی استانی", "اساتذہ کا پیشہ ورانہ لائسنس (ختم شدہ)", "کب ختم ہوا؟ کیا اسے حالت کے ساتھ دکھائیں، یا چھوڑ دیں؟", "مارچ 2025 میں ختم ہوا، تاریخ کے ساتھ دکھائیں", "اساتذہ کا پیشہ ورانہ لائسنس (مارچ 2025 میں ختم)"]],
      pictures: ["کسٹمر سروس ملازم کی سی وی، انگریزی میں", "ریاضی کی استانی کی سی وی، انگریزی میں"], enlarge: "پوری تصویر کھولیں", pdf: "استانی کی سی وی کھولیں (PDF)", word: "وہی Word فائل ڈاؤن لوڈ کریں" },
  }) as FlatPageWords & { sample: string; made: string; old: string; ask: string; answer: string; now: string; rows: string[][]; pictures: string[]; enlarge: string; pdf: string; word: string };
  // the pictures' own captions are Arabic, so the English and Urdu pages show the two English CVs; the files follow the same way
  const own = language === "ar" ? "ar" : "en", pictures = ["omar", "hind"].map((who, index) => ({ src: `/store/samples/cv/${who}-${own === "ar" ? "before-after" : "page"}-${own}.webp`, line: t.pictures[index] }));
  return (
    <FlatPage of="CV_WRITING" words={t} picture={{ src: pictures[0].src, width: 1200, height: 960 }}>
      <h2 className="sl-h2">{t.sample}</h2>
      <p className="sl-h2-line">{t.made}</p>
      <ol className="fl-lines" data-sample="cv">{t.rows.map(([who, before, ask, answer, after]) => (
        <li key={before}><b>{who}</b><dl>
          <div data-old=""><dt>{t.old}</dt><dd>{before}</dd></div>
          <div><dt>{t.ask}</dt><dd>{ask}</dd></div>
          <div><dt>{t.answer}</dt><dd>{answer}</dd></div>
          <div data-new=""><dt>{t.now}</dt><dd>{after}</dd></div>
        </dl></li>
      ))}</ol>
      <div className="fl-pictures">{pictures.map(({ src, line }) => (
        <figure key={src}><a href={src} target="_blank" rel="noopener" data-cta="open-picture"><img src={src} alt={line} width={1200} height={960} loading="lazy" decoding="async" /></a><figcaption>{line}. <a href={src} target="_blank" rel="noopener">{t.enlarge}</a></figcaption></figure>
      ))}</div>
      <div className="sl-ctas"><a href={`/store/samples/cv/hind-${own}.pdf`} target="_blank" rel="noopener" className="sl-btn sl-btn-ghost" data-cta="open-sample">{t.pdf}</a><a href={`/store/samples/cv/hind-${own}.docx`} download className="sl-btn sl-btn-ghost" data-cta="open-word">{t.word}</a></div>
    </FlatPage>
  );
}
