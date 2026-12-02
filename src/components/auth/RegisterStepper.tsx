// La barre de progression de l'inscription : 4 traits et le nom de l'étape en cours.
// Étape 1 : création du compte, 2 : vérification de l'e-mail, 3 : numéro de téléphone, 4 : code SMS.
export const REGISTER_STEPS = ["Création du compte", "Vérification de l'e-mail", "Numéro de téléphone", "Code SMS"];

export default function RegisterStepper({ step }: { step: 1 | 2 | 3 | 4 }) {
    return (
        <div className="mb-8" role="progressbar" aria-valuemin={1} aria-valuemax={4} aria-valuenow={step} aria-label="Progression de l'inscription">
            <div className="flex gap-2">
                {REGISTER_STEPS.map((label, index) => (
                    <span
                        key={label}
                        className={
                            "h-1 flex-1 rounded-full transition-colors duration-500 " +
                            (index < step ? "bg-primary" : "bg-line")
                        }
                    />
                ))}
            </div>
            <div className="mt-2 flex items-center justify-between text-xs">
                <span className="font-semibold text-primary">{REGISTER_STEPS[step - 1]}</span>
                <span className="font-medium text-muted tabular-nums">{step} / 4</span>
            </div>
        </div>
    );
}
