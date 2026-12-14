/** Canonical registration name: normalize spaces and title-case each whitespace-separated word. */
export function normalizeRegistrationName(value) {
  return value.trim().split(/\s+/u).map(word => {
    const letters = Array.from(word.toLocaleLowerCase('id-ID'));
    return letters.length ? letters[0].toLocaleUpperCase('id-ID') + letters.slice(1).join('') : '';
  }).join(' ');
}
