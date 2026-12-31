import { useLanguage } from "@/contexts/LanguageContext";
import { launchOf, type LaunchRow } from "@shared/launchOffers";
import { TEAM, type MemberKey } from "@shared/staffTeam";
import { flatById } from "@shared/storeServices";
import React from "react";
import { launchLine, storeMoney } from "./money";

/** A member of «موظفك الرقمي» (shared/staffTeam.ts), drawn by us (client/public/store/team): a speech bubble, an invoice and a plate, so nobody takes them for photos of
 *  people. Still pictures; the name stands beside each in words, so a reader hears it once. */
export function TeamFace({ of }: { of: MemberKey }) {
  return <img src={`/store/team/${of}.svg`} alt="" width={200} height={200} decoding="async" data-face={of} />;
}

/** Under the three prices: that they hold the VAT, and which are launch prices, for how many paid orders and what follows them. */
export function TeamTerms({ rows, vat, className }: { rows: readonly LaunchRow[]; vat: string; className?: string }) {
  const { language } = useLanguage();
  const launches = TEAM.flatMap(member => { const offer = launchOf(member.sku, rows); return offer ? [`${member.name[language]}: ${launchLine(offer.first, storeMoney(flatById(member.sku)!.totalHalalas, language), language, member.sku)}`] : []; });
  return <p className={className} data-team-terms=""><span>{vat}{language === "ur" ? "۔" : "."}</span>{launches.map(line => <React.Fragment key={line}> <span>{line}</span></React.Fragment>)}</p>;
}
