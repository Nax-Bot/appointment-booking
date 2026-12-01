process.env.AUTH_SECRET = "x".repeat(40);
import { PhoneVerificationService } from "../../services/phone-verification.service";

jest.mock("../../repositories/user.repository", () => ({}));

const PHONE = "+261341234567";
let users: { findById: jest.Mock; markPhoneVerified: jest.Mock };
let limits: { getRetryAfterSeconds: jest.Mock; registerFailure: jest.Mock; reset: jest.Mock };
let sms: { requestOtp: jest.Mock; verifyOtp: jest.Mock; sendMessage: jest.Mock };
let service: PhoneVerificationService;

function user(over: Record<string, unknown> = {}) {
    return { userId: 7, phoneNumber: PHONE, phoneVerifiedAt: null, ...over };
}

beforeEach(() => {
    users = { findById: jest.fn().mockResolvedValue(user()), markPhoneVerified: jest.fn().mockResolvedValue(1) };
    limits = { getRetryAfterSeconds: jest.fn().mockResolvedValue(0), registerFailure: jest.fn(), reset: jest.fn() };
    sms = { requestOtp: jest.fn().mockResolvedValue(undefined), verifyOtp: jest.fn().mockResolvedValue(true), sendMessage: jest.fn() };
    service = new PhoneVerificationService(users as any, limits as any, sms as any);
});

describe("sendCode", () => {
    it("envoie un code et compte 3 limites (60 s, jour/utilisateur, jour/numéro)", async () => {
        const result = await service.sendCode(7);
        expect(sms.requestOtp).toHaveBeenCalledWith(PHONE);
        expect(limits.registerFailure).toHaveBeenCalledTimes(3);
        expect(result.resendAfterSeconds).toBe(60);
    });
    it("refuse sans numéro", async () => {
        users.findById.mockResolvedValue(user({ phoneNumber: null }));
        await expect(service.sendCode(7)).rejects.toThrow("numéro");
        expect(sms.requestOtp).not.toHaveBeenCalled();
    });
    it("refuse si déjà vérifié", async () => {
        users.findById.mockResolvedValue(user({ phoneVerifiedAt: new Date() }));
        await expect(service.sendCode(7)).rejects.toThrow("déjà vérifié");
    });
    it("refuse (429) quand une limite est atteinte, sans envoyer de SMS", async () => {
        limits.getRetryAfterSeconds.mockResolvedValueOnce(45);
        await expect(service.sendCode(7)).rejects.toMatchObject({ statusCode: 429 });
        expect(sms.requestOtp).not.toHaveBeenCalled();
        expect(limits.registerFailure).not.toHaveBeenCalled();
    });
    it("si le SMS ne part pas, le délai de 60 s est annulé", async () => {
        sms.requestOtp.mockRejectedValue(new Error("Mapi en panne"));
        await expect(service.sendCode(7)).rejects.toThrow("Mapi");
        expect(limits.reset).toHaveBeenCalledWith("phone-otp:resend:user:7");
    });
});

describe("verifyCode", () => {
    it("bon code : le numéro est marqué vérifié", async () => {
        const result = await service.verifyCode(7, "123456");
        expect(users.markPhoneVerified).toHaveBeenCalledWith(7, PHONE, expect.any(Date));
        expect(result.phoneVerified).toBe(true);
        expect(limits.reset).toHaveBeenCalledWith("phone-otp:verify:user:7");
    });
    it("mauvais code : erreur 'Code invalide ou expiré' et essai compté", async () => {
        sms.verifyOtp.mockResolvedValue(false);
        await expect(service.verifyCode(7, "000000")).rejects.toThrow("Code invalide ou expiré");
        expect(limits.registerFailure).toHaveBeenCalledTimes(1);
        expect(users.markPhoneVerified).not.toHaveBeenCalled();
    });
    it("trop d'essais : bloqué avant même d'interroger Mapi", async () => {
        limits.getRetryAfterSeconds.mockResolvedValue(600);
        await expect(service.verifyCode(7, "123456")).rejects.toMatchObject({ statusCode: 429 });
        expect(sms.verifyOtp).not.toHaveBeenCalled();
    });
    it("déjà vérifié : réponse positive sans rappeler Mapi", async () => {
        users.findById.mockResolvedValue(user({ phoneVerifiedAt: new Date() }));
        expect((await service.verifyCode(7, "123456")).phoneVerified).toBe(true);
        expect(sms.verifyOtp).not.toHaveBeenCalled();
    });
    it("numéro changé pendant la vérification : on ne valide pas", async () => {
        users.markPhoneVerified.mockResolvedValue(0);
        await expect(service.verifyCode(7, "123456")).rejects.toThrow("a changé");
    });
});

describe("assertVerified", () => {
    it("refuse un numéro non vérifié avec le code PHONE_NOT_VERIFIED", async () => {
        await expect(service.assertVerified(7)).rejects.toMatchObject({ statusCode: 403, details: ["code : PHONE_NOT_VERIFIED"] });
    });
    it("laisse passer un numéro vérifié", async () => {
        users.findById.mockResolvedValue(user({ phoneVerifiedAt: new Date() }));
        await expect(service.assertVerified(7)).resolves.toBeUndefined();
    });
});
