import os
import pytest
from alembic.config import Config
from alembic import command
from alembic.script import ScriptDirectory


def test_alembic_migration_chain_and_sql_generation(capsys):
    """Verify that the migration chain reaches 0005_smart_farming_budgets and generates valid DDL."""
    backend_dir = os.path.abspath(os.path.join(os.path.dirname(__file__), ".."))
    ini_path = os.path.join(backend_dir, "alembic.ini")

    alembic_cfg = Config(ini_path)
    alembic_cfg.set_main_option("script_location", os.path.join(backend_dir, "alembic"))

    # Verify head revision is now 0005_smart_farming_budgets
    script = ScriptDirectory.from_config(alembic_cfg)
    head_rev = script.get_current_head()
    assert head_rev == "0005_smart_farming_budgets"

    # Verify revision sequence
    rev_0005 = script.get_revision("0005_smart_farming_budgets")
    assert rev_0005.down_revision == "0004_calendar_tasks"
    rev_0004 = script.get_revision("0004_calendar_tasks")
    assert rev_0004.down_revision == "0003_create_farm_tasks"
    rev_0003 = script.get_revision("0003_create_farm_tasks")
    assert rev_0003.down_revision == "0002_add_boundary_geojson"
    rev_0002 = script.get_revision("0002_add_boundary_geojson")
    assert rev_0002.down_revision == "0001_create_core_tables"

    # Test offline SQL generation for upgrade from 0004 to 0005
    command.upgrade(alembic_cfg, "0004_calendar_tasks:0005_smart_farming_budgets", sql=True)
    captured_up = capsys.readouterr().out

    assert "CREATE TABLE farm_budgets" in captured_up
    assert "CREATE TABLE budget_items" in captured_up
    assert "CREATE TABLE farm_expenses" in captured_up
    assert "CREATE TABLE harvest_records" in captured_up
    assert "CREATE TABLE budget_revisions" in captured_up
    assert "CREATE TABLE crop_budget_templates" in captured_up
    assert "CREATE TABLE market_price_observations" in captured_up
    assert "cultivation_area_ha FLOAT" in captured_up
    assert "approved_total_budget NUMERIC(12, 2)" in captured_up

    # Test offline SQL generation for downgrade from 0005 to 0004
    command.downgrade(alembic_cfg, "0005_smart_farming_budgets:0004_calendar_tasks", sql=True)
    captured_down = capsys.readouterr().out

    assert "DROP TABLE market_price_observations" in captured_down
    assert "DROP TABLE crop_budget_templates" in captured_down
    assert "DROP TABLE budget_revisions" in captured_down
    assert "DROP TABLE harvest_records" in captured_down
    assert "DROP TABLE farm_expenses" in captured_down
    assert "DROP TABLE budget_items" in captured_down
    assert "DROP TABLE farm_budgets" in captured_down
