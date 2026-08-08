from azure.cosmos.aio import CosmosClient
from azure.cosmos import exceptions, PartitionKey
from config import settings
from logger import log
from models import User, Wallet
from typing import Optional

class DatabaseRepository:
    def __init__(self):
        self.client = CosmosClient.from_connection_string(
            conn_str=settings.COSMOS_CONNECTION_STRING,
            connection_verify=False
        )
        self.db = None
        self.users_container = None
        self.wallets_container = None

    async def initialize(self):
        try:
            log.info("Initializing Cosmos DB Connection...")
            self.db = await self.client.create_database_if_not_exists(id=settings.DATABASE_NAME)
            
            # Users container partitioned by id
            self.users_container = await self.db.create_container_if_not_exists(
                id="Users",
                partition_key=PartitionKey(path="/id"),
                offer_throughput=400, # Free tier limit
                indexing_policy={
                    "indexingMode": "consistent",
                    "automatic": True,
                    "includedPaths": [{"path": "/username/?"}],
                    "excludedPaths": [{"path": "/*"}]
                }
            )

            # Wallets container partitioned by user_id
            self.wallets_container = await self.db.create_container_if_not_exists(
                id="Wallets",
                partition_key=PartitionKey(path="/user_id"),
                offer_throughput=400, # Shared or separate RU
                indexing_policy={
                    "indexingMode": "consistent",
                    "automatic": True,
                    "includedPaths": [{"path": "/user_id/?"}],
                    "excludedPaths": [{"path": "/*"}]
                }
            )
            log.info("Cosmos DB Initialized Successfully.")
        except exceptions.CosmosHttpResponseError as e:
            log.error(f"Cosmos DB Initialization failed: {e.message}")
            raise

    # --- User Methods ---
    async def get_user_by_username(self, username: str) -> Optional[User]:
        query = "SELECT * FROM c WHERE c.username = @username"
        parameters = [{"name": "@username", "value": username}]
        try:
            items = self.users_container.query_items(
                query=query,
                parameters=parameters
            )
            async for item in items:
                return User(**item)
            return None
        except exceptions.CosmosHttpResponseError as e:
            log.error(f"Error fetching user {username}: {e.message}")
            return None

    async def create_user(self, user: User) -> User:
        await self.users_container.create_item(body=user.model_dump(mode='json'))
        return user

    # --- Wallet Methods ---
    async def get_wallet(self, user_id: str) -> Optional[Wallet]:
        try:
            query = "SELECT * FROM c WHERE c.user_id = @user_id"
            parameters = [{"name": "@user_id", "value": user_id}]
            items = self.wallets_container.query_items(
                query=query,
                parameters=parameters
            )
            async for item in items:
                return Wallet(**item)
            return None
        except exceptions.CosmosHttpResponseError as e:
            log.error(f"Error fetching wallet for user {user_id}: {e.message}")
            return None

    async def create_wallet(self, wallet: Wallet) -> Wallet:
        await self.wallets_container.create_item(body=wallet.model_dump(mode='json'))
        return wallet

    async def update_wallet(self, wallet: Wallet) -> Wallet:
        try:
            # We use replace_item with if_match to enforce Optimistic Concurrency Control (ETag)
            await self.wallets_container.replace_item(
                item=wallet.id,
                body=wallet.model_dump(mode='json', by_alias=True),
                if_match=wallet.etag
            )
            return wallet
        except exceptions.CosmosHttpResponseError as e:
            if e.status_code == 412:
                # Precondition Failed: ETag mismatch (Double Spend hack prevented!)
                raise ValueError("Concurrency conflict: The wallet was modified by another request. Please try again.")
            else:
                log.error(f"Error updating wallet {wallet.id}: {e.message}")
                raise

db_repo = DatabaseRepository()
