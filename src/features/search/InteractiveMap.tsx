import React, { useRef, useState } from 'react';
import { Minus, Plus, RotateCcw } from 'lucide-react';
import { getServiceMarkerColor } from '../../components/ui/Icons';
import { BANGLADESH_DIVISIONS } from '../../data/locations';
import { pickText, t } from '../../lib/i18n';
import type { DirectoryItem, Language } from '../../types';

/**
 * Bundled, original, offline-capable schematic SVG map of Bangladesh (SRCH-03).
 * Uses dummy/synthetic coordinates — zero external tile requests.
 */
export function InteractiveMap({
  items,
  selectedId,
  onSelect,
  language,
  userPin,
}: {
  items: (DirectoryItem & { simulatedDistanceKm?: number })[];
  selectedId: string | null;
  onSelect: (item: DirectoryItem) => void;
  language: Language;
  userPin?: { x: number; y: number } | null;
}) {
  const [zoom, setZoom] = useState(1);
  const [pan, setPan] = useState({ x: 0, y: 0 });
  const dragRef = useRef<{ x: number; y: number; px: number; py: number } | null>(null);

  const handlePointerDown = (e: React.PointerEvent<SVGSVGElement>) => {
    if ((e.target as HTMLElement).closest('button, [data-marker]')) return;
    dragRef.current = { x: e.clientX, y: e.clientY, px: pan.x, py: pan.y };
    e.currentTarget.setPointerCapture(e.pointerId);
  };

  const handlePointerMove = (e: React.PointerEvent<SVGSVGElement>) => {
    if (!dragRef.current) return;
    const dx = e.clientX - dragRef.current.x;
    const dy = e.clientY - dragRef.current.y;
    setPan({
      x: Math.max(-220, Math.min(220, dragRef.current.px + dx)),
      y: Math.max(-220, Math.min(220, dragRef.current.py + dy)),
    });
  };

  const handlePointerUp = () => {
    dragRef.current = null;
  };

  const resetView = () => {
    setZoom(1);
    setPan({ x: 0, y: 0 });
  };

  return (
    <div className="overflow-hidden rounded-2xl border border-[#E0DDE3] bg-[#E4ECF7]">
      {/* Non-overlapping top map toolbar: Category Legend + 48px Zoom Controls */}
      <div className="flex flex-wrap items-center justify-between gap-2 border-b border-[#E0DDE3] bg-white/95 px-3 py-2">
        <div className="flex flex-wrap gap-x-3 gap-y-1 text-[11px] font-semibold text-[#1F1F1F]">
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#274978]" />
            {t('cardHospital', language)}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#5F4B8B]" />
            {t('cardDoctor', language)}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#064E7B]" />
            {t('cardPharmacy', language)}
          </span>
          <span className="inline-flex items-center gap-1">
            <span className="h-2.5 w-2.5 rounded-full bg-[#9A6715]" />
            {t('cardAmbulance', language)}
          </span>
        </div>

        <div className="flex items-center gap-1.5" role="group" aria-label={language === 'bn' ? 'মানচিত্র জুম নিয়ন্ত্রণ' : 'Map zoom controls'}>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.min(2.4, Math.round((z + 0.35) * 100) / 100))}
            aria-label={language === 'bn' ? 'মানচিত্র জুম ইন' : 'Zoom in'}
            className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#DDD8DF] bg-white text-[#1F1F1F] shadow-xs hover:bg-[#F5F4F7] cursor-pointer"
          >
            <Plus className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={() => setZoom((z) => Math.max(0.85, Math.round((z - 0.35) * 100) / 100))}
            aria-label={language === 'bn' ? 'মানচিত্র জুম আউট' : 'Zoom out'}
            className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#DDD8DF] bg-white text-[#1F1F1F] shadow-xs hover:bg-[#F5F4F7] cursor-pointer"
          >
            <Minus className="h-5 w-5" />
          </button>
          <button
            type="button"
            onClick={resetView}
            aria-label={language === 'bn' ? 'মানচিত্র রিসেট করুন' : 'Reset map view'}
            className="inline-flex h-12 w-12 items-center justify-center rounded-xl border border-[#DDD8DF] bg-white text-[#1F1F1F] shadow-xs hover:bg-[#F5F4F7] cursor-pointer"
          >
            <RotateCcw className="h-4.5 w-4.5" />
          </button>
        </div>
      </div>

      {/* Interactive SVG Canvas */}
      <div className="h-[380px] sm:h-[460px] w-full overflow-hidden touch-none select-none">
        <svg
          viewBox="0 40 1000 880"
          className="h-full w-full cursor-grab active:cursor-grabbing"
          onPointerDown={handlePointerDown}
          onPointerMove={handlePointerMove}
          onPointerUp={handlePointerUp}
          onPointerCancel={handlePointerUp}
          role="img"
          aria-label={t('syntheticMapNote', language)}
        >
          <g transform={`translate(${500 + pan.x}, ${480 + pan.y}) scale(${zoom * 0.9}) translate(-500, -480)`}>
            {/* Subtle river/bay backdrop grid */}
            <rect x="0" y="0" width="1000" height="940" fill="#E4ECF7" />
            <g stroke="#CFDCEF" strokeWidth="1.5" opacity="0.65">
              {[150, 300, 450, 600, 750].map((v) => (
                <line key={`h-${v}`} x1="0" y1={v} x2="1000" y2={v} />
              ))}
              {[200, 400, 600, 800].map((v) => (
                <line key={`v-${v}`} x1={v} y1="0" x2={v} y2="940" />
              ))}
            </g>

            {/* Original simplified Bangladesh land silhouette */}
            <path
              d="M270,120 L355,140 L435,215 L520,250 L625,245 L750,285 L815,345 L755,425 L685,480 L670,565 L750,645 L805,745 L770,840 L710,805 L675,705 L615,675 L575,765 L495,825 L415,815 L340,790 L290,710 L265,595 L235,495 L185,410 L205,315 L240,210 Z"
              fill="#F5F4F7"
              stroke="#064E7B"
              strokeWidth="4"
              strokeLinejoin="round"
            />

            {/* Schematic river strokes (Padma, Jamuna, Meghna) */}
            <path
              d="M365,165 C370,290 390,410 445,490 C500,565 550,655 545,790"
              fill="none"
              stroke="#B9C7E0"
              strokeWidth="8"
              strokeLinecap="round"
            />
            <path
              d="M225,455 C310,490 395,525 495,565"
              fill="none"
              stroke="#B9C7E0"
              strokeWidth="7"
              strokeLinecap="round"
            />
            <path
              d="M705,345 C655,430 615,510 565,610"
              fill="none"
              stroke="#B9C7E0"
              strokeWidth="6"
              strokeLinecap="round"
            />

            {/* Division anchor labels */}
            {BANGLADESH_DIVISIONS.map((div) => {
              const d0 = div.districts[0];
              if (!d0) return null;
              return (
                <text
                  key={div.id}
                  x={d0.x}
                  y={d0.y + 34}
                  textAnchor="middle"
                  fill="#52555A"
                  fontSize="20"
                  fontWeight="600"
                  style={{ pointerEvents: 'none' }}
                >
                  {pickText(div.name, language)}
                </text>
              );
            })}

            {/* Optional User / Selected Location Anchor */}
            {userPin && (
              <g transform={`translate(${userPin.x}, ${userPin.y})`}>
                <circle r="22" fill="#274978" opacity="0.18" />
                <circle r="10" fill="#274978" stroke="#FFFFFF" strokeWidth="3.5" />
              </g>
            )}

            {/* Category Pins */}
            {items.map((item) => {
              const isSelected = item.id === selectedId;
              const color = getServiceMarkerColor(item.category);
              return (
                <g
                  key={item.id}
                  data-marker="true"
                  transform={`translate(${item.mapX}, ${item.mapY})`}
                  onClick={(e) => {
                    e.stopPropagation();
                    onSelect(item);
                  }}
                  className="cursor-pointer"
                  role="button"
                  tabIndex={0}
                  aria-label={`${pickText(item.name, language)} — ${pickText(item.facilityType, language)}`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      onSelect(item);
                    }
                  }}
                >
                  {isSelected && <circle r="30" fill={color} opacity="0.22" />}
                  <path
                    d="M0,-44 C-16,-44 -26,-32 -26,-18 C-26,0 0,20 0,20 C0,20 26,0 26,-18 C26,-32 16,-44 0,-44 Z"
                    fill={color}
                    stroke="#FFFFFF"
                    strokeWidth={isSelected ? 5 : 3.5}
                    transform={`translate(0, -14) scale(${isSelected ? 1.2 : 1})`}
                  />
                  <circle
                    cx="0"
                    cy={isSelected ? -36 : -32}
                    r={isSelected ? 8 : 6.5}
                    fill="#FFFFFF"
                  />
                </g>
              );
            })}
          </g>
        </svg>
      </div>

      {/* Bottom Disclaimer Strip */}
      <div className="border-t border-[#E0DDE3] bg-white/95 px-3 py-2 text-[11px] text-[#52555A]">
        {t('syntheticMapNote', language)}
      </div>
    </div>
  );
}
