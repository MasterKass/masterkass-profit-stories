import { supportSchema } from "./support";
/** Cabinet submissions never accept a phone or name from the browser. */
export const clientSupportSchema = supportSchema.innerType().pick({ requestId: true, category: true, registerBrand: true, problem: true, consent: true });
