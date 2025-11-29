export interface Point {
  x: number;
  y: number;
}

export interface LevelData {
  width: number;
  height: number;
  start: Point;
  end: Point;
  validCells: boolean[][]; // 标记哪些格子是必须经过的
  totalValidCount: number;
}

export enum GameStatus {
  PLAYING,
  WON,
}

// 用于比较两个点是否相同
export const isSamePoint = (p1: Point, p2: Point) => p1.x === p2.x && p1.y === p2.y;