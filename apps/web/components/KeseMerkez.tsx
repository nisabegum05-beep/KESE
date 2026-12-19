import {formatTusd} from "@kese/shared/format";
import {pct} from "@/lib/view";
import type {StateDTO} from "@/lib/types";
/** Small eight-point kilim star used on the pouch sides. */
function Star({ x, y, s = 1 }: { x: number; y: number; s?: number }) {
  return (
    <g transform={`translate(${x} ${y}) scale(${s})`}>
      <path d="M0-14 4-4 14 0 4 4 0 14-4 4-14 0-4-4z" fill="#a8322a" />
      <path d="M0-8 8 0 0 8-8 0z" fill="#1f2a44" />
      <path d="M0-3.5 3.5 0 0 3.5-3.5 0z" fill="#e9c46a" />
    </g>
  );
}

/** One tassel hanging from a knotted cord; mirrored for the right side. */
function Tassel({ flip = false }: { flip?: boolean }) {
  return (
    <g transform={flip ? "translate(620 0) scale(-1 1)" : undefined}>
      <path d="M74 80C46 84 34 104 38 132" fill="none" stroke="#c9a46a" strokeWidth="5" strokeLinecap="round" />
      <path d="M74 80C46 84 34 104 38 132" fill="none" stroke="#8a6a4d" strokeWidth="1" strokeDasharray="3 4" />
      <circle cx="38" cy="112" r="4.5" fill="#a8322a" stroke="#6b4a2e" />
      <circle cx="38" cy="124" r="4" fill="#1f2a44" />
      <circle cx="38" cy="136" r="6.5" fill="#d8b479" stroke="#8a6a4d" strokeWidth="1.4" />
      <path d="M31 141h14l7 58H24z" fill="#dcc08b" stroke="#8a6a4d" strokeWidth="1.2" />
      <path d="M30 152h16" stroke="#a8322a" strokeWidth="3" />
      <path d="M29 158l-2 40M34 158l-1 41M38 158v41M42 158l1 41M47 158l2 40" stroke="#a88552" strokeWidth="1" />
    </g>
  );
}

/**
 * Linen drawstring pouch: ruffled mouth with an embroidered kilim band, cord through eyelets,
 * knotted tassels, kilim stars on the sides, an embroidered bottom band and a few faint coins.
 * Decorative only; the treasury figures are rendered as HTML above it.
 */
