export type OrderStatus =
  | 'PENDING'
  | 'PAID'
  | 'SHIPPED'
  | 'DELIVERED'
  | 'CANCELLED'
  | 'REFUNDED'
  | 'RETURNED';

export type CancelReason =
  | 'CHANGED_MIND'
  | 'PAYMENT_FAILED'
  | 'DELIVERY_DELAY'
  | 'DEFECTIVE'
  | 'NOT_AS_DESCRIBED'
  | 'TECHNICAL';

export type PaymentStatus = 'INITIATED' | 'SUCCEEDED' | 'FAILED';

export interface OrderItem {
  productId: number;
  productName: string;
  quantity: number;
  unitPrice: number;
}

export interface Order {
  id: string;
  status: OrderStatus;
  cancelReason: CancelReason | null;
  total: number;
  createdAt: string;
  items: OrderItem[];
}

export interface PaymentResponse {
  id: string;
  orderId: string;
  provider: string;
  providerRef: string;
  amount: number;
  status: PaymentStatus;
  checkoutUrl: string | null;
}
