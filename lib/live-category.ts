import { resolveSection, sectionName } from "./category-index";
import { categoryFor } from "./public-sections";
import { categoryRoot } from "./section-words";
import type { Product } from "./types";

// Only navigation hints are local. Never load offers, seller IDs or prices here.
const aliases = new Map(Object.entries({
  телефон: "смартфон", телефоны: "смартфоны", мобильник: "смартфон",
  мышка: "мышь", мышки: "мыши", часики: "часы", часов: "часы",
  айфон: "iphone", эппл: "apple", самсунг: "samsung", галакси: "galaxy",
  сяоми: "xiaomi", редми: "redmi", касио: "casio", лоджитек: "logitech",
  эйрподс: "airpods", макбук: "macbook", про: "pro", макс: "max",
  лего: "lego", найк: "nike", адидас: "adidas", сони: "sony", плейстейшен: "playstation",
  кроссы: "кроссовки", пс5: "playstation 5", ps5: "playstation 5", ps4: "playstation 4",
}));
function words(value: string) {
  // Keep the number attached to its unit, not to an adjacent model number.
  const normal = value.toLowerCase().replaceAll("ё", "е")
    .replace(/(^|[^а-яa-z0-9])(\d+)\s*(гб|gb|тб|tb)(?![а-яa-z0-9])/g,
      (_, left, size, unit) => left + size + (unit === "гб" || unit === "gb" ? "gb" : "tb"));
  return (normal.match(/[а-яa-z0-9]+/g) || [])
    .flatMap(w => (aliases.get(w) ?? w).split(" "));
}
const families: [RegExp, string][] = [
  [/^(?:logitech )?mx (?:master|anywhere)\b|^logitech (?:g|m)\d/, "myshi"],
  [/^(?:apple )?iphone\b|^(?:samsung )?galaxy (?:[sam]\d|z )|^(?:xiaomi )?(?:redmi|poco)\b/, "smartfony"],
  [/^(?:apple )?macbook\b|^(?:asus )?(?:zenbook|vivobook)\b|^(?:lenovo )?thinkpad\b/, "noutbuki"],
  [/^(?:apple )?ipad\b|^(?:samsung )?galaxy tab\b/, "planshety"],
  [/^(?:apple )?airpods\b|^jbl (?:tune|wave|live)\b|^sony w[fh](?:\b|\d)/, "naushniki"],
  [/^jbl (?:flip|charge|go|xtreme)\b/, "portativnaya-akustika"],
  [/^casio\b|^g shock\b/, "chasy"],
  [/^(?:nvidia )?(?:geforce )?(?:gtx|rtx)\b|^(?:amd )?radeon\b/, "videokarty"],
  [/^(?:amd )?ryzen\b|^intel core\b/, "protsessory"],
  [/^(?:apple|huawei|galaxy|samsung galaxy) watch\b/, "umnyye-chasy"],
  [/^(?:sony )?playstation\b|^xbox\b|^nintendo switch\b/, "igrovyye-pristavki"],
  [/^lego\b/, "konstruktory"],
  [/^(?:nike|adidas|new balance|asics|puma) (?:air|zoom|dunk|jordan|samba|gazelle|gel|suede|\d)/, "krossovki"],
];
const kinds = [
  ["kofemolki", "Кофемолки", /(?:^| )кофемолк/],
  ["nabory-tortsevykh-golovok", "Наборы торцевых головок", /(?:^| )набор[а-я]* торцев[а-я]+ голов/],
  ["umnyye-chasy", "Смарт-часы", /(?:^| )(?:смарт|умные) часы(?: |$)/],
] as const;
const translit = new Map(Array.from("абвгдежзийклмнопрстуфхцчшщъыьэюя").map((c,i) =>
  [c, ["a","b","v","g","d","e","zh","z","i","y","k","l","m","n","o","p","r","s","t","u","f","kh","ts","ch","sh","shch","","y","","e","yu","ya"][i]] as const));
