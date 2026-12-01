process.env.AUTH_SECRET = "x".repeat(40);
import { normalizeMalagasyPhone, toLocalPhone } from "../../lib/server/auth/phone";
import { phoneSchema, verifyPhoneCodeSchema } from "../../validations/phone.validation";
import { registerSchema } from "../../validations/auth.validation";

describe("numéro malgache", () => {
    it.each([
        ["0341234567", "+261341234567"],
        ["034 12 345 67", "+261341234567"],
        ["+261 34 12 345 67", "+261341234567"],
        ["261341234567", "+261341234567"],
        ["00261331234567", "+261331234567"],
        ["032-12-345-67", "+261321234567"],
    ])("%s devient %s", (input, expected) => {
        expect(normalizeMalagasyPhone(input)).toBe(expected);
    });
    it.each(["", "abc", "0191234567", "034123456", "03412345678", "+33612345678", "341234567"])("refuse %p", (input) => {
        expect(normalizeMalagasyPhone(input)).toBeNull();
    });
    it("écriture locale pour Mapi", () => {
        expect(toLocalPhone("+261341234567")).toBe("0341234567");
    });
    it("le schéma renvoie le numéro normalisé et refuse l'invalide", () => {
        const ok = phoneSchema.safeParse(" 034 12 345 67 ");
        expect(ok.success && ok.data).toBe("+261341234567");
        expect(phoneSchema.safeParse("12").success).toBe(false);
        expect(phoneSchema.safeParse(undefined).success).toBe(false);
    });
    it("l'inscription EXIGE un numéro", () => {
        const base = { role: "CLIENT", lastName: "R", firstName: "M", email: "a@b.com", password: "Fort1234" };
        expect(registerSchema.safeParse(base).success).toBe(false);
        expect(registerSchema.safeParse({ ...base, phoneNumber: "0341234567" }).success).toBe(true);
    });
    it("le code OTP a 6 chiffres", () => {
        expect(verifyPhoneCodeSchema.safeParse({ code: "123456" }).success).toBe(true);
        expect(verifyPhoneCodeSchema.safeParse({ code: "12345" }).success).toBe(false);
        expect(verifyPhoneCodeSchema.safeParse({ code: "abcdef" }).success).toBe(false);
    });
});
