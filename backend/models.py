from pydantic import BaseModel, Field
from typing import Optional, List
from datetime import datetime
import uuid

# Base Model for Cosmos DB to include id
class CosmosModel(BaseModel):
    id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    etag: Optional[str] = Field(None, alias="_etag")

class User(CosmosModel):
    username: str
    hashed_password: str
    created_at: datetime = Field(default_factory=datetime.utcnow)
    
class Transaction(BaseModel):
    transaction_id: str = Field(default_factory=lambda: str(uuid.uuid4()))
    amount: int
    description: str
    timestamp: datetime = Field(default_factory=datetime.utcnow)

class Wallet(CosmosModel):
    user_id: str # reference to User.id
    balance: int = 0
    last_daily_allowance: Optional[datetime] = None
    transactions: List[Transaction] = []

class UserCreate(BaseModel):
    username: str
    password: str

class UserResponse(BaseModel):
    id: str
    username: str
    created_at: datetime

class Token(BaseModel):
    access_token: str
    token_type: str

class TokenData(BaseModel):
    username: Optional[str] = None
