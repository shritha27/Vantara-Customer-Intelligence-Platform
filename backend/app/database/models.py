from __future__ import annotations

from datetime import datetime, timezone
from typing import Optional

from sqlalchemy import (
    Boolean,
    DateTime,
    Float,
    ForeignKey,
    Index,
    Integer,
    String,
    Text,
)
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.database.session import Base


def _utcnow() -> datetime:
    return datetime.now(timezone.utc)


class Customer(Base):
    __tablename__ = "customers"

    customer_id: Mapped[int] = mapped_column(Integer, primary_key=True, index=True)
    country: Mapped[Optional[str]] = mapped_column(String(120), nullable=True, index=True)
    dataset_scope: Mapped[str] = mapped_column(String(32), default="full_history", index=True)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)

    features: Mapped[Optional["CustomerFeature"]] = relationship(
        back_populates="customer", uselist=False, cascade="all, delete-orphan"
    )
    segment: Mapped[Optional["CustomerSegment"]] = relationship(
        back_populates="customer", uselist=False, cascade="all, delete-orphan"
    )
    anomaly: Mapped[Optional["AnomalyResult"]] = relationship(
        back_populates="customer", uselist=False, cascade="all, delete-orphan"
    )


class CustomerFeature(Base):
    __tablename__ = "customer_features"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    customer_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("customers.customer_id", ondelete="CASCADE"), unique=True, index=True
    )

    # Full-history RFM & behavioural attributes
    recency: Mapped[float] = mapped_column(Float, nullable=False, index=True)
    frequency: Mapped[float] = mapped_column(Float, nullable=False, index=True)
    monetary: Mapped[float] = mapped_column(Float, nullable=False, index=True)
    historical_clv: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    total_orders: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    avg_order_value: Mapped[float] = mapped_column(Float, nullable=False)
    avg_basket_size: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    total_quantity: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    unique_products: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    avg_days_between_purchases: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    purchase_gap_variance: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    purchase_trend_slope: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    total_purchased_quantity: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    total_returned_quantity: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    return_rate: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    seasonal_concentration: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    recency_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    frequency_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    monetary_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    engagement_score: Mapped[Optional[float]] = mapped_column(Float, nullable=True)

    # Point-in-time churn/CLV 90-day cutoff snapshot (if present in churn_model_dataset.csv)
    pit_recency: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    pit_frequency: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    pit_monetary: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    pit_avg_order_value: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    pit_unique_products: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    pit_total_quantity: Mapped[Optional[float]] = mapped_column(Float, nullable=True)
    actual_churn_90d: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    actual_future_revenue_90d: Mapped[Optional[float]] = mapped_column(Float, nullable=True)

    customer: Mapped[Customer] = relationship(back_populates="features")


class SegmentDefinition(Base):
    __tablename__ = "segment_definitions"

    cluster_id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(120), nullable=False)
    description: Mapped[Optional[str]] = mapped_column(Text, nullable=True)
    customer_count: Mapped[int] = mapped_column(Integer, default=0)
    customer_percentage: Mapped[float] = mapped_column(Float, default=0.0)
    avg_recency: Mapped[float] = mapped_column(Float, default=0.0)
    avg_frequency: Mapped[float] = mapped_column(Float, default=0.0)
    avg_monetary: Mapped[float] = mapped_column(Float, default=0.0)
    avg_order_value: Mapped[float] = mapped_column(Float, default=0.0)
    source: Mapped[str] = mapped_column(String(80), default="exported_csv")


class CustomerSegment(Base):
    __tablename__ = "customer_segments"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    customer_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("customers.customer_id", ondelete="CASCADE"), unique=True, index=True
    )
    kmeans_cluster: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    customer_segment: Mapped[str] = mapped_column(String(120), nullable=False, index=True)
    dbscan_cluster: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    gmm_cluster: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)

    customer: Mapped[Customer] = relationship(back_populates="segment")


class AnomalyResult(Base):
    __tablename__ = "anomaly_results"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    customer_id: Mapped[int] = mapped_column(
        Integer, ForeignKey("customers.customer_id", ondelete="CASCADE"), unique=True, index=True
    )
    reconstruction_error: Mapped[float] = mapped_column(Float, nullable=False, index=True)
    anomaly_flag: Mapped[bool] = mapped_column(Boolean, nullable=False, index=True)
    threshold_used: Mapped[float] = mapped_column(Float, nullable=False)

    customer: Mapped[Customer] = relationship(back_populates="anomaly")


class ChurnPrediction(Base):
    __tablename__ = "churn_predictions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    customer_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, index=True)
    model_name: Mapped[str] = mapped_column(String(80), nullable=False)
    input_json: Mapped[str] = mapped_column(Text, nullable=False)
    churn_probability: Mapped[float] = mapped_column(Float, nullable=False, index=True)
    predicted_churn: Mapped[int] = mapped_column(Integer, nullable=False)
    risk_category: Mapped[str] = mapped_column(String(32), nullable=False, index=True)
    source: Mapped[str] = mapped_column(String(32), default="api_inference")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class RevenuePrediction(Base):
    __tablename__ = "revenue_predictions"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    customer_id: Mapped[Optional[int]] = mapped_column(Integer, nullable=True, index=True)
    input_json: Mapped[str] = mapped_column(Text, nullable=False)
    purchase_probability: Mapped[float] = mapped_column(Float, nullable=False)
    expected_spending_conditional: Mapped[float] = mapped_column(Float, nullable=False)
    predicted_revenue_90d: Mapped[float] = mapped_column(Float, nullable=False, index=True)
    source: Mapped[str] = mapped_column(String(32), default="api_inference")
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=_utcnow)


class CustomerMonthlySequence(Base):
    __tablename__ = "customer_monthly_sequences"

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    customer_id: Mapped[int] = mapped_column(Integer, nullable=False, index=True)
    year_month: Mapped[str] = mapped_column(String(7), nullable=False)
    invoice_count: Mapped[int] = mapped_column(Integer, nullable=False, default=0)

    __table_args__ = (
        Index("ix_seq_customer_month", "customer_id", "year_month", unique=True),
    )


class EdaMonthlyRevenue(Base):
    __tablename__ = "eda_monthly_revenue"

    month: Mapped[str] = mapped_column(String(7), primary_key=True)
    revenue: Mapped[float] = mapped_column(Float, nullable=False)
    invoices: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    active_customers: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)


class EdaCountryRevenue(Base):
    __tablename__ = "eda_country_revenue"

    country: Mapped[str] = mapped_column(String(120), primary_key=True)
    revenue: Mapped[float] = mapped_column(Float, nullable=False)
    invoices: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
    customers: Mapped[Optional[int]] = mapped_column(Integer, nullable=True)
