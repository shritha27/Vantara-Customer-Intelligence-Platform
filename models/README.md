# Drop-in directory for trained ML models & scalers exported from Colab

Place these exact files exported from `Vantara_Final.ipynb` here:

- `final_churn_model.pkl` (XGBoost churn classifier)
- `clv_purchase_probability_model.pkl` (Logistic Regression pipeline; Stage 1 CLV)
- `clv_spending_model.pkl` (GradientBoostingRegressor Huber; Stage 2 CLV)
- `kmeans_model.pkl` (K-Means K=2 segmentation model — export using the Colab script)
- `segmentation_scaler.pkl` (StandardScaler for K-Means)
- `ann_churn_model.keras` + `ann_scaler.pkl` (optional ANN churn inference)
- `lstm_churn_model.keras` + `lstm_scaler.pkl` (optional LSTM 12-month sequence inference)
- `autoencoder_model.keras` + `autoencoder_scaler.pkl` (Autoencoder anomaly detection)
- `model_metadata.json` (feature lists, anomaly threshold, imputation medians, dates)

Do NOT retrain or alter these models.
