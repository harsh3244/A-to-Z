import type {
  ActiveView,
  CartItem,
  Dispute,
  ManagementRoleTitle,
  Order,
  OrderStatus,
  PaymentMethod,
  Payout,
  Product,
  ProductCategory,
  SellerType,
  Shop,
  UserRole,
} from '../types/marketplace';

export const FREE_SHIPPING_THRESHOLD = 4999;
export const STANDARD_SHIPPING_FEE = 149;
export const PLATFORM_FEE_RATE = 0.04;

export interface CartTotals {
  itemCount: number;
  subtotal: number;
  shippingFee: number;
  platformFee: number;
  totalAmount: number;
  freeShippingRemaining: number;
}

export function calculateCartTotals(items: CartItem[]): CartTotals {
  const itemCount = items.reduce((sum, item) => sum + item.quantity, 0);
  const subtotal = Number(
    items.reduce((sum, item) => sum + item.unitPrice * item.quantity, 0).toFixed(2)
  );
  const shippingFee =
    subtotal === 0 || subtotal >= FREE_SHIPPING_THRESHOLD ? 0 : STANDARD_SHIPPING_FEE;
  const platformFee = Number((subtotal * PLATFORM_FEE_RATE).toFixed(2));
  const totalAmount = Number((subtotal + shippingFee).toFixed(2));
  const freeShippingRemaining = Math.max(0, Number((FREE_SHIPPING_THRESHOLD - subtotal).toFixed(2)));

  return {
    itemCount,
    subtotal,
    shippingFee,
    platformFee,
    totalAmount,
    freeShippingRemaining,
  };
}

export function calculateNewShopRating(
  currentAvg: number,
  currentCount: number,
  newRating: number
): { ratingAvg: number; ratingCount: number } {
  const clamped = Math.min(5, Math.max(1, Math.round(newRating)));
  const ratingCount = currentCount + 1;
  const ratingAvg = Number(((currentAvg * currentCount + clamped) / ratingCount).toFixed(1));
  return { ratingAvg, ratingCount };
}

export type CatalogSort = 'featured' | 'price_asc' | 'price_desc' | 'rating_desc';

export interface ProductFilterOptions {
  query: string;
  category: ProductCategory | 'All';
  sortBy: CatalogSort;
  inStockOnly: boolean;
}

export function filterAndSortProducts(
  products: Product[],
  options: ProductFilterOptions
): Product[] {
  const normalizedQuery = options.query.trim().toLowerCase();

  const filtered = products.filter((product) => {
    if (product.status !== 'active') return false;
    if (options.category !== 'All' && product.category !== options.category) return false;
    if (options.inStockOnly && product.stock <= 0) return false;
    if (normalizedQuery) {
      const haystack = `${product.title} ${product.shopName} ${product.category} ${product.sku} ${product.description}`.toLowerCase();
      if (!haystack.includes(normalizedQuery)) return false;
    }
    return true;
  });

  const sorted = [...filtered];
  if (options.sortBy === 'price_asc') {
    sorted.sort((a, b) => a.price - b.price);
  } else if (options.sortBy === 'price_desc') {
    sorted.sort((a, b) => b.price - a.price);
  } else if (options.sortBy === 'rating_desc') {
    sorted.sort((a, b) => b.shopRatingAvg - a.shopRatingAvg || b.soldCount - a.soldCount);
  } else {
    sorted.sort((a, b) => b.soldCount - a.soldCount);
  }

  return sorted;
}

export interface CheckoutFormInput {
  fullName: string;
  phone: string;
  address: string;
  city: string;
  postalCode: string;
  paymentMethod: PaymentMethod;
  cardNumber?: string;
  cardExpiry?: string;
  cardCvc?: string;
  upiId?: string;
}

