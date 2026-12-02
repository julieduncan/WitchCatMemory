// Game State
const gameState = {
    cardCount: null,
    opponentType: null,
    computerDifficulty: null,
    currentPlayer: 1,
    scores: { player1: 0, player2: 0 },
    flippedCards: [],
    matchedPairs: 0,
    canFlip: true,
    isComputerTurn: false,
    computerMemory: new Map(), // AI memory for computer player
    gameId: null,
    soundEnabled: true,
    activeTimeouts: [] // Track all timeouts so we can clear them
};

// Simple sound effects using Web Audio API
const sounds = {
    flip: () => playTone(400, 0.1, 0.05),
    match: () => playTone(600, 0.2, 0.1),
    noMatch: () => playTone(200, 0.15, 0.1)
};

function playTone(frequency, duration, volume) {
    if (!gameState.soundEnabled) return;
    
    try {
        const audioContext = new (window.AudioContext || window.webkitAudioContext)();
        const oscillator = audioContext.createOscillator();
        const gainNode = audioContext.createGain();
        
        oscillator.connect(gainNode);
        gainNode.connect(audioContext.destination);
        
        oscillator.frequency.value = frequency;
        oscillator.type = 'sine';
        
        gainNode.gain.setValueAtTime(volume, audioContext.currentTime);
        gainNode.gain.exponentialRampToValueAtTime(0.01, audioContext.currentTime + duration);
        
        oscillator.start(audioContext.currentTime);
        oscillator.stop(audioContext.currentTime + duration);
    } catch (e) {
        // Audio not supported, silently fail
    }
}

// Setup Screen Logic
let selectedMode = 10;
let selectedOpponent = 'computer';
let selectedDifficulty = 'easy';

// Wait for page to load
document.addEventListener('DOMContentLoaded', () => {

document.getElementById('computerDifficulty').hidden = false;

document.querySelectorAll('.mode-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.mode-btn').forEach(b => { b.classList.remove('selected'); b.setAttribute('aria-pressed', 'false'); });
        btn.classList.add('selected');
        btn.setAttribute('aria-pressed', 'true');
        selectedMode = parseInt(btn.dataset.cards);
        checkStartButton();
    });
});

document.querySelectorAll('.opponent-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.opponent-btn').forEach(b => { b.classList.remove('selected'); b.setAttribute('aria-pressed', 'false'); });
        btn.classList.add('selected');
        btn.setAttribute('aria-pressed', 'true');
        selectedOpponent = btn.dataset.type;
        document.getElementById('computerDifficulty').hidden = selectedOpponent !== 'computer';
        checkStartButton();
    });
});

document.querySelectorAll('.difficulty-btn').forEach(btn => {
    btn.addEventListener('click', () => {
        document.querySelectorAll('.difficulty-btn').forEach(b => { b.classList.remove('selected'); b.setAttribute('aria-pressed', 'false'); });
        btn.classList.add('selected');
        btn.setAttribute('aria-pressed', 'true');
        selectedDifficulty = btn.dataset.level;
        checkStartButton();
    });
});

function checkStartButton() {
    const startBtn = document.getElementById('startGame');
    const canStart = selectedMode && selectedOpponent && 
                    (selectedOpponent !== 'computer' || selectedDifficulty);
    startBtn.disabled = !canStart;
}

document.getElementById('startGame').addEventListener('click', startGame);
document.getElementById('newGame').addEventListener('click', resetToSetup);
document.getElementById('restartGame').addEventListener('click', restartSameSettings);
document.getElementById('playAgain').addEventListener('click', resetToSetup);
document.getElementById('playAgainSame').addEventListener('click', restartSameSettings);
document.getElementById('cancelWait').addEventListener('click', resetToSetup);
document.getElementById('muteToggle').addEventListener('click', toggleMute);

}); // End of DOMContentLoaded

function toggleMute() {
    gameState.soundEnabled = !gameState.soundEnabled;
    const btn = document.getElementById('muteToggle');
    btn.textContent = gameState.soundEnabled ? '🔊 Sound On' : '🔇 Sound Off';
}

function restartSameSettings() {
    // Clear all pending timeouts
    gameState.activeTimeouts.forEach(timeout => clearTimeout(timeout));
    gameState.activeTimeouts = [];
    
    // Keep the same settings, just restart the game
    gameState.currentPlayer = 1;
    gameState.scores = { player1: 0, player2: 0 };
    gameState.matchedPairs = 0;
    gameState.computerMemory.clear();
    gameState.canFlip = true;
    gameState.isComputerTurn = false;
    
    document.getElementById('gameOverScreen').style.display = 'none';
    document.getElementById('gameScreen').style.display = 'block';
    
    updateScores();
    updateTurnDisplay();
    updatePairsFound();
    createBoard();
}

