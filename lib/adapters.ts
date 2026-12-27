import { products } from "@/lib/mock-data";
import type { Marketplace, Product } from "@/lib/types";

export interface MarketplaceAdapter {
  marketplace: Marketplace;
  search(query: string): Promise<Product[]>;
}

class MockMarketplaceAdapter implements MarketplaceAdapter {
  constructor(public marketplace: Marketplace) {}

  async search(query: string) {
    void query;
    return products.filter((product) => product.marketplace === this.marketplace);
  }
}

export class WildberriesAdapter extends MockMarketplaceAdapter {
  constructor() { super("Wildberries"); }
}
export class OzonAdapter extends MockMarketplaceAdapter {
  constructor() { super("Ozon"); }
}
export class YandexMarketAdapter extends MockMarketplaceAdapter {
  constructor() { super("Яндекс Маркет"); }
}
export class MegamarketAdapter extends MockMarketplaceAdapter {
  constructor() { super("Мегамаркет"); }
}
export class AliExpressAdapter extends MockMarketplaceAdapter {
  constructor() { super("AliExpress Россия"); }
}

export const marketplaceAdapters: MarketplaceAdapter[] = [
  new WildberriesAdapter(),
  new OzonAdapter(),
  new YandexMarketAdapter(),
  new MegamarketAdapter(),
  new AliExpressAdapter(),
];
