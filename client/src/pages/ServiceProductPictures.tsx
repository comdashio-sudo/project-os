import { useLanguage } from "@/contexts/LanguageContext";
import { pickLanguage } from "@/lib/language";
import React, { useState } from "react";
import { FlatPage, type FlatPageWords } from "./ServiceFlat";

// Product pictures on a page of their own (owner, 2026-12-27: 79 for one product, first; 249 for four of one store, small under it, VAT included). Three samples for
// made-up stores (services-ai/product-pictures; the service passed three blind assessments of three), each beside the photo and the line it was made from. The
// photos are free-licence ones from Pexels and the page says so; one is a real phone photo in a dim room.
const PRODUCTS = { clutch: { width: 720, height: 480 }, honey: { width: 720, height: 480 }, shoes: { width: 540, height: 720 } } as const;
type Product = keyof typeof PRODUCTS;
const IDS = Object.keys(PRODUCTS) as Product[];
const PICTURES = [["store", 640, 640], ["post", 640, 800], ["offer", 640, 800]] as const;
type Picture = (typeof PICTURES)[number][0];

export default function ServiceProductPictures() {
  const { language } = useLanguage();
  const t = pickLanguage(language, {
    ar: { title: "صورة منتجك من جوالك تصير ثلاث صور جاهزة للنشر", name: "ثلاث صور لمنتج واحد", lead: "صورة بخلفية بيضاء لمتجرك، وصورة لمنشور Instagram، وصورة عليها السعر وطريقة الطلب. والمنتج فيها هو منتجك من صورتك، لا نرسمه من جديد.", see: "شاهد العينات", price: "ما تستلمه وسعره", back: "خدمات الذكاء الاصطناعي", foot: "داشيو. المتاجر والأسعار في عينات هذه الصفحة مختلقة.", more: ["وللتوفير: أربعة منتجات لمتجر واحد بسعر", "شامل الضريبة."],
      honest: ["المنتج في الصور من صورتك أنت. لا نضيف إليه شيئاً، ولا نخفي عيباً فيه.", "الكلام والأرقام على صورة السعر من رسالتك كما كتبتها. وإن تعارض رقمان نسألك قبل أن نبدأ.", "إن رفعنا الإضاءة أو عدّلنا ميل المنتج، نكتب لك ذلك مع التسليم. واللون يبقى كما في صورتك، إلا إن أخبرتنا أن لونه الحقيقي مختلف.", "القاعدة والخلفية للعرض فقط، وليستا مع المنتج.", "الصورة المهزوزة أو المقصوصة لا نصلحها. نطلب منك صورة أوضح قبل أن تدفع.", "إن ظهر في صورتك وجه شخص أو شعار علامة معروفة، نسألك قبل أن نستعملها.", "لا نكتب «الأفضل» أو «مضمون»، ولا ادعاءً صحياً، ولا سعراً قديماً لم تبع به.", "لا نعد بمبيعات.", "نستخدم أدوات ذكاء اصطناعي في العمل. والعينات هنا لمتاجر مختلقة."],
      sample: "ما أرسله البائع، وما استلمه", made: "ثلاث عينات صنعناها لمتاجر مختلقة، وليست شغل عملاء. الصور الأصلية من موقع صور مجاني.", pick: "اختر العينة", sent: "ما أرسله البائع", done: "الصور التي استلمها", photo: "الصورة الأصلية", products: { shoes: "حذاء بناتي", clutch: "كلاتش كروشيه", honey: "عسل" },
      message: { shoes: "حذاء بناتي لامع، مقاسات من 22 إلى 26، سعره 75 ريال. الطلب على الخاص.", clutch: "كلاتش كروشيه شغل يدي بقفل ذهبي، 145 ريال، والتوصيل لكل مدن المملكة. الطلب على الخاص.", honey: "عسل بثلاثة أحجام: صغير 45، وسط 85، كبير 160 ريال. الطلب على الخاص." },
      did: { shoes: "صورة جوال في غرفة إضاءتها ضعيفة. أخذنا الحذاء وحده من بين الملابس، ولم نغيّر لونه.", clutch: "صورة معتمة. رفعنا الإضاءة، وعدّلنا ميل الكلاتش ليقف مستوياً.", honey: "كل عبوة تحتها حجمها وسعرها كما كتبهما البائع." },
      pictures: { store: "لمتجرك، بخلفية بيضاء. تستلمها بمقاس 2000×2000.", post: "لمنشور Instagram. تستلمها بمقاس 1080×1350.", offer: "السعر وطريقة الطلب. تستلمها بمقاس 1080×1350." }, extra: "ومعها المنتج بلا خلفية في ملف PNG، تضعه على أي تصميم. الصور هنا مصغّرة لهذه الصفحة." },
    en: { title: "One phone photo, three pictures ready to post", name: "Three pictures of one product", lead: "On white for your store, for an Instagram post, and with the price and how to order. The product is yours, from your photo; we do not redraw it.", see: "See the samples", price: "What you receive, and its price", back: "AI services", foot: "DASHIO. The stores and prices in this page's samples are made up.", more: ["To save: four products of one store at", "with VAT."],
      honest: ["The product in the pictures comes from your own photo. We add nothing to it and hide no fault in it.", "The words and figures on the price picture come from your message, as you wrote them. If two figures disagree, we ask you before we start.", "If we raise the light or straighten the product, we tell you with the delivery. The colour stays as in your photo, unless you tell us its real colour is different.", "The stand and the background are for display only and do not come with the product.", "We do not repair a blurred photo or a product cut off at the edge. We ask you for a clearer one before you pay.", "If your photo shows a person's face or a known brand's logo, we ask you before we use it.", "We do not write \"the best\" or \"guaranteed\", a health claim, or an old price you never sold at.", "The words on the price picture are in Arabic. English words are not open to order yet.", "We promise no sales.", "We use AI tools in the work. The samples here are for made-up stores."],
      sample: "What the seller sent, and what they received", made: "Three samples we made for made-up stores; they are not customers' work. The original photos are from a free photo site. The words on the price pictures are in Arabic.", pick: "Choose the sample", sent: "What the seller sent", done: "The pictures they received", photo: "The original photo", products: { shoes: "Girls' shoes", clutch: "Crochet clutch", honey: "Honey" },
      message: { shoes: "Shiny girls' shoes, sizes 22 to 26, 75 riyals. Order by direct message.", clutch: "Handmade crochet clutch with a gold clasp, 145 riyals, delivered to every city in the Kingdom. Order by direct message.", honey: "Honey in three sizes: small 45, medium 85, large 160 riyals. Order by direct message." },
      did: { shoes: "A phone photo in a dim room. We took the shoes alone from among the clothes, and did not change their colour.", clutch: "A dark photo. We raised the light, and straightened the clutch so that it stands level.", honey: "Each jar has its size and price under it, as the seller wrote them." },
      pictures: { store: "For your store, on white. You receive it at 2000×2000.", post: "For an Instagram post. You receive it at 1080×1350.", offer: "The price and how to order. You receive it at 1080×1350." }, extra: "With them comes the product with no background, as a PNG file to place on any design. The pictures here are made smaller for this page." },
    ur: { title: "موبائل کی ایک تصویر سے پوسٹ کے لیے تیار تین تصاویر", name: "ایک پروڈکٹ کی تین تصاویر", lead: "ایک سفید پس منظر پر آپ کے اسٹور کے لیے، ایک Instagram پوسٹ کے لیے، اور ایک جس پر قیمت اور آرڈر کا طریقہ ہو۔ ان میں پروڈکٹ آپ کی اپنی تصویر سے ہے، ہم اسے دوبارہ نہیں بناتے۔", see: "نمونے دیکھیں", price: "آپ کو کیا ملتا ہے، اور قیمت", back: "AI خدمات", foot: "داشیو۔ اس صفحے کے نمونوں کے اسٹور اور قیمتیں فرضی ہیں۔", more: ["بچت کے لیے: ایک اسٹور کی چار پروڈکٹس", "میں، ٹیکس سمیت۔"],
      honest: ["تصاویر میں پروڈکٹ آپ کی اپنی تصویر سے ہے۔ ہم اس میں کچھ نہیں جوڑتے، نہ اس کی خامی چھپاتے ہیں۔", "قیمت والی تصویر کے الفاظ اور اعداد آپ کے پیغام سے ہیں، جیسے آپ نے لکھے۔ دو اعداد نہ ملیں تو شروع کرنے سے پہلے پوچھتے ہیں۔", "روشنی بڑھائیں یا پروڈکٹ سیدھی کریں تو حوالگی کے ساتھ بتاتے ہیں۔ رنگ آپ کی تصویر جیسا رہتا ہے، سوائے اس کے کہ آپ بتائیں کہ اصل رنگ مختلف ہے۔", "اسٹینڈ اور پس منظر صرف نمائش کے لیے ہیں، پروڈکٹ کے ساتھ نہیں آتے۔", "دھندلی یا کٹی ہوئی تصویر ہم ٹھیک نہیں کرتے۔ ادائیگی سے پہلے آپ سے واضح تصویر مانگتے ہیں۔", "تصویر میں کسی کا چہرہ یا مشہور برانڈ کا لوگو ہو تو استعمال سے پہلے پوچھتے ہیں۔", "ہم «بہترین» یا «ضمانت شدہ» نہیں لکھتے، نہ صحت کا دعویٰ، نہ وہ پرانی قیمت جس پر آپ نے کبھی نہیں بیچا۔", "قیمت والی تصویر کے الفاظ عربی میں ہوتے ہیں۔ دوسری زبان میں ابھی آرڈر نہیں کھلا۔", "ہم فروخت کا وعدہ نہیں کرتے۔", "کام میں ہم AI ٹولز استعمال کرتے ہیں۔ یہ نمونے فرضی اسٹورز کے ہیں۔"],
      sample: "بیچنے والے نے کیا بھیجا، اور کیا پایا", made: "تین نمونے جو ہم نے فرضی اسٹورز کے لیے بنائے، یہ گاہکوں کا کام نہیں۔ اصل تصاویر ایک مفت تصویری سائٹ سے ہیں۔ قیمت والی تصاویر کے الفاظ عربی میں ہیں۔", pick: "نمونہ چنیں", sent: "بیچنے والے نے کیا بھیجا", done: "جو تصاویر انہیں ملیں", photo: "اصل تصویر", products: { shoes: "بچیوں کے جوتے", clutch: "کروشیا کلچ", honey: "شہد" },
      message: { shoes: "بچیوں کے چمکدار جوتے، سائز 22 سے 26، قیمت 75 ریال۔ آرڈر ذاتی پیغام پر۔", clutch: "ہاتھ کا بنا کروشیا کلچ، سنہری لاک کے ساتھ، 145 ریال، مملکت کے ہر شہر میں ڈیلیوری۔ آرڈر ذاتی پیغام پر۔", honey: "شہد تین سائز میں: چھوٹا 45، درمیانہ 85، بڑا 160 ریال۔ آرڈر ذاتی پیغام پر۔" },
      did: { shoes: "کم روشنی والے کمرے میں موبائل سے لی گئی تصویر۔ ہم نے کپڑوں کے درمیان سے صرف جوتے لیے، اور ان کا رنگ نہیں بدلا۔", clutch: "اندھیری تصویر۔ ہم نے روشنی بڑھائی، اور کلچ کو سیدھا کیا تاکہ ہموار کھڑا ہو۔", honey: "ہر بوتل کے نیچے اس کا سائز اور قیمت ہے، جیسے بیچنے والے نے لکھے۔" },
      pictures: { store: "آپ کے اسٹور کے لیے، سفید پس منظر پر۔ آپ کو 2000×2000 سائز میں ملتی ہے۔", post: "Instagram پوسٹ کے لیے۔ آپ کو 1080×1350 سائز میں ملتی ہے۔", offer: "قیمت اور آرڈر کا طریقہ۔ آپ کو 1080×1350 سائز میں ملتی ہے۔" }, extra: "ساتھ میں پروڈکٹ بغیر پس منظر کے PNG فائل میں، کسی بھی ڈیزائن پر لگانے کے لیے۔ یہاں تصاویر اس صفحے کے لیے چھوٹی کی گئی ہیں۔" },
  }) as FlatPageWords & { sample: string; made: string; pick: string; sent: string; done: string; photo: string; products: Record<Product, string>; message: Record<Product, string>; did: Record<Product, string>; pictures: Record<Picture, string>; extra: string };
  const [product, setProduct] = useState<Product>("clutch");
  const from = "/store/samples/product-pictures", { width, height } = PRODUCTS[product];
  return (
    <FlatPage of="PRODUCT_PICTURES" words={t} picture={{ src: `${from}/clutch-offer.webp`, width: 640, height: 800 }}>
      <h2 className="sl-h2">{t.sample}</h2>
      <p className="sl-h2-line">{t.made}</p>
      <div className="fl-shots" data-sample="product-pictures" data-product={product}>
        <div className="dx-tabs fl-tabs" data-three="" role="group" aria-label={t.pick}>{IDS.map(id => <button key={id} type="button" aria-pressed={id === product} onClick={() => setProduct(id)}>{t.products[id]}</button>)}</div>
        <h3>{t.sent}</h3>
        <div className="fl-ad-sent"><img key={product} src={`${from}/${product}-before.webp`} alt={`${t.photo}: ${t.products[product]}`} width={width} height={height} loading="lazy" decoding="async" /><blockquote>{t.message[product]}</blockquote></div>
        <h3>{t.done}</h3>
        <div className="fl-shots-done">{PICTURES.map(([id, w, h]) => <figure key={`${product}-${id}`}><img src={`${from}/${product}-${id}.webp`} alt={`${t.products[product]}: ${t.pictures[id]}`} width={w} height={h} loading="lazy" decoding="async" /><figcaption>{t.pictures[id]}</figcaption></figure>)}</div>
        <p data-did="">{t.did[product]}</p>
        <p>{t.extra}</p>
      </div>
    </FlatPage>
  );
}
