import type {
  ApiErrorPayload,
  CustomerDetail,
  CustomerRow,
  DashboardSummary,
  HealthResponse,
} from '../types/api';

const BASE_URL = (import.meta.env.VITE_API_BASE_URL || '').replace(/\/$/, '');

export class VantaraApiError extends Error {
  status: number;
  payload: ApiErrorPayload;

  constructor(status: number, payload: ApiErrorPayload) {
    super(payload.error || `Request failed with status ${status}`);
    this.status = status;
    this.payload = payload;
  }
}

async function request<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${BASE_URL}${path}`, {
    ...init,
    headers: {
      ...(init?.body instanceof FormData ? {} : { 'Content-Type': 'application/json' }),
      ...(init?.headers || {}),
    },
  });

  if (!res.ok) {
    let payload: ApiErrorPayload = { error: `HTTP ${res.status}` };
    try {
      const data = await res.json();
      payload = {
        error: data.error || data.detail || `HTTP ${res.status}`,
        code: data.code,
        missing_files: data.missing_files,
        required_features: data.required_features,
        hint: data.hint,
        details: data.details,
      };
    } catch {
      // non-JSON response
    }
    throw new VantaraApiError(res.status, payload);
  }
  return res.json() as Promise<T>;
}

export const api = {
  health: () => request<HealthResponse>('/health'),
  dashboardSummary: () => request<DashboardSummary>('/api/dashboard/summary'),
  listCustomers: (params: Record<string, string | number | boolean | undefined>) => {
    const sp = new URLSearchParams();
    Object.entries(params).forEach(([k, v]) => {
      if (v !== undefined && v !== '' && v !== null) sp.set(k, String(v));
    });
    return request<{
      items: CustomerRow[];
      total: number;
      page: number;
      page_size: number;
      total_pages: number;
      has_live_customer_db: boolean;
      notice?: string;
    }>(`/api/customers?${sp.toString()}`);
  },
  getCustomer: (id: number) => request<CustomerDetail>(`/api/customers/${id}`),
  predictChurn: (
    payload: {
      customer_id?: number;
      Recency: number;
      Frequency: number;
      Monetary: number;
      Avg_Order_Value: number;
      Unique_Products: number;
      Total_Quantity: number;
    },
    lowMax?: number,
    mediumMax?: number
  ) => {
    const sp = new URLSearchParams();
    if (lowMax !== undefined) sp.set('low_max', String(lowMax));
    if (mediumMax !== undefined) sp.set('medium_max', String(mediumMax));
    const q = sp.toString() ? `?${sp.toString()}` : '';
    return request<any>(`/api/predict/churn${q}`, {
      method: 'POST',
      body: JSON.stringify(payload),
    });
  },
  predictChurnBatch: (file: File, lowMax?: number, mediumMax?: number) => {
    const fd = new FormData();
    fd.append('file', file);
    const sp = new URLSearchParams();
    if (lowMax !== undefined) sp.set('low_max', String(lowMax));
    if (mediumMax !== undefined) sp.set('medium_max', String(mediumMax));
    const q = sp.toString() ? `?${sp.toString()}` : '';
    return request<any>(`/api/predict/churn/batch${q}`, { method: 'POST', body: fd });
  },
  predictClv: (payload: {
    customer_id?: number;
    Recency: number;
    Frequency: number;
    Monetary: number;
    Avg_Order_Value: number;
    Unique_Products: number;
    Total_Quantity: number;
  }) =>
    request<any>('/api/predict/clv', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  predictClvBatch: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return request<any>('/api/predict/clv/batch', { method: 'POST', body: fd });
  },
  predictSegment: (payload: {
    customer_id?: number;
    Recency: number;
    Frequency: number;
    Monetary: number;
    Avg_Order_Value: number;
  }) =>
    request<any>('/api/predict/segment', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  predictAnomaly: (payload: {
    customer_id?: number;
    Recency: number;
    Frequency: number;
    Monetary: number;
    Avg_Order_Value: number;
    Avg_Basket_Size: number;
    Unique_Products: number;
    Return_Rate: number;
  }) =>
    request<any>('/api/predict/anomaly', {
      method: 'POST',
      body: JSON.stringify(payload),
    }),
  listSegments: () => request<any>('/api/segments'),
  getSegmentDetail: (id: number) => request<any>(`/api/segments/${id}`),
  modelPerformance: () => request<any>('/api/models/performance'),
  profileCsv: (file: File) => {
    const fd = new FormData();
    fd.append('file', file);
    return request<any>('/api/data/profile', { method: 'POST', body: fd });
  },
};
