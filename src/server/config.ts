import { DEFAULT_TIMEZONE } from "@/domain/dates";

export const APP_TIMEZONE = process.env.APP_TIMEZONE || DEFAULT_TIMEZONE;
export const PAGE_SIZE = 25;

/** Endereço da Central (para links nos avisos à gestora). Pode ser trocado por CENTRAL_BASE_URL. */
export const CENTRAL_BASE_URL = (process.env.CENTRAL_BASE_URL || "https://central.rosanfinancas.com.br").replace(/\/$/, "");
