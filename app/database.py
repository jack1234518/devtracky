
import logging
import os

import psycopg
from psycopg.rows import dict_row
from psycopg_pool import ConnectionPool

logger = logging.getLogger(__name__)

# Shared connection pool for this API worker.
_database_pool: ConnectionPool | None = None


def open_database_pool():
    """Initialize and open the PostgreSQL connection pool."""
    global _database_pool

    if _database_pool is not None:
        return

    database_url = os.getenv("DATABASE_URL")

    if not database_url:
        raise RuntimeError(
            "DATABASE_URL environment variable is not configured."
        )

    min_size = int(os.getenv("DB_POOL_MIN_SIZE", "2"))
    max_size = int(os.getenv("DB_POOL_MAX_SIZE", "10"))
    timeout = float(os.getenv("DB_POOL_TIMEOUT", "10"))

    if min_size < 1 or max_size < min_size:
        raise ValueError(
            "Invalid database pool configuration. "
            "Ensure min_size >= 1 and max_size >= min_size."
        )

    pool = ConnectionPool(
        conninfo=database_url,
        min_size=min_size,
        max_size=max_size,
        timeout=timeout,
        kwargs={
            "row_factory": dict_row,
            "connect_timeout": 5,
            "application_name": "devtrack-api",
        },
        open=False,
        name="devtrack",
    )

    try:
        pool.open(wait=True)
        _database_pool = pool

        logger.info(
            "Database connection pool opened successfully. "
            "Minimum connections: %s, Maximum connections: %s",
            min_size,
            max_size,
        )

    except Exception:
        pool.close()
        logger.exception("Failed to initialize database connection pool.")
        raise


def close_database_pool():
    """Safely close the PostgreSQL connection pool."""
    global _database_pool

    if _database_pool is not None:
        _database_pool.close()
        _database_pool = None

        logger.info("Database connection pool closed.")


def get_database_connection():
    """Return a connection from the shared PostgreSQL pool."""
    if _database_pool is None:
        raise RuntimeError(
            "Database connection pool is not initialized."
        )

    return _database_pool.connection()


def create_tables():
    """Create tables and safely apply existing schema updates."""
    with get_database_connection() as connection:
        with connection.cursor() as cursor:

            # Users
            cursor.execute(
                """
                CREATE TABLE IF NOT EXISTS users (
                    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                    email VARCHAR(255) NOT NULL UNIQUE,
                    password_hash TEXT NOT NULL,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                );
                """
            )

            # Projects
            cursor.execute(
                """
                CREATE TABLE IF NOT EXISTS projects (
                    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                    name VARCHAR(150) NOT NULL,
                    description TEXT,
                    status VARCHAR(20) NOT NULL DEFAULT 'planned'
                        CHECK (
                            status IN (
                                'planned',
                                'in_progress',
                                'completed'
                            )
                        ),
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                    user_id INTEGER
                        REFERENCES users(id) ON DELETE CASCADE
                );
                """
            )

            # Migration for existing projects.
            cursor.execute(
                """
                ALTER TABLE projects
                ADD COLUMN IF NOT EXISTS user_id INTEGER
                REFERENCES users(id) ON DELETE CASCADE;
                """
            )

            # Tasks
            cursor.execute(
                """
                CREATE TABLE IF NOT EXISTS tasks (
                    id INTEGER GENERATED ALWAYS AS IDENTITY PRIMARY KEY,
                    project_id INTEGER NOT NULL
                        REFERENCES projects(id) ON DELETE CASCADE,
                    title VARCHAR(200) NOT NULL,
                    description TEXT,
                    status VARCHAR(20) NOT NULL DEFAULT 'todo'
                        CHECK (
                            status IN (
                                'todo',
                                'in_progress',
                                'completed'
                            )
                        ),
                    priority VARCHAR(10) NOT NULL DEFAULT 'medium'
                        CHECK (
                            priority IN ('low', 'medium', 'high')
                        ),
                    due_date DATE,
                    created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
                    updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
                );
                """
            )

            # Migrations for existing tasks.
            cursor.execute(
                """
                ALTER TABLE tasks
                ADD COLUMN IF NOT EXISTS due_date DATE;
                """
            )

            cursor.execute(
                """
                ALTER TABLE tasks
                ADD COLUMN IF NOT EXISTS priority VARCHAR(10)
                NOT NULL DEFAULT 'medium';
                """
            )

            # Ensure priorities are restricted to valid values.
            cursor.execute(
                """
                DO $$
                BEGIN
                    IF NOT EXISTS (
                        SELECT 1
                        FROM pg_constraint
                        WHERE conname = 'tasks_priority_check'
                          AND conrelid = 'tasks'::regclass
                    ) THEN
                        ALTER TABLE tasks
                        ADD CONSTRAINT tasks_priority_check
                        CHECK (priority IN ('low', 'medium', 'high'));
                    END IF;
                END
                $$;
                """
            )

    logger.info("Database tables and schema checks completed.")