function startGame() {
    gameState.cardCount = selectedMode;
    gameState.opponentType = selectedOpponent;
    gameState.computerDifficulty = selectedDifficulty;
    gameState.currentPlayer = 1;
    gameState.scores = { player1: 0, player2: 0 };
    gameState.matchedPairs = 0;
    gameState.computerMemory.clear();
    
    // Update player names
    document.getElementById('player1Name').textContent = 'You';
    
    if (selectedOpponent === 'computer') {
        document.getElementById('player2Name').textContent = `Computer (${selectedDifficulty})`;
        updateHostMessage("Good luck! The computer is ready to play!");
        initializeGame();
    } else if (selectedOpponent === 'friend') {
        document.getElementById('player2Name').textContent = 'Friend';
        updateHostMessage("Have fun playing together!");
        initializeGame();
    }
}

function updateHostMessage(message) {
    const hostMessage = document.getElementById('hostMessage');
    if (hostMessage) {
        hostMessage.textContent = message;
    }
}

function initializeGame() {
    // Show game screen
    document.getElementById('setupScreen').style.display = 'none';
    document.getElementById('gameScreen').style.display = 'block';
    
    // Reset scores
    updateScores();
    updateTurnDisplay();
    updatePairsFound();
    
    // Create game board
    createBoard();
}

function updatePairsFound() {
    const totalPairs = gameState.cardCount / 2;
    document.getElementById('pairsFound').textContent = `${gameState.matchedPairs}/${totalPairs} pairs found`;
}

function createBoard() {
    const board = document.getElementById('gameBoard');
    board.innerHTML = '';
    board.className = `game-board size-${gameState.cardCount}`;
    
    // Shuffle all cats and select random ones for this game
    const pairCount = gameState.cardCount / 2;
    const shuffledCats = [...halloweenCats].sort(() => Math.random() - 0.5);
    const selectedCats = shuffledCats.slice(0, pairCount);
    
    // Create pairs and shuffle
    const cards = [...selectedCats, ...selectedCats]
        .sort(() => Math.random() - 0.5)
        .map((cat, index) => ({ id: index, cat, matched: false }));
    
    gameState.cards = cards;
    gameState.flippedCards = [];
    
    // Define row layouts based on card count
    let rowLayout;
    if (gameState.cardCount === 10) {
        rowLayout = [2, 3, 3, 2]; // Pyramid
    } else if (gameState.cardCount === 14) {
        rowLayout = [2, 3, 4, 3, 2]; // Diamond
    } else if (gameState.cardCount === 18) {
        rowLayout = [2, 4, 5, 4, 3]; // Diamond
    }
    
    // Create cards in rows
    let cardIndex = 0;
    rowLayout.forEach(cardsInRow => {
        const rowDiv = document.createElement('div');
        rowDiv.className = 'game-row';
        
        for (let i = 0; i < cardsInRow; i++) {
            const cardElement = createCardElement(cards[cardIndex], cardIndex);
            rowDiv.appendChild(cardElement);
            cardIndex++;
        }
        
        board.appendChild(rowDiv);
    });
}

function createCardElement(card, index) {
    const cardDiv = document.createElement('button');
    cardDiv.type = 'button';
    cardDiv.setAttribute('aria-label', `Hidden card ${index + 1}`);
    cardDiv.className = 'card';
    cardDiv.dataset.index = index;
    
    const backDiv = document.createElement('div');
    backDiv.className = 'card-face card-back';
    backDiv.innerHTML = '<svg viewBox="0 0 64 64" aria-hidden="true"><path d="M15 29 14 14l13 7c3-.6 7-.6 10 0l13-7-1 15c4 12-3 21-17 21S11 41 15 29Z" fill="none" stroke="currentColor" stroke-width="3" stroke-linejoin="round"/><path d="m28 36 4 3 4-3M32 39v3" fill="none" stroke="currentColor" stroke-width="2.5" stroke-linecap="round"/><circle cx="24" cy="32" r="2" fill="currentColor"/><circle cx="40" cy="32" r="2" fill="currentColor"/></svg>';
    
    const frontDiv = document.createElement('div');
    frontDiv.className = 'card-face card-front';
    
    // Create image element
    const img = document.createElement('img');
    img.src = card.cat.img;
    img.alt = card.cat.name;
    frontDiv.appendChild(img);
    
    cardDiv.appendChild(backDiv);
    cardDiv.appendChild(frontDiv);
    
    cardDiv.addEventListener('click', () => handleCardClick(index));
    
    return cardDiv;
}

