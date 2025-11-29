

import React, { useState, useCallback, useEffect } from 'react';
import { GameCanvas } from './components/GameCanvas';
import { UIOverlay } from './components/UIOverlay';
import { GameStatus, GameStats, Difficulty, SkinType } from './types';
import { MAX_LEVELS as CONST_MAX_LEVELS, LEVEL_DURATION_SEC } from './constants';
import { saveProgress, loadProgress, clearProgress } from './services/dbService';
import { setMuted } from './services/audioService';

function App() {
  const [status, setStatus] = useState<GameStatus>(GameStatus.MODE_SELECT);
  const [previousStatus, setPreviousStatus] = useState<GameStatus>(GameStatus.MODE_SELECT);
  const [difficulty, setDifficulty] = useState<Difficulty>('EASY');
  const [level, setLevel] = useState(1);
  const [stats, setStats] = useState<GameStats>({ 
    score: 0, eliminations: 0, timeSurvived: 0, level: 1, difficulty: 'EASY', timeLeft: LEVEL_DURATION_SEC 
  });
  const [hasSave, setHasSave] = useState(false);
  const [isMultiplayer, setIsMultiplayer] = useState(false);
  
  // Settings State
  const [isSettingsOpen, setIsSettingsOpen] = useState(false);
  const [soundEnabled, setSoundEnabled] = useState(true);
  const [playerSkin, setPlayerSkin] = useState<SkinType>('CLASSIC');

  // Track ammo for UI
  const [playerAmmo, setPlayerAmmo] = useState(0);
  const [playerAmmoType, setPlayerAmmoType] = useState<'NORMAL' | 'FREEZE' | null>(null);

  // Load progress on mount
  useEffect(() => {
    loadProgress().then((savedStats) => {
      if (savedStats && savedStats.level <= CONST_MAX_LEVELS) {
        setStats(savedStats);
        setLevel(savedStats.level);
        setDifficulty(savedStats.difficulty);
        setHasSave(true);
        // Default to MODE_SELECT so user can choose Single or Multi, but UI will show "Continue" in Difficulty screen
        setStatus(GameStatus.MODE_SELECT);
      }
    });
  }, []);

  const handleSelectMode = (mode: 'SINGLE' | 'MULTI') => {
    if (mode === 'SINGLE') {
       setIsMultiplayer(false);
       setStatus(GameStatus.MENU);
    } else {
       // handled via callback for connection success
    }
  };

  const handleMultiplayerStart = () => {
    setIsMultiplayer(true);
    setDifficulty('HARD'); // Default difficulty for multiplayer
    setStats({ score: 0, eliminations: 0, timeSurvived: 0, level: 1, difficulty: 'HARD', timeLeft: 9999, isMultiplayer: true });
    setStatus(GameStatus.PLAYING);
  };

  const handleSelectDifficulty = (diff: Difficulty) => {
    if (hasSave && stats.difficulty === diff) {
       setStatus(GameStatus.PLAYING);
    } else {
      // New Game
      const newStats = { score: 0, eliminations: 0, timeSurvived: 0, level: 1, difficulty: diff, timeLeft: LEVEL_DURATION_SEC };
      setDifficulty(diff);
      setLevel(1);
      setStats(newStats);
      setStatus(GameStatus.PLAYING);
      saveProgress(newStats); 
    }
  };

  const handleLevelComplete = useCallback((currentStats: GameStats) => {
    setStats(currentStats);
    
    if (difficulty === 'IMPOSSIBLE') {
       setStatus(GameStatus.VICTORY);
       clearProgress(); 
       return;
    }

    if (level >= CONST_MAX_LEVELS) {
      setStatus(GameStatus.VICTORY);
      clearProgress(); 
    } else {
      setStatus(GameStatus.LEVEL_COMPLETE);
      saveProgress(currentStats); 
    }
  }, [level, difficulty]);

  const handleNextLevel = () => {
    const nextLevel = level + 1;
    setLevel(nextLevel);
    const nextStats = { ...stats, level: nextLevel, timeLeft: LEVEL_DURATION_SEC };
    setStats(nextStats);
    saveProgress(nextStats);
    setStatus(GameStatus.PLAYING);
  };

  const handleRestart = () => {
    clearProgress();
    setHasSave(false);
    setIsMultiplayer(false);
    setStatus(GameStatus.MODE_SELECT);
    setStats({ score: 0, eliminations: 0, timeSurvived: 0, level: 1, difficulty: 'EASY', timeLeft: LEVEL_DURATION_SEC });
  };

  const handleResetProgress = () => {
    clearProgress();
    setHasSave(false);
    setStatus(GameStatus.MODE_SELECT);
    setStats({ score: 0, eliminations: 0, timeSurvived: 0, level: 1, difficulty: 'EASY', timeLeft: LEVEL_DURATION_SEC });
  };

  const handleGameOver = useCallback((finalStats: GameStats) => {
    setStats(finalStats);
    setStatus(GameStatus.GAME_OVER);
    clearProgress(); 
    setHasSave(false);
  }, []);

  const handleStatsUpdate = useCallback((newStats: GameStats) => {
    setStats(newStats);
  }, []);
  
  useEffect(() => {
    const onAmmoUpdate = (e: CustomEvent) => {
      setPlayerAmmo(e.detail.ammo);
      setPlayerAmmoType(e.detail.ammoType);
    };
    window.addEventListener('player-ammo', onAmmoUpdate as any);
    return () => window.removeEventListener('player-ammo', onAmmoUpdate as any);
  }, []);

  const handleFire = () => {
    window.dispatchEvent(new Event('trigger-fire'));
  };

  // Settings Handlers
  const handleOpenSettings = () => {
    setPreviousStatus(status);
    if (status === GameStatus.PLAYING) {
      setStatus(GameStatus.PAUSED);
    }
    setIsSettingsOpen(true);
  };

  const handleCloseSettings = () => {
    setIsSettingsOpen(false);
    if (previousStatus === GameStatus.PLAYING) {
      setStatus(GameStatus.PLAYING);
    }
  };

  const handleToggleSound = () => {
    const newState = !soundEnabled;
    setSoundEnabled(newState);
    setMuted(!newState);
  };

  return (
    <div className="relative w-screen h-screen bg-gray-950 overflow-hidden select-none">
      {/* Key prop ensures GameCanvas resets completely when level changes or game restarts */}
      <GameCanvas 
        key={`${level}-${difficulty}-${status === GameStatus.PLAYING ? 'play' : 'stop'}-${isMultiplayer ? 'multi' : 'single'}`}
        status={status}
        difficulty={difficulty}
        level={level}
        playerSkin={playerSkin}
        onGameOver={handleGameOver}
        onLevelComplete={handleLevelComplete}
        onStatsUpdate={handleStatsUpdate}
        onGameEvent={() => {}} 
        isMultiplayer={isMultiplayer}
      />
      
      <UIOverlay 
        status={status}
        stats={stats}
        currentAmmo={playerAmmo}
        currentAmmoType={playerAmmoType}
        onSelectMode={handleSelectMode}
        onSelectDifficulty={handleSelectDifficulty}
        onNextLevel={handleNextLevel}
        onRestart={handleRestart}
        onFire={handleFire}
        hasSave={hasSave && (status === GameStatus.MENU || status === GameStatus.MODE_SELECT)}
        onResetSave={handleResetProgress}
        onOpenSettings={handleOpenSettings}
        onCloseSettings={handleCloseSettings}
        onToggleSound={handleToggleSound}
        onSelectSkin={setPlayerSkin}
        isSettingsOpen={isSettingsOpen}
        soundEnabled={soundEnabled}
        playerSkin={playerSkin}
        onMultiplayerStart={handleMultiplayerStart}
      />
    </div>
  );
}

export default App;