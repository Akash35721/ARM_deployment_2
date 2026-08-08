from fastapi import FastAPI, Depends, HTTPException, status, Request
from fastapi.security import OAuth2PasswordBearer, OAuth2PasswordRequestForm
from fastapi.middleware.cors import CORSMiddleware
from fastapi.staticfiles import StaticFiles
from slowapi import Limiter, _rate_limit_exceeded_handler
from slowapi.util import get_remote_address
from slowapi.errors import RateLimitExceeded
from contextlib import asynccontextmanager
import os

from config import settings
from logger import log
from database import db_repo
from auth import verify_password, get_password_hash, create_access_token
from models import User, UserCreate, UserResponse, Token, Wallet
import jwt
from datetime import datetime, timedelta

# --- Rate Limiting Setup ---
limiter = Limiter(key_func=get_remote_address)

# --- App Lifecycle ---
@asynccontextmanager
async def lifespan(app: FastAPI):
    log.info("Starting up Office Betting App...")
    await db_repo.initialize()
    yield
    log.info("Shutting down Office Betting App...")

# --- FastAPI App ---
app = FastAPI(title=settings.APP_NAME, lifespan=lifespan)

# Add SlowAPI handler
app.state.limiter = limiter
app.add_exception_handler(RateLimitExceeded, _rate_limit_exceeded_handler)

# CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=["*"], # Change in production
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# --- Auth Dependencies ---
oauth2_scheme = OAuth2PasswordBearer(tokenUrl="token")

async def get_current_user(token: str = Depends(oauth2_scheme)):
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Could not validate credentials",
        headers={"WWW-Authenticate": "Bearer"},
    )
    try:
        payload = jwt.decode(token, settings.SECRET_KEY, algorithms=[settings.ALGORITHM])
        username: str = payload.get("sub")
        if username is None:
            raise credentials_exception
    except jwt.PyJWTError:
        raise credentials_exception
        
    user = await db_repo.get_user_by_username(username)
    if user is None:
        raise credentials_exception
    return user

# --- Routes ---

@app.post("/register", response_model=UserResponse)
@limiter.limit("5/minute")
async def register(request: Request, user_data: UserCreate):
    existing_user = await db_repo.get_user_by_username(user_data.username)
    if existing_user:
        raise HTTPException(status_code=400, detail="Username already registered")
        
    hashed_password = get_password_hash(user_data.password)
    user = User(username=user_data.username, hashed_password=hashed_password)
    await db_repo.create_user(user)
    
    # Create initial wallet
    wallet = Wallet(user_id=user.id, balance=settings.DAILY_ALLOWANCE_AMOUNT, last_daily_allowance=datetime.utcnow())
    await db_repo.create_wallet(wallet)
    
    log.info(f"Registered new user: {user.username}")
    return UserResponse(**user.model_dump())

@app.post("/token", response_model=Token)
@limiter.limit("10/minute")
async def login_for_access_token(request: Request, form_data: OAuth2PasswordRequestForm = Depends()):
    user = await db_repo.get_user_by_username(form_data.username)
    if not user or not verify_password(form_data.password, user.hashed_password):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Incorrect username or password",
            headers={"WWW-Authenticate": "Bearer"},
        )
    access_token = create_access_token(data={"sub": user.username})
    log.info(f"User logged in: {user.username}")
    return {"access_token": access_token, "token_type": "bearer"}

@app.get("/users/me", response_model=UserResponse)
async def read_users_me(current_user: User = Depends(get_current_user)):
    return UserResponse(**current_user.model_dump())

