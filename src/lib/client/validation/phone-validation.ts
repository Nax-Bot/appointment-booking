// Vérification d'un numéro de téléphone mobile malgache, avec les mêmes règles que le backend.
// On accepte plusieurs écritures : « 034 12 345 67 », « 0341234567 », « +261 34 12 345 67 », « 261341234567 ».

// Préfixes des opérateurs mobiles : 32 (Orange), 33 (Airtel), 34 (Telma), 37 (Orange), 38 (Telma)
const MOBILE_PREFIXES = ["32", "33", "34", "37", "38"];

// Renvoie « +261XXXXXXXXX », ou null si ce n'est pas un numéro mobile malgache valide
export function normalizePhone(input: string): string | null {
    let digits = input.replace(/[\s.\-()]/g, "");

    if (digits.startsWith("+261")) {
        digits = digits.slice(4);
    } else if (digits.startsWith("00261")) {
        digits = digits.slice(5);
    } else if (digits.startsWith("261")) {
        digits = digits.slice(3);
    } else if (digits.startsWith("0")) {
        digits = digits.slice(1);
    } else {
        return null;
    }

    if (/^[0-9]{9}$/.test(digits) === false) {
        return null;
    }
    if (MOBILE_PREFIXES.includes(digits.slice(0, 2)) === false) {
        return null;
    }
    return "+261" + digits;
}

// Le message d'erreur à afficher sous le champ, ou "" si le numéro est bon
export function getPhoneError(input: string): string {
    if (input.trim() === "") {
        return "Le numéro de téléphone est obligatoire";
    }
    if (normalizePhone(input) === null) {
        return "Numéro invalide : indiquez un numéro mobile malgache (ex. 034 12 345 67)";
    }
    return "";
}
