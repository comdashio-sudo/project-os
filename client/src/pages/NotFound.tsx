import React from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { LanguageToggle } from "@/components/LanguageToggle";
import { useLanguage } from "@/contexts/LanguageContext";
import { AlertCircle, Home } from "lucide-react";
import { useLocation } from "wouter";
import { pickLanguage } from "@/lib/language";
import { useAuth } from "@/_core/hooks/useAuth";
import { useWorkspaceMember } from "@/hooks/useWorkspaceMember";
import { isPlatformPath, platformHome } from "@/lib/platformHome";

/** Where «home» goes from a wrong address (owner, 2026-12-27: people inside the platform never see the store). A member of a company workspace goes to
 *  /workspace; a wrong address under the platform goes to the platform's home (/workspace signed in, /dashio signed out); anything else to the store. */
export function notFoundHome(path: string, signedIn: boolean, member: boolean | null): string {
  if (member) return "/workspace";
  return isPlatformPath(path) ? platformHome(signedIn) : "/";
}

export default function NotFound() {
  const [location, setLocation] = useLocation();
  const { isAuthenticated } = useAuth();
  const home = notFoundHome(location, isAuthenticated, useWorkspaceMember());
  const { isArabic, language } = useLanguage();
  const t = pickLanguage(language, { ar: { title: "الصفحة غير موجودة", body: "عذرًا، الصفحة التي تبحث عنها غير موجودة.\nربما تم نقلها أو حذفها.", home: "العودة للرئيسية" }, en: { title: "Page Not Found", body: "Sorry, the page you are looking for doesn't exist.\nIt may have been moved or deleted.", home: "Go Home" }, ur: { title: "صفحہ نہیں ملا", body: "معذرت، آپ جو صفحہ تلاش کر رہے ہیں وہ موجود نہیں۔\nہو سکتا ہے اسے منتقل یا حذف کر دیا گیا ہو۔", home: "ہوم پر واپس جائیں" } });
  return <main className="min-h-screen w-full bg-gradient-to-br from-background to-muted"><header className="flex justify-end p-5"><LanguageToggle /></header><div className="flex items-center justify-center px-4 pb-16"><Card className="w-full max-w-lg border-0 bg-white/80 shadow-lg backdrop-blur-sm"><CardContent className="pb-8 pt-8 text-center"><div className="mb-6 flex justify-center"><div className="relative"><div className="absolute inset-0 animate-pulse rounded-full bg-danger-soft"/><AlertCircle className="relative h-16 w-16 text-destructive"/></div></div><h1 className="mb-2 text-4xl font-bold text-foreground">404</h1><h2 className="mb-4 text-xl font-semibold text-foreground">{t.title}</h2><p className="mb-8 whitespace-pre-line leading-relaxed text-muted-foreground">{t.body}</p><Button onClick={() => setLocation(home)} data-home={home} className="bg-primary px-6 py-2.5 text-primary-foreground shadow-md hover:bg-primary/90"><Home className="me-2 h-4 w-4"/>{t.home}</Button></CardContent></Card></div></main>;
}