# --- Wallet Routes ---
@app.get("/wallet")
@limiter.limit("30/minute")
async def get_wallet(request: Request, current_user: User = Depends(get_current_user)):
    wallet = await db_repo.get_wallet(current_user.id)
    if not wallet:
        raise HTTPException(status_code=404, detail="Wallet not found")
        
    # Check for daily allowance
    now = datetime.utcnow()
    if wallet.last_daily_allowance is None or (now - wallet.last_daily_allowance).days >= 1:
        # Give daily allowance if balance is low or regardless? Let's say regardless, up to a max
        if wallet.balance < 1000:
            wallet.balance += settings.DAILY_ALLOWANCE_AMOUNT
            wallet.last_daily_allowance = now
            try:
                await db_repo.update_wallet(wallet)
            except ValueError as e:
                raise HTTPException(status_code=409, detail=str(e))
            log.info(f"Granted daily allowance to {current_user.username}")

    return wallet

# --- Games ---
from pydantic import BaseModel
import random
from models import Transaction

class CoinFlipRequest(BaseModel):
    wager: int
    guess: str # 'heads' or 'tails'

class CoinFlipResponse(BaseModel):
    outcome: str
    win: bool
    new_balance: int
    message: str

@app.post("/games/coinflip", response_model=CoinFlipResponse)
@limiter.limit("20/minute")
async def play_coinflip(request: Request, flip_request: CoinFlipRequest, current_user: User = Depends(get_current_user)):
    if flip_request.wager <= 0:
        raise HTTPException(status_code=400, detail="Wager must be positive")
    if flip_request.guess not in ['heads', 'tails']:
        raise HTTPException(status_code=400, detail="Guess must be 'heads' or 'tails'")
        
    wallet = await db_repo.get_wallet(current_user.id)
    if not wallet or wallet.balance < flip_request.wager:
        raise HTTPException(status_code=400, detail="Insufficient funds")
        
    outcome = random.choice(['heads', 'tails'])
    win = (outcome == flip_request.guess)
    
    if win:
        wallet.balance += flip_request.wager
        desc = f"Won Coin Flip (+{flip_request.wager})"
    else:
        wallet.balance -= flip_request.wager
        desc = f"Lost Coin Flip (-{flip_request.wager})"
        
    # Record transaction
    transaction = Transaction(amount=flip_request.wager if win else -flip_request.wager, description=desc)
    wallet.transactions.append(transaction)
    wallet.transactions = wallet.transactions[-10:]
    
    try:
        await db_repo.update_wallet(wallet)
    except ValueError as e:
        raise HTTPException(status_code=409, detail=str(e))
    
    log.info(f"User {current_user.username} played Coin Flip. Wager: {flip_request.wager}, Guess: {flip_request.guess}, Outcome: {outcome}, Win: {win}")
    
    return CoinFlipResponse(
        outcome=outcome,
        win=win,
        new_balance=wallet.balance,
        message=f"You guessed {flip_request.guess}, it was {outcome}! You {'won' if win else 'lost'}."
    )

class DiceRollRequest(BaseModel):
    wager: int
    guess: str # '1', '2', '3', '4', '5', '6', 'high', 'low'

class DiceRollResponse(BaseModel):
    outcome: int
    win: bool
    payout: int
    new_balance: int
    message: str

@app.post("/games/diceroll", response_model=DiceRollResponse)
@limiter.limit("20/minute")
async def play_diceroll(request: Request, roll_request: DiceRollRequest, current_user: User = Depends(get_current_user)):
    if roll_request.wager <= 0:
        raise HTTPException(status_code=400, detail="Wager must be positive")
    
    valid_guesses = ['1', '2', '3', '4', '5', '6', 'high', 'low']
    if roll_request.guess not in valid_guesses:
        raise HTTPException(status_code=400, detail="Invalid guess")
        
    wallet = await db_repo.get_wallet(current_user.id)
    if not wallet or wallet.balance < roll_request.wager:
        raise HTTPException(status_code=400, detail="Insufficient funds")
        
    outcome = random.randint(1, 6)
    win = False
    multiplier = 0
    
    if roll_request.guess in ['1', '2', '3', '4', '5', '6']:
        if int(roll_request.guess) == outcome:
            win = True
            multiplier = 6
    elif roll_request.guess == 'high' and outcome >= 4:
        win = True
        multiplier = 2
    elif roll_request.guess == 'low' and outcome <= 3:
        win = True
        multiplier = 2
        
    payout = roll_request.wager * multiplier if win else 0
    profit = payout - roll_request.wager
    
    wallet.balance += profit
    
    if win:
        desc = f"Won Dice Roll (+{profit})"
    else:
        desc = f"Lost Dice Roll (-{roll_request.wager})"
        
    transaction = Transaction(amount=profit, description=desc)
    wallet.transactions.append(transaction)
    wallet.transactions = wallet.transactions[-10:]
    
    try:
        await db_repo.update_wallet(wallet)
    except ValueError as e:
        raise HTTPException(status_code=409, detail=str(e))
    
    log.info(f"User {current_user.username} played Dice Roll. Wager: {roll_request.wager}, Guess: {roll_request.guess}, Outcome: {outcome}, Win: {win}")
    
    return DiceRollResponse(
        outcome=outcome,
        win=win,
        payout=payout,
        new_balance=wallet.balance,
        message=f"You rolled a {outcome}! You {'won' if win else 'lost'}."
    )

