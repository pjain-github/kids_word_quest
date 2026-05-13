import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Lightbulb, Search, Trophy, ChevronRight, X, Volume2, VolumeX, Menu, RotateCcw, RefreshCw, Layers, Coins, Eye, PlaySquare, Clock } from 'lucide-react';
import { App as CapacitorApp } from '@capacitor/app';

import confetti from 'canvas-confetti';
import dictionaryData from '../dictionary.json';
import { generateLevel, GameLevel, WordInfo } from './utils/gameLogic';
import { audioManager } from './utils/audio';


const dictionary = dictionaryData as Record<string, string>;

const App: React.FC = () => {
  const [levelNumber, setLevelNumber] = useState(1);
  const [gameLevel, setGameLevel] = useState<GameLevel | null>(null);
  const [selectedCells, setSelectedCells] = useState<{ r: number; c: number }[]>([]);
  const [isSelecting, setIsSelecting] = useState(false);
  const [hintWord, setHintWord] = useState<WordInfo | null>(null);
  const [showHintModal, setShowHintModal] = useState(false);
  const [levelComplete, setLevelComplete] = useState(false);
  const [showExitConfirmation, setShowExitConfirmation] = useState(false);
  const [isSoundEnabled, setIsSoundEnabled] = useState(true);
  const [showDrawer, setShowDrawer] = useState(false);
  const [showResetLevelConfirm, setShowResetLevelConfirm] = useState(false);
  const [showResetAppConfirm, setShowResetAppConfirm] = useState(false);
  const [showLevelSelect, setShowLevelSelect] = useState(false);
  
  const [coins, setCoins] = useState(100);
  const [levelStartTime, setLevelStartTime] = useState(Date.now());
  const [showAdPlaceholder, setShowAdPlaceholder] = useState(false);
  const [multiplier, setMultiplier] = useState(1);
  const [showEarnCoins, setShowEarnCoins] = useState(false);
  const [firstTimeHidden, setFirstTimeHidden] = useState(false);
  const [wordAdjective, setWordAdjective] = useState<{word: string, adj: string, isDifficult: boolean} | null>(null);
  
  const [timeElapsed, setTimeElapsed] = useState(0);
  const [levelRewards, setLevelRewards] = useState({ base: 0, timeBonus: 0, total: 0 });

  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (levelComplete) return;
    const interval = setInterval(() => {
      setTimeElapsed(Math.floor((Date.now() - levelStartTime) / 1000));
    }, 1000);
    return () => clearInterval(interval);
  }, [levelStartTime, levelComplete]);

  const formatTime = (seconds: number) => {
    const m = Math.floor(seconds / 60).toString().padStart(2, '0');
    const s = (seconds % 60).toString().padStart(2, '0');
    return `${m}:${s}`;
  };

  useEffect(() => {
    startLevel(levelNumber);
  }, [levelNumber]);

  const startLevel = (num: number) => {
    const newLevel = generateLevel(num, dictionary);
    setGameLevel(newLevel);
    setLevelComplete(false);
    setSelectedCells([]);
    setLevelStartTime(Date.now());
    setTimeElapsed(0);

    // Check if it's the first time hidden letters appear
    const hasHidden = newLevel.words.some(w => w.displayWord.includes('*'));
    if (hasHidden && !firstTimeHidden && num > 1) {
       setFirstTimeHidden(true);
    }
  };

  const handleCellTouchStart = (r: number, c: number) => {
    if (levelComplete) return;
    setIsSelecting(true);
    setSelectedCells([{ r, c }]);
  };

  const handleCellEnter = (r: number, c: number) => {
    if (!isSelecting || levelComplete) return;
    
    // Only allow selection in a straight line (horizontal, vertical, diagonal)
    const start = selectedCells[0];
    const dr = r - start.r;
    const dc = c - start.c;
    
    const dist = Math.max(Math.abs(dr), Math.abs(dc));
    if (dist === 0) return;

    // Check if it's a valid direction
    const isValidDir = dr === 0 || dc === 0 || Math.abs(dr) === Math.abs(dc);
    if (!isValidDir) return;

    const unitR = dr === 0 ? 0 : dr / Math.abs(dr);
    const unitC = dc === 0 ? 0 : dc / Math.abs(dc);

    const newSelection = [];
    for (let i = 0; i <= dist; i++) {
      newSelection.push({
        r: start.r + i * unitR,
        c: start.c + i * unitC
      });
    }
    setSelectedCells(newSelection);
  };

  const handleTouchEnd = () => {
    if (!isSelecting) return;
    setIsSelecting(false);
    checkSelection();
  };

  const checkSelection = () => {
    if (!gameLevel) return;

    const selectedWord = selectedCells
      .map(cell => gameLevel.grid[cell.r][cell.c])
      .join('');

    const wordIdx = gameLevel.words.findIndex(
      w => !w.found && (w.word === selectedWord || w.word === selectedWord.split('').reverse().join(''))
    );

    if (wordIdx !== -1) {
      const w = gameLevel.words[wordIdx];
      const wasHiddenInitially = w.word !== w.displayWord;
      
      const updatedWords = [...gameLevel.words];
      updatedWords[wordIdx].found = true;
      updatedWords[wordIdx].displayWord = updatedWords[wordIdx].word; 
      
      setGameLevel({ ...gameLevel, words: updatedWords });
      audioManager.playWordFound();

      // Coin calculation and animation for word
      let earned = 10;
      let adj = "Good!";
      let isDifficult = false;
      
      if (wasHiddenInitially && !w.wordRevealed && !w.hintRevealed) {
          earned += 20; // Bonus for difficult words solved without revealing
          adj = ["Awesome!", "Brilliant!", "Fantastic!"][Math.floor(Math.random()*3)];
          isDifficult = true;
      } else {
          adj = ["Nice!", "Great!", "Good!"][Math.floor(Math.random()*3)];
      }
      
      setCoins(prev => prev + earned);
      setWordAdjective({ word: w.word, adj, isDifficult });
      
      setTimeout(() => setWordAdjective(null), 2000);

      if (isDifficult) {
          confetti({ particleCount: 50, spread: 60, origin: { y: 0.8 } }); // Cracker animation
      }
      
      // Check if all found
      if (updatedWords.every(w => w.found)) {
        setTimeout(handleLevelComplete, 500);
      }
    }
    
    setSelectedCells([]);
  };

  const handleLevelComplete = () => {
    setLevelComplete(true);
    audioManager.playLevelComplete();
    confetti({
      particleCount: 100,
      spread: 70,
      origin: { y: 0.6 }
    });
    
    // Timer logic and coins
    const timeTaken = Math.floor((Date.now() - levelStartTime) / 1000);
    let timeBonus = 0;
    if (timeTaken <= 15) timeBonus = 100;
    else if (timeTaken <= 30) timeBonus = 50;
    else if (timeTaken <= 60) timeBonus = 20;
    else if (timeTaken <= 120) timeBonus = 10;
    
    const base = 50;
    const total = base + timeBonus;
    
    setLevelRewards({ base, timeBonus, total });
    setCoins(prev => prev + total);

    // Random multiplier 2x-5x
    setMultiplier(Math.floor(Math.random() * 4) + 2);
  };

  const openHint = (word: WordInfo) => {
    if (word.found) return;
    setHintWord(word);
    setShowHintModal(true);
  };

  const handleGetHint = () => {
    if (!hintWord || hintWord.hintRevealed) return;
    if (coins >= 10) {
      setCoins(prev => prev - 10);
      const wordIdx = gameLevel!.words.findIndex(w => w.word === hintWord.word);
      const updatedWords = [...gameLevel!.words];
      updatedWords[wordIdx].hintRevealed = true;
      setGameLevel({ ...gameLevel!, words: updatedWords });
      setHintWord(updatedWords[wordIdx]);
      audioManager.playHintRevealed();
    } else {
      setShowEarnCoins(true);
    }
  };

  const handleRevealWord = () => {
    if (!hintWord || hintWord.wordRevealed) return;
    if (coins >= 20) {
      setCoins(prev => prev - 20);
      const wordIdx = gameLevel!.words.findIndex(w => w.word === hintWord.word);
      const updatedWords = [...gameLevel!.words];
      updatedWords[wordIdx].wordRevealed = true;
      updatedWords[wordIdx].displayWord = updatedWords[wordIdx].word;
      setGameLevel({ ...gameLevel!, words: updatedWords });
      setHintWord(updatedWords[wordIdx]);
      audioManager.playHintRevealed();
    } else {
      setShowEarnCoins(true);
    }
  };

  const autoSolve = () => {
    if (!hintWord) return;
    if (coins >= 30) {
      setCoins(prev => prev - 30);
      const wordIdx = gameLevel!.words.findIndex(w => w.word === hintWord.word);
      const updatedWords = [...gameLevel!.words];
      updatedWords[wordIdx].found = true;
      updatedWords[wordIdx].wordRevealed = true;
      updatedWords[wordIdx].hintRevealed = true;
      updatedWords[wordIdx].displayWord = updatedWords[wordIdx].word;
      setGameLevel({ ...gameLevel!, words: updatedWords });
      setShowHintModal(false);
      audioManager.playWordFound();
      
      if (updatedWords.every(w => w.found)) {
        setTimeout(handleLevelComplete, 500);
      }
    } else {
      setShowEarnCoins(true);
    }
  };

  const isCellSelected = (r: number, c: number) => {
    return selectedCells.some(cell => cell.r === r && cell.c === c);
  };

  const isCellFound = (r: number, c: number) => {
    if (!gameLevel) return null;
    for (let w of gameLevel.words) {
      if (!w.found || !w.startPos || !w.endPos) continue;
      
      const dr = w.endPos.r - w.startPos.r;
      const dc = w.endPos.c - w.startPos.c;
      const dist = Math.max(Math.abs(dr), Math.abs(dc));
      const unitR = dr === 0 ? 0 : dr / Math.abs(dr);
      const unitC = dc === 0 ? 0 : dc / Math.abs(dc);

      for (let i = 0; i <= dist; i++) {
        if (w.startPos.r + i * unitR === r && w.startPos.c + i * unitC === c) {
          return w.color;
        }
      }
    }
    return null;
  };

  let tutorialCells: {r: number, c: number, delay: number}[] = [];
  let swipeText = "Swipe across the letters to find the words above!";
  
  if (levelNumber <= 3 && !levelComplete && gameLevel) {
    const tutorialWord = gameLevel.words.find(w => !w.found);
    if (tutorialWord && tutorialWord.startPos && tutorialWord.endPos) {
      const dr = tutorialWord.endPos.r - tutorialWord.startPos.r;
      const dc = tutorialWord.endPos.c - tutorialWord.startPos.c;
      const dist = Math.max(Math.abs(dr), Math.abs(dc));
      const unitR = dr === 0 ? 0 : dr / Math.abs(dr);
      const unitC = dc === 0 ? 0 : dc / Math.abs(dc);

      for (let i = 0; i <= dist; i++) {
        tutorialCells.push({
            r: tutorialWord.startPos.r + i * unitR, 
            c: tutorialWord.startPos.c + i * unitC,
            delay: i * 0.3
        });
      }

      if (unitR === 0 && unitC === 1) swipeText = "Swipe Right ➡️ to find " + tutorialWord.displayWord;
      else if (unitR === 0 && unitC === -1) swipeText = "Swipe Left ⬅️ to find " + tutorialWord.displayWord;
      else if (unitR === 1 && unitC === 0) swipeText = "Swipe Down ⬇️ to find " + tutorialWord.displayWord;
      else if (unitR === -1 && unitC === 0) swipeText = "Swipe Up ⬆️ to find " + tutorialWord.displayWord;
      else swipeText = "Swipe Diagonally 🪄 to find " + tutorialWord.displayWord;
    }
  }

  const getTutorialCellDelay = (r: number, c: number) => {
    const cell = tutorialCells.find(tc => tc.r === r && tc.c === c);
    return cell ? cell.delay : null;
  };

  if (!gameLevel) return <div className="loading">Loading...</div>;

  return (
    <div className="app-container" onMouseUp={handleTouchEnd} onTouchEnd={handleTouchEnd}>
      <header className="game-header">
        <button className="score-badge menu-btn" onClick={() => setShowDrawer(true)}>
          <Menu size={18} />
        </button>
        <div className="level-badge">
          <Trophy size={18} />
          <span>Level {levelNumber}</span>
        </div>
        <div className="score-badge" style={{color: 'var(--text-main)', border: '1px solid var(--cell-border)'}}>
          <Clock size={16} /> {formatTime(timeElapsed)}
        </div>
        <div className="header-actions">
          <button 
            className="score-badge sound-toggle-btn" 
            onClick={() => setShowEarnCoins(true)} 
            style={{cursor: 'pointer', background: 'var(--primary)', color: 'white', border: 'none', display: 'flex', alignItems: 'center', gap: '4px'}}
          >
            <Coins size={18} /> {coins}
          </button>
          <button 
            className="score-badge sound-toggle-btn" 
            onClick={() => {
              const newState = !isSoundEnabled;
              setIsSoundEnabled(newState);
              audioManager.enabled = newState;
            }}
          >
            {isSoundEnabled ? <Volume2 size={18} /> : <VolumeX size={18} />}
          </button>
          <button className="score-badge close-game-btn" onClick={() => setShowExitConfirmation(true)}>
            <X size={18} />
          </button>
        </div>
      </header>

      {levelNumber <= 3 && !levelComplete && (
        <div style={{textAlign: 'center', padding: '0.5rem', color: 'var(--primary)', fontSize: '0.9rem', fontWeight: 600}}>
          💡 {swipeText}
        </div>
      )}
      {firstTimeHidden && !levelComplete && (
        <div style={{textAlign: 'center', padding: '0.5rem', color: '#fb923c', fontSize: '0.9rem', fontWeight: 600}}>
          🌟 Some letters are hidden by stars! Use hints if you get stuck.
        </div>
      )}

      <div className="word-list-container glass-card">
        {gameLevel.words.map((w, i) => (
          <motion.button
            key={i}
            className={`word-item ${w.found ? 'found' : ''}`}
            whileHover={{ scale: 1.05 }}
            whileTap={{ scale: 0.95 }}
            onClick={() => openHint(w)}
          >
            {w.displayWord}
          </motion.button>
        ))}
      </div>

      <div className="grid-container" ref={gridRef}>
        <div 
          className="grid" 
          style={{ 
            gridTemplateRows: `repeat(${gameLevel.rows}, 1fr)`,
            gridTemplateColumns: `repeat(${gameLevel.cols}, 1fr)` 
          }}
        >
          {gameLevel.grid.map((row, r) => (
            row.map((char, c) => {
              const foundColor = isCellFound(r, c);
              const tutorialDelay = getTutorialCellDelay(r, c);
              return (
              <div
                key={`${r}-${c}`}
                className={`cell ${isCellSelected(r, c) ? 'selected' : ''} ${foundColor ? 'found' : ''} ${tutorialDelay !== null ? 'tutorial-cell' : ''}`}
                style={{
                  ...(foundColor ? { backgroundColor: foundColor, color: 'white', borderColor: foundColor } : {}),
                  ...(tutorialDelay !== null ? { animationDelay: `${tutorialDelay}s` } : {})
                }}
                onMouseDown={() => handleCellTouchStart(r, c)}
                onMouseEnter={() => handleCellEnter(r, c)}
                onTouchStart={(e) => {
                  e.preventDefault();
                  handleCellTouchStart(r, c);
                }}
                onTouchMove={(e) => {
                  const touch = e.touches[0];
                  const el = document.elementFromPoint(touch.clientX, touch.clientY);
                  const cellId = el?.getAttribute('data-cell-id');
                  if (cellId) {
                    const [tr, tc] = cellId.split('-').map(Number);
                    handleCellEnter(tr, tc);
                  }
                }}
                data-cell-id={`${r}-${c}`}
              >
                {char}
              </div>
            )})
          ))}
        </div>
      </div>

      <AnimatePresence>
        {showHintModal && hintWord && (
          <motion.div 
            className="modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div 
              className="modal-content glass-card"
              initial={{ scale: 0.8, y: 20 }}
              animate={{ scale: 1, y: 0 }}
              exit={{ scale: 0.8, y: 20 }}
            >
              <button className="close-btn" onClick={() => setShowHintModal(false)}><X /></button>
              <h2>Need a Hint?</h2>
              <p className="hint-word-display">{hintWord.displayWord}</p>
              
              <div className="hint-reveal-area">
                {hintWord.hintRevealed ? (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    <p className="meaningText">{hintWord.meaning}</p>
                  </motion.div>
                ) : (
                  <p className="hint-placeholder">Meaning is hidden...</p>
                )}
              </div>

              {!hintWord.hintRevealed ? (
                <button className="hint-btn primary" onClick={handleGetHint}>
                  <Lightbulb size={20} /> Get Hint <span style={{fontSize: '0.8rem'}}>(10 <Coins size={14}/>)</span>
                </button>
              ) : !hintWord.wordRevealed ? (
                <button className="hint-btn secondary" onClick={handleRevealWord}>
                  <Eye size={20} /> Reveal Word <span style={{fontSize: '0.8rem'}}>(20 <Coins size={14}/>)</span>
                </button>
              ) : (
                <button className="hint-btn" style={{background: 'var(--cell-found)', color: 'white'}} onClick={autoSolve}>
                  <Search size={20} /> Find Word <span style={{fontSize: '0.8rem'}}>(30 <Coins size={14}/>)</span>
                </button>
              )}
            </motion.div>
          </motion.div>
        )}

        {levelComplete && (
          <motion.div 
            className="modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
          >
            <motion.div 
              className="modal-content glass-card success"
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
            >
              <Trophy size={60} className="trophy-icon" />
              <h2>Fantastic!</h2>
              <p>You completed Level {levelNumber}</p>
              
              <div style={{background: 'rgba(255,255,255,0.5)', padding: '1rem', borderRadius: 'var(--radius-sm)', margin: '1rem 0', textAlign: 'left'}}>
                <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '4px'}}>
                  <span>Level Clear</span>
                  <strong>{levelRewards.base} <Coins size={14}/></strong>
                </div>
                {levelRewards.timeBonus > 0 && (
                  <div style={{display: 'flex', justifyContent: 'space-between', marginBottom: '4px', color: 'var(--primary)'}}>
                    <span>Time Bonus ({formatTime(timeElapsed)})</span>
                    <strong>{levelRewards.timeBonus} <Coins size={14}/></strong>
                  </div>
                )}
                <div style={{display: 'flex', justifyContent: 'space-between', borderTop: '1px solid var(--cell-border)', paddingTop: '4px', marginTop: '4px'}}>
                  <strong>Total Earned</strong>
                  <strong>{levelRewards.total} <Coins size={14}/></strong>
                </div>
              </div>
              
              <button className="hint-btn secondary" style={{marginTop: '1rem', display: 'flex', justifyContent: 'center'}} onClick={() => setShowAdPlaceholder(true)}>
                <PlaySquare size={20} /> Get {multiplier}x Coins
              </button>

              <button className="next-level-btn" onClick={() => {
                setLevelNumber(levelNumber + 1);
                setShowAdPlaceholder(false);
              }}>
                Next Level <ChevronRight />
              </button>
            </motion.div>
          </motion.div>
        )}
        {showDrawer && (
          <>
            <motion.div 
              className="modal-overlay"
              initial={{ opacity: 0 }}
              animate={{ opacity: 1 }}
              exit={{ opacity: 0 }}
              onClick={() => setShowDrawer(false)}
              style={{ zIndex: 2000 }}
            />
            <motion.div 
              className="drawer glass-card"
              initial={{ x: '-100%' }}
              animate={{ x: 0 }}
              exit={{ x: '-100%' }}
              transition={{ type: 'spring', damping: 25, stiffness: 200 }}
            >
              <div className="drawer-header">
                <h2>Game Menu</h2>
                <button className="close-btn" onClick={() => setShowDrawer(false)}>
                  <X size={24} />
                </button>
              </div>
              <div className="drawer-content">
                <button className="drawer-item" onClick={() => { setShowDrawer(false); setShowLevelSelect(true); }}>
                  <Layers size={20} />
                  <span>Select Level</span>
                </button>
                <button className="drawer-item" onClick={() => { setShowDrawer(false); setShowResetLevelConfirm(true); }}>
                  <RotateCcw size={20} />
                  <span>Reset Current Level</span>
                </button>
                <button className="drawer-item danger" onClick={() => { setShowDrawer(false); setShowResetAppConfirm(true); }}>
                  <RefreshCw size={20} />
                  <span>Reset Entire App</span>
                </button>
              </div>
            </motion.div>
          </>
        )}

        {showLevelSelect && (
          <div className="modal-overlay">
            <motion.div 
              className="modal-content glass-card"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              style={{ maxHeight: '80vh', display: 'flex', flexDirection: 'column', zIndex: 2005 }}
            >
              <button className="close-btn" onClick={() => setShowLevelSelect(false)}>
                <X size={24} />
              </button>
              <h3>Select Level</h3>
              <div className="level-grid">
                {Array.from({ length: 200 }, (_, i) => i + 1).map(num => (
                  <button 
                    key={num} 
                    className={`level-item ${num === levelNumber ? 'active' : ''}`}
                    onClick={() => {
                      setLevelNumber(num);
                      setShowLevelSelect(false);
                    }}
                  >
                    {num}
                  </button>
                ))}
              </div>
            </motion.div>
          </div>
        )}

        {showResetLevelConfirm && (
          <div className="modal-overlay">
            <motion.div 
              className="modal-content glass-card"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              style={{ zIndex: 2005 }}
            >
              <h3>Reset Level?</h3>
              <p>Are you sure you want to restart this level? All progress in this level will be lost.</p>
              <div className="modal-actions">
                <button className="modal-btn secondary" onClick={() => setShowResetLevelConfirm(false)}>No, Cancel</button>
                <button className="modal-btn primary" onClick={() => {
                  startLevel(levelNumber);
                  setShowResetLevelConfirm(false);
                }}>Yes, Reset</button>
              </div>
            </motion.div>
          </div>
        )}

        {showResetAppConfirm && (
          <div className="modal-overlay">
            <motion.div 
              className="modal-content glass-card"
              initial={{ scale: 0.9, opacity: 0 }}
              animate={{ scale: 1, opacity: 1 }}
              exit={{ scale: 0.9, opacity: 0 }}
              style={{ zIndex: 2005 }}
            >
              <h3>Reset Entire App?</h3>
              <p>This will restart the game from <strong>Level 1</strong>. All your progress will be wiped!</p>
              <div className="modal-actions">
                <button className="modal-btn secondary" onClick={() => setShowResetAppConfirm(false)}>No, Cancel</button>
                <button className="modal-btn danger" onClick={() => {
                  setLevelNumber(1);
                  startLevel(1);
                  setShowResetAppConfirm(false);
                }}>Yes, Reset Everything</button>
              </div>
            </motion.div>
          </div>
        )}

        {showEarnCoins && (
          <div className="modal-overlay" style={{zIndex: 3000}}>
            <motion.div className="modal-content glass-card" initial={{ scale: 0.9 }} animate={{ scale: 1 }}>
              <button className="close-btn" onClick={() => setShowEarnCoins(false)}><X /></button>
              <h3>Out of Coins?</h3>
              <p>Watch a short video to earn 50 coins!</p>
              <button className="hint-btn primary" style={{marginTop: '1rem', display: 'flex', justifyContent: 'center'}} onClick={() => { setShowEarnCoins(false); setShowAdPlaceholder(true); }}>
                <PlaySquare size={20} /> Watch Ad
              </button>
            </motion.div>
          </div>
        )}

        {showAdPlaceholder && (
          <div className="modal-overlay" style={{zIndex: 4000, background: 'rgba(0,0,0,0.9)'}}>
            <motion.div className="modal-content" initial={{ opacity: 0 }} animate={{ opacity: 1 }} style={{color: 'white'}}>
              <h2>[ Video Ad Placeholder ]</h2>
              <p style={{margin: '2rem 0'}}>Imagine a very engaging ad here...</p>
              <button className="hint-btn primary" style={{marginTop: '2rem'}} onClick={() => {
                setShowAdPlaceholder(false);
                if (levelComplete) {
                  setCoins(prev => prev + (50 * multiplier)); 
                } else {
                  setCoins(prev => prev + 50);
                }
              }}>
                Close & Claim Reward
              </button>
            </motion.div>
          </div>
        )}

        {wordAdjective && (
          <motion.div
            initial={{ opacity: 0, y: 50, scale: 0.5 }}
            animate={{ opacity: 1, y: 0, scale: 1.2 }}
            exit={{ opacity: 0, y: -50, scale: 0.8 }}
            style={{
              position: 'fixed',
              top: '40%',
              left: '50%',
              marginLeft: '-100px', // Quick centering approx
              width: '200px',
              textAlign: 'center',
              zIndex: 1000,
              color: wordAdjective.isDifficult ? '#fbbf24' : '#34d399',
              textShadow: '0px 2px 8px rgba(0,0,0,0.4)',
              fontWeight: 900,
              fontSize: '2.5rem',
              pointerEvents: 'none'
            }}
          >
            {wordAdjective.adj}
          </motion.div>
        )}

        {showExitConfirmation && (
          <motion.div 
            className="modal-overlay"
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
          >
            <motion.div 
              className="modal-content glass-card"
              initial={{ scale: 0.8 }}
              animate={{ scale: 1 }}
            >
              <h2>Exit Game?</h2>
              <p style={{ margin: '1rem 0', color: 'var(--text-muted)' }}>Are you sure you want to exit the current game?</p>
              <div style={{ display: 'flex', gap: '12px', marginTop: '1.5rem' }}>
                <button className="hint-btn secondary" onClick={() => setShowExitConfirmation(false)}>
                  Cancel
                </button>
                <button className="hint-btn primary" onClick={() => {
                  CapacitorApp.exitApp();
                }}>
                  Yes, Exit
                </button>
              </div>
            </motion.div>
          </motion.div>
        )}
      </AnimatePresence>

      <style>{`
        .game-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          padding: 0.25rem 0;
        }
        .game-header h1 {
          font-size: 1.25rem;
        }
        .level-badge, .score-badge {
          display: flex;
          align-items: center;
          gap: 4px;
          background: var(--white);
          padding: 4px 10px;
          border-radius: 20px;
          font-weight: 600;
          font-size: 0.85rem;
          box-shadow: var(--shadow);
          color: var(--primary);
        }
        .word-list-container {
          display: flex;
          flex-wrap: wrap;
          gap: 4px;
          padding: 0.5rem;
          margin-bottom: 0.25rem;
          justify-content: center;
        }
        .word-item {
          border: none;
          background: var(--white);
          padding: 4px 10px;
          border-radius: 50px;
          font-weight: 700;
          font-size: 0.8rem;
          color: var(--text-main);
          box-shadow: var(--shadow);
          cursor: pointer;
          transition: all 0.2s;
        }
        .word-item.found {
          background: var(--cell-found);
          color: white;
          text-decoration: line-through;
          opacity: 0.7;
        }
        .grid-container {
          flex: 1;
          display: flex;
          align-items: center;
          justify-content: center;
          padding: 0.5rem;
          overflow: hidden;
        }
        .grid {
          display: grid;
          gap: 4px;
          width: 100%;
          height: 100%;
          max-width: 450px;
          max-height: 480px;
          padding: 8px;
          background: rgba(255, 255, 255, 0.4);
          border-radius: var(--radius-lg);
          border: 2px solid rgba(255, 255, 255, 0.5);
        }
        .cell {
          background: var(--cell-bg);
          border-radius: var(--radius-sm);
          display: flex;
          align-items: center;
          justify-content: center;
          font-size: 0.9rem;
          font-weight: 700;
          color: var(--text-main);
          box-shadow: 0 1px 0px var(--cell-border);
          transition: transform 0.1s, background-color 0.2s;
          cursor: pointer;
          touch-action: none;
        }
        .cell.selected {
          background: var(--cell-selected);
          transform: scale(0.95);
        }
        .cell.found {
          background: var(--cell-found);
          color: white;
          box-shadow: none;
        }

        @keyframes tutorialPulse {
          0% { transform: scale(1); box-shadow: 0 0 0px rgba(52, 211, 153, 0); }
          50% { transform: scale(1.1); box-shadow: 0 0 15px rgba(52, 211, 153, 0.8); background-color: rgba(52, 211, 153, 0.2); z-index: 10; color: var(--primary); }
          100% { transform: scale(1); box-shadow: 0 0 0px rgba(52, 211, 153, 0); }
        }
        .tutorial-cell {
          animation: tutorialPulse 2s infinite;
          border: 2px dashed #34d399;
          position: relative;
        }
        
        .modal-overlay {
          position: fixed;
          top: 0;
          left: 0;
          width: 100%;
          height: 100%;
          background: rgba(0, 0, 0, 0.4);
          display: flex;
          align-items: center;
          justify-content: center;
          z-index: 1000;
          padding: 2rem;
        }
        .modal-content {
          width: 100%;
          max-width: 350px;
          padding: 2rem;
          text-align: center;
          position: relative;
        }
        .close-btn {
          position: absolute;
          top: 1rem;
          right: 1rem;
          border: none;
          background: none;
          cursor: pointer;
          color: var(--text-muted);
        }
        .hint-word-display {
          font-size: 2rem;
          font-weight: 800;
          margin: 1rem 0;
          letter-spacing: 4px;
          color: var(--primary);
        }
        .hint-reveal-area {
          min-height: 80px;
          margin-bottom: 1.5rem;
          display: flex;
          align-items: center;
          justify-content: center;
          background: rgba(0,0,0,0.03);
          border-radius: var(--radius-md);
          padding: 1rem;
        }
        .meaningText {
          font-style: italic;
          color: var(--text-main);
          line-height: 1.4;
        }
        .hint-placeholder {
          color: var(--text-muted);
          opacity: 0.5;
        }
        .hint-btn {
          width: 100%;
          padding: 12px;
          border-radius: var(--radius-md);
          border: none;
          font-weight: 700;
          font-size: 1rem;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 10px;
          cursor: pointer;
          transition: transform 0.1s;
        }
        .hint-btn.primary {
          background: var(--primary);
          color: white;
        }
        .hint-btn.secondary {
          background: var(--accent);
          color: white;
        }
        .success {
          background: linear-gradient(to bottom, #ffffff, #f0fdf4);
        }
        .trophy-icon {
          color: #fbbf24;
          margin-bottom: 1rem;
        }
        .next-level-btn {
          width: 100%;
          margin-top: 1.5rem;
          padding: 16px;
          border-radius: var(--radius-md);
          background: var(--primary);
          color: white;
          border: none;
          font-size: 1.1rem;
          font-weight: 700;
          display: flex;
          align-items: center;
          justify-content: center;
          gap: 8px;
          cursor: pointer;
        }
        .loading {
          display: flex;
          height: 100vh;
          align-items: center;
          justify-content: center;
          font-size: 1.5rem;
          font-weight: 600;
          color: var(--primary);
        }
        .header-actions {
          display: flex;
          gap: 8px;
        }
        .drawer {
          position: fixed;
          top: 0;
          left: 0;
          height: 100vh;
          width: 80%;
          max-width: 300px;
          z-index: 2001;
          padding: 1.5rem;
          display: flex;
          flex-direction: column;
          border-radius: 0 var(--radius-lg) var(--radius-lg) 0;
          background: rgba(255, 255, 255, 0.95);
        }
        .drawer-header {
          display: flex;
          justify-content: space-between;
          align-items: center;
          margin-bottom: 2rem;
          padding-bottom: 1rem;
          border-bottom: 1px solid var(--cell-border);
        }
        .drawer-content {
          display: flex;
          flex-direction: column;
          gap: 12px;
        }
        .drawer-item {
          display: flex;
          align-items: center;
          gap: 12px;
          padding: 12px 16px;
          border-radius: var(--radius-md);
          border: none;
          background: var(--white);
          font-weight: 600;
          color: var(--text-main);
          box-shadow: var(--shadow);
          cursor: pointer;
          transition: all 0.2s;
        }
        .drawer-item:hover {
          transform: translateX(4px);
          background: #f1f5f9;
        }
        .drawer-item.danger {
          color: #ef4444;
        }
        .level-grid {
          display: grid;
          grid-template-columns: repeat(5, 1fr);
          gap: 8px;
          overflow-y: auto;
          padding: 1rem 0;
        }
        .level-item {
          aspect-ratio: 1;
          border-radius: var(--radius-sm);
          border: 1px solid var(--cell-border);
          background: var(--white);
          font-weight: 700;
          display: flex;
          align-items: center;
          justify-content: center;
          cursor: pointer;
          transition: all 0.2s;
        }
        .level-item.active {
          background: var(--primary);
          color: white;
          border: none;
        }
        .level-item:hover {
          background: var(--cell-selected);
        }
        .modal-actions {
          display: flex;
          gap: 12px;
          margin-top: 1.5rem;
          width: 100%;
        }
        .modal-btn {
          flex: 1;
          padding: 10px;
          border-radius: var(--radius-md);
          border: none;
          font-weight: 700;
          cursor: pointer;
          transition: transform 0.1s;
        }
        .modal-btn.danger {
          background: #ef4444;
          color: white;
        }
        .modal-btn:active {
          transform: scale(0.95);
        }
        .close-game-btn:hover {
          background: #fee2e2;
          color: #ef4444;
        }
      `}</style>
    </div>
  );
};

export default App;
