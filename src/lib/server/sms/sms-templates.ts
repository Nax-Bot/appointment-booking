import { formatLocalDateTime } from "@/lib/server/email/email-templates";

export interface PaymentSmsInfo {
    appointmentId: number;
    serviceName: string;
    startDatetime: Date;
    professionalName: string;
}

/**
 * Construit le texte du SMS de confirmation de paiement.
 * @param info 
 * @returns {string} Le texte du SMS à envoyer au client
 */
export function buildPaymentConfirmedSms(info: PaymentSmsInfo): string {
    return (
        "Paiement reçu. RDV confirmé : " +
        info.serviceName +
        " avec " +
        info.professionalName +
        ", " +
        formatLocalDateTime(info.startDatetime) +
        ". Réf. #" +
        info.appointmentId
    );
}
