import "server-only";
import { cache } from "react";
import { query } from "@/lib/db";
import { mergeBrand, type BrandSettings } from "@/lib/brand-schema";

export const brandSettings = cache(async (): Promise<BrandSettings> => {
  const [row] = await query(
    "SELECT value FROM site_settings WHERE key='brand'",
  );
  return mergeBrand(row?.value);
});
