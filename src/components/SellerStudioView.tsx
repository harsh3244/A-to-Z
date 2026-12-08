import { useEffect, useMemo, useRef, useState } from 'react';
import {
  BarChart3,
  Box,
  Building2,
  ClipboardList,
  ImagePlus,
  Link2,
  Minus,
  Pencil,
  Plus,
  Star,
  Store,
  Trash2,
  Upload,
  X,
} from 'lucide-react';
import { useMarketplace } from '../context/MarketplaceContext';
import { PRODUCT_IMAGE_PRESETS } from '../data/seedCatalog';
import {
  computeSellerMetrics,
  formatCurrency,
  getNextFulfillmentStatus,
  validateProductForm,
  validateShopForm,
  type ProductFormInput,
  type ShopFormInput,
} from '../utils/commerce';
import {
  compressImageFileToDataUrl,
  isValidImageSource,
  MAX_PRODUCT_IMAGES,
} from '../utils/imageUpload';
import type { ActiveView, Product, ProductCategory, SellerType } from '../types/marketplace';
import { ProductImage } from './ProductImage';

interface SellerStudioViewProps {
  onNavigate?: (view: ActiveView) => void;
}

type SellerTab = 'overview' | 'inventory' | 'orders' | 'shop';

const CATEGORIES: ProductCategory[] = ['Audio', 'Kitchen', 'Workspace', 'Lighting', 'Peripherals'];
const SELLER_TYPES: SellerType[] = ['Manufacturer', 'Factory Direct', 'Authorized Brand'];

const EMPTY_PRODUCT_FORM: ProductFormInput = {
  title: '',
  sku: '',
  category: 'Audio',
  price: '',
  compareAtPrice: '',
  stock: '20',
  description: '',
  specsText: '',
  imageUrl: '',
  images: [],
};

