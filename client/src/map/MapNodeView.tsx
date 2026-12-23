/**
 * Wave 9 通用嵌套地图视图：任意层级递归（大世界→区→大地点→内部→楼层→房门）。
 * 底图按布局 JSON 程序化渲染（地形/道路/建筑块按类型着色），
 * 即 Wave 10 生图草稿；左上返回箭头逐级返回上一层（Wave 29 取消面包屑快捷方式）。
 * 热点点击开卡片：可继续进入的节点显示「进入」，场景显示「前往」走交通面板。
 */
import { useEffect, useState } from "react";
import { api, type ApiResponse } from "../api";
import { timeOfDay } from "../backdrops";
import { useAssetImage } from "../imageCache";
import { usePanZoom, type MapViewState } from "./usePanZoom";


/** Wave 25：去掉 +/− 缩放按钮（手势缩放），只留极小定位钮（Wave49 自 CityMap 迁入） */
function MapControls({ onLocate }: { onLocate: () => void }) {
  return (
    <div className="map-controls map-controls-slim">
      <button aria-label="定位我" onClick={onLocate}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3.2" />
          <path d="M12 2.5v3.4M12 18.1v3.4M2.5 12h3.4M18.1 12h3.4" />
        </svg>
      </button>
    </div>
  );
}

export type MapNodeViewData = ApiResponse<typeof api, "getMapNode">;
export type MapChild = MapNodeViewData["children"][number];

export const MAP_TYPE_LABELS: Record<string, string> = {
  world: "大世界",
  district: "片区",
  compound: "小区",
  campus: "大学校园",
  hospital_place: "医院",
  mall_place: "购物中心",
  school_place: "学校",
  gov_place: "政务场所",
  factory_place: "工厂",
  logistics_place: "物流园区",
  hotel_place: "酒店",
  office_place: "写字楼",
  stadium_place: "体育场馆",
  library_place: "图书馆",
  supermarket_place: "超市",
  building: "居民楼",
  building_floor: "楼层",
  household_door: "住户",
  compound_shop: "小区商铺",
  property_center: "物业服务中心",
  express_locker: "快递柜",
  parking_lot: "停车场",
  hospital_ward: "住院部",
  hospital_emergency: "急诊科",
  pharmacy: "药店",
  mall_floor: "商场楼层",
  commercial_street: "商业街",
  alley: "街巷",
  residential_gate: "小区门口",
  residential_building: "居民楼",
  residence_interior: "住处",
  residential_corner: "小区角落",
  campus_gate: "校门",
  campus_path: "校园小道",
  dormitory: "宿舍楼",
  canteen: "食堂",
  classroom: "教学楼",
  convenience_store: "便利店",
  office: "办公场所",
  hospital: "医院",
  gov: "政务场所",
  bank: "银行",
  mall: "购物中心",
  supermarket: "超市",
  library: "图书馆",
  park: "公园",
  plaza: "广场",
  stadium: "体育场馆",
  bus_stop: "公交站",
  restaurant: "餐馆",
  cafe: "咖啡馆",
  milk_tea: "奶茶店",
  internet_cafe: "网吧",
  billiards: "台球厅",
  bar: "酒吧",
  factory: "工厂门口",
  factory_zone: "厂区",
  logistics: "物流园门口",
  logistics_zone: "仓储区",
  rural: "田园农庄",
  village_gate: "村口",
  school_gate: "学校门口",
  primary_school: "小学",
  middle_school: "初中",
  high_school: "高中",
  vocational_school: "职校",
  university_gate: "大学校门",
  office_lobby: "写字楼大堂",
  hotel: "酒店",
};

const TERRAIN_FILL: Record<string, string> = {
  city: "#e9e2d2",
  compound: "#e6ead9",
  campus: "#e2ecdc",
  hospital: "#e8e6da",
  mall: "#eee3d4",
  school: "#e4ead8",
  indoor: "#efe8da",
  village: "#e6ecd4",
};

function blockFill(type: string): string {
  if (type.includes("park") || type.includes("green")) return "#a9c48f";
  if (type.includes("hospital") || type.includes("pharmacy")) return "#d9e4dd";
  if (type.includes("school") || type.includes("classroom") || type.includes("dormitory") || type.includes("campus")) return "#d8dfc2";
  if (type.includes("mall") || type.includes("shop") || type.includes("commercial") || type.includes("supermarket") || type.includes("restaurant")) return "#e8c9a8";
  if (type.includes("gov") || type.includes("office")) return "#c9d2dc";
  if (type.includes("building") || type.includes("residential") || type.includes("household")) return "#ddc7b4";
  if (type.includes("parking") || type.includes("plaza")) return "#cfc8ba";
  if (type.includes("water")) return "#a8c8dc";
  return "#e0d5c0";
}

