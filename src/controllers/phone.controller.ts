import { BaseController } from "@/controllers/base.controller";
import { PhoneVerificationService } from "@/services/phone-verification.service";
import { verifyPhoneCodeSchema } from "@/validations/phone.validation";

export class PhoneController extends BaseController {
    constructor(private phoneVerificationService: PhoneVerificationService) {
        super();
    }

    /**
     * POST /api/users/me/phone/send-code 
     * Envoie un code OTP par SMS au numéro du compte
     * @returns 
     */
    async sendCode() {
        try {
            const session = await this.requireSession();
            const result = await this.phoneVerificationService.sendCode(session.userId);
            return this.ok(result);
        } catch (error) {
            return this.handleError(error);
        }
    }
 
    /**
     * POST /api/users/me/phone/verify-code 
     * @param { number } req { code } vérifie le code reçu
     * @returns 
     */
    async verifyCode(req: Request) {
        try {
            const session = await this.requireSession();
            const data = await this.readAndValidateBody(req, verifyPhoneCodeSchema);
            const result = await this.phoneVerificationService.verifyCode(session.userId, data.code);
            return this.ok(result);
        } catch (error) {
            return this.handleError(error);
        }
    }
}
