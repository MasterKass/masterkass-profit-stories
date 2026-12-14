import { queryOptions } from "@tanstack/react-query";
import { clientCards } from "./client-cards.functions";

export const clientCardsOptions = (q = "") => queryOptions({
  queryKey: ["client-cards", q],
  queryFn: () => clientCards({ data: { q } }),
  staleTime: 0,
});