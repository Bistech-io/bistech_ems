// Next.js only writes next-env.d.ts on a build, so name its types for *.svg here
/// <reference types="next/image-types/global" />
import type { FoodDishCode } from '../dishes';
import plainRice from './plain-rice.svg';
import polao from './polao.svg';
import khichuri from './khichuri.svg';
import aluVorta from './alu-vorta.svg';
import begunVorta from './begun-vorta.svg';
import vortaOther from './vorta-other.svg';
import dal from './dal.svg';
import aluVaji from './alu-vaji.svg';
import korolaVaji from './korola-vaji.svg';
import begunVaji from './begun-vaji.svg';
import potolVaji from './potol-vaji.svg';
import dheroshVaji from './dherosh-vaji.svg';
import chineseVeg from './chinese-veg.svg';
import shakVaji from './shak-vaji.svg';
import vajiOther from './vaji-other.svg';
import dimVaji from './dim-vaji.svg';
import dimVuna from './dim-vuna.svg';
import machVuna from './mach-vuna.svg';
import machVaji from './mach-vaji.svg';
import machTorkari from './mach-torkari.svg';
import murgiVuna from './murgi-vuna.svg';
import murgiTorkari from './murgi-torkari.svg';
import murgiFry from './murgi-fry.svg';
import goruVuna from './goru-vuna.svg';
import kalaVuna from './kala-vuna.svg';
import mezban from './mezban.svg';
import goruTorkari from './goru-torkari.svg';
import shosha from './shosha.svg';
import gajor from './gajor.svg';
import lebu from './lebu.svg';
import saladOther from './salad-other.svg';
import water from './water.svg';
import softDrink from './soft-drink.svg';
import coke from './coke.svg';
import borhani from './borhani.svg';
import tray from './tray.svg';
import underline from './underline.svg';

type ImportedPicture = string | { src: string };

const toUrl = (picture: ImportedPicture) => (typeof picture === 'string' ? picture : picture.src);

const PICTURES: Record<FoodDishCode, ImportedPicture> = {
  'plain-rice': plainRice,
  polao: polao,
  khichuri: khichuri,
  'alu-vorta': aluVorta,
  'begun-vorta': begunVorta,
  'vorta-other': vortaOther,
  dal: dal,
  'alu-vaji': aluVaji,
  'korola-vaji': korolaVaji,
  'begun-vaji': begunVaji,
  'potol-vaji': potolVaji,
  'dherosh-vaji': dheroshVaji,
  'chinese-veg': chineseVeg,
  'shak-vaji': shakVaji,
  'vaji-other': vajiOther,
  'dim-vaji': dimVaji,
  'dim-vuna': dimVuna,
  'mach-vuna': machVuna,
  'mach-vaji': machVaji,
  'mach-torkari': machTorkari,
  'murgi-vuna': murgiVuna,
  'murgi-torkari': murgiTorkari,
  'murgi-fry': murgiFry,
  'goru-vuna': goruVuna,
  'kala-vuna': kalaVuna,
  mezban: mezban,
  'goru-torkari': goruTorkari,
  shosha: shosha,
  gajor: gajor,
  lebu: lebu,
  'salad-other': saladOther,
  water: water,
  'soft-drink': softDrink,
  coke: coke,
  borhani: borhani,
};

/** Address of the drawing of a dish. The file name carries a hash, so browsers keep it for good. */
export function getDishPictureUrl(code: FoodDishCode): string {
  return toUrl(PICTURES[code]);
}

export const TRAY_URL = toUrl(tray);
export const UNDERLINE_URL = toUrl(underline);
