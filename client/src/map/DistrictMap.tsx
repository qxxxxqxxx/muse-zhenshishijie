/**
 * 片区独立地图（Wave 3）：场景热点胶囊（到访淡色/当前高亮），
 * 点热点弹场景卡（名字/类型/前往）→ 前往开 Wave 2 交通面板；当前场景只显示「你在这里」。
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
        {data.hotspots.map((h) => (
          <button
            key={h.sceneId}
            className={`map-label-pos map-hotspot ${h.visited ? "visited" : ""} ${h.current ? "here" : ""} ${
              selected?.sceneId === h.sceneId ? "sel" : ""
            }`}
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
          <p>{data.hotspots.length} 个地点 · 点热点查看并前往</p>
        </div>
      </header>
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
