/**
 * 城市大地图（Wave 3）：7 片区徽标（HTML 叠层不随缩放）+ 地标文字，
 * 当前片区呼吸「你在这里」；点可用片区进片区图，未开放 toast。
 * 底图资产（map_tile_1..9/map_overview）未到位，走程序化 SVG 兜底。
 */
import { useEffect, useState } from "react";
import { api, type ApiResponse } from "../api";
import { timeOfDay } from "../backdrops";
import { useAssetImage } from "../imageCache";
import { CityFallbackSvg } from "./mapFallback";
import { usePanZoom, type MapViewState } from "./usePanZoom";

export type CityMapView = ApiResponse<typeof api, "getCityMap">;
export type DistrictRow = CityMapView["districts"][number];

export function MapControls({
  onZoomIn,
  onZoomOut,
  onLocate,
}: {
  onZoomIn: () => void;
  onZoomOut: () => void;
  onLocate: () => void;
}) {
  return (
    <div className="map-controls">
      <button aria-label="放大" onClick={onZoomIn}>
        ＋
      </button>
      <button aria-label="缩小" onClick={onZoomOut}>
        －
      </button>
      <button aria-label="定位到我所在片区" onClick={onLocate}>
        <svg width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" aria-hidden="true">
          <circle cx="12" cy="12" r="3.2" />
          <path d="M12 2.5v3.4M12 18.1v3.4M2.5 12h3.4M18.1 12h3.4" />
        </svg>
      </button>
    </div>
  );
}

/** 九宫格地图瓦片（map_tile_1..9）：全部就绪才显示，缺任何一张保持 SVG 兜底 */
function CityTileLayer() {
  const [loaded, setLoaded] = useState<Record<number, string>>({});
  const tiles = [1, 2, 3, 4, 5, 6, 7, 8, 9];
  const allReady = tiles.every((t) => loaded[t]);
  return (
    <div className="map-tiles" aria-hidden="true">
      {tiles.map((t) => (
        <CityTile key={t} tile={t} visible={allReady} onUrl={(url) => setLoaded((prev) => (prev[t] === url ? prev : { ...prev, [t]: url }))} />
      ))}
    </div>
  );
}

function CityTile({ tile, visible, onUrl }: { tile: number; visible: boolean; onUrl: (url: string) => void }) {
  const url = useAssetImage(`map_tile_${tile}`);
  useEffect(() => {
    if (url) onUrl(url);
  }, [url, onUrl]);
  if (!url || !visible) return <span className="map-tile" />;
  return <img className="map-tile map-asset-img" src={url} alt="" draggable={false} />;
}

export function CityMap({
  data,
  minute,
  initialView,
  onViewChange,
  onDistrict,
  onToast,
}: {
  data: CityMapView;
  minute: number;
  initialView: MapViewState | null;
  onViewChange: (view: MapViewState) => void;
  onDistrict: (district: DistrictRow) => void;
  onToast: (text: string) => void;
}) {
  const overviewUrl = useAssetImage("map_overview");
  const current = data.districts.find((d) => d.current);
  const pz = usePanZoom({
    minScale: 1,
    maxScale: 6,
    worldRatio: 2,
    initialView,
    focus: current ? { x: current.x, y: current.y } : null,
    onViewChange,
  });

  return (
    <div className="map-screen" ref={pz.viewportRef} {...pz.handlers}>
      <div className="map-world" ref={pz.worldRef}>
        <CityFallbackSvg districts={data.districts} />
        {overviewUrl ? (
          <img className="map-asset-fill map-asset-img" src={overviewUrl} alt="" draggable={false} />
        ) : (
          <CityTileLayer />
        )}
      </div>
      <div className={`map-tint tod-${timeOfDay(minute)}`} />
      <div className="map-labels" ref={pz.labelsRef}>
        {data.landmarks.map((l) => (
          <span key={l.name} className="map-label-pos map-landmark" data-mx={l.x} data-my={l.y}>
            {l.name}
          </span>
        ))}
        {data.districts.map((d) => (
          <button
            key={d.id}
            className={`map-label-pos map-badge ${d.available ? "" : "off"} ${d.current ? "here" : ""}`}
            data-mx={d.x}
            data-my={d.y}
            style={{ ["--badge-color" as string]: d.color }}
            onClick={() => {
              if (pz.wasDragged()) return;
              if (!d.available) {
                onToast("该片区尚未开放");
                return;
              }
              onDistrict(d);
            }}
          >
            <b>{d.name}</b>
            {d.current ? (
              <span className="map-here">
                <i />
                你在这里
              </span>
            ) : d.available ? (
              <em>{d.sceneCount} 个地点</em>
            ) : (
              <em>未开放</em>
            )}
          </button>
        ))}
      </div>
      <header className="map-top">
        <div className="map-title">
          <h1>临江市</h1>
          <p>点片区徽标进入片区地图 · 拖动 / 双指缩放</p>
        </div>
      </header>
      <MapControls
        onZoomIn={() => pz.zoomBy(1.45)}
        onZoomOut={() => pz.zoomBy(1 / 1.45)}
        onLocate={pz.locate}
      />
    </div>
  );
}
