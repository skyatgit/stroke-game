import React, { useState, useEffect, useRef, useCallback } from 'react';
import { Point, LevelData, isSamePoint, GameStatus } from '../types';
import { RotateCw, SkipForward, ShieldCheck } from 'lucide-react';

interface GameBoardProps {
  levelData: LevelData;
  onLevelComplete: () => void;
  onReset: () => void;
}

// 粒子类定义
class Particle {
  x: number;
  y: number;
  vx: number;
  vy: number;
  life: number;
  color: string;
  size: number;

  constructor(x: number, y: number, color: string) {
    this.x = x;
    this.y = y;
    const angle = Math.random() * Math.PI * 2;
    const speed = Math.random() * 2 + 1;
    this.vx = Math.cos(angle) * speed;
    this.vy = Math.sin(angle) * speed;
    this.life = 1.0;
    this.color = color;
    this.size = Math.random() * 3 + 1;
  }

  update() {
    this.x += this.vx;
    this.y += this.vy;
    this.life -= 0.05; // 加快消失速度
    this.size *= 0.90;
  }

  draw(ctx: CanvasRenderingContext2D) {
    ctx.globalAlpha = this.life;
    ctx.fillStyle = this.color;
    ctx.beginPath();
    ctx.arc(this.x, this.y, this.size, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = 1.0;
  }
}

const GameBoard: React.FC<GameBoardProps> = ({ levelData, onLevelComplete, onReset }) => {
  const [path, setPath] = useState<Point[]>([levelData.start]);
  const [status, setStatus] = useState<GameStatus>(GameStatus.PLAYING);
  const [isDragging, setIsDragging] = useState(false);
  const [dragPos, setDragPos] = useState<Point | null>(null); // 实时拖拽位置（浮点坐标）
  
  const gridRef = useRef<HTMLDivElement>(null);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const particlesRef = useRef<Particle[]>([]);
  const animationFrameRef = useRef<number>(0);

  // 初始化游戏状态
  useEffect(() => {
    setPath([levelData.start]);
    setStatus(GameStatus.PLAYING);
    setIsDragging(false);
    setDragPos(null);
    particlesRef.current = [];
  }, [levelData]);

  // 粒子动画循环
  useEffect(() => {
    const renderParticles = () => {
      const canvas = canvasRef.current;
      if (!canvas) return;
      const ctx = canvas.getContext('2d');
      if (!ctx) return;

      ctx.clearRect(0, 0, canvas.width, canvas.height);
      
      // 更新和绘制粒子
      for (let i = particlesRef.current.length - 1; i >= 0; i--) {
        const p = particlesRef.current[i];
        p.update();
        p.draw(ctx);
        if (p.life <= 0) {
          particlesRef.current.splice(i, 1);
        }
      }

      animationFrameRef.current = requestAnimationFrame(renderParticles);
    };

    renderParticles();
    return () => cancelAnimationFrame(animationFrameRef.current);
  }, []);

  // 触发粒子爆炸效果
  const spawnParticles = (x: number, y: number, color: string, count: number = 10) => {
    const gridEl = gridRef.current;
    if (!gridEl) return;
    
    // 计算格子的像素坐标
    const cellWidth = gridEl.clientWidth / levelData.width;
    const cellHeight = gridEl.clientHeight / levelData.height;
    const pixelX = (x + 0.5) * cellWidth;
    const pixelY = (y + 0.5) * cellHeight;

    for (let i = 0; i < count; i++) {
      particlesRef.current.push(new Particle(pixelX, pixelY, color));
    }
  };

  // 游戏胜利逻辑
  useEffect(() => {
    if (status === GameStatus.PLAYING) {
      const currentHead = path[path.length - 1];
      if (isSamePoint(currentHead, levelData.end) && path.length === levelData.totalValidCount) {
        setStatus(GameStatus.WON);
        setIsDragging(false);
        setDragPos(null); // 胜利时停止拖拽跟随
        // 胜利大爆炸
        spawnParticles(currentHead.x, currentHead.y, '#00f3ff', 50);
        spawnParticles(currentHead.x, currentHead.y, '#ff00ff', 50);
        setTimeout(onLevelComplete, 200); 
      }
    }
  }, [path, levelData, status, onLevelComplete]);

  // 处理移动 - 核心逻辑
  const handleMoveAttempt = useCallback((target: Point) => {
    if (status === GameStatus.WON) return;
    if (target.x < 0 || target.x >= levelData.width || target.y < 0 || target.y >= levelData.height) return;
    if (!levelData.validCells[target.y][target.x]) return;

    const currentHead = path[path.length - 1];
    
    // 如果没有移动，忽略
    if (isSamePoint(target, currentHead)) return;

    const isNeighbor = Math.abs(target.x - currentHead.x) + Math.abs(target.y - currentHead.y) === 1;
    const existingIndex = path.findIndex(p => isSamePoint(p, target));

    if (isNeighbor) {
      if (existingIndex === -1) {
        // 前进
        setPath(prev => [...prev, target]);
        spawnParticles(target.x, target.y, '#00f3ff', 8); // 增加粒子数量
        if (navigator.vibrate) navigator.vibrate(5);
      } 
      else if (existingIndex === path.length - 2) {
        // 后退
        setPath(prev => prev.slice(0, -1));
        spawnParticles(currentHead.x, currentHead.y, '#ff00ff', 5);
        if (navigator.vibrate) navigator.vibrate(5);
      }
    }
  }, [path, levelData, status]);

  // 获取浮点坐标 (0..width, 0..height) 用于SVG渲染
  const getNormalizedCoordinates = (clientX: number, clientY: number): Point | null => {
    if (!gridRef.current) return null;
    const rect = gridRef.current.getBoundingClientRect();
    
    // 允许稍微超出边界，提供更好的拖拽手感
    const x = (clientX - rect.left) / (rect.width / levelData.width);
    const y = (clientY - rect.top) / (rect.height / levelData.height);
    
    return { x, y };
  };

  // 获取整数网格坐标用于逻辑判定
  const getGridCoordinates = (normalized: Point): Point => {
    return {
      x: Math.floor(normalized.x),
      y: Math.floor(normalized.y)
    };
  };

  const handlePointerDown = (e: React.PointerEvent) => {
    e.preventDefault(); 
    const norm = getNormalizedCoordinates(e.clientX, e.clientY);
    if (!norm) return;

    const gridCoords = getGridCoordinates(norm);
    
    // 边界检查
    if (gridCoords.x < 0 || gridCoords.x >= levelData.width || gridCoords.y < 0 || gridCoords.y >= levelData.height) return;

    const currentHead = path[path.length - 1];
    
    // 点击头部或起点开始拖拽
    if (isSamePoint(gridCoords, currentHead)) {
      setIsDragging(true);
      setDragPos(norm);
    } 
    // 或者点击相邻格子直接移动
    else {
        const isNeighbor = Math.abs(gridCoords.x - currentHead.x) + Math.abs(gridCoords.y - currentHead.y) === 1;
        if(isNeighbor) {
             setIsDragging(true);
             setDragPos(norm);
             handleMoveAttempt(gridCoords);
        }
    }
  };

  const handlePointerMove = (e: React.PointerEvent) => {
    if (!isDragging) return;
    e.preventDefault();
    
    const norm = getNormalizedCoordinates(e.clientX, e.clientY);
    if (norm) {
      setDragPos(norm);
      const gridCoords = getGridCoordinates(norm);
      handleMoveAttempt(gridCoords);
    }
  };

  const handlePointerUp = () => {
    setIsDragging(false);
    setDragPos(null); // 释放时吸附回网格中心
  };

  // 设置Canvas尺寸
  useEffect(() => {
    if (gridRef.current && canvasRef.current) {
      canvasRef.current.width = gridRef.current.clientWidth;
      canvasRef.current.height = gridRef.current.clientHeight;
    }
  }, [levelData]);

  const currentHead = path[path.length - 1];

  // 生成 SVG 路径字符串 - 包含实时拖拽的尾巴
  const getSvgPathData = () => {
    if (path.length === 0) return "";
    
    let d = path.map((p, i) => {
      // 坐标映射到 0.5, 1.5, 2.5 ... 以匹配格子中心
      return `${i === 0 ? 'M' : 'L'} ${p.x + 0.5} ${p.y + 0.5}`;
    }).join(' ');

    // 如果正在拖拽，添加一条线连到当前鼠标位置
    if (isDragging && dragPos) {
      d += ` L ${dragPos.x} ${dragPos.y}`;
    }

    return d;
  };

  return (
    <div 
      className="flex flex-col items-center justify-center w-full max-w-lg mx-auto p-4 relative"
      onPointerUp={handlePointerUp}
      onPointerLeave={handlePointerUp}
    >
      {/* 游戏盘外框 (HUD风格) */}
      <div className="relative p-1 bg-gradient-to-br from-cyan-900 via-black to-purple-900 rounded-xl shadow-[0_0_30px_rgba(0,243,255,0.2)]">
        {/* 角落装饰 */}
        <div className="absolute -top-1 -left-1 w-4 h-4 border-t-2 border-l-2 border-[#00f3ff] z-20"></div>
        <div className="absolute -top-1 -right-1 w-4 h-4 border-t-2 border-r-2 border-[#00f3ff] z-20"></div>
        <div className="absolute -bottom-1 -left-1 w-4 h-4 border-b-2 border-l-2 border-[#ff00ff] z-20"></div>
        <div className="absolute -bottom-1 -right-1 w-4 h-4 border-b-2 border-r-2 border-[#ff00ff] z-20"></div>

        <div 
          ref={gridRef}
          className="relative bg-black/80 backdrop-blur-sm p-4 rounded-lg touch-none select-none overflow-hidden cursor-crosshair"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
        >
           {/* Canvas 粒子层 */}
           <canvas 
             ref={canvasRef}
             className="absolute inset-0 z-30 pointer-events-none w-full h-full"
           />

          <div 
            className="grid gap-0 relative" 
            style={{ 
              gridTemplateColumns: `repeat(${levelData.width}, minmax(0, 1fr))`,
              width: 'min(85vw, 340px)',
              height: 'min(85vw, 340px)',
            }}
          >
            {/* 1. 基础格子层 (背景) */}
            {Array.from({ length: levelData.height }).map((_, y) => (
              Array.from({ length: levelData.width }).map((_, x) => {
                const isValid = levelData.validCells[y][x];
                // 基础网格样式
                const cellBase = isValid 
                  ? "bg-slate-900/50 border border-slate-800/30" 
                  : "bg-transparent";

                return (
                  <div
                    key={`${x}-${y}`}
                    className={`relative flex items-center justify-center ${cellBase}`}
                  >
                      {/* 网格点装饰 (可选) */}
                      {isValid && <div className="w-1 h-1 rounded-full bg-slate-800/50" />}
                  </div>
                );
              })
            ))}
            
            {/* 2. SVG 路径层 (核心连线) - 位于格子之上，图标之下 */}
            <svg 
              className="absolute inset-0 w-full h-full pointer-events-none z-10"
              viewBox={`0 0 ${levelData.width} ${levelData.height}`}
              style={{ overflow: 'visible' }}
            >
                <defs>
                    <filter id="glow" x="-50%" y="-50%" width="200%" height="200%">
                        <feGaussianBlur stdDeviation="0.4" result="coloredBlur"/>
                        <feMerge>
                            <feMergeNode in="coloredBlur"/>
                            <feMergeNode in="SourceGraphic"/>
                        </feMerge>
                    </filter>
                </defs>
                {/* 底部宽辉光 - 增加宽度使其看起来更连贯 */}
                <path 
                    d={getSvgPathData()} 
                    fill="none" 
                    stroke="#00f3ff" 
                    strokeWidth="0.6" 
                    strokeLinecap="round" 
                    strokeLinejoin="round" 
                    opacity="0.2"
                    filter="blur(3px)"
                />
                {/* 核心亮线 - 稍微加粗 */}
                <path 
                    d={getSvgPathData()} 
                    fill="none" 
                    stroke="#00f3ff" 
                    strokeWidth="0.25" 
                    strokeLinecap="round" 
                    strokeLinejoin="round" 
                    filter="url(#glow)"
                    className="drop-shadow-[0_0_5px_#00f3ff]"
                />
                {/* 内部白芯 */}
                 <path 
                    d={getSvgPathData()} 
                    fill="none" 
                    stroke="#ffffff" 
                    strokeWidth="0.08" 
                    strokeLinecap="round" 
                    strokeLinejoin="round" 
                    opacity="0.9"
                />
            </svg>

            {/* 3. 起点和终点图标层 */}
             <div className="absolute inset-0 w-full h-full pointer-events-none z-20 grid gap-0"
                  style={{ 
                    gridTemplateColumns: `repeat(${levelData.width}, minmax(0, 1fr))`,
                  }}
             >
                {Array.from({ length: levelData.height }).map((_, y) => (
                    Array.from({ length: levelData.width }).map((_, x) => {
                        const isStart = isSamePoint({x, y}, levelData.start);
                        const isEnd = isSamePoint({x, y}, levelData.end);
                        
                        if (!isStart && !isEnd) return <div key={`icon-${x}-${y}`} />;

                        return (
                             <div key={`icon-${x}-${y}`} className="flex items-center justify-center relative">
                                {/* 起点：绿色全息环 */}
                                {isStart && (
                                <div className="w-[60%] h-[60%] border-2 border-[#00ff00] rounded-full shadow-[0_0_15px_#00ff00] flex items-center justify-center animate-pulse">
                                    <div className="w-2 h-2 bg-[#00ff00] rounded-full shadow-[0_0_10px_#00ff00]" />
                                </div>
                                )}

                                {/* 终点：红色故障环 - 移除所有跳动，仅保留呼吸 */}
                                {isEnd && (
                                <div className={`w-[60%] h-[60%] border-2 border-[#ff0055] rotate-45 flex items-center justify-center transition-all duration-300
                                    ${isSamePoint({x,y}, currentHead) ? 'bg-[#ff0055] shadow-[0_0_30px_#ff0055] scale-110' : 'shadow-[0_0_10px_#ff0055] opacity-80'}`}
                                >
                                    {!isSamePoint({x,y}, currentHead) && <div className="w-2 h-2 bg-[#ff0055] shadow-[0_0_10px_#ff0055]" />}
                                </div>
                                )}
                             </div>
                        )
                    })
                ))}
             </div>

            {/* 4. 实时跟随光标的“头部” (Spark) */}
            {isDragging && dragPos && (
                <div 
                className="absolute z-40 pointer-events-none flex items-center justify-center"
                style={{
                    width: '0',
                    height: '0',
                    // 将normalized坐标转换为百分比位置
                    left: `${(dragPos.x / levelData.width) * 100}%`,
                    top: `${(dragPos.y / levelData.height) * 100}%`,
                }}
                >
                <div className="relative">
                     {/* 明亮的头部光点 */}
                    <div className="absolute -translate-x-1/2 -translate-y-1/2 w-4 h-4 bg-white rounded-full shadow-[0_0_20px_#fff,0_0_40px_#00f3ff]"></div>
                    <div className="absolute -translate-x-1/2 -translate-y-1/2 w-8 h-8 border border-cyan-400/50 rounded-full animate-ping"></div>
                </div>
                </div>
            )}
            
            {/* 非拖拽时的头部 (停留在格子中心) */}
            {!isDragging && (
                 <div 
                 className="absolute z-40 pointer-events-none flex items-center justify-center transition-all duration-200"
                 style={{
                     width: `${100 / levelData.width}%`,
                     height: `${100 / levelData.height}%`,
                     left: 0,
                     top: 0,
                     transform: `translate(${currentHead.x * 100}%, ${currentHead.y * 100}%)`,
                 }}
                 >
                    <div className="w-[30%] h-[30%] bg-white rounded-full shadow-[0_0_20px_#fff,0_0_40px_#00f3ff] relative">
                    </div>
                 </div>
            )}

          </div>
        </div>
      </div>

      {/* 赛博朋克按钮组 */}
      <div className="flex gap-6 mt-10 w-full justify-center px-4">
        <button 
          onClick={onReset}
          className="group relative px-6 py-3 bg-slate-900 border border-slate-700 hover:border-cyan-500 text-cyan-500 hover:text-cyan-400 transition-all font-mono text-sm tracking-widest uppercase flex items-center gap-2 overflow-hidden clip-path-button"
          style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}
        >
          <div className="absolute inset-0 bg-cyan-500/10 translate-y-full group-hover:translate-y-0 transition-transform duration-300"></div>
          <RotateCw size={18} />
          <span>Reset</span>
        </button>
        
        <button 
          onClick={onLevelComplete}
          className="group relative px-6 py-3 bg-cyan-900/20 border border-cyan-500/50 hover:bg-cyan-500 hover:text-black hover:border-cyan-400 text-cyan-400 transition-all font-mono text-sm tracking-widest uppercase flex items-center gap-2 shadow-[0_0_15px_rgba(0,243,255,0.1)] hover:shadow-[0_0_25px_rgba(0,243,255,0.6)]"
          style={{ clipPath: 'polygon(10px 0, 100% 0, 100% calc(100% - 10px), calc(100% - 10px) 100%, 0 100%, 0 10px)' }}
        >
           <SkipForward size={18} />
          <span>Skip_Net</span>
        </button>
      </div>
    </div>
  );
};

export default GameBoard;