"""Add indexes to foreign key columns."""

from alembic import op

revision = "9a7df7ab47aa"
down_revision = "b7c4d91e2a10"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_index(
        "ix_projects_user_id",
        "projects",
        ["user_id"],
    )

    op.create_index(
        "ix_tasks_project_id",
        "tasks",
        ["project_id"],
    )


def downgrade() -> None:
    op.drop_index("ix_tasks_project_id", table_name="tasks")
    op.drop_index("ix_projects_user_id", table_name="projects")