class RPSRequest(BaseModel):
    wager: int
    guess: str # 'rock', 'paper', 'scissors'

class RPSResponse(BaseModel):
    outcome: str
    result: str # 'win', 'lose', 'tie'
    payout: int
    new_balance: int
    message: str

@app.post("/games/rps", response_model=RPSResponse)
@limiter.limit("20/minute")
async def play_rps(request: Request, rps_request: RPSRequest, current_user: User = Depends(get_current_user)):
    if rps_request.wager <= 0:
        raise HTTPException(status_code=400, detail="Wager must be positive")
        
    if rps_request.guess not in ['rock', 'paper', 'scissors']:
        raise HTTPException(status_code=400, detail="Guess must be rock, paper, or scissors")
        
    wallet = await db_repo.get_wallet(current_user.id)
    if not wallet or wallet.balance < rps_request.wager:
        raise HTTPException(status_code=400, detail="Insufficient funds")
        
    outcome = random.choice(['rock', 'paper', 'scissors'])
    
    if rps_request.guess == outcome:
        result = 'tie'
        profit = 0
        payout = rps_request.wager
        message = f"It's a tie! Both chose {outcome}."
    elif (rps_request.guess == 'rock' and outcome == 'scissors') or \
         (rps_request.guess == 'paper' and outcome == 'rock') or \
         (rps_request.guess == 'scissors' and outcome == 'paper'):
        result = 'win'
        profit = rps_request.wager
        payout = rps_request.wager * 2
        message = f"You won! {rps_request.guess} beats {outcome}."
    else:
        result = 'lose'
        profit = -rps_request.wager
        payout = 0
        message = f"You lost! {outcome} beats {rps_request.guess}."
        
    wallet.balance += profit
    
    if result == 'win':
        desc = f"Won RPS (+{profit})"
    elif result == 'lose':
        desc = f"Lost RPS ({profit})"
    else:
        desc = "Tied RPS (0)"
        
    transaction = Transaction(amount=profit, description=desc)
    wallet.transactions.append(transaction)
    wallet.transactions = wallet.transactions[-10:]
    
    try:
        await db_repo.update_wallet(wallet)
    except ValueError as e:
        raise HTTPException(status_code=409, detail=str(e))
        
    log.info(f"User {current_user.username} played RPS. Wager: {rps_request.wager}, Guess: {rps_request.guess}, Outcome: {outcome}, Result: {result}")
    
    return RPSResponse(
        outcome=outcome,
        result=result,
        payout=payout,
        new_balance=wallet.balance,
        message=message
    )

class ArcheryRequest(BaseModel):
    wager: int

class ArcheryResponse(BaseModel):
    outcome: str
    win: bool
    payout: int
    new_balance: int
    message: str

