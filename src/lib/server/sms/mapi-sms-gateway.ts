import { SmsGateway } from "@/lib/server/sms/sms-gateway";
import { toLocalPhone } from "@/lib/server/auth/phone";
import { ServiceUnavailableError } from "@/lib/server/http/errors";

const DEFAULT_BASE_URL = "https://messaging.mapi.mg/api";

// Le vrai envoi de SMS par Mapi (https://mapi.mg/documentation).
// Authentification : la clé API "msk_..." dans l'en-tête Token. Les envois sont en multipart/form-data.
export class MapiSmsGateway implements SmsGateway {
    constructor(
        private apiKey: string,
        private baseUrl: string = DEFAULT_BASE_URL
    ) {}

    async sendMessage(phone: string, text: string): Promise<void> {
        const form = new FormData();
        form.append("Recipient", toLocalPhone(phone));
        form.append("Message", text);
        form.append("Channel", "sms");
        const response = await this.post("/msg/send", form);
        await this.assertSent(response, "envoi du SMS");
    }

    async requestOtp(phone: string): Promise<void> {
        const form = new FormData();
        form.append("Recipient", toLocalPhone(phone));
        form.append("Channel", "sms");
        const response = await this.post("/otp/request", form);
        // ATTENTION : la réponse de Mapi contient le code. On ne la lit pas et on ne la renvoie jamais.
        await this.assertSent(response, "envoi du code OTP");
    }

    async verifyOtp(phone: string, code: string): Promise<boolean> {
        const form = new FormData();
        form.append("Recipient", toLocalPhone(phone));
        form.append("Code", code);
        const response = await this.post("/otp/verify", form);

        if (response.ok) {
            return true;
        }
        // 422 : code introuvable (faux ou expiré) ou déjà utilisé. Pour nous, c'est simplement "faux".
        if (response.status === 422) {
            return false;
        }
        console.error("[mapi] vérification OTP : réponse inattendue", response.status);
        throw new ServiceUnavailableError("Le service SMS ne répond pas. Réessayez dans un instant.");
    }

    private async post(path: string, form: FormData): Promise<Response> {
        try {
            return await fetch(this.baseUrl + path, {
                method: "POST",
                headers: { Token: this.apiKey },
                body: form,
                signal: AbortSignal.timeout(10000),
            });
        } catch (error) {
            console.error("[mapi] injoignable", error);
            throw new ServiceUnavailableError("Le service SMS ne répond pas. Réessayez dans un instant.");
        }
    }

    private async assertSent(response: Response, action: string): Promise<void> {
        if (response.ok) {
            return;
        }
        // 401 : clé API fausse. 409 : numéro mal formé OU solde de SMS épuisé. On ne détaille pas à l'utilisateur.
        console.error("[mapi] " + action + " refusé, statut " + response.status);
        throw new ServiceUnavailableError("Impossible d'envoyer le SMS pour le moment. Réessayez plus tard.");
    }
}
