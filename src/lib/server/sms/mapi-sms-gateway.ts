import { SmsGateway } from "@/lib/server/sms/sms-gateway";
import { toLocalPhone } from "@/lib/server/auth/phone";
import { ServiceUnavailableError } from "@/lib/server/http/errors";

const DEFAULT_BASE_URL = "https://messaging.mapi.mg/api";

/**
 * Le vrai envoi de SMS par Mapi
 * Authentification : la clé API "msk_..." dans l'en-tête Token.[Les envois sont en multipart/form-data]
 * Implémentation du gateway SMS pour Mapi
 */
export class MapiSmsGateway implements SmsGateway {
    constructor(
        private apiKey: string,
        private baseUrl: string = DEFAULT_BASE_URL
    ) {}

    /**
     * POST /msg/send : envoie un SMS ordinaire
     * @param {string} phone N° de téléphone au format international +261XXXXXXXXX
     * @param {string} text Le message à envoyer (limité à 160 caractères)
     * @returns {Promise<void>} Promise qui se résout si le SMS a été envoyé
     * @throws {ServiceUnavailableError} Si le service Mapi est indisponible ou refuse l'envoi.
     * 
     */
    async sendMessage(phone: string, text: string): Promise<void> {
        const form = new FormData();
        form.append("Recipient", toLocalPhone(phone));
        form.append("Message", text);
        form.append("Channel", "sms");
        const response = await this.post("/msg/send", form);
        await this.assertSent(response, "envoi du SMS");
    }

    /**
     * POST /otp/request : demande à Mapi d'envoyer un code OTP au numéro.
     * @param {string} phone N° de téléphone au format international +261XXXXXXXXX
     */
    async requestOtp(phone: string): Promise<void> {
        const form = new FormData();
        form.append("Recipient", toLocalPhone(phone));
        form.append("Channel", "sms");
        const response = await this.post("/otp/request", form);
        await this.assertSent(response, "envoi du code OTP");
        console.log(response);
    }

    /**
     * POST /otp/verify : vérifie la validité d'un code OTP
     * @param {string} phone N° de téléphone au format international +261XXXXXXXXX
     * @param {string} code Code OTP à vérifier
     * @returns {Promise<boolean>} Promise qui se résout en true si le code est valide, false sinon
     */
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

    /**
     * Envoie une requête POST à l'API Mapi [fetch avec timeout 10s]
     * @param path Chemin de l'endpoint
     * @param form Données du formulaire
     * @returns Promise résolvant en la réponse de l'API
     * 
     */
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

    /**
     * Vérifie que la réponse de l'API indique un envoi réussi
     * @param response Réponse de l'API
     * @param action Action effectuée
     * @returns Promise résolvant en void
     */
    private async assertSent(response: Response, action: string): Promise<void> {
        // 200 : OK
        if (response.ok) {
            return;
        }
        // 401 : clé API Invalide
        // 409 : Numéro de destinataire mal formé, ou solde d'unités épuisé.
        console.error("[mapi] " + action + " refusé, statut " + response.status);
        throw new ServiceUnavailableError("Impossible d'envoyer le SMS pour le moment. Réessayez plus tard.");
    }
}
