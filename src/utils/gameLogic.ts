
export type Direction = {
  x: number;
  y: number;
};

export const DIRECTIONS: Record<string, Direction> = {
  HORIZONTAL: { x: 1, y: 0 },
  VERTICAL: { x: 0, y: 1 },
  DIAGONAL_DOWN: { x: 1, y: 1 },
  DIAGONAL_UP: { x: 1, y: -1 },
  HORIZONTAL_REV: { x: -1, y: 0 },
  VERTICAL_REV: { x: 0, y: -1 },
  DIAGONAL_DOWN_REV: { x: -1, y: -1 },
  DIAGONAL_UP_REV: { x: -1, y: 1 },
};

export interface WordInfo {
  word: string;
  displayWord: string; // May have hidden letters like "A_PL_"
  meaning: string;
  found: boolean;
  hintRevealed: boolean;
  wordRevealed: boolean;
  color: string;
  startPos?: { r: number; c: number };
  endPos?: { r: number; c: number };
}

export interface GameLevel {
  level: number;
  grid: string[][];
  rows: number;
  cols: number;
  words: WordInfo[];
}

export function generateLevel(level: number, dictionary: Record<string, string>): GameLevel {
  const rows = Math.min(6 + Math.floor(level / 50), 9);
  const cols = 6;
  
  // Difficulty scaling
  const wordCount = Math.min(3 + Math.floor(level / 40), 6);
  const allowDiagonal = level > 15;
  const allowReverse = level > 40;
  
  // Hidden letters logic
  const hiddenCount = Math.floor(level / 20); // More letters hidden as level increases
  const wordsToHideLettersIn = Math.min(Math.floor(level / 30), wordCount);

  // Word length scaling based on level
  let minLen = 3;
  let maxLen = 3;

  if (level > 10) maxLen = 4;
  if (level > 25) { maxLen = 5; minLen = 3; }
  if (level > 50) { maxLen = 6; minLen = 3; }
  if (level > 100) { maxLen = Math.min(7, rows, cols); minLen = 3; }

  // Pick words from dictionary based on length fits
  const allWords = Object.keys(dictionary).filter(w => w.length >= minLen && w.length <= maxLen);
  const selectedWords: string[] = [];
  
  // Random selection
  const pool = [...allWords].sort(() => Math.random() - 0.5);
  for (let i = 0; i < Math.min(wordCount, pool.length); i++) {
    selectedWords.push(pool[i]);
  }

  const grid: string[][] = Array(rows).fill(null).map(() => Array(cols).fill(''));
  const wordInfos: WordInfo[] = [];
  
  const WORD_COLORS = ['#f87171', '#fb923c', '#fbbf24', '#a3e635', '#34d399', '#22d3ee', '#818cf8', '#c084fc', '#f472b6'];
  const shuffledColors = [...WORD_COLORS].sort(() => Math.random() - 0.5);

  // Place words in grid
  for (let word of selectedWords) {
    const placed = placeWordInGrid(word, grid, allowDiagonal, allowReverse);
    if (placed) {
      // Create display word with hidden letters
      let displayWord = word;
      const isWordWithHiddenLetters = wordInfos.length < wordsToHideLettersIn;
      
      if (isWordWithHiddenLetters && hiddenCount > 0) {
        const indices = Array.from({ length: word.length }, (_, i) => i);
        // Hide up to word.length - 2 letters to keep at least 2 visible
        const maxToHide = Math.max(0, word.length - 2);
        const toHide = Math.min(hiddenCount, maxToHide);
        for (let k = 0; k < toHide; k++) {
          const randIdx = Math.floor(Math.random() * indices.length);
          const idxToHide = indices.splice(randIdx, 1)[0];
          displayWord = displayWord.substring(0, idxToHide) + '*' + displayWord.substring(idxToHide + 1);
        }
      }

      wordInfos.push({
        word,
        displayWord,
        meaning: dictionary[word],
        found: false,
        hintRevealed: false,
        wordRevealed: false,
        color: shuffledColors[wordInfos.length % shuffledColors.length],
        startPos: placed.start,
        endPos: placed.end
      });
    }
  }

  // Fill empty cells with random letters
  const letters = "ABCDEFGHIJKLMNOPQRSTUVWXYZ";
  for (let r = 0; r < rows; r++) {
    for (let c = 0; c < cols; c++) {
      if (grid[r][c] === '') {
        grid[r][c] = letters[Math.floor(Math.random() * letters.length)];
      }
    }
  }

  return {
    level,
    grid,
    rows,
    cols,
    words: wordInfos
  };
}

function placeWordInGrid(word: string, grid: string[][], allowDiagonal: boolean, allowReverse: boolean) {
  const rows = grid.length;
  const cols = grid[0].length;
  
  const directions: Direction[] = [DIRECTIONS.HORIZONTAL, DIRECTIONS.VERTICAL];
  if (allowDiagonal) directions.push(DIRECTIONS.DIAGONAL_DOWN, DIRECTIONS.DIAGONAL_UP);
  if (allowReverse) {
    directions.push(DIRECTIONS.HORIZONTAL_REV, DIRECTIONS.VERTICAL_REV);
    if (allowDiagonal) {
      directions.push(DIRECTIONS.DIAGONAL_DOWN_REV, DIRECTIONS.DIAGONAL_UP_REV);
    }
  }

  // Shuffle directions to try random ones
  const shuffledDirs = [...directions].sort(() => Math.random() - 0.5);

  for (let dir of shuffledDirs) {
    // Try random starting positions
    const positions = [];
    for (let r = 0; r < rows; r++) {
      for (let c = 0; c < cols; c++) {
        positions.push({ r, c });
      }
    }
    positions.sort(() => Math.random() - 0.5);

    for (let pos of positions) {
      if (canPlace(word, grid, pos.r, pos.c, dir)) {
        fillGrid(word, grid, pos.r, pos.c, dir);
        return {
          start: pos,
          end: {
            r: pos.r + dir.y * (word.length - 1),
            c: pos.c + dir.x * (word.length - 1)
          }
        };
      }
    }
  }
  return null;
}

function canPlace(word: string, grid: string[][], r: number, c: number, dir: Direction): boolean {
  const rows = grid.length;
  const cols = grid[0].length;

  for (let i = 0; i < word.length; i++) {
    const nr = r + i * dir.y;
    const nc = c + i * dir.x;

    if (nr < 0 || nr >= rows || nc < 0 || nc >= cols) return false;
    if (grid[nr][nc] !== '' && grid[nr][nc] !== word[i]) return false;
  }
  return true;
}

function fillGrid(word: string, grid: string[][], r: number, c: number, dir: Direction) {
  for (let i = 0; i < word.length; i++) {
    const nr = r + i * dir.y;
    const nc = c + i * dir.x;
    grid[nr][nc] = word[i];
  }
}
