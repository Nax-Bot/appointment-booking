import type { AppointmentRepository } from "@/repositories/appointment.repository";
import type { EmailSender } from "@/lib/server/email/email-sender";
import type { SmsGateway } from "@/lib/server/sms/sms-gateway";
import { buildPaymentConfirmedSms } from "@/lib/server/sms/sms-templates";
import {
    buildAppointmentConfirmedEmail,
    buildAppointmentCancelledEmail,
    type AppointmentEmailInfo,
} from "@/lib/server/email/email-templates";

// Qui a annulé un rendez-vous
export type CancelledBy = "CLIENT" | "PROFESSIONAL" | "SYSTEM";

// Envoie les emails liés aux rendez-vous.
// RÈGLE IMPORTANTE : un email qui échoue ne doit JAMAIS faire échouer l'opération principale
// (un paiement reçu reste valable même si le serveur d'emails est en panne). Les erreurs sont seulement affichées.
export class AppointmentNotifier {
    /**
     * Parameter Properties
     * @param appointmentRepository 
     * @param emailSender 
     * @param smsGateway 
     */
    constructor(
        private appointmentRepository: AppointmentRepository,
        private emailSender: EmailSender,
        private smsGateway?: SmsGateway
    ) {}

    /**
     * Notifie les parties prenantes d'une confirmation de rendez-vous.
     * @param {number} appointmentId 
     * @returns 
     */
    async notifyConfirmed(appointmentId: number): Promise<void> {
        try {
            const data = await this.load(appointmentId);
            if (data === null) return;

            await this.emailSender.sendNotification(data.clientEmail, buildAppointmentConfirmedEmail(data.info, "CLIENT"));
            await this.emailSender.sendNotification(data.professionalEmail, buildAppointmentConfirmedEmail(data.info, "PROFESSIONAL"));
        } catch (error) {
            console.error("[email] confirmation de rendez-vous non envoyée", appointmentId, error);
        }

        // Le SMS est indépendant de l'email : si l'un échoue, l'autre part quand même
        await this.sendPaymentSms(appointmentId);
    }

    /**
     * Envoie un SMS de confirmation de paiement au client.
     * Jamais bloquant : une erreur est seulement affichée.
     * On n'écrit qu'à un numéro vérifié (un numéro non vérifié pourrait être celui de quelqu'un d'autre).
     * @param {number} appointmentId 
     * @returns 
     */
    private async sendPaymentSms(appointmentId: number): Promise<void> {
        if (!this.smsGateway) return;
        try {
            const data = await this.load(appointmentId);
            if (data === null || !data.clientPhone || !data.clientPhoneVerified) return;

            await this.smsGateway.sendMessage(data.clientPhone, buildPaymentConfirmedSms(data.info));
        } catch (error) {
            console.error("[sms] confirmation de paiement non envoyée", appointmentId, error);
        }
    }

    /**
     * Notifie les parties prenantes d'une annulation de rendez-vous.
     * @param {number} appointmentId 
     * @param {CancelledBy} cancelledBy 
     * @returns 
     */
    async notifyCancelled(appointmentId: number, cancelledBy: CancelledBy): Promise<void> {
        try {
            const data = await this.load(appointmentId);
            if (data === null) return;

            // On ne prévient pas la personne qui vient d'annuler elle-même
            if (cancelledBy !== "CLIENT") {
                await this.emailSender.sendNotification(data.clientEmail, buildAppointmentCancelledEmail(data.info, "CLIENT", cancelledBy));
            }
            if (cancelledBy !== "PROFESSIONAL") {
                await this.emailSender.sendNotification(data.professionalEmail, buildAppointmentCancelledEmail(data.info, "PROFESSIONAL", cancelledBy));
            }
        } catch (error) {
            console.error("[email] annulation de rendez-vous non envoyée", appointmentId, error);
        }
    }

    /**
     * Charge le rendez-vous. Renvoie null s'il n'y a personne à prévenir côté client (rendez-vous d'invité).
     * @param {number} appointmentId 
     * @returns 
     */
    private async load(appointmentId: number) {
        const row = await this.appointmentRepository.findForNotification(appointmentId);
        if (!row || !row.client) {
            return null;
        }

        const info: AppointmentEmailInfo = {
            appointmentId: row.id,
            serviceName: row.service.name,
            startDatetime: row.startDatetime,
            professionalName: row.professional.user.firstName + " " + row.professional.user.lastName,
            clientName: row.client.user.firstName + " " + row.client.user.lastName,
            reason: row.cancellationReason,
        };
        return {
            info,
            clientEmail: row.client.user.email,
            clientPhone: row.client.user.phoneNumber,
            clientPhoneVerified: Boolean(row.client.user.phoneVerifiedAt),
            professionalEmail: row.professional.user.email,
        };
    }
}
