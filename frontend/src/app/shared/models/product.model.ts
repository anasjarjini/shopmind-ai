export interface ProductCard {
  id: number;
  name: string;
  brand: string;
  price: number;
  stock: number;
  active: boolean;
  categoryId: number | null;
  categoryName: string | null;
  mainImageUrl: string | null;
  amazonRating: number | null;
  ratingCount: number | null;
}

export interface PageResponse<T> {
  content: T[];
  totalElements: number;
  totalPages: number;
  number: number;
  size: number;
  numberOfElements: number;
  first: boolean;
  last: boolean;
  empty: boolean;
}

export interface ProductImage {
  id: number;
  imageUrl: string;
  position: number;
  variant: string | null;
  sourceResolution: string | null;
}

export interface ProductDetails {
  id: number;
  amazonAsin?: string | null;
  name: string;
  description: string | null;
  brand: string;
  store: string | null;
  price: number;
  stock: number;
  active: boolean;
  categoryId: number | null;
  categoryName: string | null;
  amazonRating: number | null;
  ratingCount: number | null;
  dateFirstAvailable: string | null;
  images: ProductImage[];
}


export interface RecommendedProduct {
  product: ProductCard;
  similarityScore: number;
}

export interface Category {
  id: number;
  name: string;
  description: string | null;
}

export interface ProductImageInput {
  imageUrl: string;
  position: number;
  variant?: string | null;
  sourceResolution?: string | null;
}

export interface AdminProductRequest {
  amazonAsin?: string | null;
  name: string;
  description?: string | null;
  brand: string;
  store?: string | null;
  price: number;
  stock: number;
  active: boolean;
  category: string;
  amazonRating?: number | null;
  ratingCount?: number | null;
  dateFirstAvailable?: string | null;
  images: ProductImageInput[];
}

export interface AdminProductQuery {
  name?: string | null;
  categoryId?: number | null;
  active?: boolean | null;
  page?: number;
  size?: number;
}

export interface ImportProductsResult {
  totalInFile: number;
  imported: number;
  skippedExisting: number;
  skippedDuplicatesInFile: number;
  message: string;
}