export function validateCheckoutForm(input: CheckoutFormInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (input.fullName.trim().length < 2) {
    errors.fullName = 'Enter the recipient full name.';
  }
  if (input.phone.replace(/\D/g, '').length < 7) {
    errors.phone = 'Enter a valid phone number (at least 7 digits).';
  }
  if (input.address.trim().length < 6) {
    errors.address = 'Enter a complete street address.';
  }
  if (input.city.trim().length < 2) {
    errors.city = 'Enter a valid city.';
  }
  if (input.postalCode.trim().length < 4) {
    errors.postalCode = 'Enter a valid postal code.';
  }

  if (input.paymentMethod === 'card') {
    const digits = (input.cardNumber || '').replace(/\D/g, '');
    if (digits.length < 13 || digits.length > 19) {
      errors.cardNumber = 'Enter a valid 13–19 digit card number.';
    }
    if (!/^(0[1-9]|1[0-2])\/\d{2}$/.test((input.cardExpiry || '').trim())) {
      errors.cardExpiry = 'Use MM/YY format.';
    }
    if (!/^\d{3,4}$/.test((input.cardCvc || '').trim())) {
      errors.cardCvc = 'Enter a 3 or 4 digit security code.';
    }
  } else if (input.paymentMethod === 'upi') {
    if (!/^[a-zA-Z0-9._-]{2,}@[a-zA-Z]{2,}$/.test((input.upiId || '').trim())) {
      errors.upiId = 'Enter a valid UPI ID (for example, name@bank).';
    }
  }

  return errors;
}

export interface ProductFormInput {
  title: string;
  sku: string;
  category: ProductCategory;
  price: string;
  compareAtPrice: string;
  stock: string;
  description: string;
  specsText: string;
  imageUrl: string;
  images?: string[];
}

export function validateProductForm(input: ProductFormInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (input.title.trim().length < 3 || input.title.trim().length > 140) {
    errors.title = 'Product title must be between 3 and 140 characters.';
  }
  if (input.sku.trim().length < 2 || input.sku.trim().length > 48) {
    errors.sku = 'SKU must be between 2 and 48 characters.';
  }
  const priceNum = Number(input.price);
  if (!Number.isFinite(priceNum) || priceNum <= 0 || priceNum > 10000000) {
    errors.price = 'Enter a valid price greater than ₹0.';
  }
  if (input.compareAtPrice.trim() !== '') {
    const compareNum = Number(input.compareAtPrice);
    if (!Number.isFinite(compareNum) || compareNum <= priceNum) {
      errors.compareAtPrice = 'Compare-at retail price must be higher than direct price.';
    }
  }
  const stockNum = Number(input.stock);
  if (!Number.isInteger(stockNum) || stockNum < 0 || stockNum > 100000) {
    errors.stock = 'Stock must be a whole number between 0 and 100,000.';
  }
  if (input.description.trim().length < 10 || input.description.trim().length > 1000) {
    errors.description = 'Description must be between 10 and 1,000 characters.';
  }
  const specs = input.specsText
    .split('\n')
    .map((line) => line.trim())
    .filter(Boolean);
  if (specs.length > 8) {
    errors.specsText = 'Include at most 8 specification lines.';
  }
  return errors;
}

export interface ShopFormInput {
  name: string;
  sellerType: SellerType;
  city: string;
  country: string;
  description: string;
  returnPolicyDays: string;
}

export function validateShopForm(input: ShopFormInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (input.name.trim().length < 2 || input.name.trim().length > 100) {
    errors.name = 'Shop name must be between 2 and 100 characters.';
  }
  if (input.city.trim().length < 2 || input.city.trim().length > 80) {
    errors.city = 'Enter a valid manufacturing or dispatch city.';
  }
  if (input.country.trim().length < 2 || input.country.trim().length > 80) {
    errors.country = 'Enter a valid country.';
  }
  if (input.description.trim().length < 10 || input.description.trim().length > 500) {
    errors.description = 'Shop overview must be between 10 and 500 characters.';
  }
  const days = Number(input.returnPolicyDays);
  if (!Number.isInteger(days) || days < 0 || days > 90) {
    errors.returnPolicyDays = 'Return window must be between 0 and 90 days.';
  }
  return errors;
}

export interface EmailPasswordLoginInput {
  email: string;
  password: string;
}

