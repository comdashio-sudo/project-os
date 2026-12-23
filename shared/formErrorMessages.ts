// The messages of the forms' own field checks and of the sign-in refusals, copied from the catalogue (shared/projectErrors.ts) so a form or the
// sign-in page does not download the whole catalogue (80 KB gzip, every message of the platform) to say one of these. formErrorMessages.test.ts keeps
// every line equal to its catalogue entry; a change to one of these messages is made in the catalogue and copied here.
import type { BilingualMessage } from "./projectErrors";

export const FORM_ERROR_MESSAGES = {
  PROJECT_OS_AUTH_CREDENTIALS_INVALID: {"ar":"البريد أو كلمة المرور غير صحيحة.","en":"The e-mail address or the password is wrong.","ur":"ای میل یا پاس ورڈ غلط ہے۔"},
  PROJECT_OS_AUTH_PASSWORD_WEAK: {"ar":"كلمة المرور قصيرة أو ضعيفة: 8 أحرف على الأقل.","en":"The password is too short or too weak: at least 8 characters.","ur":"پاس ورڈ چھوٹا یا کمزور ہے: کم از کم 8 حروف۔"},
  PROJECT_OS_FIELD_DATE_INVALID: {"ar":"أدخل تاريخًا صحيحًا.","en":"Enter a valid date.","ur":"درست تاریخ درج کریں۔"},
  PROJECT_OS_FIELD_EMAIL_INVALID: {"ar":"أدخل عنوان بريد إلكتروني صحيحًا.","en":"Enter a valid email address.","ur":"درست ای میل پتہ درج کریں۔"},
  PROJECT_OS_FIELD_NUMBER_INVALID: {"ar":"أدخل رقمًا صحيحًا.","en":"Enter a valid number.","ur":"درست عدد درج کریں۔"},
  PROJECT_OS_FIELD_OUT_OF_RANGE: {"ar":"القيمة خارج الحدود المسموحة.","en":"The value is outside the allowed range.","ur":"قدر اجازت شدہ حد سے باہر ہے۔"},
  PROJECT_OS_FIELD_REQUIRED: {"ar":"هذا الحقل مطلوب.","en":"This field is required.","ur":"یہ فیلڈ ضروری ہے۔"},
  PROJECT_OS_FIELD_STEP_MISMATCH: {"ar":"القيمة لا تطابق خطوة الحقل (مثلًا عدد صحيح حيث لا تُقبل الكسور).","en":"The value does not fit the field's step (for example a whole number where fractions are not allowed).","ur":"قدر خانے کے مرحلے سے میل نہیں کھاتی (مثلاً جہاں کسر قبول نہیں وہاں پورا عدد)۔"},
  PROJECT_OS_FIELD_TOO_SHORT: {"ar":"النص أقصر من الحد الأدنى المطلوب.","en":"The value is shorter than the minimum.","ur":"قدر کم از کم حد سے چھوٹی ہے۔"},
  PROJECT_OS_WORKSPACE_SLUG_FORMAT: {"ar":"استعمل أحرفًا إنجليزية صغيرة وأرقامًا وشرطة فقط، مثل: fanaa.","en":"Use only lowercase English letters, digits and dashes, for example: fanaa.","ur":"صرف چھوٹے انگریزی حروف، ہندسے اور ڈیش استعمال کریں، مثلاً: fanaa۔"},
  PROJECT_OS_WORKSPACE_SLUG_REQUIRED: {"ar":"أدخل الاسم المختصر لمساحة العمل.","en":"Enter the workspace short name.","ur":"ورک اسپیس کا مختصر نام درج کریں۔"},
  PROJECT_OS_WORKSPACE_SLUG_TOO_LONG: {"ar":"الاسم المختصر طويل جدًا، وحده الأقصى ١٢٠ حرفًا.","en":"The short name is too long. It can be 120 characters at most.","ur":"مختصر نام بہت لمبا ہے۔ زیادہ سے زیادہ 120 حروف ہو سکتے ہیں۔"},
  PROJECT_OS_WORKSPACE_SLUG_TOO_SHORT: {"ar":"الاسم المختصر يجب أن يكون ٣ أحرف على الأقل.","en":"The short name must be at least 3 characters.","ur":"مختصر نام کم از کم 3 حروف کا ہونا چاہیے۔"},
} as const satisfies Record<string, BilingualMessage>;

export type FormErrorCode = keyof typeof FORM_ERROR_MESSAGES;

