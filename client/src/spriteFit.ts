/**
 * Wave 42 抠图等比例放大贴近卡框：
 * 先按 alpha 包围盒 trim 掉透明边距（spriteBbox.generated.ts 预计算），
 * 再等比例缩放使人物包围盒尽量贴满卡框——高贴满优先（占卡高 94%）、
 * 宽不超框（占卡宽 ≤96%）、贴底居中。普通人/sprite30/主角统一；
 * 空白卡不走这里（整图 cover）。无包围盒数据时返回 undefined，回退 contain。
 */
import type { CSSProperties } from "react";
import { SPRITE_BBOX } from "./spriteBbox.generated";

export function spriteFitStyle(
  spriteId: string,
  containerAspect = 3 / 4,
  targetHeight = 0.94,
  targetWidth = 0.96,
): CSSProperties | undefined {
  const bbox = SPRITE_BBOX[spriteId];
  if (!bbox) return undefined;
  const [x0, y0, x1, y1, imgAspect] = bbox;
  const bw = Math.max(0.05, x1 - x0);
  const bh = Math.max(0.05, y1 - y0);
  // t = 图片显示宽 / 卡宽；人物高占比 = bh * t * containerAspect / imgAspect
  const tByHeight = (targetHeight * imgAspect) / (bh * containerAspect);
  const tByWidth = targetWidth / bw;
  const t = Math.min(tByHeight, tByWidth);
  const cx = (x0 + x1) / 2;
  return {
    position: "absolute",
    width: `${(t * 100).toFixed(2)}%`,
    height: "auto",
    maxWidth: "none",
    left: `${((0.5 - cx * t) * 100).toFixed(2)}%`,
    // top 百分比相对卡高：人物包围盒底边贴卡底
    top: `${((1 - (y1 * t * containerAspect) / imgAspect) * 100).toFixed(2)}%`,
    right: "auto",
    bottom: "auto",
    objectFit: "fill",
  };
}
