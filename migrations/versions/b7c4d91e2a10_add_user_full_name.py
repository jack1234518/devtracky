"""Add full name to user accounts; existing accounts remain valid."""

from alembic import op
import sqlalchemy as sa

revision = "b7c4d91e2a10"
down_revision = "a2e1864892c3"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("users", sa.Column("full_name", sa.String(120), nullable=True))


def downgrade() -> None:
    op.drop_column("users", "full_name")
