// How a buyer reaches DASHIO while online payment is not linked (owner, 2026-12-23: «يمكنه التواصل حالياً ريثما يتم ربط المتجر بشكل كامل ب طريقة الدفع»,
// and on 09:41 the same morning: orders come in through the DASHIO TikTok account's messages). One place for the handle, so every screen says the same.
// inText: the handle inside a sentence, isolated left to right so an Arabic or Urdu line never shows it as «dashio.sa@» (language check 2026-12-23)
export const STORE_CONTACT = { name: "TikTok", handle: "@dashio.sa", inText: "\u2066@dashio.sa\u2069", url: "https://www.tiktok.com/@dashio.sa" } as const;
// The store's mailbox, the address buyers' replies already reach (Reply-To of the order mails, server/leadConfirmation.ts). Shown beside the order form so a
// buyer has a written way to reach us that we can read (critic, 2026-12-28: TikTok messages were the only contact and none of our tools reads them).
export const STORE_MAIL = "orders@mail.tasleemsa.com" as const;
// The store's Instagram, the same way in as TikTok (coordinator, 2026-12-30): both stand beside the order form with one word to send.
export const STORE_INSTAGRAM = { name: "Instagram", inText: "\u2066@dashio.sa\u2069", url: "https://www.instagram.com/dashio.sa" } as const;
