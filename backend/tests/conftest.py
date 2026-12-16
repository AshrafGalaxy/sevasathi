import pytest

from app.storage import store


@pytest.fixture(autouse=True)
def isolated_sqlite_db(tmp_path, monkeypatch):
    """Use an isolated temporary SQLite database for every test."""
    db_path = str(tmp_path / "test_sevasathi.db")
    monkeypatch.setattr(store, "mode", "sqlite_demo")
    monkeypatch.setattr(store, "db_path", db_path)
    store._init_sqlite()
    yield
