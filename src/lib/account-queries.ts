import { queryOptions } from "@tanstack/react-query";
import { getMyAccount } from "./clients.functions";

export const accountQueryOptions = queryOptions({
  queryKey: ["account"],
  queryFn: () => getMyAccount(),
});