export function validateEmailPasswordLogin(input: EmailPasswordLoginInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.email = 'Enter a valid email address.';
  }
  if (!input.password || input.password.trim().length < 1) {
    errors.password = 'Enter your password.';
  }
  return errors;
}

export interface RegistrationFormInput {
  displayName: string;
  role: 'buyer' | 'seller';
  email?: string;
  password?: string;
  confirmPassword?: string;
  phone: string;
  defaultAddress: string;
  shopName?: string;
  sellerType?: SellerType;
  shopCity?: string;
  shopCountry?: string;
  shopDescription?: string;
  returnPolicyDays?: string;
}

export function validateRegistrationForm(
  input: RegistrationFormInput,
  authMethod: 'google' | 'email' = 'google'
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (input.displayName.trim().length < 2 || input.displayName.trim().length > 120) {
    errors.displayName = 'Full name must be between 2 and 120 characters.';
  }
  if (input.phone.replace(/\D/g, '').length < 7) {
    errors.phone = 'Enter a valid contact number (at least 7 digits).';
  }
  if (input.role === 'buyer') {
    if (input.defaultAddress.trim().length < 6 || input.defaultAddress.trim().length > 300) {
      errors.defaultAddress = 'Enter a complete delivery address (6–300 characters).';
    }
  } else if (input.defaultAddress.trim().length > 300) {
    errors.defaultAddress = 'Address must be 300 characters or fewer.';
  }

  if (authMethod === 'email') {
    if (!input.email || !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
      errors.email = 'Enter a valid email address.';
    }
    if (!input.password || input.password.length < 6) {
      errors.password = 'Set a password with at least 6 characters.';
    } else if (input.password.length > 128) {
      errors.password = 'Password must be 128 characters or fewer.';
    }
    if (input.confirmPassword !== undefined && input.confirmPassword !== input.password) {
      errors.confirmPassword = 'Passwords do not match.';
    }
  }

  if (input.role === 'seller') {
    if (!input.shopName || input.shopName.trim().length < 2 || input.shopName.trim().length > 100) {
      errors.shopName = 'Enter a shop or manufacturer name (2–100 characters).';
    }
    if (!input.shopCity || input.shopCity.trim().length < 2) {
      errors.shopCity = 'Enter your dispatch city.';
    }
    if (!input.shopCountry || input.shopCountry.trim().length < 2) {
      errors.shopCountry = 'Enter your country.';
    }
    if (input.returnPolicyDays !== undefined && input.returnPolicyDays.trim() !== '') {
      const days = Number(input.returnPolicyDays);
      if (!Number.isInteger(days) || days < 0 || days > 90) {
        errors.returnPolicyDays = 'Return window must be between 0 and 90 days.';
      }
    }
  }
  return errors;
}

export interface ManagementRequestFormInput {
  fullName: string;
  mobileNo: string;
  email: string;
  requestedRole: ManagementRoleTitle;
  note: string;
}

export function validateManagementRequestForm(
  input: ManagementRequestFormInput
): Record<string, string> {
  const errors: Record<string, string> = {};
  if (input.fullName.trim().length < 2 || input.fullName.trim().length > 120) {
    errors.fullName = 'Full name must be between 2 and 120 characters.';
  }
  if (input.mobileNo.replace(/\D/g, '').length < 7) {
    errors.mobileNo = 'Enter a valid mobile number (at least 7 digits).';
  }
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(input.email.trim())) {
    errors.email = 'Enter a valid work email address.';
  }
  if (input.note.trim().length > 400) {
    errors.note = 'Note must be 400 characters or fewer.';
  }
  return errors;
}

export interface ProfileFormInput {
  displayName: string;
  role: UserRole;
  phone: string;
  defaultAddress: string;
}

