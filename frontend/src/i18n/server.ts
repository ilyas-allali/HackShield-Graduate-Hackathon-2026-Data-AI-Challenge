import "server-only";
import { cookies } from "next/headers";
import { LANGUAGE_COOKIE, parseLocale, translator } from "./messages";

export async function getI18n() {
  return translator(parseLocale((await cookies()).get(LANGUAGE_COOKIE)?.value));
}
