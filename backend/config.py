from pydantic_settings import BaseSettings

class Settings(BaseSettings):
    # App Settings
    APP_NAME: str = "Office Betting App"
    SECRET_KEY: str = "super_secret_key_change_in_production"
    ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 1440 # 1 day

    # Azure Cosmos DB Settings
    COSMOS_CONNECTION_STRING: str = "AccountEndpoint=https://localhost:8081/;AccountKey=C2y6yDjf5/R+ob0N8A7Cgv30VRDJIWEHLM+4QDU5DE2nQ9nDuVTqobD4b8mGGyPMbIZnqyMsEcaGQy67XIw/Jw=="
    DATABASE_NAME: str = "OfficeBettingDB"

    # Gameplay settings
    DAILY_ALLOWANCE_AMOUNT: int = 100

    class Config:
        env_file = ".env"

settings = Settings()
