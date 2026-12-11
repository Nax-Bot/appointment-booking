import { ServiceUnavailableError, ValidationError } from "../http/errors";
import {
    CreatePaymentLinkInput,
    GatewayCredentials,
    PaymentGateway,
    PaymentLink,
    PaymentLinkStatus,
    LinkStatus,
} from "./payment-gateway";

const PAPI_PAYMENT_LINKS_URL = "https://app.papi.mg/engine/api/payment-links";

export class PapiGateway implements PaymentGateway {
    /**
     * Crée un lien de paiement auprès de Papi
     * @param {GatewayCredentials} credentials 
     * @param {CreatePaymentLinkInput} input 
     * @returns {Promise<PaymentLink>} 
     */
    async createPaymentLink(credentials: GatewayCredentials, input: CreatePaymentLinkInput): Promise<PaymentLink> {
        const body: Record<string, unknown> = {
            clientName: input.clientName,
            amount: input.amount,
            reference: input.reference,
            description: input.description.slice(0, 255),
            notificationUrl: input.notificationUrl,
            validDuration: input.validDurationHours,
        };
        if (input.payerEmail !== undefined) body.payerEmail = input.payerEmail;
        if (input.successUrl !== undefined) body.successUrl = input.successUrl;
        if (input.failureUrl !== undefined) body.failureUrl = input.failureUrl;

        let response: Response;
        try {
            response = await fetch(PAPI_PAYMENT_LINKS_URL, {
                method: "POST",
                headers: { "Content-Type": "application/json", Token: credentials.apiKey },
                body: JSON.stringify(body),
                // On n'attend pas indéfiniment la réponse de Papi
                signal: AbortSignal.timeout(15000),
            });
        } catch (error) {
            throw new ServiceUnavailableError("Le service de paiement ne répond pas");
        }

        // On lit le texte d'abord : une erreur peut ne pas être du JSON
        const text = await response.text();
        let json: any = null;
        try {
            json = JSON.parse(text);
        } catch (error) {
            json = null;
        }

        if (response.ok === false) {
            // Erreur de Papi : { "error": { "code": ..., "message": ... } }
            // On affiche le détail dans la console serveur, pas au client.
            console.error("Papi a refusé la demande de paiement", response.status, text);
            if (response.status >= 400 && response.status < 500) {
                throw new ValidationError("Le service de paiement a refusé la demande", [
                    json?.error?.message ?? "Erreur " + response.status,
                ]);
            }
            throw new ServiceUnavailableError("Le service de paiement est indisponible");
        }

        const data = json?.data;
        if (!data || typeof data.paymentLink !== "string" || typeof data.notificationToken !== "string") {
            console.error("Réponse Papi inattendue", text);
            throw new ServiceUnavailableError("Réponse inattendue du service de paiement");
        }

        return {
            paymentUrl: data.paymentLink,
            notificationToken: data.notificationToken,
            expiresAt: new Date(data.linkExpirationDateTime),
        };
    }

    /**
     * Relit un lien : GET /engine/api/payment-links/{notre référence}
     * Récupère le statut d'un lien de paiement auprès de Papi
     * @param {GatewayCredentials} credentials 
     * @param {string} reference 
     * @returns {Promise<PaymentLinkStatus>}
     */
    async getPaymentLinkStatus(credentials: GatewayCredentials, reference: string): Promise<PaymentLinkStatus> {
        let response: Response;
        try {
            response = await fetch(PAPI_PAYMENT_LINKS_URL + "/" + encodeURIComponent(reference), {
                method: "GET",
                headers: { Token: credentials.apiKey },
                signal: AbortSignal.timeout(15000),
            });
        } catch (error) {
            throw new ServiceUnavailableError("Le service de paiement ne répond pas");
        }

        if (response.status === 404) {
            return { linkStatus: "NOT_FOUND", papiPaymentReference: null, fee: null, paymentMethod: null };
        }

        const text = await response.text();
        if (response.ok === false) {
            console.error("Papi a refusé la relecture du lien", response.status, text);
            throw new ServiceUnavailableError("Le service de paiement est indisponible");
        }

        let data: any = null;
        try {
            data = JSON.parse(text)?.data ?? null;
        } catch (error) {
            data = null;
        }
        if (data === null || typeof data.linkStatus !== "string") {
            console.error("Réponse Papi inattendue à la relecture", text);
            throw new ServiceUnavailableError("Réponse inattendue du service de paiement");
        }

        const known: LinkStatus[] = ["PAID", "ACTIVE", "EXPIRED", "DISABLED"];
        const upper = data.linkStatus.toUpperCase();
        const linkStatus: LinkStatus = (known as string[]).includes(upper) ? (upper as LinkStatus) : "UNKNOWN";

        return {
            linkStatus: linkStatus,
            papiPaymentReference: typeof data.papiPaymentReference === "string" ? data.papiPaymentReference : null,
            fee: typeof data.fee === "number" ? data.fee : null,
            paymentMethod: typeof data.paymentMethod === "string" ? data.paymentMethod : null,
        };
    }
}