/** 布局 JSON 程序化底图（Wave 10 草稿同一数据源） */
function LayoutSvg({ data }: { data: MapNodeViewData }) {
  const { layout } = data;
  return (
    <svg className="map-fallback" viewBox="0 0 1000 1000" preserveAspectRatio="xMidYMid slice" aria-hidden="true">
      <rect x="0" y="0" width="1000" height="1000" fill={TERRAIN_FILL[layout.terrain] ?? TERRAIN_FILL.city} />
      {layout.blocks.map(([x, y, w, h, type], i) => (
        <rect
          key={i}
          x={x * 1000}
          y={y * 1000}
          width={w * 1000}
          height={h * 1000}
          rx="14"
          fill={blockFill(type)}
          opacity="0.85"
        />
      ))}
      {layout.roads.map(([x1 = 0, y1 = 0, x2 = 0, y2 = 0, width = 0.03], i) => (
        <line
          key={i}
          x1={x1 * 1000}
          y1={y1 * 1000}
          x2={x2 * 1000}
          y2={y2 * 1000}
          stroke="#f7f2e4"
          strokeWidth={width * 1000}
          strokeLinecap="round"
        />
      ))}
    </svg>
  );
}

/**
 * Wave 10 写实底图层：大世界九瓦片拼合（全部就绪才显示）、区图/小地图单张填充；
 * 资产缺失时不渲染，露出下层程序化布局底图。图片经 getAssetUrl + IndexedDB 缓存。
 */
function MapAssetLayer({ keys }: { keys: string[] }) {
  // 九瓦片拼合（大世界旧图回退）；其余多键为回退链，逆序堆叠（首键在最上层）
  if (keys.length > 1 && keys[0]!.startsWith("map_tile_")) return <MapTileLayer keys={keys} />;
  return (
    <>
      {[...keys].reverse().map((k) => (
        <MapSingleImage key={k} assetKey={k} />
      ))}
    </>
  );
}

/** Wave 21/24：回退链垫底、新图覆盖（新图未导入时自动露出旧图，无需判 missing） */
function MapAssetStack({ primary, fallback }: { primary: string[]; fallback: string[] }) {
  return (
    <>
      <MapAssetLayer keys={fallback} />
      <MapAssetLayer keys={primary} />
    </>
  );
}

const CATEGORY_ICON: Record<string, string> = {
  commercial: "M4 7h16l-1.2 12.2a1.8 1.8 0 0 1-1.8 1.6H7a1.8 1.8 0 0 1-1.8-1.6L4 7Zm4 0a4 4 0 0 1 8 0",
  residential: "M4 11.5 12 4l8 7.5M6.5 9.5V20h11V9.5",
  public: "M4 20h16M5 20V9m4.7 11V9m4.6 11V9M19 20V9M3 9l9-5 9 5Z",
  transport: "M5 16V6a3 3 0 0 1 3-3h8a3 3 0 0 1 3 3v10m-14 0h14m-14 0-1.5 4M19 16l1.5 4M8.5 13h.01M15.5 13h.01M5 10h14",
  other: "M12 21s-6.5-5.4-6.5-10.4a6.5 6.5 0 0 1 13 0C18.5 15.6 12 21 12 21Zm0-8.2a2.3 2.3 0 1 0 0-4.6 2.3 2.3 0 0 0 0 4.6Z",
};
function CategoryIcon({ category }: { category: string }) {
  return (
    <svg className="map-cat-icon" width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d={CATEGORY_ICON[category] ?? CATEGORY_ICON.other} />
    </svg>
  );
}

function MapSingleImage({ assetKey }: { assetKey: string }) {
  const url = useAssetImage(assetKey);
  if (!url) return null;
  return <img className="map-asset-fill map-asset-img" src={url} alt="" draggable={false} decoding="async" />;
}

function MapTileLayer({ keys }: { keys: string[] }) {
  const [loaded, setLoaded] = useState<Record<string, string>>({});
  const allReady = keys.every((k) => loaded[k]);
  return (
    <div className="map-tiles" aria-hidden="true">
      {keys.map((k) => (
        <MapTile
          key={k}
          assetKey={k}
          visible={allReady}
          onUrl={(url) => setLoaded((prev) => (prev[k] === url ? prev : { ...prev, [k]: url }))}
        />
      ))}
    </div>
  );
}

function MapTile({ assetKey, visible, onUrl }: { assetKey: string; visible: boolean; onUrl: (url: string) => void }) {
  const url = useAssetImage(assetKey);
  useEffect(() => {
    if (url) onUrl(url);
  }, [url, onUrl]);
  if (!url || !visible) return <span className="map-tile" />;
  return <img className="map-tile map-asset-img" src={url} alt="" draggable={false} decoding="async" />;
}