function handleCardClick(index) {
    if (!gameState.canFlip || gameState.isComputerTurn ||
        (gameState.opponentType === 'computer' && gameState.currentPlayer === 2)) return;
    
    const card = gameState.cards[index];
    const cardElement = document.querySelectorAll('.card')[index];
    
    // Can't flip if already flipped or matched
    if (cardElement.classList.contains('flipped') || card.matched) return;
    
    // Can't flip more than 2 cards
    if (gameState.flippedCards.length >= 2) return;
    
    // Can't flip a card that's already in the flipped list
    if (gameState.flippedCards.includes(index)) return;
    
    // Flip the card
    flipCard(index);
    gameState.flippedCards.push(index);
    
    // Check for match when 2 cards are flipped
    if (gameState.flippedCards.length === 2) {
        gameState.canFlip = false;
        const timeoutId = setTimeout(checkMatch, 800);
        gameState.activeTimeouts.push(timeoutId);
    }
}

function flipCard(index) {
    const cardElement = document.querySelectorAll('.card')[index];
    cardElement.classList.add('flipped');
    cardElement.setAttribute('aria-label', gameState.cards[index].cat.name);
    sounds.flip();
}

function unflipCard(index) {
    const cardElement = document.querySelectorAll('.card')[index];
    cardElement.classList.remove('flipped');
    cardElement.setAttribute('aria-label', `Hidden card ${index + 1}`);
}

function checkMatch() {
    const [index1, index2] = gameState.flippedCards;
    const card1 = gameState.cards[index1];
    const card2 = gameState.cards[index2];
    
    // Computer learns from ALL flipped cards (both players)
    if (gameState.opponentType === 'computer') {
        const cat1 = card1.cat.id;
        const cat2 = card2.cat.id;
        
        if (!gameState.computerMemory.has(cat1)) {
            gameState.computerMemory.set(cat1, []);
        }
        if (!gameState.computerMemory.get(cat1).includes(index1)) {
            gameState.computerMemory.get(cat1).push(index1);
        }
        
        if (!gameState.computerMemory.has(cat2)) {
            gameState.computerMemory.set(cat2, []);
        }
        if (!gameState.computerMemory.get(cat2).includes(index2)) {
            gameState.computerMemory.get(cat2).push(index2);
        }
    }
    
    if (card1.cat.id === card2.cat.id) {
        // Match found!
        sounds.match();
        card1.matched = true;
        card2.matched = true;
        
        const cardElements = document.querySelectorAll('.card');
        cardElements[index1].classList.add('matched');
        cardElements[index2].classList.add('matched');
        cardElements[index1].setAttribute('aria-label', `${card1.cat.name}, matched`);
        cardElements[index2].setAttribute('aria-label', `${card2.cat.name}, matched`);
        
        // Award point to current player
        if (gameState.currentPlayer === 1) {
            gameState.scores.player1++;
        } else {
            gameState.scores.player2++;
        }
        
        gameState.matchedPairs++;
        updateScores();
        updatePairsFound();
        
        gameState.flippedCards = [];
        // The computer keeps its turn after a match. Keep the board locked
        // during the pause before it selects the next pair.
        gameState.canFlip = !(gameState.opponentType === 'computer' && gameState.currentPlayer === 2);
        
        // Check if game is over
        if (gameState.matchedPairs === gameState.cardCount / 2) {
            const timeoutId = setTimeout(endGame, 500);
            gameState.activeTimeouts.push(timeoutId);
            return;
        }
        
        // Same player goes again
        if (gameState.opponentType === 'computer' && gameState.currentPlayer === 2) {
            const timeoutId = setTimeout(() => computerTurn(), 1000);
            gameState.activeTimeouts.push(timeoutId);
        }
    } else {
        // No match
        sounds.noMatch();
        
        const timeoutId = setTimeout(() => {
            unflipCard(index1);
            unflipCard(index2);
            
            gameState.flippedCards = [];
            
            // Switch turns
            switchTurn();
        }, 800);
        gameState.activeTimeouts.push(timeoutId);
    }
}

function switchTurn() {
    gameState.currentPlayer = gameState.currentPlayer === 1 ? 2 : 1;
    updateTurnDisplay();
    
    // If computer's turn, make computer move
    if (gameState.opponentType === 'computer' && gameState.currentPlayer === 2) {
        gameState.canFlip = false; // Lock board immediately
        const timeoutId = setTimeout(() => computerTurn(), 1500);
        gameState.activeTimeouts.push(timeoutId);
    } else {
        gameState.canFlip = true; // Unlock board for player
    }
}

function updateScores() {
    document.getElementById('player1Score').textContent = gameState.scores.player1;
    document.getElementById('player2Score').textContent = gameState.scores.player2;
}

