import { prisma } from "@/lib/server/db/prisma";
import { Prisma } from "@/generated/prisma/client";


/**
 * ENREGISTREMENT DES 
 */
export class PaymentAccountRepository {
    /**
     * La boutique ACTIVE d'un professionnel (null s'il n'en a pas)
     * @param professionalId 
     * @param db 
     * @returns 
     */
    async findActiveByProfessional(professionalId: number, db?: Prisma.TransactionClient) {
        const client: Prisma.TransactionClient = db ?? prisma;
        return client.paymentAccount.findFirst({
            where: { professionalId: professionalId, status: "ACTIVE" },
            orderBy: { id: "desc" },
        });
    }

    /**
     * Une boutique par son identifiant (active ou retirée : une notification tardive doit rester vérifiable)
     * @param id 
     * @param db 
     * @returns 
     */
    async findById(id: number, db?: Prisma.TransactionClient) {
        const client: Prisma.TransactionClient = db ?? prisma;
        return client.paymentAccount.findUnique({ where: { id: id } });
    }

    /**
     * Passe toutes les boutiques ACTIVE du professionnel à RETIRED
     * @param professionalId 
     * @param when 
     * @param db 
     * @returns 
     */
    async retireActive(professionalId: number, when: Date, db?: Prisma.TransactionClient) {
        const client: Prisma.TransactionClient = db ?? prisma;
        return client.paymentAccount.updateMany({
            where: { professionalId: professionalId, status: "ACTIVE" },
            data: { status: "RETIRED", retiredAt: when },
        });
    }

    /**
     * Creation de compte de payment
     * @param data 
     * @param db 
     * @returns 
     */
    async create(
        data: { professionalId: number; boutiqueCode: string; apiKeyEnc: string; webhookSecretEnc: string },
        db?: Prisma.TransactionClient
    ) {
        const client: Prisma.TransactionClient = db ?? prisma;
        return client.paymentAccount.create({ data: data });
    }
}
