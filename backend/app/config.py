from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    DATABASE_URL: str = "postgresql://postgres:postgrespassword@db:5432/modastock"
    REDIS_URL: str = "redis://redis:6379/0"
    ENVIRONMENT: str = "development"

    class Config:
        env_file = ".env"

settings = Settings()
