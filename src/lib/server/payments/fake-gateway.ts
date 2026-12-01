import { CreatePaymentLinkInput, GatewayCredentials, PaymentGateway, PaymentLink, PaymentLinkStatus } from "./payment-gateway";

// Fausse version pour les tests et le développement sans Papi (PAYMENT_GATEWAY=fake dans .env).
// Elle ne contacte personne : elle renvoie un lien inventé.
export class FakePaymentGateway implements PaymentGateway {
    public calls: CreatePaymentLinkInput[] = [];
    // Pour les tests : l'état à renvoyer pour une référence (ACTIVE par défaut)
    public statuses: Record<string, PaymentLinkStatus> = {};
    public statusCalls: string[] = [];

    async createPaymentLink(credentials: GatewayCredentials, input: CreatePaymentLinkInput): Promise<PaymentLink> {
        this.calls.push(input);
        return {
            paymentUrl: "https://fake-pay.local/" + input.reference,
            notificationToken: "fake-token-" + input.reference,
            expiresAt: new Date(Date.now() + input.validDurationHours * 3600 * 1000),
        };
    }

    async getPaymentLinkStatus(credentials: GatewayCredentials, reference: string): Promise<PaymentLinkStatus> {
        this.statusCalls.push(reference);
        return this.statuses[reference] ?? { linkStatus: "ACTIVE", papiPaymentReference: null, fee: null, paymentMethod: null };
    }
}
