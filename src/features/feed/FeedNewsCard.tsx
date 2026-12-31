import { getFeedItemVisual } from '../../components/ui/PastelArtwork';
import { formatDate, isExpiredDate, pickText, t } from '../../lib/i18n';
import type { FeedItem, Language } from '../../types';

interface FeedNewsCardProps {
  item: FeedItem;
  language: Language;
  categoryLabel: string;
  onSelect: (item: FeedItem) => void;
}

/**
 * Reusable generic news card rendered inside the Health News & Updates feed section.
 * Intentionally light/clean white surface with seamlessly blended 16:9 artwork,
 * distinct from the flagship SiteHeroBanner above.
 */
export function FeedNewsCard({
  item,
  language,
  categoryLabel,
  onSelect,
}: FeedNewsCardProps) {
  const expired = isExpiredDate(item.expiresAt);
  const visual = getFeedItemVisual(item);

  return (
    <button
      type="button"
      data-testid={`feed-card-${item.id}`}
      onClick={() => onSelect(item)}
      className={`group flex flex-col overflow-hidden rounded-[22px] bg-white text-left ring-1 transition-all active:scale-[0.99] cursor-pointer ${
        expired
          ? 'ring-[#E5E2EA] opacity-75'
          : 'ring-[#E5E2EA] hover:ring-[#064E7B]/45 hover:shadow-[0_6px_20px_rgba(6,78,123,0.08)]'
      }`}
    >
      {/* Seamlessly Blended 16:9 Illustration directly on white surface — zero inner border frame */}
      <div className="relative aspect-video w-full overflow-hidden bg-white">
        <img
          src={visual.image}
          alt=""
          aria-hidden="true"
          referrerPolicy="no-referrer"
          className={`h-full w-full object-cover transition-transform duration-300 group-hover:scale-[1.02] ${
            visual.seamlessWhiteBg ? 'mix-blend-multiply illu-blend-feather-wide' : 'illu-blend-soft'
          } ${visual.imageClass}`}
        />
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 h-12 bg-gradient-to-t from-white via-white/80 to-transparent"
          aria-hidden="true"
        />
      </div>

      {/* Clean Editorial Text Body */}
      <div className="flex flex-1 flex-col justify-between space-y-1.5 px-4 pt-1 pb-4">
        <div className="flex flex-wrap items-center gap-x-1.5 text-[11px] font-semibold text-[#52555A]">
          <span className={`font-extrabold ${visual.badgeClass}`}>
            {categoryLabel}
          </span>
          <span aria-hidden="true">·</span>
          <span>{formatDate(item.date, language)}</span>
          {expired && (
            <>
              <span aria-hidden="true">·</span>
              <span className="font-bold text-[#9B2C27]">
                {t('expiredNotice', language)}
              </span>
            </>
          )}
        </div>

        <h3 className="text-[16px] font-extrabold leading-snug tracking-tight text-[#1F1F1F] line-clamp-2 sm:text-[17px]">
          {pickText(item.title, language)}
        </h3>

        <p className="text-[13px] leading-[1.6] text-[#52555A] line-clamp-2">
          {pickText(item.summary, language)}
        </p>
      </div>
    </button>
  );
}
