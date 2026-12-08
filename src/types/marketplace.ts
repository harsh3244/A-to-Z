export type UserRole = 'buyer' | 'seller' | 'management' | 'admin';
export type SellerType = 'Manufacturer' | 'Factory Direct' | 'Authorized Brand';
export type ProductCategory = 'Audio' | 'Kitchen' | 'Workspace' | 'Lighting' | 'Peripherals';
export type ProductStatus = 'active' | 'draft' | 'archived';
export type PaymentMethod = 'card' | 'upi' | 'cod';
export type PaymentStatus = 'paid' | 'cod_pending' | 'refunded';
export type OrderStatus =
  | 'confirmed'
  | 'packed'
  | 'shipped'
  | 'delivered'
  | 'cancelled'
  | 'disputed'
  | 'refunded';
export type DisputeReason =
  | 'Item Damaged'
  | 'Not As Described'
  | 'Late Delivery'
  | 'Wrong Item';
export type DisputeStatus =
  | 'open'
  | 'under_review'
  | 'resolved_refund'
  | 'resolved_release';
export type PayoutStatus = 'pending' | 'processing' | 'paid' | 'held';
export type ManagementRequestStatus = 'pending' | 'approved' | 'rejected';
export type ManagementRoleTitle =
  | 'Operations Manager'
  | 'Dispute Adjudicator'
  | 'Payout Auditor'
  | 'Catalog Moderator';

export interface UserProfile {
  uid: string;
  displayName: string;
  email: string;
  role: UserRole;
  phone?: string;
  defaultAddress?: string;
  managementRoleTitle?: string;
  createdAt: string;
  updatedAt: string;
}

export interface CartItem {
  productId: string;
  shopId: string;
  sellerId: string;
  shopName: string;
  title: string;
  unitPrice: number;
  quantity: number;
  imageUrl: string;
  maxStock: number;
}

export interface Shop {
  id: string;
  ownerId: string;
  name: string;
  sellerType: SellerType;
  city: string;
  country: string;
  description: string;
  returnPolicyDays: number;
  ratingAvg: number;
  ratingCount: number;
  status: 'active' | 'suspended';
  createdAt: string;
  updatedAt: string;
}

export interface Product {
  id: string;
  shopId: string;
  sellerId: string;
  shopName: string;
  shopRatingAvg: number;
  title: string;
  sku: string;
  category: ProductCategory;
  description: string;
  price: number;
  compareAtPrice?: number;
  stock: number;
  imageUrl: string;
  images?: string[];
  specs: string[];
  status: ProductStatus;
  soldCount: number;
  createdAt: string;
  updatedAt: string;
}

export interface OrderItem {
  productId: string;
  title: string;
  unitPrice: number;
  quantity: number;
  imageUrl: string;
}

export interface Order {
  id: string;
  orderNumber: string;
  buyerId: string;
  buyerName: string;
  sellerId: string;
  shopId: string;
  shopName: string;
  itemCount: number;
  itemsSummary: string;
  items: OrderItem[];
  subtotal: number;
  shippingFee: number;
  platformFee: number;
  totalAmount: number;
  paymentMethod: PaymentMethod;
  paymentStatus: PaymentStatus;
  shippingAddress: string;
  shippingPhone: string;
  trackingCode: string;
  status: OrderStatus;
  hasReviewed: boolean;
  createdAt: string;
  updatedAt: string;
}

export interface Review {
  id: string;
  orderId: string;
  shopId: string;
  productId: string;
  buyerId: string;
  buyerName: string;
  rating: number;
  comment: string;
  status: 'published' | 'hidden';
  createdAt: string;
}

export interface Dispute {
  id: string;
  orderId: string;
  orderNumber: string;
  buyerId: string;
  sellerId: string;
  shopName: string;
  reason: DisputeReason;
  details: string;
  amount: number;
  status: DisputeStatus;
  resolutionNote: string;
  createdAt: string;
  updatedAt: string;
}

export interface Payout {
  id: string;
  shopId: string;
  shopName: string;
  sellerId: string;
  orderCount: number;
  grossAmount: number;
  platformFee: number;
  netAmount: number;
  status: PayoutStatus;
  referenceCode: string;
  createdAt: string;
  updatedAt: string;
}

export interface ManagementRequest {
  id: string;
  applicantUid: string;
  fullName: string;
  email: string;
  mobileNo: string;
  requestedRole: ManagementRoleTitle;
  note: string;
  status: ManagementRequestStatus;
  reviewedBy: string;
  createdAt: string;
  updatedAt: string;
}

export type ActiveView =
  | 'storefront'
  | 'orders'
  | 'seller'
  | 'admin'
  | 'account'
  | 'seller_auth'
  | 'management_auth';
