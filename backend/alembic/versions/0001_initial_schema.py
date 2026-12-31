"""Initial VANTARA schema

Revision ID: 0001_initial_schema
Revises:
Create Date: 2026-12-31
"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa

revision: str = "0001_initial_schema"
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    op.create_table(
        "customers",
        sa.Column("customer_id", sa.Integer(), primary_key=True),
        sa.Column("country", sa.String(length=120), nullable=True),
        sa.Column("dataset_scope", sa.String(length=32), nullable=False, server_default="full_history"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=True),
    )
    op.create_index("ix_customers_customer_id", "customers", ["customer_id"])
    op.create_index("ix_customers_country", "customers", ["country"])

    op.create_table(
        "customer_features",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("customer_id", sa.Integer(), sa.ForeignKey("customers.customer_id", ondelete="CASCADE"), unique=True),
        sa.Column("recency", sa.Float(), nullable=False),
        sa.Column("frequency", sa.Float(), nullable=False),
        sa.Column("monetary", sa.Float(), nullable=False),
        sa.Column("historical_clv", sa.Float(), nullable=True),
        sa.Column("total_orders", sa.Float(), nullable=True),
        sa.Column("avg_order_value", sa.Float(), nullable=False),
        sa.Column("avg_basket_size", sa.Float(), nullable=True),
        sa.Column("total_quantity", sa.Float(), nullable=True),
        sa.Column("unique_products", sa.Float(), nullable=True),
        sa.Column("avg_days_between_purchases", sa.Float(), nullable=True),
        sa.Column("purchase_gap_variance", sa.Float(), nullable=True),
        sa.Column("purchase_trend_slope", sa.Float(), nullable=True),
        sa.Column("total_purchased_quantity", sa.Float(), nullable=True),
        sa.Column("total_returned_quantity", sa.Float(), nullable=True),
        sa.Column("return_rate", sa.Float(), nullable=True),
        sa.Column("seasonal_concentration", sa.Float(), nullable=True),
        sa.Column("recency_score", sa.Float(), nullable=True),
        sa.Column("frequency_score", sa.Float(), nullable=True),
        sa.Column("monetary_score", sa.Float(), nullable=True),
        sa.Column("engagement_score", sa.Float(), nullable=True),
        sa.Column("pit_recency", sa.Float(), nullable=True),
        sa.Column("pit_frequency", sa.Float(), nullable=True),
        sa.Column("pit_monetary", sa.Float(), nullable=True),
        sa.Column("pit_avg_order_value", sa.Float(), nullable=True),
        sa.Column("pit_unique_products", sa.Float(), nullable=True),
        sa.Column("pit_total_quantity", sa.Float(), nullable=True),
        sa.Column("actual_churn_90d", sa.Integer(), nullable=True),
        sa.Column("actual_future_revenue_90d", sa.Float(), nullable=True),
    )
    op.create_index("ix_customer_features_customer_id", "customer_features", ["customer_id"])

    op.create_table(
        "segment_definitions",
        sa.Column("cluster_id", sa.Integer(), primary_key=True),
        sa.Column("name", sa.String(length=120), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("customer_count", sa.Integer(), nullable=False, server_default="0"),
        sa.Column("customer_percentage", sa.Float(), nullable=False, server_default="0"),
        sa.Column("avg_recency", sa.Float(), nullable=False, server_default="0"),
        sa.Column("avg_frequency", sa.Float(), nullable=False, server_default="0"),
        sa.Column("avg_monetary", sa.Float(), nullable=False, server_default="0"),
        sa.Column("avg_order_value", sa.Float(), nullable=False, server_default="0"),
        sa.Column("source", sa.String(length=80), nullable=False, server_default="exported_csv"),
    )

    op.create_table(
        "customer_segments",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("customer_id", sa.Integer(), sa.ForeignKey("customers.customer_id", ondelete="CASCADE"), unique=True),
        sa.Column("kmeans_cluster", sa.Integer(), nullable=False),
        sa.Column("customer_segment", sa.String(length=120), nullable=False),
        sa.Column("dbscan_cluster", sa.Integer(), nullable=True),
        sa.Column("gmm_cluster", sa.Integer(), nullable=True),
    )
    op.create_index("ix_customer_segments_customer_id", "customer_segments", ["customer_id"])

    op.create_table(
        "anomaly_results",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("customer_id", sa.Integer(), sa.ForeignKey("customers.customer_id", ondelete="CASCADE"), unique=True),
        sa.Column("reconstruction_error", sa.Float(), nullable=False),
        sa.Column("anomaly_flag", sa.Boolean(), nullable=False),
        sa.Column("threshold_used", sa.Float(), nullable=False),
    )
    op.create_index("ix_anomaly_results_customer_id", "anomaly_results", ["customer_id"])

    op.create_table(
        "churn_predictions",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("customer_id", sa.Integer(), nullable=True),
        sa.Column("model_name", sa.String(length=80), nullable=False),
        sa.Column("input_json", sa.Text(), nullable=False),
        sa.Column("churn_probability", sa.Float(), nullable=False),
        sa.Column("predicted_churn", sa.Integer(), nullable=False),
        sa.Column("risk_category", sa.String(length=32), nullable=False),
        sa.Column("source", sa.String(length=32), nullable=False, server_default="api_inference"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=True),
    )

    op.create_table(
        "revenue_predictions",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("customer_id", sa.Integer(), nullable=True),
        sa.Column("input_json", sa.Text(), nullable=False),
        sa.Column("purchase_probability", sa.Float(), nullable=False),
        sa.Column("expected_spending_conditional", sa.Float(), nullable=False),
        sa.Column("predicted_revenue_90d", sa.Float(), nullable=False),
        sa.Column("source", sa.String(length=32), nullable=False, server_default="api_inference"),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=True),
    )

    op.create_table(
        "customer_monthly_sequences",
        sa.Column("id", sa.Integer(), primary_key=True, autoincrement=True),
        sa.Column("customer_id", sa.Integer(), nullable=False),
        sa.Column("year_month", sa.String(length=7), nullable=False),
        sa.Column("invoice_count", sa.Integer(), nullable=False, server_default="0"),
    )
    op.create_index("ix_seq_customer_month", "customer_monthly_sequences", ["customer_id", "year_month"], unique=True)

    op.create_table(
        "eda_monthly_revenue",
        sa.Column("month", sa.String(length=7), primary_key=True),
        sa.Column("revenue", sa.Float(), nullable=False),
        sa.Column("invoices", sa.Integer(), nullable=True),
        sa.Column("active_customers", sa.Integer(), nullable=True),
    )

    op.create_table(
        "eda_country_revenue",
        sa.Column("country", sa.String(length=120), primary_key=True),
        sa.Column("revenue", sa.Float(), nullable=False),
        sa.Column("invoices", sa.Integer(), nullable=True),
        sa.Column("customers", sa.Integer(), nullable=True),
    )


def downgrade() -> None:
    for table in [
        "eda_country_revenue",
        "eda_monthly_revenue",
        "customer_monthly_sequences",
        "revenue_predictions",
        "churn_predictions",
        "anomaly_results",
        "customer_segments",
        "segment_definitions",
        "customer_features",
        "customers",
    ]:
        op.drop_table(table)
