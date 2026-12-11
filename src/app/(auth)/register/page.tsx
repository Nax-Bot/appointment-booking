"use client";

import { SubmitEvent, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { useSession } from "@/context/session-context";
import { ApiError } from "@/app/_lib/client/api-client";
import { isEmailValid, getPasswordRuleError } from "@/app/_lib/client/validation/form-validation";
import { getPhoneError } from "@/app/_lib/client/validation/phone-validation";
import { Role, RegisterInput } from "@/types/api";
import Input from "@/components/ui/Input";
import PasswordInput from "@/components/ui/PasswordInput";
import Select from "@/components/ui/Select";
import Button from "@/components/ui/Button";
import ErrorMessage from "@/components/ui/ErrorMessage";
import AuthHeading from "@/components/auth/AuthHeading";
import RegisterStepper from "@/components/auth/RegisterStepper";

export default function RegisterPage() {
    const { register } = useSession();
    const router = useRouter();

    const [role, setRole] = useState<Role>("CLIENT");
    const [firstName, setFirstName] = useState("");
    const [lastName, setLastName] = useState("");
    const [email, setEmail] = useState("");
    const [phoneNumber, setPhoneNumber] = useState("");
    const [password, setPassword] = useState("");

    const [isDisplay, setIsDisplay] = useState(false);

    // "touched" = la personne a déjà quitté le champ : on peut alors afficher son erreur
    const [firstNameTouched, setFirstNameTouched] = useState(false);
    const [lastNameTouched, setLastNameTouched] = useState(false);
    const [emailTouched, setEmailTouched] = useState(false);
    const [phoneTouched, setPhoneTouched] = useState(false);
    const [passwordTouched, setPasswordTouched] = useState(false);

    // submitted = la personne a déjà cliqué sur le bouton : on affiche toutes les erreurs
    const [submitted, setSubmitted] = useState(false);

    const [errorMessage, setErrorMessage] = useState("");
    const [errorDetails, setErrorDetails] = useState<string[]>([]);
    const [submitting, setSubmitting] = useState(false);

    // Une fonction par champ : elle renvoie le message d'erreur, ou "" si tout va bien
    // (mêmes limites que le backend : prénom et nom obligatoires, règle du mot de passe)
    function getFirstNameError(): string {
        if (firstName.trim() === "") {
            return "Le prénom est obligatoire";
        }
        return "";
    }

    function getLastNameError(): string {
        if (lastName.trim() === "") {
            return "Le nom est obligatoire";
        }
        return "";
    }

    function getEmailError(): string {
        if (email.trim() === "") {
            return "L'adresse e-mail est obligatoire";
        }
        if (isEmailValid(email) === false) {
            return "Adresse e-mail invalide.";
        }
        return "";
    }

    // Le numéro est obligatoire : il sera confirmé par SMS aux étapes 3 et 4
    function getPhoneFieldError(): string {
        return getPhoneError(phoneNumber);
    }

    function getPasswordError(): string {
        return getPasswordRuleError(password);
    }

    // L'erreur s'affiche dès qu'on écrit dans le champ, après l'avoir quitté, ou après un clic sur le bouton
    // (un champ resté vide ne crie « obligatoire » qu'après l'avoir visité)
    let firstNameError = "";
    if (firstNameTouched || submitted || firstName !== "") {
        firstNameError = getFirstNameError();
    }
    let lastNameError = "";
    if (lastNameTouched || submitted || lastName !== "") {
        lastNameError = getLastNameError();
    }
    let emailError = "";
    if (emailTouched || submitted || email !== "") {
        emailError = getEmailError();
    }
    let phoneError = "";
    if (phoneTouched || submitted || phoneNumber !== "") {
        phoneError = getPhoneFieldError();
    }
    let passwordError = "";
    if (passwordTouched || submitted || password !== "") {
        passwordError = getPasswordError();
    }

    async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
        event.preventDefault();
        setSubmitted(true);

        // S'il reste une erreur de saisie, on n'envoie rien au backend
        const hasFormError =
            getFirstNameError() !== "" ||
            getLastNameError() !== "" ||
            getEmailError() !== "" ||
            getPhoneFieldError() !== "" ||
            getPasswordError() !== "";
        if (hasFormError) {
            // Les erreurs de champ prennent le relais de l'erreur du serveur
            setErrorMessage("");
            setErrorDetails([]);
            return;
        }

        setSubmitting(true);

        const data: RegisterInput = {
            role: role,
            firstName: firstName,
            lastName: lastName,
            email: email,
            password: password,
            phoneNumber: phoneNumber,
        };

        try {
            const result = await register(data);
            if (result.verificationRequired) {
                // Étape 2 : un code vient d'être envoyé par e-mail
                router.push("/verify-email?email=" + encodeURIComponent(result.email));
            }
            // Sinon (compte déjà vérifié) : le layout (auth) voit l'utilisateur et redirige vers "/"
        } catch (error) {
            if (error instanceof ApiError) {
                setErrorMessage(error.message);
                setErrorDetails(error.details);
                setIsDisplay(true);
            } else {
                setErrorMessage("Erreur inattendue");
                setIsDisplay(true);
            }
        }

        setSubmitting(false);
    }

    return (
        // noValidate : c'est notre code qui valide, pas les bulles du navigateur
        <form onSubmit={handleSubmit} noValidate>
            <RegisterStepper step={1} />
            <AuthHeading title="Créer votre compte">Quelques informations suffisent pour commencer.</AuthHeading>

            <ErrorMessage message={errorMessage} details={errorDetails} isDisplay={isDisplay} />

            <Select
                label="Je suis"
                value={role}
                onChange={(value) => setRole(value as Role)}
                options={[
                    { value: "CLIENT", label: "Un client" },
                    { value: "PROFESSIONAL", label: "Un professionnel" },
                ]}
            />

            {/* Prénom et nom côte à côte */}
            <div className="grid grid-cols-2 gap-4">
                <Input
                    label="Prénom"
                    placeholder="Christian"
                    value={firstName}
                    onChange={setFirstName}
                    onBlur={() => setFirstNameTouched(true)}
                    error={firstNameError}
                />
                <Input
                    label="Nom"
                    placeholder="Randria"
                    value={lastName}
                    onChange={setLastName}
                    onBlur={() => setLastNameTouched(true)}
                    error={lastNameError}
                />
            </div>

            <Input
                label="Adresse e-mail"
                type="email"
                placeholder="Ex. rakoto@gmail.com"
                value={email}
                onChange={setEmail}
                onBlur={() => setEmailTouched(true)}
                error={emailError}
            />

            <Input
                label="Téléphone"
                type="tel"
                placeholder="Ex. 034 12 345 67"
                value={phoneNumber}
                onChange={setPhoneNumber}
                onBlur={() => setPhoneTouched(true)}
                error={phoneError}
            />

            <PasswordInput
                label="Mot de passe"
                value={password}
                onChange={setPassword}
                onBlur={() => setPasswordTouched(true)}
                error={passwordError}
                showStrength={true}
            />

            <Button type="submit" loading={submitting}>
                {submitting ? "Inscription..." : "Continuer"}
            </Button>

            <p className="mt-4 text-center text-sm text-ink">
                Déjà un compte ?{" "}
                <Link href="/login" className="font-medium text-primary hover:underline" >
                    Se connecter
                </Link>
            </p>
        </form>
    );
}