import { UserRepository } from "@/repositories/user.repository";
import { RateLimitService } from "@/services/rate-limit.service";
import { SmsGateway } from "@/lib/server/sms/sms-gateway";
import {
    PHONE_OTP_RESEND_RULE,
    PHONE_OTP_DAILY_USER_RULE,
    PHONE_OTP_DAILY_PHONE_RULE,
    PHONE_OTP_VERIFY_RULE,
} from "@/lib/server/auth/rate-limit-rules";
import {
    ConflictError,
    ForbiddenError,
    TooManyRequestsError,
    UnauthorizedError,
    ValidationError,
} from "@/lib/server/http/errors";
import { createHash } from "crypto";

// Vérification du numéro de téléphone par un code OTP envoyé par SMS (Mapi).
// Mapi génère et garde le code (valable 15 minutes) ; nous gérons les limites, car un SMS coûte de l'argent.
export class PhoneVerificationService {
    constructor(
        private userRepository: UserRepository,
        private rateLimitService: RateLimitService,
        private smsGateway: SmsGateway
    ) {}

    /**
     * Envoie un code au numéro de l'utilisateur connecté
     * @param userId 
     * @returns 
     */
    async sendCode(userId: number): Promise<{ phoneNumber: string; resendAfterSeconds: number }> {
        const user = await this.getUser(userId);
        const phone = this.requirePhone(user.phoneNumber);

        if (user.phoneVerifiedAt !== null) {
            throw new ConflictError("Votre numéro est déjà vérifié");
        }

        const resendKey = "phone-otp:resend:user:" + userId;
        const dailyUserKey = "phone-otp:daily:user:" + userId;
        const dailyPhoneKey = "phone-otp:daily:phone:" + createHash("sha256").update(phone).digest("hex");

        // On regarde toutes les limites AVANT d'enregistrer quoi que ce soit
        for (const key of [resendKey, dailyUserKey, dailyPhoneKey]) {
            await this.assertNotBlocked(key);
        }

        await this.rateLimitService.registerFailure(resendKey, PHONE_OTP_RESEND_RULE);
        await this.rateLimitService.registerFailure(dailyUserKey, PHONE_OTP_DAILY_USER_RULE);
        await this.rateLimitService.registerFailure(dailyPhoneKey, PHONE_OTP_DAILY_PHONE_RULE);

        try {
            await this.smsGateway.requestOtp(phone);
        } catch (error) {
            // Le SMS n'est pas parti : on ne fait pas attendre 60 secondes pour rien
            await this.rateLimitService.reset(resendKey);
            throw error;
        }

        return { phoneNumber: phone, resendAfterSeconds: 60 };
    }

    // Vérifie le code saisi. Si c'est bon, le numéro devient vérifié.
    async verifyCode(userId: number, code: string): Promise<{ phoneNumber: string; phoneVerified: true }> {
        const user = await this.getUser(userId);
        const phone = this.requirePhone(user.phoneNumber);

        if (user.phoneVerifiedAt !== null) {
            return { phoneNumber: phone, phoneVerified: true };
        }

        const verifyKey = "phone-otp:verify:user:" + userId;
        await this.assertNotBlocked(verifyKey);

        const valid = await this.smsGateway.verifyOtp(phone, code);
        if (valid === false) {
            await this.rateLimitService.registerFailure(verifyKey, PHONE_OTP_VERIFY_RULE);
            throw new ValidationError("Code invalide ou expiré", []);
        }

        // On ne valide que si le numéro n'a pas changé entre-temps (sinon on validerait un autre numéro)
        const changed = await this.userRepository.markPhoneVerified(userId, phone, new Date());
        if (changed === 0) {
            throw new ValidationError("Votre numéro a changé : demandez un nouveau code", []);
        }

        await this.rateLimitService.reset(verifyKey);
        return { phoneNumber: phone, phoneVerified: true };
    }

    // Refuse si le numéro n'est pas vérifié (utilisé avant de réserver et de payer)
    async assertVerified(userId: number): Promise<void> {
        const user = await this.getUser(userId);
        if (user.phoneVerifiedAt === null) {
            throw new ForbiddenError("Vérifiez votre numéro de téléphone avant de continuer.", ["code : PHONE_NOT_VERIFIED"]);
        }
    }

    private async getUser(userId: number) {
        const user = await this.userRepository.findById(userId);
        if (!user) {
            throw new UnauthorizedError("Session invalide");
        }
        return user;
    }

    private requirePhone(phone: string | null): string {
        if (phone === null) {
            throw new ValidationError("Ajoutez d'abord votre numéro de téléphone (PATCH /api/users/me)", []);
        }
        return phone;
    }

    private async assertNotBlocked(key: string): Promise<void> {
        const waitSeconds = await this.rateLimitService.getRetryAfterSeconds(key);
        if (waitSeconds > 0) {
            const minutes = Math.ceil(waitSeconds / 60);
            throw new TooManyRequestsError("Trop de demandes. Réessayez dans " + minutes + " minute(s).", waitSeconds);
        }
    }
}

