"use client";

import { Suspense, useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { MessageSquareText } from "lucide-react";
import { useSession } from "@/context/session-context";
import { ApiError, apiPost } from "@/app/_lib/client/api-client";
import { formatLocalPhone } from "@/app/_lib/client/format/phone-format";
import CodeInput, { CODE_LENGTH } from "@/components/auth/CodeInput";
import Button from "@/components/ui/Button";
import ErrorMessage from "@/components/ui/ErrorMessage";
import SuccessMessage from "@/components/ui/SuccessMessage";
import AuthHeading from "@/components/auth/AuthHeading";
import RegisterStepper from "@/components/auth/RegisterStepper";

// Même délai que le backend : pas de nouveau SMS avant 60 secondes
const RESEND_DELAY_SECONDS = 60;
// Le code SMS reste valable 15 minutes
const CODE_LIFETIME_MINUTES = 15;

function emptyDigits(): string[] {
    return new Array<string>(CODE_LENGTH).fill("");
}

export default function VerifyPhonePage() {
    return (
        <Suspense fallback={null}>
            <VerifyPhoneForm />
        </Suspense>
    );
}

// Étape 4 de l'inscription : le code reçu par SMS
function VerifyPhoneForm() {
    const { user, loading, updateUser } = useSession();
    const router = useRouter();
    const params = useSearchParams();

    // On arrive de l'étape 3 : le SMS vient de partir, on attend 60 s avant de proposer « Renvoyer »
    const justSent = params.get("sent") === "1";

    const [digits, setDigits] = useState<string[]>(emptyDigits());
    const [focusSignal, setFocusSignal] = useState(0);
    const [submitting, setSubmitting] = useState(false);
    const [resending, setResending] = useState(false);
    const [locked, setLocked] = useState(false);
    const [errorMessage, setErrorMessage] = useState("");
    const [infoMessage, setInfoMessage] = useState("");
    const [cooldown, setCooldown] = useState(justSent ? RESEND_DELAY_SECONDS : 0);

    const rowRef = useRef<HTMLDivElement>(null);

    useEffect(() => {
        if (loading === false && user === null) {
            router.replace("/login");
        }
    }, [loading, user, router]);

    // Le compte à rebours du bouton « Renvoyer le code »
    useEffect(() => {
        if (cooldown <= 0) {
            return;
        }
        const timer = setTimeout(() => setCooldown((value) => value - 1), 1000);
        return () => clearTimeout(timer);
    }, [cooldown]);

    function shake() {
        const row = rowRef.current;
        if (row === null || typeof row.animate !== "function") {
            return;
        }
        row.animate(
            [
                { transform: "translateX(0)" },
                { transform: "translateX(-8px)" },
                { transform: "translateX(8px)" },
                { transform: "translateX(-5px)" },
                { transform: "translateX(5px)" },
                { transform: "translateX(0)" },
            ],
            { duration: 360, easing: "ease-in-out" }
        );
    }

    async function submit(code: string) {
        if (submitting || locked) {
            return;
        }
        setSubmitting(true);
        try {
            await apiPost("/api/users/me/phone/verify-code", { code });
            // Terminé : le layout (auth) voit un numéro vérifié et envoie vers l'accueil
            updateUser({ phoneVerified: true });
            return;
        } catch (error) {
            if (error instanceof ApiError) {
                if (error.statusCode === 429) {
                    setLocked(true);
                }
                setErrorMessage(
                    error.statusCode === 400
                        ? "Code incorrect ou expiré. Vérifiez-le ou demandez-en un nouveau."
                        : error.message
                );
            } else {
                setErrorMessage("Erreur inattendue");
            }
            shake();
            setInfoMessage("");
            setDigits(emptyDigits());
            setFocusSignal((value) => value + 1);
        }
        setSubmitting(false);
    }

    function handleDigitsChange(next: string[]) {
        setDigits(next);
        setErrorMessage("");
        const code = next.join("");
        // Dès que les 6 chiffres sont là, on vérifie tout seul
        if (code.length === CODE_LENGTH) {
            submit(code);
        }
    }

    async function handleResend() {
        if (cooldown > 0 || resending) {
            return;
        }
        setResending(true);
        setErrorMessage("");
        setInfoMessage("");
        try {
            await apiPost("/api/users/me/phone/send-code", {});
            setInfoMessage("Un nouveau SMS vient d'être envoyé.");
            setLocked(false);
            setDigits(emptyDigits());
            setFocusSignal((value) => value + 1);
            setCooldown(RESEND_DELAY_SECONDS);
        } catch (error) {
            if (error instanceof ApiError && error.statusCode === 429 && error.retryAfterSeconds !== null) {
                setCooldown(Math.min(error.retryAfterSeconds, 60));
            }
            setErrorMessage(error instanceof ApiError ? error.message : "Erreur inattendue");
        }
        setResending(false);
    }

    if (user === null) {
        return null;
    }

    const code = digits.join("");
    const complete = code.length === CODE_LENGTH;
    const phoneText = formatLocalPhone(user.phoneNumber);

    return (
        <div>
            <RegisterStepper step={4} />

            <div className="mb-5 flex h-14 w-14 items-center justify-center rounded-2xl bg-tint text-primary ring-8 ring-tint/50">
                <MessageSquareText className="h-7 w-7" />
            </div>

            <AuthHeading title="Entrez le code reçu par SMS">
                Nous avons envoyé un code à 6 chiffres au <span className="font-semibold whitespace-nowrap text-ink">{phoneText}</span>. Il est
                valable {CODE_LIFETIME_MINUTES} minutes.
            </AuthHeading>

            <SuccessMessage message={infoMessage} />
            <ErrorMessage message={errorMessage} />

            <div ref={rowRef} className="mb-6">
                <CodeInput
                    digits={digits}
                    onChange={handleDigitsChange}
                    disabled={submitting || locked}
                    hasError={errorMessage !== ""}
                    focusSignal={focusSignal}
                />
            </div>

            <Button loading={submitting} disabled={complete === false || locked} onClick={() => submit(code)}>
                {submitting ? "Vérification..." : "Vérifier mon numéro"}
            </Button>

            <div className="mt-5 text-center text-sm text-ink">
                <p className="text-muted">Le SMS peut mettre quelques instants à arriver.</p>
                <button
                    type="button"
                    onClick={handleResend}
                    disabled={cooldown > 0 || resending}
                    className="mt-2 font-medium text-primary transition-opacity hover:underline disabled:cursor-not-allowed disabled:no-underline disabled:opacity-50"
                >
                    {resending ? "Envoi..." : cooldown > 0 ? "Renvoyer le code dans " + cooldown + " s" : "Renvoyer le code"}
                </button>
            </div>

            <p className="mt-6 flex justify-center border-t border-line pt-4 text-sm">
                <Link href="/add-phone" className="text-muted hover:text-ink hover:underline">
                    Changer de numéro
                </Link>
            </p>
        </div>
    );
}
