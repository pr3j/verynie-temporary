import type { Dict } from "./index";
import { FA_APP_A } from "./faAppA";
import { FA_APP_B } from "./faAppB";

// The Persian screen dictionary was translated in two passes over enApp.ts, so
// it is assembled here in source order. Nothing else should redefine these keys.
export const FA_APP: Dict = { ...FA_APP_A, ...FA_APP_B };
