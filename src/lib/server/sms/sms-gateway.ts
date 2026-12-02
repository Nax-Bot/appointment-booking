/**
 * INTERFACE SmsGateway
 * Les numéros arrivent toujours au format "+261XXXXXXXXX".
 */
export interface SmsGateway {
    // Envoie un SMS 
    sendMessage(phone: string, text: string): Promise<void>;

    // Envoie un code OTP au numéro (le fournisseur génère et garde le code)
    requestOtp(phone: string): Promise<void>;

    // Vérifie un code OTP : true si bon, false si faux, déjà utilisé ou expiré.
    // Lance une ServiceUnavailableError si le fournisseur est en panne.
    verifyOtp(phone: string, code: string): Promise<boolean>;
}
