import { z } from "zod";

export const PERSONAL_DATA_CONSENT_ERROR = "Подтвердите согласие на обработку персональных данных";

/** Согласие обязательно и проверяется также на сервере, а не только внешне в форме. */
export const personalDataConsentSchema = z.literal(true, {
  errorMap: () => ({ message: PERSONAL_DATA_CONSENT_ERROR }),
});
