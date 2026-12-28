export type Marketplace =
  "Wildberries" | "Ozon" | "Яндекс Маркет" | "Мегамаркет" | "AliExpress Россия";

export type Category =
  "Часы" | "Одежда" | "Смартфоны" | "Кроссовки" | "Наушники";

export type SizeOption = {
  label: string;
  measurements: Record<string, string>;
};
export type Product = {
  sizes?: SizeOption[];
  gallery?: string[];
  sellerDescription?: string;
  guestSource?: string;
  publicCard?: string;
  extraTraits?: Record<string, string>;
  id: string;
  title: string;
  description: string;
  category: string;
  online?: boolean;
  feedbackCount?: number | null;
  images: string[];
  sourceId?: string;
  priceNote?: string;
  ratingsCount?: number | null;
  isSnapshot?: boolean;
  indexed?: boolean;
  price: number | null;
  oldPrice: number | null;
  discount: number;
  rating: number | null;
  reviewsCount: number | null;
  seller: string;
  marketplace: Marketplace;
  deliveryDate: string;
  days: number | null;
  inStock: boolean | null;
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
