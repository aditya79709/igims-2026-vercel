import { useMemo, useSyncExternalStore } from "react";
import {
  getEmptyEventBasketSnapshot,
  getEventBasketSnapshot,
  parseEventBasket,
  subscribeEventBasket,
} from "@/lib/event-basket";

export function useEventBasket() {
  const snapshot = useSyncExternalStore(
    subscribeEventBasket,
    getEventBasketSnapshot,
    getEmptyEventBasketSnapshot,
  );
  const basket = useMemo(() => parseEventBasket(snapshot), [snapshot]);
  return { ...basket, snapshot, hasChanges: Object.keys(basket.changes).length > 0 };
}
