// Owner's note 2026-12-21 (after choosing a section the activity list could not be used at once): the villas side of the field screens is drawn again only
// when its own data, choice, models or map change — not on every key, section or status change of the item side. The screens pass a stable onChoice.
import React from "react";
import { VillaPicker } from "@/components/VillaPicker";

export const StableVillaPicker = React.memo(VillaPicker);
