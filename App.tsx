import React, { useState, useEffect } from 'react';
import { LevelData } from './types';
import { generateLevel } from './utils/levelGenerator';
import GameBoard from './components/GameBoard';
import { Cpu, Radio, ShieldCheck, Terminal } from 'lucide-react';

const App: React.FC = () => {
  const [levelIndex, setLevelIndex] = useState(1);
  const [levelData, setLevelData] = useState<LevelData | null>(null);
  const [showWinModal, setShowWinModal] = useState(false);

  // 难度曲线配置
  const getLevelConfig = (level: number) => {
    if (level <= 3) return { width: 3, height: 3, density: 0.6 };
    if (level <= 6) return { width: 4, height: 4, density: 0.6 };
    if (level <= 10) return { width: 4, height: 4, density: 0.8 };
    if (level <= 15) return { width: 5, height: 5, density: 0.7 };
    return { width: 6, height: 6, density: 0.8 };
  };

  const generateNewLevel = () => {
    const config = getLevelConfig(levelIndex);
    const newLevel = generateLevel(config.width, config.height, config.density);
    setLevelData(newLevel);
    setShowWinModal(false);
  };

  useEffect(() => {
    generateNewLevel();
  }, [levelIndex]);

  const handleLevelComplete = () => {
    setShowWinModal(true);
    setTimeout(() => {
      setLevelIndex(prev => prev + 1);
    }, 1500); // 给粒子动画留出时间
  };

  const handleReset = () => {
    if (levelData) {
      setLevelData({ ...levelData }); 
    }
  };

  return (
    <div className="min-h-screen flex flex-col items-center py-6 px-4 relative font-sans selection:bg-cyan-500/30">
      
      {/* 动态背景层 */}
      <div className="absolute inset-0 bg-cyber-grid opacity-30 pointer-events-none animate-pulse"></div>
      <div className="absolute inset-0 bg-gradient-to-b from-transparent via-transparent to-cyan-900/10 pointer-events-none"></div>

      {/* 顶部 HUD 栏 */}
      <header className="w-full max-w-lg flex justify-between items-end mb-8 relative z-10 border-b border-cyan-900/50 pb-4">
        <div className="flex items-center gap-3">
           <div className="relative">
             <div className="absolute inset-0 bg-cyan-500 blur-md opacity-20"></div>
             <Terminal size={28} className="text-cyan-400 relative z-10" />
           </div>
           <div>
             <h1 className="text-xs font-bold text-cyan-600 uppercase tracking-[0.2em]">System.Link</h1>
             <p className="text-xl font-black text-neon-cyan leading-none tracking-tighter">NEURO_PATH</p>
           </div>
        </div>
        
        <div className="text-right">
            <div className="flex items-center justify-end gap-2 text-pink-500 mb-1">
              <span className="w-2 h-2 bg-pink-500 rounded-full animate-ping"></span>
              <p className="text-[10px] font-bold uppercase tracking-widest">Live Feed</p>
            </div>
            <p className="text-2xl font-black text-white font-mono">LVL <span className="text-neon-pink">{levelIndex.toString().padStart(2, '0')}</span></p>
        </div>
      </header>

      {/* 游戏区域 */}
      <main className="flex-1 w-full flex flex-col items-center justify-start relative z-10">
        {levelData ? (
          <GameBoard 
            levelData={levelData} 
            onLevelComplete={handleLevelComplete}
            onReset={handleReset}
          />
        ) : (
          <div className="text-cyan-500 font-mono mt-20 flex flex-col items-center gap-4">
             <Cpu className="animate-spin" size={32} />
             <span className="animate-pulse tracking-widest">INITIALIZING...</span>
          </div>
        )}
      </main>

      {/* 胜利弹窗 - 赛博朋克风格 */}
      {showWinModal && (
        <div className="absolute inset-0 z-50 flex items-center justify-center bg-black/80 backdrop-blur-sm">
          <div className="relative bg-black border border-cyan-500 p-8 w-full max-w-xs text-center shadow-[0_0_50px_rgba(0,243,255,0.2)] transform scale-100 animate-pop-in">
             
             {/* 装饰线条 */}
             <div className="absolute top-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-cyan-500 to-transparent"></div>
             <div className="absolute bottom-0 left-0 w-full h-1 bg-gradient-to-r from-transparent via-pink-500 to-transparent"></div>

             <div className="mb-6 flex justify-center">
               <ShieldCheck size={64} className="text-green-400 drop-shadow-[0_0_10px_rgba(74,222,128,0.8)]" />
             </div>
             
             <h2 className="text-3xl font-black text-white mb-2 tracking-widest glitch-hover">ACCESS GRANTED</h2>
             <p className="text-cyan-500/70 font-mono text-xs uppercase tracking-[0.2em] mb-6">Security Protocol Bypassed</p>
             
             <div className="w-full bg-slate-900 h-1 relative overflow-hidden">
                <div className="absolute inset-0 bg-cyan-400 shadow-[0_0_10px_#00f3ff] animate-[width_1.5s_ease-in-out_infinite]" style={{width: '100%'}}></div>
             </div>
             
             <p className="mt-4 text-[10px] text-slate-500 font-mono">Loading Next Node...</p>
          </div>
        </div>
      )}
    </div>
  );
};

export default App;