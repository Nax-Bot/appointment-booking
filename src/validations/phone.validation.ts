import { z } from "zod";
import { normalizeMalagasyPhone } from "@/lib/server/auth/phone";

// Un numéro de téléphone malgache obligatoire. Le résultat est toujours rangé sous la forme "+261XXXXXXXXX".
export const phoneSchema = z
    .string({ message: "Le numéro de téléphone est obligatoire" })
    .trim()
    .min(1, "Le numéro de téléphone est obligatoire")
    .max(30, "Le numéro de téléphone est trop long")
    .transform((value, ctx) => {
        const normalized = normalizeMalagasyPhone(value);
        if (normalized === null) {
            ctx.addIssue({ code: "custom", message: "Numéro invalide : indiquez un numéro mobile malgache (ex. 034 12 345 67)" });
            return z.NEVER;
        }
        return normalized;
    });

// Le code OTP reçu par SMS : 6 chiffres
export const verifyPhoneCodeSchema = z.object({
    code: z.string().trim().regex(/^[0-9]{6}$/, "Le code doit contenir 6 chiffres"),
});
