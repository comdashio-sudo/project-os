import { describe, expect, it } from "vitest";
import { storeSellerDetails } from "./storeCommerce";

describe("the store's seller details for its policies page", () => {
  it("reads only well-formed values from the owner's settings and leaves the rest null", () => {
    expect(storeSellerDetails({ STORE_SELLER_NAME: "شركة مختلقة", STORE_SELLER_CR: "123", STORE_SELLER_VAT: "300000000000003", STORE_CONTACT_EMAIL: "x@example.test", STORE_CONTACT_PHONE: "+966 5" } as NodeJS.ProcessEnv))
      .toEqual({ name: "شركة مختلقة", cr: null, vat: "300000000000003", email: "x@example.test", phone: null, servicesByTransfer: true });
    expect(storeSellerDetails({ STORE_SELLER_CR: " 1010000000 ", STORE_CONTACT_PHONE: "+966 500 000 000" } as NodeJS.ProcessEnv)).toMatchObject({ cr: "1010000000", phone: "+966 500 000 000" });
    expect(storeSellerDetails({ STORE_SELLER_VAT: "310000000000004" } as NodeJS.ProcessEnv).vat).toBeNull();
    expect(storeSellerDetails({} as NodeJS.ProcessEnv)).toEqual({ name: null, cr: null, vat: null, email: null, phone: null, servicesByTransfer: true });
  });
});
