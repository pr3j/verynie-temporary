import type { Dict } from "./index";
import { FA_CONTENT_A } from "./faContentA";
import { FA_CONTENT_B } from "./faContentB";
import { FA_CONTENT_C } from "./faContentC";

// The Persian content dictionary was translated in three passes over
// enContent.ts, so it is assembled here in source order.
export const FA_CONTENT: Dict = { ...FA_CONTENT_A, ...FA_CONTENT_B, ...FA_CONTENT_C };
