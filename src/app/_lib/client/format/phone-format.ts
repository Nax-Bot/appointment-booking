// « +261341234567 » devient « 034 12 345 67 » (l'écriture que les gens utilisent à Madagascar).
// Si le numéro n'a pas la forme attendue, on le renvoie tel quel.
export function formatLocalPhone(e164: string | null): string {
    if (e164 === null) {
        return "";
    }
    const match = /^\+261([0-9]{2})([0-9]{2})([0-9]{3})([0-9]{2})$/.exec(e164);
    if (match === null) {
        return e164;
    }
    return "0" + match[1] + " " + match[2] + " " + match[3] + " " + match[4];
}
