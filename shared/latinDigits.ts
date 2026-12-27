/** Arabic and Persian digits written as 0-9. A phone keyboard set to Arabic types ٠٥٠, and a form that reads only 0-9 turned those buyers away (seen live 2026-12-26). */
export const latinDigits = (text: string) => text.replace(/[٠-٩]/g, ch => String(ch.charCodeAt(0) - 0x0660)).replace(/[۰-۹]/g, ch => String(ch.charCodeAt(0) - 0x06f0));
