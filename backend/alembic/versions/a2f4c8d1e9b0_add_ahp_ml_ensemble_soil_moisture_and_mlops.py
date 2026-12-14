"""Add AHP geophysical fields, soil moisture, hybrid risk scores, and MLOps model runs

Revision ID: a2f4c8d1e9b0
Revises: 9bf30e580e37
Create Date: 2026-12-04 01:25:00.000000

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa


# revision identifiers, used by Alembic.
revision: str = 'a2f4c8d1e9b0'
down_revision: Union[str, None] = '9bf30e580e37'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    with op.batch_alter_table('zones', schema=None) as batch_op:
        batch_op.add_column(sa.Column('slope_deg', sa.Float(), nullable=False, server_default='22.0'))
        batch_op.add_column(sa.Column('elevation_m', sa.Float(), nullable=False, server_default='750.0'))
        batch_op.add_column(sa.Column('soil_type', sa.String(length=60), nullable=False, server_default='loamy'))
        batch_op.add_column(sa.Column('land_cover', sa.String(length=60), nullable=False, server_default='mixed_forest'))
        batch_op.add_column(sa.Column('distance_to_river_m', sa.Float(), nullable=False, server_default='600.0'))
        batch_op.add_column(sa.Column('road_density', sa.Float(), nullable=False, server_default='2.5'))

    with op.batch_alter_table('weather_readings', schema=None) as batch_op:
        batch_op.add_column(sa.Column('soil_moisture', sa.Float(), nullable=True, server_default='0.25'))

    with op.batch_alter_table('risk_assessments', schema=None) as batch_op:
        batch_op.add_column(sa.Column('ahp_score', sa.Float(), nullable=False, server_default='0.0'))
        batch_op.add_column(sa.Column('ml_probability', sa.Float(), nullable=False, server_default='0.0'))
        batch_op.add_column(sa.Column('rf_probability', sa.Float(), nullable=True))
        batch_op.add_column(sa.Column('xgb_probability', sa.Float(), nullable=True))

    op.create_table(
        'ml_model_runs',
        sa.Column('id', sa.Uuid(), nullable=False),
        sa.Column('run_type', sa.String(length=30), nullable=False),
        sa.Column('model_version', sa.String(length=80), nullable=False),
        sa.Column('drift_detected', sa.Boolean(), nullable=False, server_default=sa.text('0')),
        sa.Column('drift_score', sa.Float(), nullable=False, server_default='0.0'),
        sa.Column('rf_recall', sa.Float(), nullable=True),
        sa.Column('xgb_recall', sa.Float(), nullable=True),
        sa.Column('ensemble_f1', sa.Float(), nullable=True),
        sa.Column('ensemble_roc_auc', sa.Float(), nullable=True),
        sa.Column('details', sa.JSON(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.PrimaryKeyConstraint('id'),
    )
    with op.batch_alter_table('ml_model_runs', schema=None) as batch_op:
        batch_op.create_index(batch_op.f('ix_ml_model_runs_created_at'), ['created_at'], unique=False)
        batch_op.create_index(batch_op.f('ix_ml_model_runs_id'), ['id'], unique=False)
        batch_op.create_index(batch_op.f('ix_ml_model_runs_run_type'), ['run_type'], unique=False)


def downgrade() -> None:
    with op.batch_alter_table('ml_model_runs', schema=None) as batch_op:
        batch_op.drop_index(batch_op.f('ix_ml_model_runs_run_type'))
        batch_op.drop_index(batch_op.f('ix_ml_model_runs_id'))
        batch_op.drop_index(batch_op.f('ix_ml_model_runs_created_at'))
    op.drop_table('ml_model_runs')

    with op.batch_alter_table('risk_assessments', schema=None) as batch_op:
        batch_op.drop_column('xgb_probability')
        batch_op.drop_column('rf_probability')
        batch_op.drop_column('ml_probability')
        batch_op.drop_column('ahp_score')

    with op.batch_alter_table('weather_readings', schema=None) as batch_op:
        batch_op.drop_column('soil_moisture')

    with op.batch_alter_table('zones', schema=None) as batch_op:
        batch_op.drop_column('road_density')
        batch_op.drop_column('distance_to_river_m')
        batch_op.drop_column('land_cover')
        batch_op.drop_column('soil_type')
        batch_op.drop_column('elevation_m')
        batch_op.drop_column('slope_deg')