export function validateProfileForm(input: ProfileFormInput): Record<string, string> {
  const errors: Record<string, string> = {};
  if (input.displayName.trim().length < 2 || input.displayName.trim().length > 120) {
    errors.displayName = 'Display name must be between 2 and 120 characters.';
  }
  if (input.phone.trim() && input.phone.replace(/\D/g, '').length < 7) {
    errors.phone = 'Enter a valid phone number (at least 7 digits).';
  }
  if (input.defaultAddress.trim().length > 300) {
    errors.defaultAddress = 'Default address must be 300 characters or fewer.';
  }
  return errors;
}

export function canAccessView(
  view: ActiveView,
  isAuthenticated: boolean,
  role: UserRole | null
): boolean {
  if (
    view === 'storefront' ||
    view === 'account' ||
    view === 'seller_auth' ||
    view === 'management_auth'
  ) {
    return true;
  }
  if (!isAuthenticated || !role) {
    return false;
  }
  if (view === 'orders') {
    return true;
  }
  if (view === 'seller') {
    return role === 'seller';
  }
  if (view === 'admin') {
    return role === 'admin' || role === 'management';
  }
  return false;
}

export function getNextFulfillmentStatus(status: OrderStatus): OrderStatus | null {
  if (status === 'confirmed') return 'packed';
  if (status === 'packed') return 'shipped';
  if (status === 'shipped') return 'delivered';
  return null;
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat('en-IN', {
    style: 'currency',
    currency: 'INR',
    minimumFractionDigits: 0,
    maximumFractionDigits: 2,
  }).format(amount);
}

export interface SellerMetrics {
  grossRevenue: number;
  netEarnings: number;
  activeListings: number;
  lowStockCount: number;
  totalUnitsSold: number;
  pendingPayoutAmount: number;
}

export function computeSellerMetrics(
  orders: Order[],
  products: Product[],
  payouts: Payout[]
): SellerMetrics {
  const validOrders = orders.filter((o) => o.status !== 'cancelled' && o.status !== 'refunded');
  const grossRevenue = Number(
    validOrders.reduce((sum, o) => sum + o.subtotal, 0).toFixed(2)
  );
  const netEarnings = Number(
    validOrders.reduce((sum, o) => sum + (o.subtotal - o.platformFee), 0).toFixed(2)
  );
  const activeListings = products.filter((p) => p.status === 'active').length;
  const lowStockCount = products.filter((p) => p.status === 'active' && p.stock <= 8).length;
  const totalUnitsSold = products.reduce((sum, p) => sum + p.soldCount, 0);
  const pendingPayoutAmount = Number(
    payouts
      .filter((p) => p.status === 'pending' || p.status === 'processing')
      .reduce((sum, p) => sum + p.netAmount, 0)
      .toFixed(2)
  );

  return {
    grossRevenue,
    netEarnings,
    activeListings,
    lowStockCount,
    totalUnitsSold,
    pendingPayoutAmount,
  };
}

export interface AdminMetrics {
  gmv: number;
  platformRevenue: number;
  activeShops: number;
  openDisputes: number;
  pendingPayoutsTotal: number;
  totalOrders: number;
}

export function computeAdminMetrics(
  orders: Order[],
  shops: Shop[],
  disputes: Dispute[],
  payouts: Payout[]
): AdminMetrics {
  const activeOrders = orders.filter((o) => o.status !== 'cancelled' && o.status !== 'refunded');
  const gmv = Number(activeOrders.reduce((sum, o) => sum + o.totalAmount, 0).toFixed(2));
  const platformRevenue = Number(
    activeOrders.reduce((sum, o) => sum + o.platformFee, 0).toFixed(2)
  );
  const activeShops = shops.filter((s) => s.status === 'active').length;
  const openDisputes = disputes.filter(
    (d) => d.status === 'open' || d.status === 'under_review'
  ).length;
  const pendingPayoutsTotal = Number(
    payouts
      .filter((p) => p.status === 'pending' || p.status === 'processing')
      .reduce((sum, p) => sum + p.netAmount, 0)
      .toFixed(2)
  );

  return {
    gmv,
    platformRevenue,
    activeShops,
    openDisputes,
    pendingPayoutsTotal,
    totalOrders: orders.length,
  };
}