export function SellerStudioView({ onNavigate }: SellerStudioViewProps) {
  const {
    shops,
    products,
    orders,
    payouts,
    isAuthenticated,
    isSeller,
    userProfile,
    activeSellerId,
    signOutUser,
    saveShop,
    saveProduct,
    updateProductStock,
    deleteProduct,
    advanceOrderStatus,
  } = useMarketplace();

  const [activeTab, setActiveTab] = useState<SellerTab>('inventory');
  const [productModalOpen, setProductModalOpen] = useState(false);
  const [editingProduct, setEditingProduct] = useState<Product | null>(null);
  const [productForm, setProductForm] = useState<ProductFormInput>(EMPTY_PRODUCT_FORM);
  const [productErrors, setProductErrors] = useState<Record<string, string>>({});
  const [photoUrlInput, setPhotoUrlInput] = useState('');
  const [photoUploadError, setPhotoUploadError] = useState('');
  const [uploadingPhotos, setUploadingPhotos] = useState(false);
  const [isDraggingPhoto, setIsDraggingPhoto] = useState(false);
  const fileInputRef = useRef<HTMLInputElement>(null);

  // Resolve only the authenticated seller's own shop
  const sellerShop = useMemo(
    () => (isSeller ? shops.find((s) => s.ownerId === activeSellerId) : undefined),
    [shops, activeSellerId, isSeller]
  );

  const [shopForm, setShopForm] = useState<ShopFormInput>(() => ({
    name: sellerShop?.name || '',
    sellerType: sellerShop?.sellerType || 'Manufacturer',
    city: sellerShop?.city || '',
    country: sellerShop?.country || '',
    description: sellerShop?.description || '',
    returnPolicyDays: String(sellerShop?.returnPolicyDays ?? 30),
  }));
  const [shopErrors, setShopErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    if (!sellerShop) return;
    setShopForm({
      name: sellerShop.name,
      sellerType: sellerShop.sellerType,
      city: sellerShop.city,
      country: sellerShop.country,
      description: sellerShop.description,
      returnPolicyDays: String(sellerShop.returnPolicyDays),
    });
  }, [sellerShop]);

  const sellerProducts = useMemo(() => {
    if (!sellerShop) return [];
    return products.filter((p) => p.shopId === sellerShop.id);
  }, [products, sellerShop]);

  const sellerOrders = useMemo(() => {
    if (!sellerShop) return [];
    return orders.filter((o) => o.shopId === sellerShop.id);
  }, [orders, sellerShop]);

  const sellerPayouts = useMemo(() => {
    if (!sellerShop) return [];
    return payouts.filter((p) => p.shopId === sellerShop.id);
  }, [payouts, sellerShop]);

  const metrics = useMemo(
    () => computeSellerMetrics(sellerOrders, sellerProducts, sellerPayouts),
    [sellerOrders, sellerProducts, sellerPayouts]
  );

  const openNewProductModal = () => {
    setEditingProduct(null);
    setProductForm(EMPTY_PRODUCT_FORM);
    setProductErrors({});
    setPhotoUrlInput('');
    setPhotoUploadError('');
    setProductModalOpen(true);
  };

  const openEditProductModal = (prod: Product) => {
    const existingImages =
      prod.images && prod.images.length > 0
        ? prod.images
        : prod.imageUrl
        ? [prod.imageUrl]
        : [];
    setEditingProduct(prod);
    setProductForm({
      title: prod.title,
      sku: prod.sku,
      category: prod.category,
      price: String(prod.price),
      compareAtPrice: prod.compareAtPrice ? String(prod.compareAtPrice) : '',
      stock: String(prod.stock),
      description: prod.description,
      specsText: prod.specs.join('\n'),
      imageUrl: existingImages[0] || '',
      images: existingImages,
    });
    setProductErrors({});
    setPhotoUrlInput('');
    setPhotoUploadError('');
    setProductModalOpen(true);
  };

  const currentPhotos = useMemo(() => {
    if (productForm.images && productForm.images.length > 0) return productForm.images;
    return productForm.imageUrl ? [productForm.imageUrl] : [];
  }, [productForm.images, productForm.imageUrl]);

  const setProductPhotos = (nextPhotos: string[]) => {
    const deduped = Array.from(new Set(nextPhotos.filter(Boolean))).slice(0, MAX_PRODUCT_IMAGES);
    setProductForm((prev) => ({
      ...prev,
      imageUrl: deduped[0] || '',
      images: deduped,
    }));
  };

  const handlePhotoFiles = async (fileList: FileList | File[] | null) => {
    if (!fileList || fileList.length === 0) return;
    setPhotoUploadError('');

    const remainingSlots = MAX_PRODUCT_IMAGES - currentPhotos.length;
    if (remainingSlots <= 0) {
      setPhotoUploadError(`You can add up to ${MAX_PRODUCT_IMAGES} photos per product.`);
      return;
    }

    const filesToProcess = Array.from(fileList).slice(0, remainingSlots);
    setUploadingPhotos(true);
    try {
      const uploaded: string[] = [];
      for (const file of filesToProcess) {
        const dataUrl = await compressImageFileToDataUrl(file);
        uploaded.push(dataUrl);
      }
      setProductPhotos([...currentPhotos, ...uploaded]);
    } catch (err) {
      setPhotoUploadError(err instanceof Error ? err.message : 'Unable to upload photo.');
    } finally {
      setUploadingPhotos(false);
      if (fileInputRef.current) {
        fileInputRef.current.value = '';
      }
    }
  };

  const handleAddPhotoUrl = () => {
    const trimmed = photoUrlInput.trim();
    if (!trimmed) return;
    if (!isValidImageSource(trimmed)) {
      setPhotoUploadError('Enter a valid image link starting with https:// or http://.');
      return;
    }
    if (currentPhotos.length >= MAX_PRODUCT_IMAGES) {
      setPhotoUploadError(`You can add up to ${MAX_PRODUCT_IMAGES} photos per product.`);
      return;
    }
    setPhotoUploadError('');
    setProductPhotos([...currentPhotos, trimmed]);
    setPhotoUrlInput('');
  };

  const handleSetCoverPhoto = (index: number) => {
    if (index <= 0 || index >= currentPhotos.length) return;
    const next = [...currentPhotos];
    const [picked] = next.splice(index, 1);
    next.unshift(picked);
    setProductPhotos(next);
  };

  const handleRemovePhoto = (index: number) => {
    const next = currentPhotos.filter((_, i) => i !== index);
    setProductPhotos(next);
    setPhotoUploadError('');
  };

  const handleSaveProduct = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!sellerShop) return;
    const errs = validateProductForm(productForm);
    if (Object.keys(errs).length > 0) {
      setProductErrors(errs);
      return;
    }
    setProductErrors({});
    await saveProduct(
      {
        ...productForm,
        imageUrl: currentPhotos[0] || '',
        images: currentPhotos,
      },
      sellerShop,
      editingProduct?.id
    );
    setProductModalOpen(false);
  };

  const handleSaveShop = async (e: React.FormEvent) => {
    e.preventDefault();
    const errs = validateShopForm(shopForm);
    if (Object.keys(errs).length > 0) {
      setShopErrors(errs);
      return;
    }
    setShopErrors({});
    await saveShop(shopForm, sellerShop?.id);
  };

  const navItems: Array<{ id: SellerTab; label: string; icon: typeof Box }> = [
    { id: 'overview', label: 'Sales Performance', icon: BarChart3 },
    { id: 'inventory', label: 'Inventory & Listings', icon: Box },
    { id: 'orders', label: 'Order Fulfillment', icon: ClipboardList },
    { id: 'shop', label: 'Shop Registration', icon: Building2 },
  ];

  // Strict RBAC: Guest users, Buyers, and non-seller accounts cannot access Seller Studio
  if (!isSeller) {
    return (
      <div className="max-w-2xl mx-auto px-4 sm:px-6 py-16 text-center" data-testid="seller-access-denied">
        <Store className="w-10 h-10 text-slate-400 mx-auto" aria-hidden="true" />
        <h1 className="mt-4 font-display text-2xl font-bold text-slate-900">
          Seller Studio Access Restricted
        </h1>
        <p className="mt-2 text-sm text-slate-600 leading-relaxed">
          {isAuthenticated && userProfile
            ? `You are currently signed in as ${userProfile.displayName} (${userProfile.role}). Seller Studio is exclusively available to verified A-to-Z Seller accounts.`
            : 'Guest visitors cannot access Seller Studio. Please sign in or register your shop through the Seller Login portal in the footer.'}
        </p>
        <div className="mt-6 flex flex-wrap items-center justify-center gap-3">
          {onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('storefront')}
              className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              Back to Marketplace
            </button>
          )}
          {!isAuthenticated && onNavigate && (
            <button
              type="button"
              onClick={() => onNavigate('seller_auth')}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
            >
              Go to Seller Login
            </button>
          )}
          {isAuthenticated && onNavigate && (
            <button
              type="button"
              onClick={async () => {
                await signOutUser();
                onNavigate('seller_auth');
              }}
              className="px-4 py-2.5 text-sm font-medium text-slate-700 border border-slate-300 bg-white hover:bg-slate-50 rounded-lg whitespace-nowrap shrink-0"
            >
              Sign Out for Seller Login
            </button>
          )}
        </div>
      </div>
    );
  }

  return (
    <div className="max-w-[1280px] mx-auto px-4 sm:px-6 lg:px-8 py-8">
      {/* Workspace Header */}
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-6 border-b border-slate-200">
        <div>
          <p className="text-xs text-slate-500">
            Seller Studio / {sellerShop ? sellerShop.name : 'Register Your Manufacturing Shop'}
          </p>
          <h1 className="mt-1 font-display text-2xl font-bold text-slate-900">
            {sellerShop ? sellerShop.name : 'Register Your Seller Shop'}
          </h1>
        </div>

        <div className="flex items-center gap-3">
          {sellerShop && (
            <button
              type="button"
              onClick={openNewProductModal}
              className="inline-flex items-center gap-1.5 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors whitespace-nowrap shrink-0"
            >
              <Plus className="w-4 h-4" aria-hidden="true" />
              List New Product
            </button>
          )}
        </div>
      </div>

      <div className="mt-6 grid grid-cols-1 lg:grid-cols-12 gap-8">
        {/* Left Sidebar Navigation */}
        <aside className="lg:col-span-3">
          <nav aria-label="Seller studio sections" className="space-y-1">
            {navItems.map((item) => {
              const Icon = item.icon;
              const active = activeTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => setActiveTab(item.id)}
                  className={`w-full flex items-center gap-3 px-3.5 py-2.5 text-sm font-medium rounded-lg transition-colors text-left ${
                    active
                      ? 'bg-slate-900 text-white'
                      : 'text-slate-600 hover:bg-slate-100 hover:text-slate-900'
                  }`}
                >
                  <Icon className="w-4 h-4 shrink-0" aria-hidden="true" />
                  <span className="truncate">{item.label}</span>
                </button>
              );
            })}
          </nav>

          {sellerShop && (
            <div className="mt-6 pt-6 border-t border-slate-200 text-xs text-slate-600 space-y-2">
              <p className="font-semibold text-slate-900">{sellerShop.sellerType}</p>
              <p>
                {sellerShop.city}, {sellerShop.country}
              </p>
              <p className="font-mono tabular-nums">
                Rating: {sellerShop.ratingAvg.toFixed(1)} / 5.0 ({sellerShop.ratingCount} reviews)
              </p>
              <p>Return window: {sellerShop.returnPolicyDays} days</p>
            </div>
          )}
        </aside>

        {/* Main Content Viewport */}
        <div className="lg:col-span-9 space-y-6">
          {/* Prompt shop registration if signed-in user has no shop yet */}
          {!sellerShop && activeTab !== 'shop' ? (
            <div className="p-8 border border-slate-200 rounded-xl bg-slate-50">
              <h2 className="font-display text-lg font-bold text-slate-900">
                Register your factory or seller shop to start listing
              </h2>
              <p className="mt-2 text-sm text-slate-600 max-w-xl">
                Complete your verified manufacturer profile (location, seller classification, and
                return window) so buyers can purchase directly from your catalog.
              </p>
              <button
                type="button"
                onClick={() => setActiveTab('shop')}
                className="mt-5 px-4 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
              >
                Register Shop Profile
              </button>
            </div>
          ) : (
            <>
              {/* Tab: Overview & Sales Performance */}
              {activeTab === 'overview' && (
                <div className="space-y-6">
                  <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                    <div className="p-5 bg-white border border-slate-200 rounded-xl">
                      <p className="text-xs text-slate-500">Gross Sales</p>
                      <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900">
                        {formatCurrency(metrics.grossRevenue)}
                      </p>
                    </div>
                    <div className="p-5 bg-white border border-slate-200 rounded-xl">
                      <p className="text-xs text-slate-500">Net Earnings (96%)</p>
                      <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900">
                        {formatCurrency(metrics.netEarnings)}
                      </p>
                    </div>
                    <div className="p-5 bg-white border border-slate-200 rounded-xl">
                      <p className="text-xs text-slate-500">Units Dispatched</p>
                      <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-slate-900">
                        {metrics.totalUnitsSold}
                      </p>
                    </div>
                    <div className="p-5 bg-white border border-slate-200 rounded-xl">
                      <p className="text-xs text-slate-500">Low-Stock Alerts</p>
                      <p className="mt-2 font-mono tabular-nums text-2xl font-bold text-amber-700">
                        {metrics.lowStockCount}
                      </p>
                    </div>
                  </div>

                  {/* Payout Schedule Table */}
                  <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                    <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                      <h2 className="font-display text-base font-semibold text-slate-900">
                        Settlement Payouts
                      </h2>
                      <span className="text-xs font-mono tabular-nums text-slate-600">
                        Pending: {formatCurrency(metrics.pendingPayoutAmount)}
                      </span>
                    </div>
                    {sellerPayouts.length === 0 ? (
                      <p className="p-6 text-sm text-slate-500">
                        No settlement cycles recorded for this shop yet.
                      </p>
                    ) : (
                      <div className="overflow-x-auto">
                        <table className="w-full text-sm text-left">
                          <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                            <tr>
                              <th className="px-5 py-3 font-medium">Reference</th>
                              <th className="px-5 py-3 font-medium text-right">Orders</th>
                              <th className="px-5 py-3 font-medium text-right">Gross</th>
                              <th className="px-5 py-3 font-medium text-right">Net Payout</th>
                              <th className="px-5 py-3 font-medium">Status</th>
                            </tr>
                          </thead>
                          <tbody className="divide-y divide-slate-200">
                            {sellerPayouts.map((pay) => (
                              <tr key={pay.id} className="hover:bg-slate-50/60">
                                <td className="px-5 py-3 font-mono text-xs text-slate-900">
                                  {pay.referenceCode}
                                </td>
                                <td className="px-5 py-3 font-mono tabular-nums text-right">
                                  {pay.orderCount}
                                </td>
                                <td className="px-5 py-3 font-mono tabular-nums text-right">
                                  {formatCurrency(pay.grossAmount)}
                                </td>
                                <td className="px-5 py-3 font-mono tabular-nums text-right font-semibold text-slate-900">
                                  {formatCurrency(pay.netAmount)}
                                </td>
                                <td className="px-5 py-3 capitalize text-xs font-medium text-slate-700">
                                  {pay.status}
                                </td>
                              </tr>
                            ))}
                          </tbody>
                        </table>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Tab: Inventory & Listings */}
              {activeTab === 'inventory' && (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200 flex items-center justify-between">
                    <div>
                      <h2 className="font-display text-base font-semibold text-slate-900">
                        Active Product Inventory ({sellerProducts.length})
                      </h2>
                      <p className="text-xs text-slate-500 mt-0.5">
                        Adjust stock counts in real time or edit specifications and pricing.
                      </p>
                    </div>
                  </div>

                  {sellerProducts.length === 0 ? (
                    <div className="p-10 text-center">
                      <p className="text-sm font-medium text-slate-900">No products listed yet</p>
                      <button
                        type="button"
                        onClick={openNewProductModal}
                        className="mt-4 px-4 py-2 text-xs font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                      >
                        List First Product
                      </button>
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left" data-testid="seller-inventory-table">
                        <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                          <tr>
                            <th className="px-5 py-3 font-medium">Product</th>
                            <th className="px-5 py-3 font-medium">SKU</th>
                            <th className="px-5 py-3 font-medium text-right">Direct Price</th>
                            <th className="px-5 py-3 font-medium text-center">Stock</th>
                            <th className="px-5 py-3 font-medium text-right">Sold</th>
                            <th className="px-5 py-3 font-medium text-right">Actions</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {sellerProducts.map((prod) => (
                            <tr key={prod.id} className="hover:bg-slate-50/50">
                              <td className="px-5 py-3.5">
                                <div className="flex items-center gap-3">
                                  <div className="w-12 h-9 rounded overflow-hidden border border-slate-200 bg-slate-100 shrink-0">
                                    <ProductImage src={prod.imageUrl} alt={prod.title} />
                                  </div>
                                  <div className="min-w-0">
                                    <p className="font-medium text-slate-900 truncate max-w-[320px]">
                                      {prod.title}
                                    </p>
                                    <p className="text-xs text-slate-500">{prod.category}</p>
                                  </div>
                                </div>
                              </td>
                              <td className="px-5 py-3.5 font-mono text-xs text-slate-600">
                                {prod.sku}
                              </td>
                              <td className="px-5 py-3.5 font-mono tabular-nums text-right font-medium text-slate-900">
                                {formatCurrency(prod.price)}
                              </td>
                              <td className="px-5 py-3.5">
                                <div className="flex items-center justify-center gap-1.5">
                                  <button
                                    type="button"
                                    onClick={() => updateProductStock(prod.id, prod.stock - 1)}
                                    aria-label={`Decrease stock for ${prod.title}`}
                                    className="p-1 text-slate-500 hover:text-slate-900 border border-slate-200 rounded"
                                  >
                                    <Minus className="w-3 h-3" />
                                  </button>
                                  <span
                                    className={`w-9 text-center font-mono tabular-nums text-xs font-semibold ${
                                      prod.stock <= 8 ? 'text-amber-700' : 'text-slate-900'
                                    }`}
                                  >
                                    {prod.stock}
                                  </span>
                                  <button
                                    type="button"
                                    onClick={() => updateProductStock(prod.id, prod.stock + 5)}
                                    aria-label={`Add 5 stock for ${prod.title}`}
                                    className="p-1 text-slate-500 hover:text-slate-900 border border-slate-200 rounded"
                                  >
                                    <Plus className="w-3 h-3" />
                                  </button>
                                </div>
                              </td>
                              <td className="px-5 py-3.5 font-mono tabular-nums text-right text-slate-600">
                                {prod.soldCount}
                              </td>
                              <td className="px-5 py-3.5 text-right">
                                <div className="inline-flex items-center gap-1">
                                  <button
                                    type="button"
                                    onClick={() => openEditProductModal(prod)}
                                    aria-label={`Edit ${prod.title}`}
                                    className="p-1.5 text-slate-500 hover:text-blue-600 rounded hover:bg-slate-100"
                                  >
                                    <Pencil className="w-4 h-4" />
                                  </button>
                                  <button
                                    type="button"
                                    onClick={() => deleteProduct(prod.id)}
                                    aria-label={`Delete ${prod.title}`}
                                    className="p-1.5 text-slate-500 hover:text-red-600 rounded hover:bg-slate-100"
                                  >
                                    <Trash2 className="w-4 h-4" />
                                  </button>
                                </div>
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Tab: Order Fulfillment */}
              {activeTab === 'orders' && (
                <div className="bg-white border border-slate-200 rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-slate-200">
                    <h2 className="font-display text-base font-semibold text-slate-900">
                      Incoming Fulfillment Queue ({sellerOrders.length})
                    </h2>
                    <p className="text-xs text-slate-500 mt-0.5">
                      Advance orders from factory packing through carrier dispatch to delivery.
                    </p>
                  </div>

                  {sellerOrders.length === 0 ? (
                    <p className="p-8 text-sm text-slate-500">
                      No buyer orders assigned to this shop yet.
                    </p>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-sm text-left">
                        <thead className="bg-slate-50 text-xs text-slate-500 border-b border-slate-200">
                          <tr>
                            <th className="px-5 py-3 font-medium">Order</th>
                            <th className="px-5 py-3 font-medium">Buyer & Items</th>
                            <th className="px-5 py-3 font-medium text-right">Subtotal</th>
                            <th className="px-5 py-3 font-medium">Stage</th>
                            <th className="px-5 py-3 font-medium text-right">Fulfillment</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-slate-200">
                          {sellerOrders.map((order) => {
                            const nextStage = getNextFulfillmentStatus(order.status);
                            return (
                              <tr key={order.id} className="hover:bg-slate-50/50">
                                <td className="px-5 py-3.5 font-mono text-xs font-semibold text-slate-900">
                                  {order.orderNumber}
                                </td>
                                <td className="px-5 py-3.5">
                                  <p className="font-medium text-slate-900">{order.buyerName}</p>
                                  <p className="text-xs text-slate-500 truncate max-w-[260px]">
                                    {order.itemsSummary}
                                  </p>
                                </td>
                                <td className="px-5 py-3.5 font-mono tabular-nums text-right font-medium text-slate-900">
                                  {formatCurrency(order.subtotal)}
                                </td>
                                <td className="px-5 py-3.5 capitalize text-xs font-medium text-slate-700">
                                  {order.status}
                                </td>
                                <td className="px-5 py-3.5 text-right">
                                  {nextStage ? (
                                    <button
                                      type="button"
                                      onClick={() => advanceOrderStatus(order.id)}
                                      className="px-3 py-1.5 text-xs font-semibold text-white bg-slate-900 hover:bg-blue-600 rounded-lg capitalize whitespace-nowrap shrink-0"
                                    >
                                      Mark {nextStage}
                                    </button>
                                  ) : (
                                    <span className="text-xs text-slate-400">Complete</span>
                                  )}
                                </td>
                              </tr>
                            );
                          })}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              )}

              {/* Tab: Shop Registration & Profile */}
              {activeTab === 'shop' && (
                <form
                  onSubmit={handleSaveShop}
                  className="bg-white border border-slate-200 rounded-xl p-6 space-y-5"
                  noValidate
                >
                  <div>
                    <h2 className="font-display text-lg font-bold text-slate-900">
                      {sellerShop ? 'Manufacturer & Shop Profile' : 'Register Manufacturer Shop'}
                    </h2>
                    <p className="mt-1 text-xs text-slate-500">
                      Public storefront identity shown to buyers on every product page.
                    </p>
                  </div>

                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div>
                      <label htmlFor="shop-name" className="block text-xs font-medium text-slate-700">
                        Shop or Factory Name
                      </label>
                      <input
                        id="shop-name"
                        type="text"
                        value={shopForm.name}
                        onChange={(e) => setShopForm({ ...shopForm, name: e.target.value })}
                        placeholder="Apex Seller Store"
                        className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                      {shopErrors.name && (
                        <p className="mt-1 text-xs text-red-600">{shopErrors.name}</p>
                      )}
                    </div>

                    <div>
                      <label htmlFor="shop-type" className="block text-xs font-medium text-slate-700">
                        Seller Classification
                      </label>
                      <select
                        id="shop-type"
                        value={shopForm.sellerType}
                        onChange={(e) =>
                          setShopForm({ ...shopForm, sellerType: e.target.value as SellerType })
                        }
                        className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                      >
                        {SELLER_TYPES.map((st) => (
                          <option key={st} value={st}>
                            {st}
                          </option>
                        ))}
                      </select>
                    </div>

                    <div>
                      <label htmlFor="shop-city" className="block text-xs font-medium text-slate-700">
                        Dispatch City
                      </label>
                      <input
                        id="shop-city"
                        type="text"
                        value={shopForm.city}
                        onChange={(e) => setShopForm({ ...shopForm, city: e.target.value })}
                        placeholder="Portland"
                        className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                      {shopErrors.city && (
                        <p className="mt-1 text-xs text-red-600">{shopErrors.city}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="shop-country"
                        className="block text-xs font-medium text-slate-700"
                      >
                        Country
                      </label>
                      <input
                        id="shop-country"
                        type="text"
                        value={shopForm.country}
                        onChange={(e) => setShopForm({ ...shopForm, country: e.target.value })}
                        placeholder="United States"
                        className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                      {shopErrors.country && (
                        <p className="mt-1 text-xs text-red-600">{shopErrors.country}</p>
                      )}
                    </div>

                    <div>
                      <label
                        htmlFor="shop-return-days"
                        className="block text-xs font-medium text-slate-700"
                      >
                        Return Policy Window (Days)
                      </label>
                      <input
                        id="shop-return-days"
                        type="number"
                        min={0}
                        max={90}
                        value={shopForm.returnPolicyDays}
                        onChange={(e) =>
                          setShopForm({ ...shopForm, returnPolicyDays: e.target.value })
                        }
                        className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                      {shopErrors.returnPolicyDays && (
                        <p className="mt-1 text-xs text-red-600">{shopErrors.returnPolicyDays}</p>
                      )}
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="shop-description"
                      className="block text-xs font-medium text-slate-700"
                    >
                      Facility Overview & Quality Standards
                    </label>
                    <textarea
                      id="shop-description"
                      rows={3}
                      value={shopForm.description}
                      onChange={(e) => setShopForm({ ...shopForm, description: e.target.value })}
                      placeholder="Describe your manufacturing process, materials, and warranty coverage..."
                      className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                    />
                    {shopErrors.description && (
                      <p className="mt-1 text-xs text-red-600">{shopErrors.description}</p>
                    )}
                  </div>

                  <div className="pt-2 flex justify-end">
                    <button
                      type="submit"
                      className="px-5 py-2.5 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg transition-colors"
                    >
                      {sellerShop ? 'Save Shop Profile' : 'Register & Publish Shop'}
                    </button>
                  </div>
                </form>
              )}
            </>
          )}
        </div>
      </div>

      {/* Product Create / Edit Modal */}
      {productModalOpen && (
        <div
          role="dialog"
          aria-modal="true"
          aria-labelledby="product-form-title"
          className="fixed inset-0 z-50 flex items-center justify-center bg-slate-950/50 p-4 overflow-y-auto"
        >
          <div className="bg-white border border-slate-200 rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto p-6 shadow-xl">
            <div className="flex items-center justify-between pb-4 border-b border-slate-200">
              <h2
                id="product-form-title"
                className="font-display text-lg font-bold text-slate-900"
              >
                {editingProduct ? 'Edit Product Listing' : 'List New Direct Product'}
              </h2>
              <button
                type="button"
                onClick={() => setProductModalOpen(false)}
                aria-label="Close product form"
                className="p-1.5 text-slate-500 hover:text-slate-900"
              >
                <X className="w-5 h-5" />
              </button>
            </div>

            <form onSubmit={handleSaveProduct} className="mt-5 space-y-4" noValidate>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div className="sm:col-span-2">
                  <label htmlFor="prod-title" className="block text-xs font-medium text-slate-700">
                    Product Title
                  </label>
                  <input
                    id="prod-title"
                    type="text"
                    value={productForm.title}
                    onChange={(e) => setProductForm({ ...productForm, title: e.target.value })}
                    placeholder="Precision Anodized Studio DAC"
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                  {productErrors.title && (
                    <p className="mt-1 text-xs text-red-600">{productErrors.title}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="prod-sku" className="block text-xs font-medium text-slate-700">
                    Factory SKU
                  </label>
                  <input
                    id="prod-sku"
                    type="text"
                    value={productForm.sku}
                    onChange={(e) => setProductForm({ ...productForm, sku: e.target.value })}
                    placeholder="VLT-DAC2-SLV"
                    className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                  {productErrors.sku && (
                    <p className="mt-1 text-xs text-red-600">{productErrors.sku}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="prod-category"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Category
                  </label>
                  <select
                    id="prod-category"
                    value={productForm.category}
                    onChange={(e) =>
                      setProductForm({
                        ...productForm,
                        category: e.target.value as ProductCategory,
                      })
                    }
                    className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  >
                    {CATEGORIES.map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label htmlFor="prod-price" className="block text-xs font-medium text-slate-700">
                    Direct Price (₹ INR)
                  </label>
                  <input
                    id="prod-price"
                    type="number"
                    step="1"
                    value={productForm.price}
                    onChange={(e) => setProductForm({ ...productForm, price: e.target.value })}
                    placeholder="14499"
                    className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                  {productErrors.price && (
                    <p className="mt-1 text-xs text-red-600">{productErrors.price}</p>
                  )}
                </div>

                <div>
                  <label
                    htmlFor="prod-compare"
                    className="block text-xs font-medium text-slate-700"
                  >
                    Compare-At Retail Price (₹ Optional)
                  </label>
                  <input
                    id="prod-compare"
                    type="number"
                    step="1"
                    value={productForm.compareAtPrice}
                    onChange={(e) =>
                      setProductForm({ ...productForm, compareAtPrice: e.target.value })
                    }
                    placeholder="21499"
                    className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                  {productErrors.compareAtPrice && (
                    <p className="mt-1 text-xs text-red-600">{productErrors.compareAtPrice}</p>
                  )}
                </div>

                <div>
                  <label htmlFor="prod-stock" className="block text-xs font-medium text-slate-700">
                    Available Inventory Units
                  </label>
                  <input
                    id="prod-stock"
                    type="number"
                    min={0}
                    value={productForm.stock}
                    onChange={(e) => setProductForm({ ...productForm, stock: e.target.value })}
                    className="mt-1 w-full px-3 py-2 text-sm font-mono border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                  {productErrors.stock && (
                    <p className="mt-1 text-xs text-red-600">{productErrors.stock}</p>
                  )}
                </div>

                <div className="sm:col-span-2">
                  <div className="flex items-center justify-between gap-2">
                    <label
                      htmlFor="prod-photo-upload"
                      className="block text-xs font-semibold text-slate-800"
                    >
                      Product Photos ({currentPhotos.length}/{MAX_PRODUCT_IMAGES})
                    </label>
                    <span className="text-[11px] text-slate-500">
                      JPG, PNG, or WebP · First photo is the cover
                    </span>
                  </div>

                  {/* Upload Dropzone */}
                  <div
                    onDragOver={(e) => {
                      e.preventDefault();
                      setIsDraggingPhoto(true);
                    }}
                    onDragLeave={() => setIsDraggingPhoto(false)}
                    onDrop={(e) => {
                      e.preventDefault();
                      setIsDraggingPhoto(false);
                      handlePhotoFiles(e.dataTransfer.files);
                    }}
                    className={`mt-1.5 border-2 border-dashed rounded-xl p-4 text-center transition-colors ${
                      isDraggingPhoto
                        ? 'border-blue-500 bg-blue-50/70'
                        : 'border-slate-300 bg-slate-50/60 hover:border-slate-400'
                    }`}
                  >
                    <input
                      ref={fileInputRef}
                      id="prod-photo-upload"
                      data-testid="product-photo-file-input"
                      type="file"
                      accept="image/jpeg,image/png,image/webp,image/gif,image/*"
                      multiple
                      disabled={uploadingPhotos || currentPhotos.length >= MAX_PRODUCT_IMAGES}
                      onChange={(e) => handlePhotoFiles(e.target.files)}
                      className="sr-only"
                    />

                    <div className="flex flex-col sm:flex-row items-center justify-center gap-3">
                      <button
                        type="button"
                        disabled={uploadingPhotos || currentPhotos.length >= MAX_PRODUCT_IMAGES}
                        onClick={() => fileInputRef.current?.click()}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-slate-900 hover:bg-slate-800 disabled:opacity-50 rounded-lg transition-colors whitespace-nowrap"
                      >
                        <Upload className="w-3.5 h-3.5" aria-hidden="true" />
                        <span>
                          {uploadingPhotos ? 'Processing photo...' : 'Upload Photos from Device'}
                        </span>
                      </button>
                      <span className="text-xs text-slate-500">
                        or drag & drop product images here
                      </span>
                    </div>

                    {/* Optional paste URL row */}
                    <div className="mt-3 pt-3 border-t border-slate-200/80 flex items-center gap-2">
                      <div className="relative flex-1">
                        <Link2
                          className="w-3.5 h-3.5 text-slate-400 absolute left-2.5 top-1/2 -translate-y-1/2 pointer-events-none"
                          aria-hidden="true"
                        />
                        <input
                          type="url"
                          data-testid="product-photo-url-input"
                          value={photoUrlInput}
                          onChange={(e) => setPhotoUrlInput(e.target.value)}
                          onKeyDown={(e) => {
                            if (e.key === 'Enter') {
                              e.preventDefault();
                              handleAddPhotoUrl();
                            }
                          }}
                          placeholder="Or paste an image URL (https://...)"
                          className="w-full pl-8 pr-3 py-1.5 text-xs bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                        />
                      </div>
                      <button
                        type="button"
                        data-testid="product-photo-url-add"
                        disabled={currentPhotos.length >= MAX_PRODUCT_IMAGES || !photoUrlInput.trim()}
                        onClick={handleAddPhotoUrl}
                        className="px-3 py-1.5 text-xs font-semibold text-slate-700 bg-white border border-slate-300 hover:bg-slate-100 disabled:opacity-50 rounded-lg whitespace-nowrap"
                      >
                        Add URL
                      </button>
                    </div>
                  </div>

                  {photoUploadError && (
                    <p className="mt-1.5 text-xs text-red-600" role="alert">
                      {photoUploadError}
                    </p>
                  )}

                  {/* Uploaded Photos Preview Grid */}
                  {currentPhotos.length > 0 && (
                    <div
                      data-testid="product-photo-previews"
                      className="mt-3 grid grid-cols-2 sm:grid-cols-4 gap-3"
                    >
                      {currentPhotos.map((photo, idx) => (
                        <div
                          key={`${photo.slice(0, 32)}-${idx}`}
                          className={`relative group rounded-lg overflow-hidden border bg-slate-100 aspect-[4/3] ${
                            idx === 0 ? 'border-amber-500 ring-2 ring-amber-200' : 'border-slate-200'
                          }`}
                        >
                          <ProductImage
                            src={photo}
                            alt={`Product photo ${idx + 1}`}
                            className="w-full h-full object-cover"
                          />
                          {idx === 0 ? (
                            <span className="absolute top-1.5 left-1.5 inline-flex items-center gap-1 px-1.5 py-0.5 text-[10px] font-semibold bg-slate-900/85 text-amber-300 rounded">
                              <Star className="w-2.5 h-2.5 fill-amber-300" aria-hidden="true" />
                              Cover
                            </span>
                          ) : (
                            <button
                              type="button"
                              onClick={() => handleSetCoverPhoto(idx)}
                              className="absolute bottom-1.5 left-1.5 px-1.5 py-0.5 text-[10px] font-semibold bg-slate-900/80 hover:bg-slate-900 text-white rounded"
                            >
                              Set Cover
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => handleRemovePhoto(idx)}
                            aria-label={`Remove product photo ${idx + 1}`}
                            className="absolute top-1.5 right-1.5 p-1 bg-slate-900/80 hover:bg-red-600 text-white rounded-md transition-colors"
                          >
                            <X className="w-3 h-3" />
                          </button>
                        </div>
                      ))}
                    </div>
                  )}

                  {/* Quick Sample Presets (Optional) */}
                  {currentPhotos.length < MAX_PRODUCT_IMAGES && (
                    <div className="mt-3 flex flex-wrap items-center gap-1.5">
                      <span className="inline-flex items-center gap-1 text-[11px] text-slate-500 mr-1">
                        <ImagePlus className="w-3 h-3" aria-hidden="true" />
                        Quick sample:
                      </span>
                      {PRODUCT_IMAGE_PRESETS.map((preset) => {
                        const alreadyAdded = currentPhotos.includes(preset.url);
                        return (
                          <button
                            key={preset.url}
                            type="button"
                            disabled={alreadyAdded}
                            onClick={() => setProductPhotos([...currentPhotos, preset.url])}
                            className="px-2 py-1 text-[11px] font-medium text-slate-600 bg-slate-100 hover:bg-slate-200 disabled:opacity-40 rounded-md transition-colors"
                          >
                            + {preset.label}
                          </button>
                        );
                      })}
                    </div>
                  )}
                </div>
              </div>

              <div>
                <label htmlFor="prod-desc" className="block text-xs font-medium text-slate-700">
                  Product Description
                </label>
                <textarea
                  id="prod-desc"
                  rows={3}
                  value={productForm.description}
                  onChange={(e) => setProductForm({ ...productForm, description: e.target.value })}
                  placeholder="Detail materials, engineering tolerances, and what is included in the box..."
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                />
                {productErrors.description && (
                  <p className="mt-1 text-xs text-red-600">{productErrors.description}</p>
                )}
              </div>

              <div>
                <label htmlFor="prod-specs" className="block text-xs font-medium text-slate-700">
                  Key Specifications (One per line, max 8)
                </label>
                <textarea
                  id="prod-specs"
                  rows={3}
                  value={productForm.specsText}
                  onChange={(e) => setProductForm({ ...productForm, specsText: e.target.value })}
                  placeholder={'CNC 6061 aluminum enclosure\n2-year direct manufacturer warranty'}
                  className="mt-1 w-full px-3 py-2 text-sm border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                />
                {productErrors.specsText && (
                  <p className="mt-1 text-xs text-red-600">{productErrors.specsText}</p>
                )}
              </div>

              <div className="pt-3 border-t border-slate-200 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={() => setProductModalOpen(false)}
                  className="px-4 py-2 text-sm font-medium text-slate-700 border border-slate-300 rounded-lg hover:bg-slate-50"
                >
                  Cancel
                </button>
                <button
                  type="submit"
                  className="px-5 py-2 text-sm font-semibold text-white bg-blue-600 hover:bg-blue-700 rounded-lg"
                >
                  {editingProduct ? 'Save Changes' : 'Publish Product'}
                </button>
              </div>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
