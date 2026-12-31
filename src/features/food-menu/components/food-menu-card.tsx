'use client';

import { useEffect, useRef, type CSSProperties } from 'react';
import { TRAY_URL, UNDERLINE_URL, getDishPictureUrl } from '../art';
import {
  formatMenuDate,
  getDishName,
  getMenuTitle,
  getTextScale,
  groupMenuItems,
} from '../menu-text';
import { placeDishes } from '../plate-layout';
import { PHONE_HEIGHTS } from '../plate-slots';
import type { FoodMenu } from '../types';
import '../food-font.css';
import '../food-menu-card.css';

/** With more dishes than this the headings are hidden and only the names are listed. */
const MAX_DISHES_WITH_HEADINGS = 4;
/** Longer names are drawn smaller. */
const FULL_SIZE_NAME = 13;
const STEAM_PATH = 'M12 88C2 72 22 62 12 46S4 20 13 3';

function cssVars(vars: Record<`--${string}`, string | number>): CSSProperties {
  return vars as CSSProperties;
}

function Picture({ url, className }: { url: string; className?: string }) {
  // A plain image: these are small local SVG files that next/image cannot make smaller
  // eslint-disable-next-line @next/next/no-img-element
  return <img src={url} alt="" decoding="async" draggable={false} className={className} />;
}

function Steam() {
  return (
    <span className="food-steam" aria-hidden="true">
      {[0, 1, 2].map((index) => (
        <i key={index}>
          <svg viewBox="0 0 24 90" fill="none" strokeLinecap="round">
            <path d={STEAM_PATH} stroke="#1c1512" strokeWidth="7" />
            <path d={STEAM_PATH} stroke="#fffdf5" strokeWidth="3.6" />
          </svg>
        </i>
      ))}
    </span>
  );
}

/** Stops the animations while nobody can see the card. */
function usePauseWhenHidden() {
  const ref = useRef<HTMLElement>(null);

  useEffect(() => {
    const card = ref.current;
    if (!card || typeof IntersectionObserver === 'undefined') return;

    let isOnScreen = false;
    const update = () => {
      card.classList.toggle('is-paused', document.hidden || !isOnScreen);
    };
    const observer = new IntersectionObserver(
      (entries) => {
        isOnScreen = entries[entries.length - 1].isIntersecting;
        update();
      },
      { threshold: 0.05 },
    );
    observer.observe(card);
    document.addEventListener('visibilitychange', update);
    return () => {
      observer.disconnect();
      document.removeEventListener('visibilitychange', update);
    };
  }, []);

  return ref;
}

export function FoodMenuCard({ menu, today }: { menu: FoodMenu; today: string }) {
  const ref = usePauseWhenHidden();
  const title = getMenuTitle(menu.servingDate, today);
  const titleId = `food-menu-${menu.id}`;
  const mainDish = menu.items.find((item) => item.isMain);
  const mainName = mainDish ? getDishName(mainDish) : null;
  const groups = groupMenuItems(menu.items);

  return (
    <div className="food-menu-box">
      <article
        ref={ref}
        lang="bn"
        aria-labelledby={titleId}
        data-size={
          menu.items.length <= MAX_DISHES_WITH_HEADINGS
            ? 'short'
            : menu.items.length > 9
              ? 'long'
              : 'normal'
        }
        data-main={mainName ? '' : undefined}
        className="food-menu food-font"
        style={cssVars({ '--phone-height': PHONE_HEIGHTS[menu.items.length - 1] })}
      >
        {placeDishes(menu.items).map(({ item, phone, wide, hasSteam }, index) => (
          <div
            key={`${item.dish}:${item.customName ?? ''}`}
            className="food-dish"
            style={cssVars({
              '--x': phone[0],
              '--y': phone[1],
              '--s': phone[2],
              '--wide-x': wide[0],
              '--wide-y': wide[1],
              '--wide-s': wide[2],
              '--z': Math.round(phone[1] + phone[2] * 0.2),
              '--wide-z': Math.round((wide[1] + wide[2] * 0.2) * 2),
              '--i': index,
            })}
          >
            <Picture url={getDishPictureUrl(item.dish)} />
            {hasSteam && <Steam />}
          </div>
        ))}

        <div className="food-text">
          <h2 id={titleId}>
            <Picture url={TRAY_URL} className="food-tray" />
            <span
              className="food-title"
              data-text={title}
              style={cssVars({ '--fit': getTextScale(title, 11, 0.6) })}
            >
              {title}
            </span>
          </h2>
          <p className="food-date">{formatMenuDate(menu.servingDate)}</p>

          {mainName && (
            <p className="food-main" style={cssVars({ '--fit': getTextScale(mainName, 11, 0.5) })}>
              {mainName}
              <Picture url={UNDERLINE_URL} />
            </p>
          )}

          {groups.length > 0 && (
            <div className="food-groups">
              {groups.map((group) => (
                <section key={group.heading}>
                  <h3>{group.heading}</h3>
                  <ul>
                    {group.names.map((name, index) => (
                      <li
                        key={`${index}:${name}`}
                        style={cssVars({ '--fit': getTextScale(name, FULL_SIZE_NAME, 0.6) })}
                      >
                        {name}
                      </li>
                    ))}
                  </ul>
                </section>
              ))}
            </div>
          )}
        </div>
      </article>
    </div>
  );
}
