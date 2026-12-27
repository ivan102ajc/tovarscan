export type Marketplace =
  "Wildberries" | "Ozon" | "Яндекс Маркет" | "Мегамаркет" | "AliExpress Россия";

export type Category =
  "Часы" | "Одежда" | "Смартфоны" | "Кроссовки" | "Наушники";

export type Product = {
  id: string;
  title: string;
  description: string;
  category: Category;
  images: string[];
  price: number;
  oldPrice: number;
  discount: number;
  rating: number;
  reviewsCount: number;
  seller: string;
  marketplace: Marketplace;
  deliveryDate: string;
  days: number;
  inStock: boolean;
  returns: string;
  keywords: string;
  reviews: string[];
  deliveryType: string;
  productUrl: string;
  characteristics: Record<string, string>;
  updatedAt: string;
  isNew?: boolean;
  isFreeDelivery?: boolean;
};

export type SortOption =
  | "relevance"
  | "popular"
  | "cheap"
  | "expensive"
  | "discount"
  | "rating"
  | "reviews"
  | "delivery"
  | "new";
