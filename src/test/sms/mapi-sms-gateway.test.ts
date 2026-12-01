import { MapiSmsGateway } from "../../lib/server/sms/mapi-sms-gateway";
import { ConsoleSmsGateway } from "../../lib/server/sms/console-sms-gateway";

const PHONE = "+261341234567";
let fetchMock: jest.Mock;
let gateway: MapiSmsGateway;

function reply(status: number) {
    return Promise.resolve({ ok: status >= 200 && status < 300, status } as Response);
}

beforeEach(() => {
    fetchMock = jest.fn();
    (global as any).fetch = fetchMock;
    gateway = new MapiSmsGateway("msk_test", "https://mapi.test/api");
    jest.spyOn(console, "error").mockImplementation(() => {});
});

describe("MapiSmsGateway", () => {
    it("envoie un SMS : bonne adresse, clé dans Token, numéro au format local", async () => {
        fetchMock.mockReturnValue(reply(200));
        await gateway.sendMessage(PHONE, "Bonjour");
        const [url, init] = fetchMock.mock.calls[0];
        expect(url).toBe("https://mapi.test/api/msg/send");
        expect(init.headers).toEqual({ Token: "msk_test" });
        const form = init.body as FormData;
        expect(form.get("Recipient")).toBe("0341234567");
        expect(form.get("Message")).toBe("Bonjour");
        expect(form.get("Channel")).toBe("sms");
    });
    it("demande un OTP sans jamais renvoyer le code", async () => {
        fetchMock.mockReturnValue(reply(200));
        await expect(gateway.requestOtp(PHONE)).resolves.toBeUndefined();
        expect(fetchMock.mock.calls[0][0]).toBe("https://mapi.test/api/otp/request");
    });
    it("verifyOtp : 200 = vrai, 422 = faux (faux code, expiré ou déjà utilisé)", async () => {
        fetchMock.mockReturnValueOnce(reply(200)).mockReturnValueOnce(reply(422));
        expect(await gateway.verifyOtp(PHONE, "123456")).toBe(true);
        expect(await gateway.verifyOtp(PHONE, "000000")).toBe(false);
        const form = fetchMock.mock.calls[0][1].body as FormData;
        expect(form.get("Code")).toBe("123456");
    });
    it("verifyOtp : 401 ou panne = erreur de service, pas un 'faux code'", async () => {
        fetchMock.mockReturnValueOnce(reply(401));
        await expect(gateway.verifyOtp(PHONE, "123456")).rejects.toThrow("service SMS");
        fetchMock.mockRejectedValueOnce(new Error("réseau"));
        await expect(gateway.verifyOtp(PHONE, "123456")).rejects.toThrow("service SMS");
    });
    it("envoi refusé (409 : solde épuisé ou numéro mal formé) : erreur de service", async () => {
        fetchMock.mockReturnValue(reply(409));
        await expect(gateway.sendMessage(PHONE, "x")).rejects.toThrow("SMS");
        await expect(gateway.requestOtp(PHONE)).rejects.toThrow("SMS");
    });
});

describe("ConsoleSmsGateway", () => {
    it("le code factice se vérifie une seule fois", async () => {
        const log = jest.spyOn(console, "log").mockImplementation(() => {});
        const fake = new ConsoleSmsGateway(false);
        await fake.requestOtp(PHONE);
        const code = String(log.mock.calls[0][0]).match(/: (\d{6})$/)![1];
        expect(await fake.verifyOtp(PHONE, "999999" === code ? "111111" : "999999")).toBe(false);
        expect(await fake.verifyOtp(PHONE, code)).toBe(true);
        expect(await fake.verifyOtp(PHONE, code)).toBe(false);
    });
    it("refuse de fonctionner en production", async () => {
        await expect(new ConsoleSmsGateway(true).sendMessage(PHONE, "x")).rejects.toThrow("production");
    });
});