@app.post("/games/archery", response_model=ArcheryResponse)
@limiter.limit("20/minute")
async def play_archery(request: Request, archery_request: ArcheryRequest, current_user: User = Depends(get_current_user)):
    if archery_request.wager <= 0:
        raise HTTPException(status_code=400, detail="Wager must be positive")
        
    wallet = await db_repo.get_wallet(current_user.id)
    if not wallet or wallet.balance < archery_request.wager:
        raise HTTPException(status_code=400, detail="Insufficient funds")
        
    roll = random.random()
    if roll < 0.10:
        outcome = 'bullseye'
        multiplier = 10
        win = True
    elif roll < 0.35:
        outcome = 'inner'
        multiplier = 3
        win = True
    elif roll < 0.65:
        outcome = 'outer'
        multiplier = 1.5
        win = True
    else:
        outcome = 'miss'
        multiplier = 0
        win = False
        
    payout = int(archery_request.wager * multiplier)
    profit = payout - archery_request.wager
    
    wallet.balance += profit
    
    if profit > 0:
        desc = f"Won Archery {outcome} (+{profit})"
    elif profit < 0:
        desc = f"Lost Archery {outcome} ({profit})"
    else:
        desc = f"Tied Archery {outcome} (0)"
        
    transaction = Transaction(amount=profit, description=desc)
    wallet.transactions.append(transaction)
    wallet.transactions = wallet.transactions[-10:]
    
    try:
        await db_repo.update_wallet(wallet)
    except ValueError as e:
        raise HTTPException(status_code=409, detail=str(e))
        
    log.info(f"User {current_user.username} played Archery. Wager: {archery_request.wager}, Outcome: {outcome}, Profit: {profit}")
    
    return ArcheryResponse(
        outcome=outcome,
        win=win,
        payout=payout,
        new_balance=wallet.balance,
        message=f"Your arrow hit the {outcome}! You {'won' if win else 'lost'}."
    )

class CarRacingRequest(BaseModel):
    wager: int
    guess: str # 'red', 'blue', 'green', 'yellow'

class CarRacingResponse(BaseModel):
    outcome: str
    win: bool
    payout: int
    new_balance: int
    message: str

@app.post("/games/carracing", response_model=CarRacingResponse)
@limiter.limit("20/minute")
async def play_carracing(request: Request, racing_request: CarRacingRequest, current_user: User = Depends(get_current_user)):
    if racing_request.wager <= 0:
        raise HTTPException(status_code=400, detail="Wager must be positive")
        
    valid_colors = ['red', 'blue', 'green', 'yellow']
    if racing_request.guess not in valid_colors:
        raise HTTPException(status_code=400, detail="Guess must be red, blue, green, or yellow")
        
    wallet = await db_repo.get_wallet(current_user.id)
    if not wallet or wallet.balance < racing_request.wager:
        raise HTTPException(status_code=400, detail="Insufficient funds")
        
    outcome = random.choice(valid_colors)
    win = (outcome == racing_request.guess)
    
    payout = racing_request.wager * 4 if win else 0
    profit = payout - racing_request.wager
    
    wallet.balance += profit
    
    if win:
        desc = f"Won Car Racing (+{profit})"
    else:
        desc = f"Lost Car Racing (-{racing_request.wager})"
        
    transaction = Transaction(amount=profit, description=desc)
    wallet.transactions.append(transaction)
    wallet.transactions = wallet.transactions[-10:]
    
    try:
        await db_repo.update_wallet(wallet)
    except ValueError as e:
        raise HTTPException(status_code=409, detail=str(e))
        
    log.info(f"User {current_user.username} played Car Racing. Wager: {racing_request.wager}, Guess: {racing_request.guess}, Outcome: {outcome}, Win: {win}")
    
    return CarRacingResponse(
        outcome=outcome,
        win=win,
        payout=payout,
        new_balance=wallet.balance,
        message=f"The {outcome} car won! You {'won' if win else 'lost'}."
    )

# --- Static Files for Monolith Deployment ---
static_dir = os.path.join(os.path.dirname(__file__), "static")
if os.path.exists(static_dir):
    app.mount("/", StaticFiles(directory=static_dir, html=True), name="static")
else:
    log.warning("Static directory not found. Frontend will not be served.")
