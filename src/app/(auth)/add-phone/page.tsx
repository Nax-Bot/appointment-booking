"use client";

import { SubmitEvent, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Smartphone } from "lucide-react";
import { useSession } from "@/context/session-context";
import { ApiError, apiPatch, apiPost } from "@/app/_lib/client/api-client";
import { getPhoneError, normalizePhone } from "@/app/_lib/client/validation/phone-validation";
import { formatLocalPhone } from "@/app/_lib/client/format/phone-format";
import Input from "@/components/ui/Input";
import Button from "@/components/ui/Button";
import ErrorMessage from "@/components/ui/ErrorMessage";
import AuthHeading from "@/components/auth/AuthHeading";
import RegisterStepper from "@/components/auth/RegisterStepper";

// Étape 3 de l'inscription : le numéro de téléphone.
// Le numéro donné à l'étape 1 est déjà là : on peut le garder ou le corriger, puis on envoie le code par SMS.
export default function AddPhonePage() {
    const { user, loading, updateUser, logout } = useSession();
    const router = useRouter();

    const [phone, setPhone] = useState<string | null>(null); // null = pas encore initialisé avec celui du compte
    const [touched, setTouched] = useState(false);
    const [submitting, setSubmitting] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");

    // Personne n'est connecté : on ne sait pas de qui est le numéro
    useEffect(() => {
        if (loading === false && user === null) {
            router.replace("/login");
        }
    }, [loading, user, router]);

    if (user === null) {
        return null;
    }

    // Le champ commence avec le numéro du compte (écrit à la malgache)
    const value = phone !== null ? phone : formatLocalPhone(user.phoneNumber);
    const fieldError = touched || value !== "" ? getPhoneError(value) : "";

    async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        setTouched(true);
        setErrorMessage("");

        const normalized = normalizePhone(value);
        if (normalized === null || user === null) {
            return;
        }

        setSubmitting(true);
        try {
            // Numéro changé : on l'enregistre d'abord (il devra être revérifié)
            if (normalized !== user.phoneNumber) {
                await apiPatch("/api/users/me", { phoneNumber: normalized });
                updateUser({ phoneNumber: normalized, phoneVerified: false });
            }
            // Puis le SMS part : étape 4
            await apiPost("/api/users/me/phone/send-code", {});
            router.push("/verify-phone?sent=1");
        } catch (error) {
            if (error instanceof ApiError && error.statusCode === 409 && error.message.includes("déjà vérifié")) {
                updateUser({ phoneVerified: true }); // rien à faire : le layout renvoie vers l'accueil
                return;
            }
            setErrorMessage(error instanceof ApiError ? error.message : "Erreur inattendue");
            setSubmitting(false);
        }
    }

    return (
        <form onSubmit={handleSubmit} noValidate>
            <RegisterStepper step={3} />

            <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-tint text-primary ring-8 ring-tint/50">
                <Smartphone className="h-7 w-7" />
            </div>

            <AuthHeading title="Votre numéro de téléphone">
                Nous vous envoyons un code par SMS pour confirmer ce numéro. Il sert aussi à vous rappeler vos rendez-vous.
            </AuthHeading>

            <ErrorMessage message={errorMessage} />

            <Input
                label="Numéro de téléphone"
                type="tel"
                placeholder="Ex. 034 12 345 67"
                value={value}
                onChange={setPhone}
                onBlur={() => setTouched(true)}
                error={fieldError}
            />

            <Button type="submit" loading={submitting}>
                {submitting ? "Envoi du SMS..." : "Recevoir le code par SMS"}
            </Button>

            <p className="mt-6 border-t border-line pt-4 text-center text-sm">
                <button
                    type="button"
                    onClick={async () => {
                        try {
                            await logout();
                        } catch (error) {
                            console.error(error);
                        }
                    }}
                    className="text-muted hover:text-ink hover:underline"
                >
                    Terminer plus tard (se déconnecter)
                </button>
            </p>
        </form>
    );
}
