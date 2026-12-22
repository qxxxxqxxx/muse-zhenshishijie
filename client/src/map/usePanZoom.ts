/**
 * 地图拖动/缩放手势（Wave 3）：单指拖、双指捏合、双击放大、滚轮缩放。
 * 性能口径：手势过程只改 DOM transform（世界层 + HTML 标签层逐个定位），
 * 不 setState 整页重渲染；HTML 标签大小不随缩放变化（按归一化坐标换算屏幕位置）。
 * 世界为正方形：scale=1 时世界宽 = 视口宽 × worldRatio（城市 2 = 一屏看半幅宽）。
 */
import { useCallback, useEffect, useRef } from "react";

export interface MapViewState {
  scale: number;
  tx: number;
  ty: number;
}

interface PanZoomOptions {
  minScale: number;
  maxScale: number;
  worldRatio: number;
  initialView?: MapViewState | null;
  /** 初始/定位时居中的归一化坐标（0–1），缺省地图中心 */
  focus?: { x: number; y: number } | null;
  onViewChange?: (view: MapViewState) => void;
}

export function usePanZoom(opts: PanZoomOptions) {
  const viewportRef = useRef<HTMLDivElement | null>(null);
  const worldRef = useRef<HTMLDivElement | null>(null);
  const labelsRef = useRef<HTMLDivElement | null>(null);
  const viewRef = useRef<MapViewState>({ scale: opts.minScale, tx: 0, ty: 0 });
  const sizeRef = useRef({ vw: 0, vh: 0, world: 0 });
  const pointersRef = useRef(new Map<number, { x: number; y: number }>());
  const pinchRef = useRef<{ dist: number; midX: number; midY: number } | null>(null);
  const movedRef = useRef(0);
  // Wave 25 性能：rAF 合并 + 手势中只做 transform + 名牌尺寸缓存（消除每帧 offsetWidth 重排）
  const layoutTierRef = useRef(-1);
  const sizeCacheRef = useRef(new WeakMap<HTMLElement, { w: number; h: number }>());
  const optsRef = useRef(opts);
  optsRef.current = opts;

  const clampView = useCallback(() => {
    const { vw, vh, world } = sizeRef.current;
    const v = viewRef.current;
    const { minScale, maxScale } = optsRef.current;
    v.scale = Math.max(minScale, Math.min(maxScale, v.scale));
    const ws = world * v.scale;
    v.tx = ws <= vw ? (vw - ws) / 2 : Math.min(0, Math.max(vw - ws, v.tx));
    v.ty = ws <= vh ? (vh - ws) / 2 : Math.min(0, Math.max(vh - ws, v.ty));
  }, []);

  const apply = useCallback(() => {
    clampView();
    const { world } = sizeRef.current;
    const v = viewRef.current;
    // Wave 28 刚性锚定：世界层与名牌层同帧同步写入同一组整数像素平移，
    // 不走 rAF 延迟、不插值，拖拽时名牌与定位点相对地图零漂移。
    const tx = Math.round(v.tx);
    const ty = Math.round(v.ty);
    const worldEl = worldRef.current;
    if (worldEl) {
      worldEl.style.width = `${world}px`;
      worldEl.style.height = `${world}px`;
      worldEl.style.transform = `translate3d(${tx}px, ${ty}px, 0) scale(${v.scale})`;
    }
    const labelsEl = labelsRef.current;
    if (labelsEl) {
      const ws = world * v.scale;
      const els = Array.from(labelsEl.children) as HTMLElement[];
      // Wave 41 彻底刚性锚定：
      // 1) 气泡名牌以定位圆点为锚（translate(-50%,-100%)，圆点中心压在地点上），
      //    圆点图标/片区徽标以中心为锚；拖动中每帧只写同一组平移。
      // 2) 取消 --edge/--shift 避让偏移（松手重算会让气泡相对地点左右跳）；
      //    布局（分级/重叠降级）只在缩放档位变化时重算——平移时相对位置不变，
      //    拖动前后标签-地点偏移恒定，零漂移。
      const tier = v.scale < 1.35 ? 0 : v.scale < 2.1 ? 1 : 2; // 远/中/近
      if (tier !== layoutTierRef.current) {
        layoutTierRef.current = tier;
        labelsEl.dataset.zoomTier = String(tier);
        const sorted = [...els].sort(
          (a, b) => Number(a.dataset.prio ?? 3) - Number(b.dataset.prio ?? 3),
        );
        const kept: { x: number; y: number; w: number; h: number }[] = [];
        for (const el of sorted) {
          delete el.dataset.degraded;
          el.classList.remove("dot-only");
          el.style.setProperty("--shift", "0px");
          el.style.setProperty("--edge", "0px");
          if (!el.querySelector(".map-bubble")) continue;
          const mx = Number(el.dataset.mx ?? 0.5);
          const my = Number(el.dataset.my ?? 0.5);
          const cx = mx * ws;
          const cy = my * ws;
          const prio = Number(el.dataset.prio ?? 3);
          const force = el.classList.contains("sel") || el.classList.contains("here");
          const tierOk = els.length <= 14 || force || prio <= tier + 1;
          if (!tierOk) {
            el.dataset.degraded = "1";
            continue;
          }
          let cached = sizeCacheRef.current.get(el);
          if (!cached) {
            cached = { w: el.offsetWidth || 110, h: el.offsetHeight || 44 };
            sizeCacheRef.current.set(el, cached);
          }
          const w = Math.max(64, Math.min(cached.w, 210));
          const h = cached.h;
          const box = { x: cx - w / 2, y: cy - h, w, h };
          const hit = kept.some(
            (k) => box.x < k.x + k.w + 4 && box.x + box.w + 4 > k.x && box.y < k.y + k.h + 3 && box.y + box.h + 3 > k.y,
          );
          if (hit && !force) {
            el.dataset.degraded = "1";
          } else {
            kept.push(box);
          }
        }
      }
      for (const el of els) {
        const mx = Number(el.dataset.mx ?? 0.5);
        const my = Number(el.dataset.my ?? 0.5);
        // Wave 42：降级圆点被选中时展开白框名牌，按气泡锚定（圆点压地点）；取消选中恢复圆点中心锚定
        const bubbleAnchored =
          !!el.querySelector(".map-bubble") &&
          (el.dataset.degraded !== "1" || el.classList.contains("sel")) &&
          !el.classList.contains("dot-only");
        const anchor = bubbleAnchored ? "translate(-50%, -100%)" : "translate(-50%, -50%)";
        el.style.transform = `translate3d(${Math.round(tx + mx * ws)}px, ${Math.round(ty + my * ws)}px, 0) ${anchor}`;
      }
    }
  }, [clampView]);

  // Wave 28：手势位移同步写入 transform（与指针事件同帧），
  // 不再 rAF 延迟一帧，世界层与名牌层永远同速。
  const schedule = useCallback(() => {
    apply();
  }, [apply]);

  const emit = useCallback(() => {
    optsRef.current.onViewChange?.({ ...viewRef.current });
  }, []);

  const centerOn = useCallback(
    (focus: { x: number; y: number } | null | undefined, scale?: number) => {
      const { vw, vh, world } = sizeRef.current;
      const v = viewRef.current;
      if (scale !== undefined) v.scale = scale;
      const f = focus ?? { x: 0.5, y: 0.5 };
      v.tx = vw / 2 - f.x * world * v.scale;
      v.ty = vh / 2 - f.y * world * v.scale;
      apply();
    },
    [apply],
  );

  const zoomAt = useCallback(
    (px: number, py: number, nextScale: number) => {
      const v = viewRef.current;
      const { minScale, maxScale } = optsRef.current;
      const clamped = Math.max(minScale, Math.min(maxScale, nextScale));
      const ratio = clamped / v.scale;
      v.tx = px - (px - v.tx) * ratio;
      v.ty = py - (py - v.ty) * ratio;
      v.scale = clamped;
      apply();
    },
    [apply],
  );

  // 初始化尺寸与视角；尺寸变化时按比例保持位置
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const measure = (first: boolean) => {
      const rect = el.getBoundingClientRect();
      const prev = sizeRef.current;
      const world = Math.max(rect.width * optsRef.current.worldRatio, rect.height); // Wave19 cover 铺满，消上下空带
      sizeRef.current = { vw: rect.width, vh: rect.height, world };
      if (first) {
        const init = optsRef.current.initialView;
        if (init && Number.isFinite(init.scale)) {
          viewRef.current = { ...init };
          apply();
        } else {
          centerOn(optsRef.current.focus, optsRef.current.minScale);
        }
      } else if (prev.world > 0 && world > 0) {
        const k = world / prev.world;
        viewRef.current.tx *= k;
        viewRef.current.ty *= k;
        apply();
      }
    };
    measure(true);
    const ro = new ResizeObserver(() => measure(false));
    ro.observe(el);
    return () => ro.disconnect();
    // 只在挂载时初始化（组件以 key 区分城市/片区图）
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // 滚轮缩放（非 passive 才能 preventDefault，避免页面滚动）
  useEffect(() => {
    const el = viewportRef.current;
    if (!el) return;
    const onWheel = (e: WheelEvent) => {
      e.preventDefault();
      const rect = el.getBoundingClientRect();
      const factor = e.deltaY < 0 ? 1.12 : 1 / 1.12;
      zoomAt(e.clientX - rect.left, e.clientY - rect.top, viewRef.current.scale * factor);
      emit();
    };
    el.addEventListener("wheel", onWheel, { passive: false });
    return () => el.removeEventListener("wheel", onWheel);
  }, [zoomAt, emit]);

  const onPointerDown = useCallback((e: React.PointerEvent) => {
    (e.target as HTMLElement).setPointerCapture?.(e.pointerId);
    pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (pointersRef.current.size === 1) movedRef.current = 0;
    if (pointersRef.current.size === 2) {
      const [a, b] = Array.from(pointersRef.current.values());
      pinchRef.current = {
        dist: Math.hypot(a!.x - b!.x, a!.y - b!.y),
        midX: (a!.x + b!.x) / 2,
        midY: (a!.y + b!.y) / 2,
      };
    }
  }, []);

  const onPointerMove = useCallback(
    (e: React.PointerEvent) => {
      const prev = pointersRef.current.get(e.pointerId);
      if (!prev) return;
      const dx = e.clientX - prev.x;
      const dy = e.clientY - prev.y;
      pointersRef.current.set(e.pointerId, { x: e.clientX, y: e.clientY });
      const v = viewRef.current;
      if (pointersRef.current.size === 1) {
        movedRef.current += Math.abs(dx) + Math.abs(dy);
        v.tx += dx;
        v.ty += dy;
        schedule();
      } else if (pointersRef.current.size === 2 && pinchRef.current) {
        const [a, b] = Array.from(pointersRef.current.values());
        const dist = Math.hypot(a!.x - b!.x, a!.y - b!.y);
        const midX = (a!.x + b!.x) / 2;
        const midY = (a!.y + b!.y) / 2;
        const rect = viewportRef.current?.getBoundingClientRect();
        movedRef.current += Math.abs(midX - pinchRef.current.midX) + Math.abs(midY - pinchRef.current.midY);
        if (rect && pinchRef.current.dist > 0) {
          zoomAt(midX - rect.left, midY - rect.top, v.scale * (dist / pinchRef.current.dist));
          v.tx += midX - pinchRef.current.midX;
          v.ty += midY - pinchRef.current.midY;
          schedule();
        }
        pinchRef.current = { dist, midX, midY };
      }
    },
    [apply, zoomAt],
  );

  const endPointer = useCallback(
    (e: React.PointerEvent) => {
      pointersRef.current.delete(e.pointerId);
      if (pointersRef.current.size < 2) pinchRef.current = null;
      if (pointersRef.current.size === 0) {
        apply();
        emit();
      }
    },
    [apply, emit],
  );

  const onDoubleClick = useCallback(
    (e: React.MouseEvent) => {
      const rect = viewportRef.current?.getBoundingClientRect();
      if (!rect) return;
      const { minScale, maxScale } = optsRef.current;
      const v = viewRef.current;
      if (v.scale >= maxScale * 0.92) {
        centerOn(optsRef.current.focus, minScale);
      } else {
        zoomAt(e.clientX - rect.left, e.clientY - rect.top, v.scale * 1.6);
      }
      emit();
    },
    [centerOn, zoomAt, emit],
  );

  const zoomBy = useCallback(
    (factor: number) => {
      const { vw, vh } = sizeRef.current;
      zoomAt(vw / 2, vh / 2, viewRef.current.scale * factor);
      emit();
    },
    [zoomAt, emit],
  );

  const locate = useCallback(() => {
    centerOn(optsRef.current.focus);
    emit();
  }, [centerOn, emit]);

  /** 本次手势是否拖动过（点击标签前检查，防拖完误触） */
  const wasDragged = useCallback(() => movedRef.current > 8, []);

  /** Wave 42：选中态变化（圆点展开/收起名牌）后按新锚点重排标签位置 */
  const refresh = useCallback(() => {
    apply();
  }, [apply]);

  return {
    viewportRef,
    worldRef,
    labelsRef,
    refresh,
    handlers: {
      onPointerDown,
      onPointerMove,
      onPointerUp: endPointer,
      onPointerCancel: endPointer,
      onDoubleClick,
    },
    zoomBy,
    locate,
    wasDragged,
  };
}
