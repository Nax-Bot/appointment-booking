// Ce que d'autres services (rendez-vous, créneaux) demandent au paiement :
// "vérifie auprès de Papi les liens expirés dont la notification n'est jamais arrivée".
// L'interface évite que ces services dépendent directement de PaymentService.
export interface PaymentReconciler {
    // professionalId : seulement les paiements de ce professionnel ; sans lui, tous.
    // Ne lève jamais d'erreur : un problème de réseau avec Papi ne doit pas bloquer une réservation.
    reconcileExpired(professionalId?: number): Promise<void>;
}
