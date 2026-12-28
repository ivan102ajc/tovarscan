// Frequent categories plus inflection hints. Never send the search string.
export const sections: [string, string, string][] = [
  ["roboty-pylesosy", "Роботы-пылесосы", "робот пылесос"],
  ["korm-dlya-koshek", "Корм для кошек", "корм кош"],
  ["khudi", "Худи", "худи"],
  ["ganteli", "Гантели", "гантел"],
  ["palatki", "Палатки", "палатк"],
  ["trenazhery", "Тренажёры", "тренажер"],
  ["portativnaya-akustika", "Портативная акустика", "колонк"],
  ["elektrosamokaty", "Электросамокаты", "электросамокат"],
  ["stiralnyye-mashiny", "Стиральные машины", "стиральн машин"],
  ["kofemashiny", "Кофемашины", "кофемашин"],
  ["noutbuki", "Ноутбуки", "ноутбук"],
  ["pylesosy", "Пылесосы", "пылесос"],
  ["kofe", "Кофе", "кофе"],
  ["televizory", "Телевизоры", "телевизор"],
  ["velosipedy", "Велосипеды", "велосипед"],
  ["planshety", "Планшеты", "планшет"],
  ["monitory", "Мониторы", "монитор"],
  ["klaviatury", "Клавиатуры", "клавиатур"],
  ["kholodilniki", "Холодильники", "холодильник"],
  ["futbolki", "Футболки", "футболк"],
  ["dzhinsy", "Джинсы", "джинс"],
  ["platya", "Платья", "плать"],
  ["kofevarki", "Кофеварки", "кофеварк"],
  ["knigi", "Книги", "книг"],
  ["chayniki", "Чайники", "чайник"],
  ["fotoapparaty", "Фотоаппараты", "фотоаппарат"],
  ["printery", "Принтеры", "принтер"],
  ["divany", "Диваны", "диван"],
  ["shurupoverty", "Шуруповёрты", "шуруповерт"],
  ["videokarty", "Видеокарты", "видеокарт"],
  ["myshi", "Мыши", "мыш"],
  ["ryukzaki", "Рюкзаки", "рюкзак"],
  ["konstruktory", "Конструкторы", "конструктор"],
  ["mikrofony", "Микрофоны", "микрофон"],
  ["multivarki", "Мультиварки", "мультиварк"],
  ["blendery", "Блендеры", "блендер"],
  ["mikrovolnovye-pechi", "Микроволновки", "микроволнов"],
  ["stiralnye-mashiny", "Стиральные машины", "стиральн"],
  ["posudomoechnye-mashiny", "Посудомоечные машины", "посудомоечн"],
  ["konditsionery", "Кондиционеры", "кондиционер"],
  ["pazly", "Пазлы", "пазл"],
  ["skovorody", "Сковороды", "сковород"],
  ["podushki", "Подушки", "подушк"],
  ["shtany", "Брюки", "штан"],
  ["svitery", "Свитеры", "свитер"],
  ["shorty", "Шорты", "шорт"],
  ["shtory", "Шторы", "штор"],
  ["utyugi", "Утюги", "утюг"],
  ["feny", "Фены", "фен"],
  ["botinki", "Ботинки", "ботинк"],
  ["sapogi", "Сапоги", "сапог"],
  ["shampuni", "Шампуни", "шампун"],
  ["termosy", "Термосы", "термос"],
  ["matrasy", "Матрасы", "матрас"],
  ["stuly", "Стулья", "стул"],
  ["kresla", "Кресла", "кресл"],
  ["stoly", "Столы", "стол"],
  ["ventilyatory", "Вентиляторы", "вентилятор"],
  ["samokaty", "Самокаты", "самокат"],
  ["videoregistratory", "Видеорегистраторы", "видеорегистратор"],
  ["marshrutizatory", "Роутеры", "роутер"],
  ["ssd", "SSD", "ssd"],
  ["protsessory", "Процессоры", "процессор"],
  ["operativnaya-pamyat", "Оперативная память", "оперативн"],
  ["avtoshiny", "Автошины", "шин"],
  ["akkumulyatory", "Аккумуляторы", "аккумулятор"],
  ["chemodany", "Чемоданы", "чемодан"],
  ["zonty", "Зонты", "зонт"],
  ["sumki", "Сумки", "сумк"],
  ["svetilniki", "Светильники", "светильник"],
  ["massazhery", "Массажёры", "массажер"],
  ["osvezhiteli-vozdukha", "Освежители воздуха", "освежител"],
  ["smartfony", "Смартфоны", "смартфон"],
  ["naushniki", "Наушники", "наушник"],
  ["kurtki", "Одежда", "куртк"],
  ["krossovki", "Кроссовки", "кроссовк"],
];
export function categoryFor(query: string) {
  const words = query
    .toLowerCase()
    .replaceAll("ё", "е")
    .split(/[^а-яa-z0-9]+/);
  return sections.find(([, , stems]) =>
    stems.split(" ").every((stem) => words.some((w) => w.startsWith(stem))),
  )?.[0];
}
export function guestKey(
  query: string,
  markets: string[],
  local: { marketplace: string }[],
  matched = "",
) {
  const wb =
    /^(?:(?:wb|вб|wildberries|артикул)\s*[:№-]?\s*)?([1-9]\d{5,9})$/i.exec(
      query.trim(),
    );
  if (
    wb &&
    markets.includes("Wildberries") &&
    !local.some((p) => p.marketplace === "Wildberries")
  )
    return "wb-" + wb[1];
  if (
    !markets.includes("Яндекс Маркет") ||
    local.some((p) => p.marketplace === "Яндекс Маркет")
  )
    return "";
  return matched || categoryFor(query) || "";
}
