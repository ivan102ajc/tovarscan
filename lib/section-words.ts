// Conservative inflection matching for category names. Leave SKU/model tokens intact.
export function categoryRoot(word: string) {
  if (!/^[а-я]{4,}$/.test(word)) return word;
  const stem = word.replace(/(?:ые|ие|ая|ое|ый|ий|ую|ой|яя|а|и|ы|я|ь|у)$/, "");
  return stem.length >= 3 ? stem : word;
}
