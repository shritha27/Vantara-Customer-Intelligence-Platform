# Drop-in directory for exported datasets from Colab

Place these CSV/Parquet files exported from `Vantara_Final.ipynb` here:

- `customer_features_exploratory.csv` (5,878 customers × 27 cols)
- `churn_model_dataset.csv` (5,281 point-in-time customers × 8 cols)
- `clv_model_dataset.csv` (5,281 point-in-time customers × 8 cols)
- `lime_background.csv` (4,224 training rows × 6 cols in exact `feature_columns` order)
- `test_split_with_ids.csv` (1,057 test rows with Customer ID, features, Churn, Future_CLV_90D)
- `lstm_sequences_raw.csv` & `lstm_sequences_log1p.csv` (5,281 × 12 months: 2010-10 .. 2011-09)
- `eda_monthly_revenue.csv` (25 months aggregated from cleaned transactions)
- `eda_country_revenue.csv` (43 countries aggregated from cleaned transactions)
- `clean_transactions.parquet` (optional)
