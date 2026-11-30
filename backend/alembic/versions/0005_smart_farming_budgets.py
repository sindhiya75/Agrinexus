"""smart farming budgets, items, expenses, harvests, revisions, templates and market prices

Revision ID: 0005_smart_farming_budgets
Revises: 0004_calendar_tasks
Create Date: 2026-11-26 12:30:00.000000

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa

# revision identifiers, used by Alembic.
revision = "0005_smart_farming_budgets"
down_revision: Union[str, None] = "0004_calendar_tasks"
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # 1. farm_budgets
    op.create_table(
        "farm_budgets",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("farm_id", sa.String(length=36), nullable=False),
        sa.Column("field_id", sa.String(length=36), nullable=True),
        sa.Column("crop_id", sa.String(length=36), nullable=True),
        sa.Column("crop_name", sa.String(length=150), nullable=False),
        sa.Column("variety", sa.String(length=150), nullable=True),
        sa.Column("season", sa.String(length=50), server_default="Kharif", nullable=False),
        sa.Column("cultivation_area_ha", sa.Float(), server_default="1.0", nullable=False),
        sa.Column("sowing_date", sa.Date(), nullable=True),
        sa.Column("harvest_date", sa.Date(), nullable=True),
        sa.Column("currency", sa.String(length=10), server_default="INR", nullable=False),
        sa.Column("status", sa.String(length=30), server_default="draft", nullable=False),
        sa.Column("approved_at", sa.DateTime(timezone=True), nullable=True),
        sa.Column("total_estimated_cost", sa.Numeric(precision=12, scale=2), server_default="0.0", nullable=False),
        sa.Column("approved_total_budget", sa.Numeric(precision=12, scale=2), server_default="0.0", nullable=False),
        sa.Column("expected_yield_per_ha", sa.Float(), nullable=True),
        sa.Column("expected_total_yield", sa.Float(), nullable=True),
        sa.Column("yield_unit", sa.String(length=30), server_default="quintal", nullable=False),
        sa.Column("expected_price_per_unit", sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column("expected_revenue", sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column("expected_profit", sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column("break_even_price", sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column("roi_percentage", sa.Float(), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["farm_id"], ["farms.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["field_id"], ["fields.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["crop_id"], ["crops.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_farm_budgets_id"), "farm_budgets", ["id"], unique=False)
    op.create_index(op.f("ix_farm_budgets_user_id"), "farm_budgets", ["user_id"], unique=False)
    op.create_index(op.f("ix_farm_budgets_farm_id"), "farm_budgets", ["farm_id"], unique=False)
    op.create_index(op.f("ix_farm_budgets_field_id"), "farm_budgets", ["field_id"], unique=False)
    op.create_index(op.f("ix_farm_budgets_crop_id"), "farm_budgets", ["crop_id"], unique=False)
    op.create_index(op.f("ix_farm_budgets_crop_name"), "farm_budgets", ["crop_name"], unique=False)
    op.create_index(op.f("ix_farm_budgets_status"), "farm_budgets", ["status"], unique=False)

    # 2. budget_items
    op.create_table(
        "budget_items",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("budget_id", sa.String(length=36), nullable=False),
        sa.Column("category", sa.String(length=50), nullable=False),
        sa.Column("item_name", sa.String(length=200), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("quantity", sa.Float(), server_default="1.0", nullable=False),
        sa.Column("unit", sa.String(length=50), server_default="units", nullable=False),
        sa.Column("unit_price", sa.Numeric(precision=12, scale=2), server_default="0.0", nullable=False),
        sa.Column("estimated_cost", sa.Numeric(precision=12, scale=2), server_default="0.0", nullable=False),
        sa.Column("is_custom", sa.Boolean(), server_default=sa.text("false"), nullable=False),
        sa.Column("calculation_method", sa.String(length=100), nullable=True),
        sa.Column("data_source", sa.String(length=100), nullable=True),
        sa.Column("confidence_status", sa.String(length=50), server_default="verified", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["budget_id"], ["farm_budgets.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_budget_items_id"), "budget_items", ["id"], unique=False)
    op.create_index(op.f("ix_budget_items_budget_id"), "budget_items", ["budget_id"], unique=False)
    op.create_index(op.f("ix_budget_items_category"), "budget_items", ["category"], unique=False)
    op.create_index(op.f("ix_budget_items_item_name"), "budget_items", ["item_name"], unique=False)

    # 3. farm_expenses
    op.create_table(
        "farm_expenses",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("budget_id", sa.String(length=36), nullable=False),
        sa.Column("budget_item_id", sa.String(length=36), nullable=True),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("category", sa.String(length=50), nullable=False),
        sa.Column("item_name", sa.String(length=200), nullable=False),
        sa.Column("expense_date", sa.Date(), nullable=False),
        sa.Column("quantity", sa.Float(), server_default="1.0", nullable=False),
        sa.Column("unit", sa.String(length=50), server_default="units", nullable=False),
        sa.Column("unit_price", sa.Numeric(precision=12, scale=2), server_default="0.0", nullable=False),
        sa.Column("total_amount", sa.Numeric(precision=12, scale=2), server_default="0.0", nullable=False),
        sa.Column("vendor_supplier", sa.String(length=200), nullable=True),
        sa.Column("payment_mode", sa.String(length=50), server_default="cash", nullable=True),
        sa.Column("receipt_url", sa.String(length=500), nullable=True),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["budget_id"], ["farm_budgets.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["budget_item_id"], ["budget_items.id"], ondelete="SET NULL"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_farm_expenses_id"), "farm_expenses", ["id"], unique=False)
    op.create_index(op.f("ix_farm_expenses_budget_id"), "farm_expenses", ["budget_id"], unique=False)
    op.create_index(op.f("ix_farm_expenses_budget_item_id"), "farm_expenses", ["budget_item_id"], unique=False)
    op.create_index(op.f("ix_farm_expenses_user_id"), "farm_expenses", ["user_id"], unique=False)
    op.create_index(op.f("ix_farm_expenses_category"), "farm_expenses", ["category"], unique=False)
    op.create_index(op.f("ix_farm_expenses_expense_date"), "farm_expenses", ["expense_date"], unique=False)

    # 4. harvest_records
    op.create_table(
        "harvest_records",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("budget_id", sa.String(length=36), nullable=False),
        sa.Column("user_id", sa.String(length=36), nullable=False),
        sa.Column("harvest_date", sa.Date(), nullable=False),
        sa.Column("crop_name", sa.String(length=150), nullable=False),
        sa.Column("field_name", sa.String(length=200), nullable=True),
        sa.Column("quantity", sa.Float(), nullable=False),
        sa.Column("unit", sa.String(length=30), server_default="quintal", nullable=False),
        sa.Column("selling_price_per_unit", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("gross_revenue", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("buyer_market", sa.String(length=200), nullable=True),
        sa.Column("transportation_cost", sa.Numeric(precision=12, scale=2), server_default="0.0", nullable=False),
        sa.Column("other_expenses", sa.Numeric(precision=12, scale=2), server_default="0.0", nullable=False),
        sa.Column("net_revenue", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("notes", sa.Text(), nullable=True),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.Column("updated_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["budget_id"], ["farm_budgets.id"], ondelete="CASCADE"),
        sa.ForeignKeyConstraint(["user_id"], ["users.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_harvest_records_id"), "harvest_records", ["id"], unique=False)
    op.create_index(op.f("ix_harvest_records_budget_id"), "harvest_records", ["budget_id"], unique=False)
    op.create_index(op.f("ix_harvest_records_user_id"), "harvest_records", ["user_id"], unique=False)
    op.create_index(op.f("ix_harvest_records_harvest_date"), "harvest_records", ["harvest_date"], unique=False)

    # 5. budget_revisions
    op.create_table(
        "budget_revisions",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("budget_id", sa.String(length=36), nullable=False),
        sa.Column("revision_number", sa.Integer(), server_default="1", nullable=False),
        sa.Column("change_summary", sa.String(length=255), nullable=True),
        sa.Column("snapshot_data", sa.JSON(), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.ForeignKeyConstraint(["budget_id"], ["farm_budgets.id"], ondelete="CASCADE"),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_budget_revisions_id"), "budget_revisions", ["id"], unique=False)
    op.create_index(op.f("ix_budget_revisions_budget_id"), "budget_revisions", ["budget_id"], unique=False)

    # 6. crop_budget_templates
    op.create_table(
        "crop_budget_templates",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("crop_name", sa.String(length=100), nullable=False),
        sa.Column("variety", sa.String(length=100), nullable=True),
        sa.Column("category", sa.String(length=50), nullable=False),
        sa.Column("item_name", sa.String(length=200), nullable=False),
        sa.Column("description", sa.Text(), nullable=True),
        sa.Column("default_quantity_per_ha", sa.Float(), server_default="1.0", nullable=False),
        sa.Column("unit", sa.String(length=50), nullable=False),
        sa.Column("default_price_per_unit", sa.Numeric(precision=12, scale=2), server_default="0.0", nullable=False),
        sa.Column("calculation_basis", sa.String(length=100), server_default="per_ha", nullable=False),
        sa.Column("is_active", sa.Boolean(), server_default=sa.text("true"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_crop_budget_templates_id"), "crop_budget_templates", ["id"], unique=False)
    op.create_index(op.f("ix_crop_budget_templates_crop_name"), "crop_budget_templates", ["crop_name"], unique=False)
    op.create_index(op.f("ix_crop_budget_templates_category"), "crop_budget_templates", ["category"], unique=False)

    # 7. market_price_observations
    op.create_table(
        "market_price_observations",
        sa.Column("id", sa.String(length=36), nullable=False),
        sa.Column("crop_name", sa.String(length=100), nullable=False),
        sa.Column("variety", sa.String(length=100), nullable=True),
        sa.Column("market_mandi", sa.String(length=200), nullable=True),
        sa.Column("state_district", sa.String(length=200), nullable=True),
        sa.Column("price_min", sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column("price_max", sa.Numeric(precision=12, scale=2), nullable=True),
        sa.Column("price_modal", sa.Numeric(precision=12, scale=2), nullable=False),
        sa.Column("unit", sa.String(length=30), server_default="quintal", nullable=False),
        sa.Column("observation_date", sa.Date(), server_default=sa.text("CURRENT_DATE"), nullable=False),
        sa.Column("data_source", sa.String(length=100), server_default="Agmarknet_Benchmark", nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), server_default=sa.text("now()"), nullable=False),
        sa.PrimaryKeyConstraint("id"),
    )
    op.create_index(op.f("ix_market_price_observations_id"), "market_price_observations", ["id"], unique=False)
    op.create_index(op.f("ix_market_price_observations_crop_name"), "market_price_observations", ["crop_name"], unique=False)


def downgrade() -> None:
    op.drop_index(op.f("ix_market_price_observations_crop_name"), table_name="market_price_observations")
    op.drop_index(op.f("ix_market_price_observations_id"), table_name="market_price_observations")
    op.drop_table("market_price_observations")

    op.drop_index(op.f("ix_crop_budget_templates_category"), table_name="crop_budget_templates")
    op.drop_index(op.f("ix_crop_budget_templates_crop_name"), table_name="crop_budget_templates")
    op.drop_index(op.f("ix_crop_budget_templates_id"), table_name="crop_budget_templates")
    op.drop_table("crop_budget_templates")

    op.drop_index(op.f("ix_budget_revisions_budget_id"), table_name="budget_revisions")
    op.drop_index(op.f("ix_budget_revisions_id"), table_name="budget_revisions")
    op.drop_table("budget_revisions")

    op.drop_index(op.f("ix_harvest_records_harvest_date"), table_name="harvest_records")
    op.drop_index(op.f("ix_harvest_records_user_id"), table_name="harvest_records")
    op.drop_index(op.f("ix_harvest_records_budget_id"), table_name="harvest_records")
    op.drop_index(op.f("ix_harvest_records_id"), table_name="harvest_records")
    op.drop_table("harvest_records")

    op.drop_index(op.f("ix_farm_expenses_expense_date"), table_name="farm_expenses")
    op.drop_index(op.f("ix_farm_expenses_category"), table_name="farm_expenses")
    op.drop_index(op.f("ix_farm_expenses_user_id"), table_name="farm_expenses")
    op.drop_index(op.f("ix_farm_expenses_budget_item_id"), table_name="farm_expenses")
    op.drop_index(op.f("ix_farm_expenses_budget_id"), table_name="farm_expenses")
    op.drop_index(op.f("ix_farm_expenses_id"), table_name="farm_expenses")
    op.drop_table("farm_expenses")

    op.drop_index(op.f("ix_budget_items_item_name"), table_name="budget_items")
    op.drop_index(op.f("ix_budget_items_category"), table_name="budget_items")
    op.drop_index(op.f("ix_budget_items_budget_id"), table_name="budget_items")
    op.drop_index(op.f("ix_budget_items_id"), table_name="budget_items")
    op.drop_table("budget_items")

    op.drop_index(op.f("ix_farm_budgets_status"), table_name="farm_budgets")
    op.drop_index(op.f("ix_farm_budgets_crop_name"), table_name="farm_budgets")
    op.drop_index(op.f("ix_farm_budgets_crop_id"), table_name="farm_budgets")
    op.drop_index(op.f("ix_farm_budgets_field_id"), table_name="farm_budgets")
    op.drop_index(op.f("ix_farm_budgets_farm_id"), table_name="farm_budgets")
    op.drop_index(op.f("ix_farm_budgets_user_id"), table_name="farm_budgets")
    op.drop_index(op.f("ix_farm_budgets_id"), table_name="farm_budgets")
    op.drop_table("farm_budgets")