function updateTurnDisplay() {
    const turnDisplay = document.getElementById('currentTurn');
    if (gameState.currentPlayer === 1) {
        turnDisplay.textContent = 'Your turn';
        updateHostMessage("Your turn! Find matching pairs!");
    } else {
        const opponentName = document.getElementById('player2Name').textContent;
        turnDisplay.textContent = `${opponentName}'s turn`;
        if (gameState.opponentType === 'computer') {
            updateHostMessage("Computer is thinking...");
        } else {
            updateHostMessage(`${opponentName}'s turn now!`);
        }
    }
}

// Computer AI Logic
function computerTurn() {
    if (gameState.isComputerTurn) return;
    gameState.isComputerTurn = true;
    gameState.canFlip = false; // Lock the board during computer turn
    
    // Find unmatched cards
    const unmatchedIndices = gameState.cards
        .map((card, index) => ({ card, index }))
        .filter(item => !item.card.matched)
        .map(item => item.index);
    
    if (unmatchedIndices.length === 0) {
        gameState.isComputerTurn = false;
        gameState.canFlip = true;
        return;
    }
    
    // Difficulty settings (miss rate)
    const missRates = { easy: 0.7, medium: 0.4, hard: 0.1 };
    const missRate = missRates[gameState.computerDifficulty];
    
    // Check if computer remembers a match
    let firstCard = null;
    let secondCard = null;
    
    if (Math.random() > missRate) {
        // Try to find a known match
        for (const [cat, indices] of gameState.computerMemory.entries()) {
            const availableIndices = indices.filter(idx => !gameState.cards[idx].matched);
            if (availableIndices.length >= 2) {
                // Make sure we pick two different cards
                firstCard = availableIndices[0];
                secondCard = availableIndices[1];
                if (firstCard !== secondCard) {
                    break;
                } else {
                    firstCard = null;
                    secondCard = null;
                }
            }
        }
    }
    
    // If no known match or computer "forgets", pick random cards
    if (firstCard === null) {
        firstCard = unmatchedIndices[Math.floor(Math.random() * unmatchedIndices.length)];
        
        // Make sure second card is different from first card
        const remainingCards = unmatchedIndices.filter(idx => idx !== firstCard);
        if (remainingCards.length === 0) {
            gameState.isComputerTurn = false;
            gameState.canFlip = true;
            return;
        }
        secondCard = remainingCards[Math.floor(Math.random() * remainingCards.length)];
    }
    
    // No need to remember here - checkMatch() now handles all learning
    
    // Flip first card
    const timeout1 = setTimeout(() => {
        flipCard(firstCard);
        gameState.flippedCards.push(firstCard);
        
        // Flip second card
        const timeout2 = setTimeout(() => {
            flipCard(secondCard);
            gameState.flippedCards.push(secondCard);
            
            // Check match
            const timeout3 = setTimeout(() => {
                checkMatch();
                gameState.isComputerTurn = false;
            }, 1000);
            gameState.activeTimeouts.push(timeout3);
        }, 800);
        gameState.activeTimeouts.push(timeout2);
    }, 500);
    gameState.activeTimeouts.push(timeout1);
}

function endGame() {
    const finalPlayer1Name = document.getElementById('player1Name').textContent;
    const finalPlayer2Name = document.getElementById('player2Name').textContent;
    
    document.getElementById('finalPlayer1Name').textContent = finalPlayer1Name;
    document.getElementById('finalPlayer2Name').textContent = finalPlayer2Name;
    document.getElementById('finalPlayer1Score').textContent = gameState.scores.player1;
    document.getElementById('finalPlayer2Score').textContent = gameState.scores.player2;
    
    const winnerText = document.getElementById('winnerText');
    if (gameState.scores.player1 > gameState.scores.player2) {
        winnerText.textContent = 'You win!';
        updateHostMessage("Congratulations! You won!");
    } else if (gameState.scores.player2 > gameState.scores.player1) {
        winnerText.textContent = `${finalPlayer2Name} Wins!`;
        updateHostMessage("Good try! Want to play again?");
    } else {
        winnerText.textContent = "It's a tie!";
        updateHostMessage("Amazing! You both tied!");
    }
    
    document.getElementById('gameScreen').style.display = 'none';
    document.getElementById('gameOverScreen').style.display = 'block';
}

function resetToSetup() {
    // Clear all pending timeouts
    gameState.activeTimeouts.forEach(timeout => clearTimeout(timeout));
    gameState.activeTimeouts = [];
    
    gameState.canFlip = true;
    gameState.isComputerTurn = false;
    
    updateHostMessage("Welcome back! Choose your game settings to begin...");
    
    document.getElementById('gameScreen').style.display = 'none';
    document.getElementById('waitingScreen').style.display = 'none';
    document.getElementById('gameOverScreen').style.display = 'none';
    document.getElementById('setupScreen').style.display = 'block';
}