function PouchSvg() {
  const eyelets = [110, 160, 210, 260, 310, 360, 410, 460, 510];
  const coins: [number, number][] = [[150, 250], [182, 256], [168, 240], [438, 250], [470, 256], [452, 240]];
  return (
    <svg className="pouch-svg" viewBox="0 0 620 340" aria-hidden="true" preserveAspectRatio="none">
      <defs>
        <pattern id="linen" width="6" height="6" patternUnits="userSpaceOnUse">
          <rect width="6" height="6" fill="#f3e6cc" />
          <path d="M0 3h6M3 0v6" stroke="#b89868" strokeOpacity=".12" strokeWidth=".8" />
        </pattern>
        <radialGradient id="linenShade" cx="50%" cy="45%" r="62%">
          <stop offset="0%" stopColor="#fffaf0" stopOpacity=".75" />
          <stop offset="70%" stopColor="#fffaf0" stopOpacity="0" />
          <stop offset="100%" stopColor="#8a6a4d" stopOpacity=".22" />
        </radialGradient>
        <pattern id="topBand" width="26" height="16" patternUnits="userSpaceOnUse">
          <rect width="26" height="16" fill="#efe0c0" />
          <path d="M13 2l6 6-6 6-6-6z" fill="#a8322a" />
          <path d="M13 5l3 3-3 3-3-3z" fill="#1f2a44" />
          <path d="M0 8l3-3 3 3-3 3zM20 8l3-3 3 3-3 3z" fill="#5e7d3a" />
        </pattern>
        <pattern id="bottomBand" width="44" height="34" patternUnits="userSpaceOnUse">
          <rect width="44" height="34" fill="#efe0c0" />
          <path d="M22 3l13 14-13 14L9 17z" fill="#a8322a" />
          <path d="M22 9l7 8-7 8-7-8z" fill="#1f2a44" />
          <path d="M22 14l3 3-3 3-3-3z" fill="#e9c46a" />
          <circle cx="2" cy="17" r="3.2" fill="#c97a3a" />
          <circle cx="42" cy="17" r="3.2" fill="#c97a3a" />
        </pattern>
        <radialGradient id="coin" cx="40%" cy="35%" r="70%">
          <stop offset="0%" stopColor="#fff1b8" />
          <stop offset="60%" stopColor="#e2b955" />
          <stop offset="100%" stopColor="#a87a24" />
        </radialGradient>
        <marker id="pouchArrow" viewBox="0 0 10 10" refX="5" refY="5" markerWidth="5" markerHeight="5" orient="auto">
          <path d="M0 0L10 5L0 10z" fill="#b8652f" />
        </marker>
      </defs>

      {/* body */}
      <path d="M70 72C30 96 16 196 28 262C38 316 120 330 310 330S582 316 592 262C604 196 590 96 550 72Z" fill="url(#linen)" stroke="#8a6a4d" strokeWidth="1.6" />
      <path d="M70 72C30 96 16 196 28 262C38 316 120 330 310 330S582 316 592 262C604 196 590 96 550 72Z" fill="url(#linenShade)" />
      <path d="M118 96q22 80 2 170M200 92q10 90-4 180M420 92q-10 90 4 180M502 96q-22 80-2 170" fill="none" stroke="#8a6a4d" strokeOpacity=".14" strokeWidth="2" />

      {/* faint coins near the bottom */}
      <g opacity=".45">
        {coins.map(([x, y]) => (
          <ellipse key={`${x}-${y}`} cx={x} cy={y} rx="22" ry="8" fill="url(#coin)" stroke="#a87a24" strokeWidth=".8" />
        ))}
      </g>

      {/* side stars */}
      <Star x={74} y={150} />
      <Star x={546} y={150} />
      <Star x={58} y={212} s={0.6} />
      <Star x={562} y={212} s={0.6} />

      {/* embroidered bottom band */}
      <path d="M31 262Q310 292 589 262" fill="none" stroke="#a8322a" strokeWidth="2" />
      <path d="M33 266Q310 296 587 266L588 290Q310 334 32 290Z" fill="url(#bottomBand)" />
      <path d="M32 292Q310 336 588 292" fill="none" stroke="#a8322a" strokeWidth="2" />

      {/* ruffled mouth with embroidered band */}
      <path d="M58 76Q72 30 116 40Q150 20 192 34Q232 16 272 32Q310 14 350 32Q390 16 430 34Q470 20 506 40Q548 30 562 76Q310 56 58 76Z" fill="url(#linen)" stroke="#8a6a4d" strokeWidth="1.6" />
      <path d="M58 76Q72 30 116 40Q150 20 192 34Q232 16 272 32Q310 14 350 32Q390 16 430 34Q470 20 506 40Q548 30 562 76Q310 56 58 76Z" fill="url(#linenShade)" />
      <path d="M76 52Q310 30 544 52L548 66Q310 44 72 66Z" fill="url(#topBand)" stroke="#a8322a" strokeWidth="1" />

      {/* drawstring and eyelets */}
      <path d="M66 80Q310 60 554 80" fill="none" stroke="#c9a46a" strokeWidth="5" strokeLinecap="round" />
      <path d="M66 80Q310 60 554 80" fill="none" stroke="#8a6a4d" strokeWidth="1" strokeDasharray="3 4" />
      {eyelets.map((x) => {
        const y = 80 - 20 * (1 - ((x - 310) / 244) ** 2);
        return <rect key={x} x={x - 9} y={y - 5} width="18" height="10" rx="4" fill="#efe0c0" stroke="#6b4a2e" strokeWidth="1.4" />;
      })}

      <g transform="translate(-14 0)"><Tassel /></g>
      <g transform="translate(14 0)"><Tassel flip /></g>

      {/* cycle arrows beside the figure */}
      <path d="M146 214Q122 160 156 112" fill="none" stroke="#b8652f" strokeOpacity=".75" strokeWidth="2.5" markerEnd="url(#pouchArrow)" />
      <path d="M464 112Q498 166 474 214" fill="none" stroke="#b8652f" strokeOpacity=".75" strokeWidth="2.5" markerEnd="url(#pouchArrow)" />
    </svg>
  );
}

export function KeseMerkez({s}:{s:StateDTO}){
  const half=BigInt(s.k0)/2n, cash=BigInt(s.treasury), scale=cash>BigInt(s.k0)?cash:BigInt(s.k0);
  return <div className="story-pouch pos-price"><PouchSvg/><div><span className="eyebrow">Ortak kasa</span>
    <strong>{formatTusd(cash)} <small>tUSD</small></strong>
    <div className="story-meter"><i style={{width:pct(cash,scale)+"%"}}/><b style={{left:pct(half,scale)+"%"}}/></div>
    <small>Yarı çizgi · {formatTusd(half)} tUSD</small></div></div>;
}
