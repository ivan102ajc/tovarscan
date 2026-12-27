import { offers, products } from "@/lib/mock-data";
import { searchProducts } from "@/lib/search";
import type { Marketplace, Product } from "@/lib/types";

export interface MarketplaceAdapter {
  marketplace: Marketplace;
  search(query: string, demo?: boolean): Promise<Product[]>;
}

class MarketplaceCatalogAdapter implements MarketplaceAdapter {
  constructor(public marketplace: Marketplace) {}

  async search(query: string, demo = false) {
    return searchProducts(
      (demo ? products : offers).filter(
        (product) => product.marketplace === this.marketplace,
      ),
      query,
    );
  }
}

export class WildberriesAdapter extends MarketplaceCatalogAdapter {
  constructor() {
    super("Wildberries");
  }
}
export class OzonAdapter extends MarketplaceCatalogAdapter {
  constructor() {
    super("Ozon");
  }
}
export class YandexMarketAdapter extends MarketplaceCatalogAdapter {
  constructor() {
    super("Яндекс Маркет");
  }
}
export class MegamarketAdapter extends MarketplaceCatalogAdapter {
  constructor() {
    super("Мегамаркет");
  }
}
export class AliExpressAdapter extends MarketplaceCatalogAdapter {
  constructor() {
    super("AliExpress Россия");
  }
}

export const marketplaceAdapters: MarketplaceAdapter[] = [
  new WildberriesAdapter(),
  new OzonAdapter(),
  new YandexMarketAdapter(),
  new MegamarketAdapter(),
  new AliExpressAdapter(),
];
