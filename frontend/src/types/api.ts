export interface ArtifactEntry {
  file: string;
  path?: string;
  exists_on_disk: boolean;
  loaded_in_memory: boolean;
  status: 'ready' | 'missing' | 'load_failed';
  note?: string;
}

export interface HealthResponse {
  status: string;
  service: string;
  version: string;
  environment: string;
  database: { connected: boolean; dialect: string };
  risk_thresholds: { low_max: number; medium_max: number };
  artifacts: Record<string, ArtifactEntry>;
  data_files: Record<string, boolean>;
  capabilities: {
    churn_prediction: boolean;
    revenue_90d_prediction: boolean;
    live_segmentation: boolean;
    anomaly_detection: boolean;
    shap_explanations: boolean;
    lime_explanations: boolean;
    product_recommendations: boolean;
  };
  missing_artifact_count: number;
  missing_files: string[];
  models_dir: string;
  data_dir: string;
  results_dir: string;
}

export interface SegmentProfile {
  cluster_id: number;
  name: string;
  description?: string;
  customer_count: number;
  customer_percentage: number;
  avg_recency: number;
  avg_frequency: number;
  avg_monetary: number;
  avg_order_value: number;
  estimated_total_revenue?: number;
  source?: string;
}

export interface DashboardSummary {
  data_source: string;
  has_live_customer_db: boolean;
  capabilities: HealthResponse['capabilities'];
  dates: Record<string, string | number>;
  kpis: Record<
    string,
    { value: number; label: string; type: string; subtitle: string }
  >;
  churn_distribution: { name: string; count: number; percentage: number }[];
  segments: SegmentProfile[];
  at_risk_segment_count: number;
  anomaly_summary: {
    anomaly_count: number;
    total_evaluated: number;
    threshold_value: number | null;
    threshold_percentile: number;
    module_ready: boolean;
  };
  monthly_revenue: { month: string; revenue: number; invoices: number | null; active_customers: number | null }[];
  top_countries: { country: string; revenue: number; invoices: number | null; customers: number | null }[];
  highlights: {
    best_churn_model: string;
    best_churn_roc_auc: number;
    best_clv_model: string;
    best_clv_r2: number;
  };
  product_recommendations: { status: string; implemented: boolean; note: string };
}

export interface CustomerRow {
  customer_id: number;
  recency: number;
  frequency: number;
  monetary: number;
  avg_order_value: number;
  unique_products: number | null;
  engagement_score: number | null;
  return_rate: number | null;
  customer_segment: string | null;
  kmeans_cluster: number | null;
  anomaly_flag: boolean | null;
  reconstruction_error: number | null;
  actual_churn_90d: number | null;
  actual_future_revenue_90d: number | null;
  churn_probability: number | null;
  risk_category: string | null;
  purchase_probability: number | null;
  expected_spending_conditional: number | null;
  predicted_revenue_90d: number | null;
}

export interface CustomerDetail {
  customer_id: number;
  dataset_scope: string;
  features: Record<string, number | null>;
  point_in_time_snapshot: {
    cutoff_date: string;
    actual_churn_90d: number | null;
    actual_future_revenue_90d: number | null;
  };
  segment: {
    kmeans_cluster: number;
    customer_segment: string;
    dbscan_cluster: number | null;
    gmm_cluster: number | null;
  } | null;
  anomaly: {
    reconstruction_error: number;
    anomaly_flag: boolean;
    threshold_used: number;
  } | null;
  predictions: {
    churn_probability: number | null;
    risk_category: string | null;
    purchase_probability: number | null;
    expected_spending_conditional: number | null;
    predicted_revenue_90d: number | null;
    shap_explanation: { feature: string; value: number; shap_value: number; impact: string }[] | null;
  };
  monthly_sequence: { month: string; invoice_count: number }[];
  product_recommendations: { status: string; note: string };
}

export interface ApiErrorPayload {
  error: string;
  code?: string;
  missing_files?: string[];
  required_features?: string[];
  hint?: string;
  details?: unknown;
}
