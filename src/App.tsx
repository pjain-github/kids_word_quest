import React, { useState, useEffect, useRef } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { Lightbulb, Search, Trophy, ChevronRight, X, Volume2, VolumeX, Menu, RotateCcw, RefreshCw, Layers } from 'lucide-react';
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
  const [revealedHint, setRevealedHint] = useState(false);
  const [levelComplete, setLevelComplete] = useState(false);
  const [showExitConfirmation, setShowExitConfirmation] = useState(false);
  const [isSoundEnabled, setIsSoundEnabled] = useState(true);
  const [showDrawer, setShowDrawer] = useState(false);
  const [showResetLevelConfirm, setShowResetLevelConfirm] = useState(false);
  const [showResetAppConfirm, setShowResetAppConfirm] = useState(false);
  const [showLevelSelect, setShowLevelSelect] = useState(false);

  const gridRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    startLevel(levelNumber);
  }, [levelNumber]);

  const startLevel = (num: number) => {
    const newLevel = generateLevel(num, dictionary);
    setGameLevel(newLevel);
    setLevelComplete(false);
    setSelectedCells([]);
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
      const updatedWords = [...gameLevel.words];
      updatedWords[wordIdx].found = true;
      updatedWords[wordIdx].displayWord = updatedWords[wordIdx].word; // Reveal word if it had hidden letters
      
      setGameLevel({ ...gameLevel, words: updatedWords });
      audioManager.playWordFound();
      
      // Check if all found
      if (updatedWords.every(w => w.found)) {
        handleLevelComplete();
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
  };

  const openHint = (word: WordInfo) => {
    if (word.found) return;
    setHintWord(word);
    setRevealedHint(false);
    setShowHintModal(true);
  };

  const autoSolve = (word: string) => {
    if (!gameLevel) return;
    const wordIdx = gameLevel.words.findIndex(w => w.word === word);
    if (wordIdx !== -1) {
      const updatedWords = [...gameLevel.words];
      updatedWords[wordIdx].found = true;
      updatedWords[wordIdx].displayWord = updatedWords[wordIdx].word;
      setGameLevel({ ...gameLevel, words: updatedWords });
      setShowHintModal(false);
      
      if (updatedWords.every(w => w.found)) {
        handleLevelComplete();
      }
    }
  };

  const isCellSelected = (r: number, c: number) => {
    return selectedCells.some(cell => cell.r === r && cell.c === c);
  };

  const isCellFound = (r: number, c: number) => {
    if (!gameLevel) return false;
    return gameLevel.words.some(w => {
      if (!w.found || !w.startPos || !w.endPos) return false;
      
      const dr = w.endPos.r - w.startPos.r;
      const dc = w.endPos.c - w.startPos.c;
      const dist = Math.max(Math.abs(dr), Math.abs(dc));
      const unitR = dr === 0 ? 0 : dr / Math.abs(dr);
      const unitC = dc === 0 ? 0 : dc / Math.abs(dc);

      for (let i = 0; i <= dist; i++) {
        if (w.startPos.r + i * unitR === r && w.startPos.c + i * unitC === c) return true;
      }
      return false;
    });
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
        <h1>Word Quest</h1>
        <div className="header-actions">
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
            row.map((char, c) => (
              <div
                key={`${r}-${c}`}
                className={`cell ${isCellSelected(r, c) ? 'selected' : ''} ${isCellFound(r, c) ? 'found' : ''}`}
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
            ))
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
                {revealedHint ? (
                  <motion.div initial={{ opacity: 0 }} animate={{ opacity: 1 }}>
                    <p className="meaningText">{hintWord.meaning}</p>
                  </motion.div>
                ) : (
                  <p className="hint-placeholder">Meaning is hidden...</p>
                )}
              </div>

              {!revealedHint ? (
                <button className="hint-btn primary" onClick={() => {
                  setRevealedHint(true);
                  audioManager.playHintRevealed();
                }}>
                  <Lightbulb size={20} /> Get Hint
                </button>
              ) : (
                <button className="hint-btn secondary" onClick={() => autoSolve(hintWord.word)}>
                  <Search size={20} /> Find Word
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
              <button className="next-level-btn" onClick={() => setLevelNumber(levelNumber + 1)}>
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
