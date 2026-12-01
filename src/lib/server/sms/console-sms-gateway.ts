import { SmsGateway } from "@/lib/server/sms/sms-gateway";

// Faux service de SMS pour le développement : tout s'affiche dans la console du serveur, rien ne part.
// Il garde les codes en mémoire pour pouvoir les vérifier. Refusé en production.
export class ConsoleSmsGateway implements SmsGateway {
    private codes = new Map<string, string>();

    constructor(private isProduction: boolean) {}

    async sendMessage(phone: string, text: string): Promise<void> {
        this.assertNotProduction();
        console.log("[SMS FACTICE] À " + phone + " : " + text);
    }

    async requestOtp(phone: string): Promise<void> {
        this.assertNotProduction();
        const code = String(Math.floor(Math.random() * 1000000)).padStart(6, "0");
        this.codes.set(phone, code);
        console.log("[SMS FACTICE] Code OTP pour " + phone + " : " + code);
    }

    async verifyOtp(phone: string, code: string): Promise<boolean> {
        this.assertNotProduction();
        const expected = this.codes.get(phone);
        if (expected === undefined || expected !== code) {
            return false;
        }
        // Un code ne sert qu'une fois
        this.codes.delete(phone);
        return true;
    }

    private assertNotProduction() {
        if (this.isProduction) {
            throw new Error("L'envoi factice de SMS est interdit en production : configurez Mapi (SMS_GATEWAY=mapi et MAPI_API_KEY).");
        }
    }
}
