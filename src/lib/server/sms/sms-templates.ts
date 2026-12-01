import { formatLocalDateTime } from "@/lib/server/email/email-templates";

export interface PaymentSmsInfo {
    appointmentId: number;
    serviceName: string;
    startDatetime: Date;
    professionalName: string;
}

// Le SMS envoyé au client quand son paiement est reçu (court : un SMS coûte par tranche de caractères)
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
