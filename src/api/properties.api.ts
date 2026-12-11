import { api, unwrapEnvelope } from '@/lib/fetchClient';
import type { Property, PaginatedResponse, ApiResponse } from '@/types';

export interface OutrightCheckoutPreview {
  propertyId: string;
  quantity: number;
  unitsAvailable: number;
  unitPrice: number;
  propertyPrice: number;
  managementFee: number;
  managementFeeDiscountPercent: number;
  managementFeeDiscount: number;
  totalPurchasePrice: number;
  qualifiesForDiscount: boolean;
  multiUnitDiscountMinQuantity: number;
}

export interface SaveToOwnCheckoutPreview {
  propertyId: string;
  quantity: number;
  unitsAvailable: number | null; // null = no inventory cap
  unitPrice: number;
  propertyPrice: number;
  managementFee: number;
  totalPayable: number;
  // null until initialPaymentAmount (and frequency/duration for recurring) are sent
  initialPayment: number | null;
  remainingBalance: number | null;
  recurringAmount: number | null;
  paymentFrequency: 'daily' | 'weekly' | 'monthly' | null;
  paymentDuration: number | null;
  installmentCount: number | null;
  availableDurationOptions: { days: number[]; weeks: number[]; months: number[] };
}

export interface SaveToOwnPreviewParams {
  quantity: number;
  paymentFrequency?: 'daily' | 'weekly' | 'monthly';
  paymentDuration?: number;
  initialPaymentAmount?: number;
}

export interface PropertyFilters {
  // Investment model (fractional/outright/land_banking/save_to_own/co_development).
  // Query param name `type` is confirmed via the Postman collection.
  type?: string;
  // `propertyKind` and `returnType` are confirmed real Property fields (seen on a
  // live list-item response), but the public list endpoint's Postman example only
  // documents `type/search/sort/page/limit`. Sent optimistically — harmless if the
  // backend ignores them — and Marketplace.tsx also applies them client-side as a
  // safety net so the filter UI behaves correctly either way.
  propertyKind?: string;
  returnType?: string;
  search?: string;
  sort?: 'popular' | 'price_asc' | 'price_desc' | 'name_asc';
  page?: number;
  limit?: number;
}

// The UI keeps its own sort keys (they're in shareable URLs); the API documents different names
const API_SORT: Record<NonNullable<PropertyFilters['sort']>, string> = {
  popular: 'popular',
  price_asc: 'priceLowToHigh',
  price_desc: 'priceHighToLow',
  name_asc: 'nameAsc',
};

export const propertiesApi = {
  list: async (filters: PropertyFilters = {}): Promise<PaginatedResponse<Property>> => {
    const params = new URLSearchParams();
    if (filters.type) params.set('type', filters.type);
    if (filters.propertyKind) params.set('propertyKind', filters.propertyKind);
    if (filters.returnType) params.set('returnType', filters.returnType);
    if (filters.search) params.set('search', filters.search);
    if (filters.sort) params.set('sort', API_SORT[filters.sort]);
    if (filters.page) params.set('page', String(filters.page));
    if (filters.limit) params.set('limit', String(filters.limit));
    const raw = await api.get<{ data: Property[]; meta: PaginatedResponse<Property>['pagination'] }>(`/properties?${params}`);
    return { data: raw.data, pagination: raw.meta };
  },

  getById: (propertyId: string): Promise<ApiResponse<Property>> =>
    api.get<ApiResponse<Property>>(`/properties/${propertyId}`),

  getBySlug: (slug: string): Promise<ApiResponse<Property>> =>
    api.get<ApiResponse<Property>>(`/properties/by-slug/${slug}`),

  outrightCheckoutPreview: (
    propertyId: string,
    quantity: number
  ): Promise<OutrightCheckoutPreview> =>
    api.get(`/properties/${propertyId}/outright-checkout-preview?quantity=${quantity}`),

  // Same pricing helper as POST /investments, so these numbers are the real charge (backend, 10 Dec 2026)
  saveToOwnCheckoutPreview: async (
    propertyId: string,
    { quantity, paymentFrequency, paymentDuration, initialPaymentAmount }: SaveToOwnPreviewParams
  ): Promise<SaveToOwnCheckoutPreview> => {
    const params = new URLSearchParams({ quantity: String(quantity) });
    if (paymentFrequency) params.set('paymentFrequency', paymentFrequency);
    if (paymentDuration) params.set('paymentDuration', String(paymentDuration));
    if (initialPaymentAmount) params.set('initialPaymentAmount', String(initialPaymentAmount));
    return unwrapEnvelope<SaveToOwnCheckoutPreview>(
      await api.get(`/properties/${propertyId}/save-to-own-checkout-preview?${params}`)
    );
  },
};
