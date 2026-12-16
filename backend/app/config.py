from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    supabase_url: str = ""
    supabase_service_role_key: str = ""

    pendant_device_key: str = "sevasathi-demo-key-2026"
    pendant_offline_seconds: int = 45
    escalation_step_seconds: int = 30
    medicine_missed_minutes: int = 60
    demo_mode: bool = True
    default_timezone: str = "Asia/Kolkata"
    auth_required: bool = False
    supabase_jwt_secret: str = ""
    api_auth_token: str = ""
    rate_limit_per_minute: int = 60

    notification_webhook_url: str = ""
    twilio_account_sid: str = ""
    twilio_auth_token: str = ""
    twilio_from_number: str = ""
    ntfy_topic_url: str = ""

    cors_origins: str = "http://localhost:5173,http://127.0.0.1:5173"
    sqlite_path: str = "sevasathi_demo.db"

    model_config = SettingsConfigDict(
        env_file=".env",
        env_file_encoding="utf-8",
        extra="ignore",
    )

    @property
    def use_supabase(self) -> bool:
        return bool(self.supabase_url.strip() and self.supabase_service_role_key.strip())

    @property
    def cors_origin_list(self) -> list[str]:
        origins = [o.strip() for o in self.cors_origins.split(",") if o.strip()]
        return origins or ["*"]


settings = Settings()
