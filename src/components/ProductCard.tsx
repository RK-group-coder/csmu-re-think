import React from 'react';
import { Heart, MapPin } from 'lucide-react';
import { Product, UserProfile } from '../types';
import { getUserRatingStats } from '../utils/helpers';

interface ProductCardProps {
  product: Product;
  seller?: UserProfile;
  onSelect: (product: Product) => void;
  onToggleLike: (productId: string, e: React.MouseEvent) => void;
  onOpenSellerProfile: (sellerId: string, e: React.MouseEvent) => void;
}

export const ProductCard: React.FC<ProductCardProps> = ({
  product,
  seller,
  onSelect,
  onToggleLike,
  onOpenSellerProfile,
}) => {
  const isUnavailable = product.status === '已售出' || product.status === '已下架';

  return (
    <article
      onClick={() => onSelect(product)}
      className={`group bg-paper-card/88 border border-paper-border rounded-xl sm:rounded-lg overflow-hidden transition-all duration-150 cursor-pointer flex flex-col justify-between ${
        isUnavailable
          ? 'opacity-70 grayscale-[35%]'
          : 'hover:border-csmu hover:shadow-card'
      }`}
    >
      <div>
        {/* Image Header */}
        <div className="relative aspect-square bg-paper-muted overflow-hidden border-b border-paper-border">
          <img
            src={product.images[0]}
            alt={product.title}
            className="w-full h-full object-cover group-hover:scale-[1.02] transition-transform duration-300"
            loading="lazy"
          />

          {/* Top-Left Badges */}
          <div className="absolute top-2 left-2 sm:top-2.5 sm:left-2.5 flex flex-wrap gap-1 max-w-[78%]">
            {product.status === '已售出' && (
              <span className="px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-xs font-semibold bg-ink/90 text-white rounded">
                已售出
              </span>
            )}
            {product.status === '已下架' && (
              <span className="px-1.5 sm:px-2 py-0.5 text-[10px] sm:text-xs font-semibold bg-stone-700/90 text-white rounded">
                已下架
              </span>
            )}
          </div>

          {/* Top-Right Favorite Button */}
          <button
            type="button"
            onClick={(e) => onToggleLike(product.id, e)}
            title={product.likedByMe ? '取消收藏' : '加入追蹤清單'}
            className={`absolute top-2 right-2 sm:top-2.5 sm:right-2.5 w-7 h-7 sm:w-8 sm:h-8 rounded-full flex items-center justify-center border transition-colors ${
              product.likedByMe
                ? 'bg-terracotta text-white border-terracotta'
                : 'bg-paper-card/90 text-ink-muted border-paper-border hover:text-terracotta'
            }`}
          >
            <Heart className={`w-3.5 h-3.5 sm:w-4 sm:h-4 ${product.likedByMe ? 'fill-current' : ''}`} />
          </button>

          {/* Bottom-Right Image Count */}
          {product.images.length > 1 && (
            <div className="absolute bottom-1.5 sm:bottom-2 right-2 text-[10px] sm:text-[11px]">
              <span className="px-1.5 py-0.5 rounded bg-ink/75 text-paper-card font-mono">
                1/{product.images.length}
              </span>
            </div>
          )}
        </div>

        {/* Content Body */}
        <div className="px-2 pt-1.5 pb-1 sm:px-2.5 sm:pt-2 sm:pb-1.5">
          {/* Product Title */}
          <h3 className="text-[11px] sm:text-xs font-semibold text-ink leading-tight line-clamp-2 min-h-[1.75rem] sm:min-h-[2rem] group-hover:text-csmu transition-colors">
            {product.title}
          </h3>
        </div>
      </div>

      {/* Footer: Price, Location & Seller */}
      <div className="px-2 sm:px-2.5 pb-2 sm:pb-2.5 pt-1.5 border-t border-paper-border/70 flex flex-col gap-1">
        <div className="flex items-baseline justify-between gap-1 flex-wrap">
          <div className="flex items-baseline gap-1">
            <span
              className={`font-mono font-bold text-xs sm:text-sm ${
                product.price === 0 ? 'text-csmu' : 'text-terracotta-dark'
              }`}
            >
              {product.price === 0 ? '免費 $0' : `NT$ ${product.price.toLocaleString('zh-TW')}`}
            </span>
          </div>

          <div className="flex items-center gap-1 flex-wrap justify-end">
            {product.price === 0 && (
              <span className="text-[9px] sm:text-[10px] px-1 py-0.5 leading-none rounded bg-csmu-light text-csmu font-bold">
                免費
              </span>
            )}
            {product.status === '上架中' && product.isUrgent && (
              <span className="text-[9px] sm:text-[10px] px-1 py-0.5 leading-none rounded bg-terracotta-light text-terracotta-dark font-semibold font-mono">
                {product.urgentDeadline ? `急售至 ${product.urgentDeadline}` : '急售'}
              </span>
            )}
            {product.negotiable && product.price > 0 && (
              <span className="text-[9px] sm:text-[10px] px-1 py-0.5 leading-none rounded bg-paper-muted text-ink-muted">
                可議
              </span>
            )}
          </div>
        </div>

        {/* Location & Seller Line */}
        <div className="flex items-center justify-between text-[10px] sm:text-[11px] text-ink-muted gap-1">
          <div className="flex items-center gap-0.5 truncate min-w-0" title={product.meetupLocations[0] || '校內面交'}>
            <MapPin className="w-2.5 h-2.5 sm:w-3 sm:h-3 text-csmu shrink-0" />
            <span className="truncate">
              {(product.meetupLocations[0] || '校內面交')
                .replace('一樓郵局前', '')
                .replace('(學餐/宿舍門口)', '')}
            </span>
          </div>

          {seller && (
            <button
              type="button"
              onClick={(e) => onOpenSellerProfile(seller.id, e)}
              className="flex items-center gap-0.5 hover:text-csmu transition-colors shrink-0"
              title="點擊查看賣家個人檔案與歷史評價"
            >
              <span className="truncate max-w-[54px] sm:max-w-[78px]">
                {seller.nickname || seller.name}
              </span>
              <span className="font-mono text-[9.5px] sm:text-[10px] text-amber-700 font-semibold">
                {(() => {
                  const stats = getUserRatingStats(seller);
                  return stats.count > 0 ? `${stats.avg.toFixed(1)}★` : '未評';
                })()}
              </span>
            </button>
          )}
        </div>
      </div>
    </article>
  );
};