function slugWord(w: string) {
  return w.replace(/е/g, (letter, i) => i>0 && /[аеёиоуыэюяьъ]/.test(w[i-1]) ? "ye" : letter)
    .replace(/[а-я]/g, c => translit.get(c) ?? "");
}
function plural(w:string) {
  return w.replace(/(ск|к|г|х)(?:ая|ое|ий)$/,"$1ие").replace(/(?:ый|ой|ая|ое|ую)$/, "ые");
}
function stem(w:string) {
  const shortened = w.replace(/(?:ыми|ими|ого|его|ому|ему|ых|их|ым|им|ом|ем)$/,e=>w.length-e.length>=4?"":e);
  return shortened === w ? categoryRoot(w) : shortened;
}
// Infer a public section, never rewrite the shopper's text. A lone noun has
// no adjective to disambiguate it, so limit inference to regular suffixes.
function inferShelf(terms: string[]) {
  if (!terms.every(w => /^[а-я]{3,}$/.test(w))) return;
  if (terms.length === 1 && !/^[а-я]{2,}(?:ник|чик|щик|тель|метр|омер|атор|скоп|фон|илка|алка|ница)$/.test(terms[0])) return;
  const adjective = (w:string) => /(?:ая|ое|ые|ие|ый|ий|ой|ую)$/.test(w);
  const nouns = terms.filter(w => !adjective(w));
  if (nouns.length !== 1) return;
  const noun = nouns[0];
  const many = noun.replace(/([бвдзлмнпрстфц])а?$/, "$1ы")
    .replace(/([гкхжчшщ])а?$/, "$1и").replace(/[ья]$/, "и");
  return [many, ...terms.filter(adjective).map(plural)].map(slugWord).join("-");
}
// Token boundaries matter: accept KN-8701250 for 87 01 250, never 8701251 or 87012500.
function evidenceFor(p:Product){
  const fields = [p.title,p.characteristics.Бренд||"",p.characteristics.Модель||""];
  const names = fields.map(words);
  const tokens = new Set(names.flat());
  const roots = new Set([...tokens,...Object.values(p.characteristics).flatMap(words)].map(stem));
  const codes = new Set<string>();
  for(const parts of names) {
    for(let i=0;i<parts.length;i++) {
      let joined="";
      for(let j=i;j<parts.length && j<i+5 && /^[a-z0-9]+$/.test(parts[j]);j++){
        joined+=parts[j]; if(j>i && /\d/.test(joined)) codes.add(joined);
      }
    }
  }
  return {tokens,roots,codes};
}
function accepts(extra:string[], p:Product) {
  const {tokens,roots,codes}=evidenceFor(p);
  const all = (w:string) => tokens.has(w) || codes.has(w);
  for (let i=0;i<extra.length;i++) {
    const w=extra[i];
    if (/^\d+$/.test(w) && /^\d+$/.test(extra[i+1]||"")) {
      let number=w;
      while(/^\d+$/.test(extra[i+1]||"")) number+=extra[++i];
      if(!all(number))return false;
      continue;
    }
    if(all(w) || (/^[а-я]{3,}$/.test(w)&&roots.has(stem(w)))) continue;
    if(/^[a-z]{1,4}$/.test(w) && /^\d/.test(extra[i+1]||"") && all(w+extra[i+1])) { i++;continue; }
    return false;
  }
  return true;
}
export function liveCategory(query: string) {
  // Accept display punctuation as token boundaries, never as URL syntax.
  if (!/^[а-яёa-z0-9 «»“”„"()‐‑‒–—−-]{2,160}$/i.test(query)) return;
  const terms=words(query);
  const text=terms.join(" ");
  if(!/[а-яa-z]/.test(text)) return;
  const kind=kinds.find(([, , pattern])=>pattern.test(text));
  // A feature after «с» can itself be a catalog entry (e.g. «с микрофоном»).
  // Prefer the product noun and still require the feature on every offer.
  const withFeature=terms.findIndex(w => w==="с" || w==="со");
  const subject=withFeature>0 ? terms.slice(0,withFeature) : terms;
  const head=subject.join(" ");
  const noun=subject.find(w => inferShelf([w]));
  const inferred=noun && terms.length>1 ? inferShelf([noun]) : undefined;
  const base=kind?.[0] || resolveSection(head) || categoryFor(head) || families.find(([pattern])=>pattern.test(head))?.[1] ||
    (!inferred && withFeature>0 ? resolveSection(text) || categoryFor(text) : "") || "";
  const category=kind?.[1] || sectionName(base) || (base==="umnyye-chasy"?"Смарт-часы":"");
  const roots=new Set(words(category).map(categoryRoot));
  const extra=terms.filter(w=>!roots.has(categoryRoot(w)) && !["для","с","со","и","в","на","из"].includes(w));
  const capacity=(w:string)=>/^\d+(?:gb|tb)$/.test(w);
  const model=extra.filter(w=>/^[a-z0-9]+$/.test(w) && !capacity(w)).join("-");
  const qualifiers=extra.filter(w=>/^[а-я]{3,}$/.test(w));
  let slug=base;
  if(!base) {
    slug=inferShelf(terms) ?? terms.map(w=>w===noun && inferred ? inferred : slugWord(w)).join("-");
  } else if (model && model!==base && /[a-z]/.test(model)) {
    let suffix=model;
    if(base==="smartfony" && /^(?:apple-)?iphone-\d/.test(model))suffix=model.replace(/^(?:apple-)?iphone-/,"");
    if(base==="naushniki") {
      if(/^jbl-tune-/.test(model))slug="besprovodnyye-naushniki";
      suffix=model.replace(/^sony-(wh|wf)(\d)/,"sony-$1-$2");
    }
    if(base==="igrovyye-pristavki")suffix=model.replace(/^sony-playstation-/,"playstation-");
    slug+="-"+suffix;
  } else if (base==="nabory-tortsevykh-golovok" && /^\d+$/.test(model) && qualifiers.includes("предметов")) {
    slug=`nabory-golovok-${model}-predmetov`;
  } else if (!model && qualifiers.length && qualifiers.every(w=>/(?:ая|ое|ые|ие|ый|ий|ой|ую)$/.test(w))) {
    slug+="-"+qualifiers.map(w=>slugWord(plural(w))).join("-");
  }
  if (!/^[a-z0-9][a-z0-9-]{1,125}$/.test(slug)) return;
  return {
    slug,category,freeText:!base,
    broad:!!qualifiers.length || extra.some(capacity) || (!!model && !/[a-z]/.test(model)),
    // A narrow category may not exist. Fall back only if a recognizable empty
    // catalog document was returned, never follow authentication redirects.
    alternate:base ? (slug!==base && !/[a-z]/.test(model) ? base : undefined)
      : inferred!==slug ? inferred : undefined,
    matches(p:Product){
      const title=words(p.title);
      if(model && /^(чехол|накладка|пленка|стекло|ремешок|кабель|футляр|амбушюры|ножки|коврик|адаптер|аккумулятор) /.test(title.join(" ")) && !terms.includes(title[0]))return false;
      return !extra.length || accepts(extra,p);
    },
  };
}
