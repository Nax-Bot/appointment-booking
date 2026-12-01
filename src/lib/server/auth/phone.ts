// Numéros de téléphone malgaches.
// On accepte plusieurs écritures ("034 12 345 67", "0341234567", "+261 34 12 345 67", "261341234567")
// et on range TOUJOURS la même forme dans la base : "+261341234567".

// Préfixes des opérateurs mobiles : 32 (Orange), 33 (Airtel), 34 (Telma), 37 (Orange), 38 (Telma)
const MOBILE_PREFIXES = ["32", "33", "34", "37", "38"];

// Renvoie "+261XXXXXXXXX", ou null si ce n'est pas un numéro mobile malgache valide
export function normalizeMalagasyPhone(input: string): string | null {
    // On enlève espaces, points, tirets et parenthèses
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

    // Il reste 9 chiffres : l'opérateur (2) + le numéro (7)
    if (/^[0-9]{9}$/.test(digits) === false) {
        return null;
    }
    if (MOBILE_PREFIXES.includes(digits.slice(0, 2)) === false) {
        return null;
    }
    return "+261" + digits;
}

// "+261341234567" devient "0341234567" (l'écriture que Mapi montre dans sa documentation)
export function toLocalPhone(e164: string): string {
    return "0" + e164.slice(4);
}