export function MapNodeView({
  data,
  minute,
  busy,
  initialView,
  onViewChange,
  onOpenNode,
  onGo,
  onClose,
}: {
  data: MapNodeViewData;
  minute: number;
  busy: boolean;
  initialView: MapViewState | null;
  onViewChange: (view: MapViewState) => void;
  onOpenNode: (nodeId: string) => void;
  onGo: (sceneId: string) => void;
  onClose: () => void;
}) {
  const [selected, setSelected] = useState<MapChild | null>(null);
  const current = data.children.find((c) => c.current);
  const pz = usePanZoom({
    minScale: 1,
    maxScale: 3,
    worldRatio: 1,
    initialView,
    focus: current ? { x: current.x, y: current.y } : null,
    onViewChange,
  });
  // Wave 42：圆点点击展开白框名牌 / 取消选中恢复圆点，锚点随选中态重排
  const { refresh } = pz;
  useEffect(() => {
    refresh();
  }, [selected, refresh]);

  return (
    <div
      className="map-screen"
      ref={pz.viewportRef}
      {...pz.handlers}
      onClick={(e) => {
        // Wave 43：地点卡无 X，点地图空白/别处关闭（拖动不误关，点名牌/卡/控件不关）
        if (pz.wasDragged()) return;
        if ((e.target as HTMLElement).closest(".map-hotspot, .map-card, .map-top, .map-controls")) return;
        setSelected(null);
      }}
    >
      <div className="map-world" ref={pz.worldRef}>
        <LayoutSvg data={data} />
        <MapAssetStack primary={data.mapAssetKeys ?? []} fallback={data.mapAssetFallbackKeys ?? []} />
      </div>
      <div className={`map-tint tod-${timeOfDay(minute)}`} />
      <div className="map-labels" ref={pz.labelsRef}>
        {data.children.map((child) => (
          <button
            key={child.nodeId}
            className={`map-label-pos map-hotspot cat-${child.category} ${child.hasChildren ? "enterable" : ""} ${child.visited ? "visited" : ""} ${child.current ? "here" : ""} ${
              selected?.nodeId === child.nodeId ? "sel" : ""
            }`}
            aria-label={child.name}
            data-mx={child.x}
            data-my={child.y}
            data-prio={child.current ? 0 : child.hasChildren ? 1 : child.visited ? 2 : 3}
            onClick={() => {
              if (pz.wasDragged()) return;
              setSelected(child);
            }}
          >
            {child.current && <i className="map-player-halo" aria-hidden="true" />}
            <span className="map-bubble">
              <CategoryIcon category={child.category} />
              <span className="map-bubble-name">{child.name}</span>
              {child.visited && !child.current && <i className="map-visited-mark" aria-label="到访过">✓</i>}
            </span>
            <i className="map-pointer" aria-hidden="true" />
            <i className="map-dot" />
            <span className="map-dot-icon" aria-hidden="true">
              <CategoryIcon category={child.category} />
            </span>
          </button>
        ))}
      </div>
      <header className="map-top map-top-slim">
        <button
          className="icon-btn"
          onClick={() => (data.parent ? onOpenNode(data.parent.id) : onClose())}
          aria-label={data.parent ? "返回上一层" : "关闭地图"}
        >
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
        <div className="map-title map-title-slim">
          <h1>{data.node.name}</h1>
        </div>
      </header>
      {/* Wave 29：面包屑快捷方式取消，左上返回箭头逐级返回上一层 */}
      <MapControls onLocate={pz.locate} />
      {selected && (
        <div className="map-card map-card-slim">
          <div className="map-card-info">
            <b>{selected.name}</b>
            <span>
              {MAP_TYPE_LABELS[selected.type] ?? selected.type}
              {selected.current ? " · 在这里" : selected.visited ? " · 到访过" : ""}
              {selected.minutes !== null && selected.minutes > 0 ? ` · 步行 ${selected.minutes} 分` : ""}
            </span>
          </div>
          <div className="map-card-actions">
            {selected.hasChildren && (
              <button className="btn-ghost map-go" disabled={busy} onClick={() => onOpenNode(selected.nodeId)}>
                进入
              </button>
            )}
            {selected.sceneId &&
              (selected.sceneId === data.playerSceneId ? (
                <button className="btn-gold map-go" disabled>
                  你在这里
                </button>
              ) : (
                <button
                  className="btn-gold map-go"
                  disabled={busy}
                  onClick={() => onGo(selected.sceneId!)}
                >
                  去这里
                </button>
              ))}
          </div>
        </div>
      )}
    </div>
  );
}
