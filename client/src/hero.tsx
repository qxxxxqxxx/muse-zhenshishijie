/** 主角形象（Wave 22）：10 立绘 + 90 背景，统一形象卡/头像组件，缺图回退字母占位。 */
import { useAssetImage } from "./imageCache";
import { initialOf } from "./life";
import { spriteFitStyle } from "./spriteFit";

export const HERO_LOOKS: Array<{ id: string; label: string }> = [
  { id: "hero_01", label: "抽象搞怪" },
  { id: "hero_02", label: "丑" },
  { id: "hero_03", label: "肥宅" },
  { id: "hero_04", label: "普通人" },
  { id: "hero_05", label: "清秀帅哥" },
  { id: "hero_06", label: "壮汉健身" },
  { id: "hero_07", label: "文艺青年" },
  { id: "hero_08", label: "商务精英" },
  { id: "hero_09", label: "街头潮人" },
  { id: "hero_10", label: "中年大叔" },
];

export const HERO_BG_IDS: string[] = Array.from({ length: 90 }, (_, i) => `bg_${String(i + 1).padStart(2, "0")}`);

/** 形象卡：背景垫底 + 透明立绘，缺图字母占位 */
export function HeroFigure({
  spriteId,
  bgId,
  name,
  className = "",
}: {
  spriteId: string;
  bgId: string;
  name: string;
  className?: string;
}) {
  const bgUrl = useAssetImage(bgId);
  const spriteUrl = useAssetImage(spriteId);
  return (
    <span className={`hero-figure ${className}`}>
      {bgUrl && <img className="hero-figure-bg" src={bgUrl} alt="" draggable={false} />}
      {spriteUrl ? (
        <img
          className="hero-figure-sprite"
          style={spriteFitStyle(spriteId, className.includes("hero-avatar") ? 3 / 4 : 9 / 13)}
          src={spriteUrl}
          alt=""
          draggable={false}
        />
      ) : (
        <span className="hero-figure-letter">{initialOf(name)}</span>
      )}
    </span>
  );
}

/** 小头像：立绘裁切垫背景 */
export function HeroAvatar({ spriteId, bgId, name }: { spriteId: string; bgId: string; name: string }) {
  return <HeroFigure spriteId={spriteId} bgId={bgId} name={name} className="hero-avatar" />;
}
