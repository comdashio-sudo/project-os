// Tests read the store in Urdu as a reader does once the dictionary has arrived (shared/storeUrdu.ts keeps it out of the browser's first load).
import { UR } from "@shared/storeMarketingUr";
import { setStoreUrdu } from "@shared/storeUrdu";

setStoreUrdu(UR);
