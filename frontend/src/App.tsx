import { useState, useEffect } from 'react'
import './index.css'

function App() {
  const [token, setToken] = useState<string | null>(localStorage.getItem('token'))
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [authError, setAuthError] = useState('')
  const [isLoading, setIsLoading] = useState(false)
  const [isRegisterMode, setIsRegisterMode] = useState(false)
  
  const [wallet, setWallet] = useState<{balance: number} | null>(null)
  
  // Navigation State
  const [activeGame, setActiveGame] = useState<string | null>(null)

  const getDiceEmoji = (num: number) => {
    const emojis = ['⚀', '⚁', '⚂', '⚃', '⚄', '⚅'];
    return emojis[num - 1] || '🎲';
  }

  const getRpsEmoji = (choice: string) => {
    if (choice === 'rock') return '✊';
    if (choice === 'paper') return '✋';
    if (choice === 'scissors') return '✌️';
    return '✌️';
  }

  // Coin Flip state
  const [wager, setWager] = useState<number>(10)
  const [guess, setGuess] = useState<'heads'|'tails'>('heads')
  const [gameResult, setGameResult] = useState<any>(null)
  const [isFlipping, setIsFlipping] = useState(false)

  // Dice Roll state
  const [diceWager, setDiceWager] = useState<number>(10)
  const [diceGuess, setDiceGuess] = useState<string>('high')
  const [diceResult, setDiceResult] = useState<any>(null)
  const [isRolling, setIsRolling] = useState(false)

  // RPS state
  const [rpsWager, setRpsWager] = useState<number>(10)
  const [rpsGuess, setRpsGuess] = useState<string>('rock')
  const [rpsResult, setRpsResult] = useState<any>(null)
  const [isPlayingRps, setIsPlayingRps] = useState(false)

  // Archery state
  const [archeryWager, setArcheryWager] = useState<number>(10)
  const [archeryResult, setArcheryResult] = useState<any>(null)
  const [isShooting, setIsShooting] = useState(false)

  // Car Racing state
  const [racingWager, setRacingWager] = useState<number>(10)
  const [racingGuess, setRacingGuess] = useState<string>('red')
  const [racingResult, setRacingResult] = useState<any>(null)
  const [isRacing, setIsRacing] = useState(false)

  const fetchWallet = async (currentToken: string) => {
    try {
      const res = await fetch('/wallet', {
        headers: { 'Authorization': `Bearer ${currentToken}` }
      });
      if (res.ok) {
        const data = await res.json();
        setWallet(data);
      } else if (res.status === 401) {
        logout();
      }
    } catch (err) {
      console.error("Failed to fetch wallet", err);
    }
  }

  const handleAuth = async (e: React.FormEvent) => {
    e.preventDefault();
    setAuthError('');
    setIsLoading(true);

    try {
      if (isRegisterMode) {
        const regRes = await fetch('/register', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify({ username, password })
        });
        
        if (!regRes.ok) {
          const errData = await regRes.json();
          setAuthError(errData.detail || "Registration failed");
          setIsLoading(false);
          return;
        }
      }

      const formData = new URLSearchParams();
      formData.append('username', username);
      formData.append('password', password);

      const res = await fetch('/token', {
        method: 'POST',
        headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
        body: formData
      });

      if (res.ok) {
        const data = await res.json();
        setToken(data.access_token);
        localStorage.setItem('token', data.access_token);
        fetchWallet(data.access_token);
      } else {
        const errData = await res.json();
        setAuthError(errData.detail || "Login failed");
      }
    } catch (err) {
      setAuthError("Network error. Make sure the backend is running.");
    }
    setIsLoading(false);
  }

  const logout = () => {
    setToken(null);
    setWallet(null);
    setActiveGame(null);
    localStorage.removeItem('token');
  }

  const playCoinFlip = async () => {
    if (!token) return;
    setIsFlipping(true);
    setGameResult(null);
    
    try {
      const res = await fetch('/games/coinflip', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ wager, guess })
      });

      const data = await res.json();

      if (res.ok) {
        setGameResult(data);
        setWallet(prev => prev ? { ...prev, balance: data.new_balance } : null);
      } else {
        setGameResult({ win: false, message: data.detail || "Error placing bet" });
      }
    } catch (err) {
      setGameResult({ win: false, message: "Network error during flip" });
    }
    setIsFlipping(false);
  }

  const playDiceRoll = async () => {
    if (!token) return;
    setIsRolling(true);
    setDiceResult(null);

    try {
      const res = await fetch('/games/diceroll', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ wager: diceWager, guess: diceGuess })
      });

      const data = await res.json();

      if (res.ok) {
        setDiceResult(data);
        setWallet(prev => prev ? { ...prev, balance: data.new_balance } : null);
      } else {
        setDiceResult({ win: false, message: data.detail || "Error placing bet" });
      }
    } catch (err) {
      setDiceResult({ win: false, message: "Network error during roll" });
    }
    setIsRolling(false);
  }

  const playRps = async () => {
    if (!token) return;
    setIsPlayingRps(true);
    setRpsResult(null);

    try {
      const res = await fetch('/games/rps', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ wager: rpsWager, guess: rpsGuess })
      });

      const data = await res.json();

      if (res.ok) {
        setRpsResult(data);
        setWallet(prev => prev ? { ...prev, balance: data.new_balance } : null);
      } else {
        setRpsResult({ result: 'lose', message: data.detail || "Error placing bet" });
      }
    } catch (err) {
      setRpsResult({ result: 'lose', message: "Network error during rps" });
    }
    setIsPlayingRps(false);
  }

  const playArchery = async () => {
    if (!token) return;
    setIsShooting(true);
    setArcheryResult(null);

    try {
      const res = await fetch('/games/archery', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ wager: archeryWager })
      });

      const data = await res.json();

      if (res.ok) {
        setArcheryResult(data);
        setWallet(prev => prev ? { ...prev, balance: data.new_balance } : null);
      } else {
        setArcheryResult({ win: false, message: data.detail || "Error placing bet" });
      }
    } catch (err) {
      setArcheryResult({ win: false, message: "Network error during archery" });
    }
    setIsShooting(false);
  }

  const playRacing = async () => {
    if (!token) return;
    setIsRacing(true);
    setRacingResult(null);

    try {
      const res = await fetch('/games/carracing', {
        method: 'POST',
        headers: {
          'Content-Type': 'application/json',
          'Authorization': `Bearer ${token}`
        },
        body: JSON.stringify({ wager: racingWager, guess: racingGuess })
      });

      const data = await res.json();

      if (res.ok) {
        setRacingResult(data);
        setWallet(prev => prev ? { ...prev, balance: data.new_balance } : null);
      } else {
        setRacingResult({ win: false, message: data.detail || "Error placing bet" });
      }
    } catch (err) {
      setRacingResult({ win: false, message: "Network error during racing" });
    }
    setIsRacing(false);
  }

  useEffect(() => {
    if (token) {
      fetchWallet(token);
    }
  }, [token]);

  if (!token) {
    return (
      <div style={{ display: 'flex', flexDirection: 'column', justifyContent: 'center', alignItems: 'center', minHeight: '100vh', position: 'relative' }}>
        
        {/* Floating background elements for gamification */}
        <div style={{ position: 'absolute', top: '10%', left: '10%', fontSize: '4rem', opacity: 0.1, transform: 'rotate(-15deg)' }}>🎲</div>
        <div style={{ position: 'absolute', bottom: '20%', right: '15%', fontSize: '5rem', opacity: 0.1, transform: 'rotate(25deg)' }}>🎰</div>
        <div style={{ position: 'absolute', top: '30%', right: '10%', fontSize: '3rem', opacity: 0.1, transform: 'rotate(45deg)' }}>🪙</div>
        
        <div style={{ textAlign: 'center', marginBottom: '2rem', zIndex: 2 }}>
          <h1 className="hero-title">OfficeBet</h1>
          <p style={{ color: 'var(--text-secondary)', fontSize: '1.2rem', letterSpacing: '2px', textTransform: 'uppercase' }}>The Ultimate Breakroom Casino</p>
        </div>

        <div className="sexy-login-container animate-fade-in" style={{ animationDelay: '0.2s' }}>
          <div className="glass-panel">
            <h2 style={{ textAlign: 'center', marginBottom: '32px', fontSize: '2rem' }}>
              {isRegisterMode ? 'Join the Action' : 'Welcome Back'}
            </h2>
            <form onSubmit={handleAuth} style={{ display: 'flex', flexDirection: 'column', gap: '20px' }}>
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: '16px', top: '16px', opacity: 0.5 }}>👤</span>
                <input 
                  className="input-field" 
                  placeholder="Username" 
                  style={{ paddingLeft: '44px' }}
                  value={username} 
                  onChange={e => setUsername(e.target.value)} 
                  required 
                />
              </div>
              
              <div style={{ position: 'relative' }}>
                <span style={{ position: 'absolute', left: '16px', top: '16px', opacity: 0.5 }}>🔒</span>
                <input 
                  className="input-field" 
                  type="password" 
                  placeholder="Password" 
                  style={{ paddingLeft: '44px' }}
                  value={password} 
                  onChange={e => setPassword(e.target.value)} 
                  required 
                />
              </div>

              {authError && <p style={{ color: 'var(--danger)', fontSize: '0.9rem', margin: 0, textAlign: 'center' }}>{authError}</p>}
              
              <button 
                className="btn-primary" 
                type="submit" 
                disabled={isLoading}
                style={{ padding: '16px', fontSize: '1.1rem', marginTop: '8px', textTransform: 'uppercase', letterSpacing: '1px' }}
              >
                {isLoading ? 'Connecting...' : (isRegisterMode ? 'Register & Play' : 'Enter Casino')}
              </button>
              
              <div style={{ textAlign: 'center', marginTop: '16px' }}>
                <button 
                  type="button" 
                  onClick={() => { setIsRegisterMode(!isRegisterMode); setAuthError(''); }}
                  style={{ background: 'none', border: 'none', color: 'var(--text-secondary)', cursor: 'pointer', fontSize: '0.9rem', transition: 'color 0.2s' }}
                  onMouseEnter={(e) => e.currentTarget.style.color = 'var(--text-primary)'}
                  onMouseLeave={(e) => e.currentTarget.style.color = 'var(--text-secondary)'}
                >
                  {isRegisterMode ? 'Already have an account? Login' : "Don't have an account? Join now"}
                </button>
              </div>
            </form>
          </div>
        </div>
      </div>
    )
  }

  // Common Header
  const renderHeader = () => (
    <header className="glass-panel hover-lift animate-fade-in" style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', marginBottom: '40px' }}>
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <h1 style={{ fontSize: '2rem', margin: 0, cursor: 'pointer' }} className="hero-title" onClick={() => setActiveGame(null)}>OfficeBet</h1>
        {activeGame && (
          <button className="btn-secondary" onClick={() => setActiveGame(null)} style={{ padding: '8px 16px', fontSize: '0.9rem' }}>
            ← Back to Lobby
          </button>
        )}
      </div>
      <div style={{ display: 'flex', alignItems: 'center', gap: '16px' }}>
        <div style={{ display: 'flex', alignItems: 'center', gap: '8px', background: 'rgba(16, 185, 129, 0.1)', padding: '8px 16px', borderRadius: '24px', border: '1px solid var(--success)' }}>
          <span style={{ fontSize: '1.2rem' }}>🪙</span>
          <span style={{ fontWeight: 800, color: 'var(--success)' }}>{wallet ? wallet.balance : '...'}</span>
        </div>
        <button className="btn-secondary" onClick={logout}>Logout</button>
      </div>
    </header>
  );

  if (!activeGame) {
    return (
      <div style={{ padding: '40px', maxWidth: '1200px', margin: '0 auto' }}>
        {renderHeader()}
        <h2 style={{ textAlign: 'center', marginBottom: '32px', fontSize: '2.5rem' }}>Select a Game</h2>
        
        {/* Dashboard Grid */}
        <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fit, minmax(280px, 1fr))', gap: '24px' }}>
          
          <div className="game-card animate-fade-in" style={{ animationDelay: '0.1s' }} onClick={() => setActiveGame('coinflip')}>
            <div className="card-icon">🪙</div>
            <h3>Coin Flip</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Double your money on a 50/50 chance!</p>
          </div>

          <div className="game-card animate-fade-in" style={{ animationDelay: '0.2s' }} onClick={() => setActiveGame('diceroll')}>
            <div className="card-icon">🎲</div>
            <h3>Dice Roll</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Roll 1-6 for 6x, or High/Low for 2x!</p>
          </div>

          <div className="game-card animate-fade-in" style={{ animationDelay: '0.3s' }} onClick={() => setActiveGame('rps')}>
            <div className="card-icon">✌️</div>
            <h3>Rock Paper Scissors</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Beat the house for 2x payout!</p>
          </div>

          <div className="game-card animate-fade-in" style={{ animationDelay: '0.4s' }} onClick={() => setActiveGame('archery')}>
            <div className="card-icon">🎯</div>
            <h3>Archery</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Hit the bullseye for a massive 10x payout!</p>
          </div>

          <div className="game-card animate-fade-in" style={{ animationDelay: '0.5s' }} onClick={() => setActiveGame('carracing')}>
            <div className="card-icon">🏎️</div>
            <h3>Car Racing</h3>
            <p style={{ color: 'var(--text-secondary)', fontSize: '0.9rem' }}>Pick the winning car for 4x payout!</p>
          </div>

        </div>
      </div>
    );
  }

  // Full Screen Game View
  return (
    <div style={{ padding: '40px', maxWidth: '1200px', margin: '0 auto' }}>
      {renderHeader()}
      
      <div style={{ display: 'flex', justifyContent: 'center' }}>
        
        {activeGame === 'coinflip' && (
          <div className="glass-panel animate-fade-in" style={{ width: '100%', maxWidth: '600px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <h2 style={{ textAlign: 'center' }}>Coin Flip</h2>
            <p style={{ color: 'var(--text-secondary)', textAlign: 'center' }}>Double your money on a 50/50 chance!</p>
            
            <div style={{ height: '120px', width: '120px', margin: '0 auto', background: 'linear-gradient(45deg, #fbbf24, #f59e0b)', borderRadius: '50%', display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '3rem', boxShadow: '0 8px 24px rgba(245, 158, 11, 0.3)', border: '4px solid #fcd34d' }} className={isFlipping ? 'coin-spin' : ''}>
              {isFlipping ? '🪙' : (gameResult ? (gameResult.outcome === 'heads' ? '🦅' : '🪙') : '$')}
            </div>

            <div style={{ display: 'flex', gap: '16px' }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Wager</label>
                <input type="number" className="input-field" value={wager} onChange={e => setWager(Number(e.target.value))} min={1} max={wallet?.balance || 999999} />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Guess</label>
                <select className="input-field" value={guess} onChange={e => setGuess(e.target.value as 'heads'|'tails')} style={{ backgroundColor: 'rgba(0,0,0,0.5)', appearance: 'none' }}>
                  <option value="heads">Heads</option>
                  <option value="tails">Tails</option>
                </select>
              </div>
            </div>

            <button className="btn-primary" onClick={playCoinFlip} disabled={isFlipping || wager > (wallet?.balance || 0)}>
              {isFlipping ? 'Flipping...' : 'Place Bet'}
            </button>

            {gameResult && (
              <div style={{ padding: '16px', borderRadius: '8px', background: gameResult.win ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)', border: `1px solid ${gameResult.win ? 'var(--success)' : 'var(--danger)'}`, textAlign: 'center', fontWeight: 600, color: gameResult.win ? 'var(--success)' : 'var(--danger)' }}>
                {gameResult.message}
              </div>
            )}
          </div>
        )}

        {activeGame === 'diceroll' && (
          <div className="glass-panel animate-fade-in" style={{ width: '100%', maxWidth: '600px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <h2 style={{ textAlign: 'center' }}>Dice Roll</h2>
            <p style={{ color: 'var(--text-secondary)', textAlign: 'center' }}>Roll 1-6 for 6x, or High/Low for 2x!</p>
            
            <div style={{ height: '120px', width: '120px', margin: '0 auto', background: 'linear-gradient(135deg, #ef4444, #b91c1c)', borderRadius: '20%', display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '4rem', boxShadow: '0 8px 24px rgba(239, 68, 68, 0.3)', border: '4px solid #fca5a5' }} className={isRolling ? 'dice-roll' : ''}>
              {isRolling ? '🎲' : (diceResult ? getDiceEmoji(diceResult.outcome) : '🎲')}
            </div>

            <div style={{ display: 'flex', gap: '16px' }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Wager</label>
                <input type="number" className="input-field" value={diceWager} onChange={e => setDiceWager(Number(e.target.value))} min={1} max={wallet?.balance || 999999} />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Guess</label>
                <select className="input-field" value={diceGuess} onChange={e => setDiceGuess(e.target.value)} style={{ backgroundColor: 'rgba(0,0,0,0.5)', appearance: 'none' }}>
                  <option value="high">High (4-6)</option>
                  <option value="low">Low (1-3)</option>
                  <option value="1">1</option>
                  <option value="2">2</option>
                  <option value="3">3</option>
                  <option value="4">4</option>
                  <option value="5">5</option>
                  <option value="6">6</option>
                </select>
              </div>
            </div>

            <button className="btn-primary" style={{ background: 'linear-gradient(135deg, #ef4444, #b91c1c)' }} onClick={playDiceRoll} disabled={isRolling || diceWager > (wallet?.balance || 0)}>
              {isRolling ? 'Rolling...' : 'Place Bet'}
            </button>

            {diceResult && (
              <div style={{ padding: '16px', borderRadius: '8px', background: diceResult.win ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)', border: `1px solid ${diceResult.win ? 'var(--success)' : 'var(--danger)'}`, textAlign: 'center', fontWeight: 600, color: diceResult.win ? 'var(--success)' : 'var(--danger)' }}>
                {diceResult.message}
              </div>
            )}
          </div>
        )}

        {activeGame === 'rps' && (
          <div className="glass-panel animate-fade-in" style={{ width: '100%', maxWidth: '600px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <h2 style={{ textAlign: 'center' }}>Rock Paper Scissors</h2>
            <p style={{ color: 'var(--text-secondary)', textAlign: 'center' }}>Beat the house for 2x payout!</p>
            
            <div style={{ height: '120px', width: '120px', margin: '0 auto', background: 'linear-gradient(135deg, #3b82f6, #1d4ed8)', borderRadius: '50%', display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '4rem', boxShadow: '0 8px 24px rgba(59, 130, 246, 0.3)', border: '4px solid #93c5fd' }} className={isPlayingRps ? 'rps-shake' : ''}>
              {isPlayingRps ? '✊' : (rpsResult ? getRpsEmoji(rpsResult.outcome) : '✌️')}
            </div>

            <div style={{ display: 'flex', gap: '16px' }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Wager</label>
                <input type="number" className="input-field" value={rpsWager} onChange={e => setRpsWager(Number(e.target.value))} min={1} max={wallet?.balance || 999999} />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Guess</label>
                <select className="input-field" value={rpsGuess} onChange={e => setRpsGuess(e.target.value)} style={{ backgroundColor: 'rgba(0,0,0,0.5)', appearance: 'none' }}>
                  <option value="rock">Rock</option>
                  <option value="paper">Paper</option>
                  <option value="scissors">Scissors</option>
                </select>
              </div>
            </div>

            <button className="btn-primary" style={{ background: 'linear-gradient(135deg, #3b82f6, #1d4ed8)' }} onClick={playRps} disabled={isPlayingRps || rpsWager > (wallet?.balance || 0)}>
              {isPlayingRps ? 'Playing...' : 'Place Bet'}
            </button>

            {rpsResult && (
              <div style={{ padding: '16px', borderRadius: '8px', background: rpsResult.result === 'win' ? 'rgba(16, 185, 129, 0.1)' : rpsResult.result === 'tie' ? 'rgba(255, 255, 255, 0.1)' : 'rgba(239, 68, 68, 0.1)', border: `1px solid ${rpsResult.result === 'win' ? 'var(--success)' : rpsResult.result === 'tie' ? 'var(--text-secondary)' : 'var(--danger)'}`, textAlign: 'center', fontWeight: 600, color: rpsResult.result === 'win' ? 'var(--success)' : rpsResult.result === 'tie' ? 'var(--text-secondary)' : 'var(--danger)' }}>
                {rpsResult.message}
              </div>
            )}
          </div>
        )}

        {activeGame === 'archery' && (
          <div className="glass-panel animate-fade-in" style={{ width: '100%', maxWidth: '600px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <h2 style={{ textAlign: 'center' }}>Archery</h2>
            <p style={{ color: 'var(--text-secondary)', textAlign: 'center' }}>Hit the bullseye for a massive 10x payout!</p>
            
            <div style={{ height: '120px', width: '120px', margin: '0 auto', background: 'linear-gradient(135deg, #10b981, #047857)', borderRadius: '50%', display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '4rem', boxShadow: '0 8px 24px rgba(16, 185, 129, 0.3)', border: '4px solid #6ee7b7', overflow: 'hidden' }}>
              <div className={isShooting ? 'archery-shoot' : ''}>
                {isShooting ? '🏹' : (archeryResult ? (archeryResult.outcome === 'miss' ? '💨' : '🎯') : '🎯')}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '16px' }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Wager (No Guess Needed!)</label>
                <input type="number" className="input-field" value={archeryWager} onChange={e => setArcheryWager(Number(e.target.value))} min={1} max={wallet?.balance || 999999} />
              </div>
            </div>

            <button className="btn-primary" style={{ background: 'linear-gradient(135deg, #10b981, #047857)' }} onClick={playArchery} disabled={isShooting || archeryWager > (wallet?.balance || 0)}>
              {isShooting ? 'Shooting...' : 'Shoot Arrow'}
            </button>

            {archeryResult && (
              <div style={{ padding: '16px', borderRadius: '8px', background: archeryResult.win ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)', border: `1px solid ${archeryResult.win ? 'var(--success)' : 'var(--danger)'}`, textAlign: 'center', fontWeight: 600, color: archeryResult.win ? 'var(--success)' : 'var(--danger)' }}>
                {archeryResult.message}
              </div>
            )}
          </div>
        )}

        {activeGame === 'carracing' && (
          <div className="glass-panel animate-fade-in" style={{ width: '100%', maxWidth: '600px', display: 'flex', flexDirection: 'column', gap: '20px' }}>
            <h2 style={{ textAlign: 'center' }}>Car Racing</h2>
            <p style={{ color: 'var(--text-secondary)', textAlign: 'center' }}>Pick the winning car for 4x payout!</p>
            
            <div style={{ height: '120px', width: '120px', margin: '0 auto', background: 'linear-gradient(135deg, #f59e0b, #d97706)', borderRadius: '16px', display: 'flex', justifyContent: 'center', alignItems: 'center', fontSize: '4rem', boxShadow: '0 8px 24px rgba(245, 158, 11, 0.3)', border: '4px solid #fcd34d', overflow: 'hidden' }}>
              <div className={isRacing ? 'car-race' : ''}>
                {isRacing ? '🏎️' : (racingResult ? '🏁' : '🏎️')}
              </div>
            </div>

            <div style={{ display: 'flex', gap: '16px' }}>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Wager</label>
                <input type="number" className="input-field" value={racingWager} onChange={e => setRacingWager(Number(e.target.value))} min={1} max={wallet?.balance || 999999} />
              </div>
              <div style={{ flex: 1 }}>
                <label style={{ display: 'block', marginBottom: '8px', fontSize: '0.9rem', color: 'var(--text-secondary)' }}>Pick a Car</label>
                <select className="input-field" value={racingGuess} onChange={e => setRacingGuess(e.target.value)} style={{ backgroundColor: 'rgba(0,0,0,0.5)', appearance: 'none' }}>
                  <option value="red">Red Car</option>
                  <option value="blue">Blue Car</option>
                  <option value="green">Green Car</option>
                  <option value="yellow">Yellow Car</option>
                </select>
              </div>
            </div>

            <button className="btn-primary" style={{ background: 'linear-gradient(135deg, #f59e0b, #d97706)' }} onClick={playRacing} disabled={isRacing || racingWager > (wallet?.balance || 0)}>
              {isRacing ? 'Racing...' : 'Place Bet'}
            </button>

            {racingResult && (
              <div style={{ padding: '16px', borderRadius: '8px', background: racingResult.win ? 'rgba(16, 185, 129, 0.1)' : 'rgba(239, 68, 68, 0.1)', border: `1px solid ${racingResult.win ? 'var(--success)' : 'var(--danger)'}`, textAlign: 'center', fontWeight: 600, color: racingResult.win ? 'var(--success)' : 'var(--danger)' }}>
                {racingResult.message}
              </div>
            )}
          </div>
        )}

      </div>
    </div>
  )
}

export default App
