"use client";

import Link from "next/link";
import { Smartphone } from "lucide-react";
import { useSession } from "@/context/session-context";

// Bandeau affiché tant que le numéro de téléphone n'est pas vérifié par SMS.
// Sans cette vérification, le backend refuse de réserver et de payer : on prévient avant.
export default function PhoneVerificationBanner() {
    const { user } = useSession();

    if (user === null || user.phoneVerified) {
        return null;
    }

    return (
        <div className="mb-5 flex flex-wrap items-center gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-sm text-amber-900">
            <Smartphone className="h-5 w-5 shrink-0" />
            <p className="min-w-0 flex-1">
                Vérifiez votre numéro de téléphone par SMS pour pouvoir réserver et payer.
            </p>
            <Link
                href="/add-phone"
                className="rounded-lg bg-amber-600 px-3 py-1.5 font-medium text-white transition-colors hover:bg-amber-700"
            >
                Vérifier mon numéro
            </Link>
        </div>
    );
}
