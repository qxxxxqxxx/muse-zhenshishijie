/**
 * 片区独立地图（Wave 3 + Wave 6）：场景热点胶囊（到访淡色/当前高亮），
 * 点热点弹场景卡（名字/类型/前往）→ 前往开 Wave 2 交通面板；当前场景只显示「你在这里」。
 * Wave 6 每片区 20–100 个热点：默认只显示主要热点（+当前/到访/选中），
 * 可按生活/商业/公共筛选；「全部」时非主要热点只显示圆点，点圆点仍开场景卡。
 * 底图资产（district_map:<id>）未到位，走程序化 SVG 兜底。
 */
import { useState } from "react";
import { api, type ApiResponse } from "../api";
import { timeOfDay } from "../backdrops";
import { MapControls } from "./CityMap";
import { DistrictFallbackSvg } from "./mapFallback";
import { useAssetImage } from "../imageCache";
import { usePanZoom, type MapViewState } from "./usePanZoom";

export type DistrictMapView = ApiResponse<typeof api, "getDistrictMap">;
export type HotspotRow = DistrictMapView["hotspots"][number];

const TYPE_LABELS: Record<string, string> = {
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
  factory: "工厂",
  logistics: "物流园区",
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

type HotspotFilter = "major" | "life" | "commerce" | "public" | "all";
const FILTERS: Array<{ id: HotspotFilter; label: string }> = [
  { id: "major", label: "主要" },
  { id: "life", label: "生活" },
  { id: "commerce", label: "商业" },
  { id: "public", label: "公共" },
  { id: "all", label: "全部" },
];
const FILTER_TYPES: Record<Exclude<HotspotFilter, "major" | "all">, Set<string>> = {
  life: new Set([
    "residential_gate", "residential_building", "residence_interior", "residential_corner",
    "dormitory", "convenience_store", "supermarket", "canteen", "restaurant", "cafe",
    "milk_tea", "park", "rural", "village_gate", "alley", "campus_path",
  ]),
  commerce: new Set([
    "commercial_street", "mall", "supermarket", "convenience_store", "restaurant", "cafe",
    "milk_tea", "internet_cafe", "billiards", "bar", "hotel", "bank", "office", "office_lobby",
  ]),
  public: new Set([
    "hospital", "gov", "library", "park", "plaza", "stadium", "bus_stop", "school_gate",
    "primary_school", "middle_school", "high_school", "vocational_school", "university_gate",
    "campus_gate", "classroom", "factory", "logistics", "village_gate",
  ]),
};

export function DistrictMap({
  data,
  minute,
  busy,
  initialView,
  onViewChange,
  onBack,
  onGo,
}: {
  data: DistrictMapView;
  minute: number;
  busy: boolean;
  initialView: MapViewState | null;
  onViewChange: (view: MapViewState) => void;
  onBack: () => void;
  onGo: (sceneId: string) => void;
}) {
  const [selected, setSelected] = useState<HotspotRow | null>(null);
  const [filter, setFilter] = useState<HotspotFilter>("major");
  const districtImgUrl = useAssetImage(`district_map:${data.district.id}`);
  const current = data.hotspots.find((h) => h.current);
  const pz = usePanZoom({
    minScale: 1,
    maxScale: 3,
    worldRatio: 1.5,
    initialView,
    focus: current ? { x: current.x, y: current.y } : null,
    onViewChange,
  });

  const visibleHotspots = data.hotspots.filter((h) => {
    if (h.current || h.visited || selected?.sceneId === h.sceneId) return true;
    if (filter === "all") return true;
    if (filter === "major") return h.major;
    return FILTER_TYPES[filter].has(h.type);
  });

  return (
    <div className="map-screen" ref={pz.viewportRef} {...pz.handlers}>
      <div className="map-world" ref={pz.worldRef}>
        <DistrictFallbackSvg districtId={data.district.id} color={data.district.color} />
        {districtImgUrl && (
          <img className="map-asset-fill map-asset-img" src={districtImgUrl} alt="" draggable={false} />
        )}
      </div>
      <div className={`map-tint tod-${timeOfDay(minute)}`} />
      <div className="map-labels" ref={pz.labelsRef}>
        {visibleHotspots.map((h) => (
          <button
            key={h.sceneId}
            className={`map-label-pos map-hotspot ${h.visited ? "visited" : ""} ${h.current ? "here" : ""} ${
              selected?.sceneId === h.sceneId ? "sel" : ""
            } ${filter === "all" && !h.major && !h.current && !h.visited && selected?.sceneId !== h.sceneId ? "dot-only" : ""}`}
            aria-label={h.name}
            data-mx={h.x}
            data-my={h.y}
            style={{ ["--badge-color" as string]: data.district.color }}
            onClick={() => {
              if (pz.wasDragged()) return;
              setSelected(h);
            }}
          >
            <i className="map-dot" />
            <span>{h.name}</span>
            {h.current && <em>你在这里</em>}
          </button>
        ))}
      </div>
      <header className="map-top">
        <button className="icon-btn" onClick={onBack} aria-label="返回城市地图">
          <svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
            <path d="M15 18l-6-6 6-6" />
          </svg>
        </button>
        <div className="map-title">
          <h1>{data.district.name}</h1>
          <p>{data.hotspots.length} 个地点 · 显示 {visibleHotspots.length} 个 · 点热点查看并前往</p>
        </div>
      </header>
      <div className="map-filter" role="tablist" aria-label="热点筛选">
        {FILTERS.map((item) => (
          <button
            key={item.id}
            className={filter === item.id ? "on" : ""}
            onClick={() => setFilter(item.id)}
          >
            {item.label}
          </button>
        ))}
      </div>
      <MapControls
        onZoomIn={() => pz.zoomBy(1.4)}
        onZoomOut={() => pz.zoomBy(1 / 1.4)}
        onLocate={pz.locate}
      />
      {selected && (
        <div className="map-card">
          <button className="map-card-x" onClick={() => setSelected(null)} aria-label="关闭">
            ×
          </button>
          <div className="map-card-info">
            <b>{selected.name}</b>
            <span>
              {TYPE_LABELS[selected.type] ?? selected.type}
              {selected.current ? " · 你在这里" : selected.visited ? " · 到访过" : " · 还没去过"}
            </span>
          </div>
          {selected.current ? (
            <button className="btn-gold map-go" disabled>
              你在这里
            </button>
          ) : (
            <button
              className="btn-gold map-go"
              disabled={busy}
              onClick={() => onGo(selected.sceneId)}
            >
              前往
            </button>
          )}
        </div>
      )}
    </div>
  );
}
