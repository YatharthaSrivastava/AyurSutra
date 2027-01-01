from pydantic_settings import BaseSettings, SettingsConfigDict


class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=".env", extra="ignore")

    mongodb_uri: str 
    mongodb_db: str = "ayursutra"
    firebase_project_id: str = ""
    firebase_credentials_path: str = ""
    fle_encryption_key: str = "dev-only-key-change-in-production"
    cors_origins: str = "http://localhost:5173,https://ayursutra-gilt.vercel.app,*"
    dev_mode: bool = True
    gemini_api_key: str = ""
    gemini_model: str = "gemini-2.5-flash"

    @property
    def cors_origin_list(self) -> list[str]:
        return [origin.strip() for origin in self.cors_origins.split(",") if origin.strip()]


settings = Settings()
