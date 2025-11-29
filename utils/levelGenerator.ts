import { Point, LevelData } from '../types';

/**
 * 使用随机DFS生成一个连通的一笔画路径
 * @param width 网格宽度
 * @param height 网格高度
 * @param minDensity 最小填充密度 (0.0 - 1.0)，密度越高越难
 */
export const generateLevel = (width: number, height: number, minDensity: number = 0.5): LevelData => {
  let bestLevel: LevelData | null = null;
  let maxPathLength = 0;
  
  // 目标路径长度
  const targetLength = Math.floor(width * height * minDensity);

  // 尝试多次生成，取最接近目标密度的结果
  // 增加尝试次数以确保能生成高质量的地图
  const maxAttempts = 20;

  for (let attempt = 0; attempt < maxAttempts; attempt++) {
    const grid = Array(height).fill(null).map(() => Array(width).fill(false));
    
    // 随机起点
    const start: Point = {
      x: Math.floor(Math.random() * width),
      y: Math.floor(Math.random() * height)
    };

    const path: Point[] = [start];
    grid[start.y][start.x] = true;

    let current = start;
    let stuck = false;

    // DFS 随机游走
    while (!stuck) {
      const neighbors = [
        { x: current.x, y: current.y - 1 }, // Up
        { x: current.x, y: current.y + 1 }, // Down
        { x: current.x - 1, y: current.y }, // Left
        { x: current.x + 1, y: current.y }, // Right
      ].filter(n => 
        n.x >= 0 && n.x < width && 
        n.y >= 0 && n.y < height && 
        !grid[n.y][n.x]
      );

      if (neighbors.length === 0) {
        stuck = true;
      } else {
        // 简单的启发式：如果有多个邻居，优先选择那些拥有较少自由邻居的邻居（防死胡同算法简化版），
        // 或者纯随机。为了保持形状随机性，我们这里主要还是随机，但为了增加长度，偶尔回溯。
        // 这里保持纯随机，靠多次尝试筛选最佳结果。
        const next = neighbors[Math.floor(Math.random() * neighbors.length)];
        grid[next.y][next.x] = true;
        path.push(next);
        current = next;
      }
    }

    // 评估这个关卡
    // 1. 路径长度是否足够
    // 2. 形状是否有趣 (这一点很难量化，但长度够长一般都不错)
    if (path.length >= targetLength) {
      // 找到了符合要求的关卡
      return {
        width,
        height,
        start,
        end: current,
        validCells: grid,
        totalValidCount: path.length
      };
    }

    // 记录最佳尝试，作为保底
    if (path.length > maxPathLength) {
      maxPathLength = path.length;
      bestLevel = {
        width,
        height,
        start,
        end: current,
        validCells: grid,
        totalValidCount: path.length
      };
    }
  }

  // 如果实在生成不出达到密度的，就返回最好的那个，避免无限循环
  // 递归重试一次，如果还是不行就返回
  if (!bestLevel) {
     return generateLevel(width, height, minDensity * 0.9);
  }

  return bestLevel;
};