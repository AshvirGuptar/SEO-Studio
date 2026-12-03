"use client";

import { useEffect } from "react";
import { useSearchParams } from "next/navigation";

/**
 * Tools opened from a workspace project card get `?url=` with the project's site. Fill the URL box
 * from it, but only while the tool is idle so a run or its results are never overwritten. Re-runs
 * when the query changes, because hidden tool routes keep their state (cacheComponents + Activity).
 */
export function usePrefillUrl(setUrl: (url: string) => void, idle: boolean) {
  const params = useSearchParams();
  const url = params.get("url");
  useEffect(() => {
    if (url && idle && /^https?:\/\//i.test(url)) setUrl(url);
    // eslint-disable-next-line react-hooks/exhaustive-deps -- only when the link's url changes
  }, [url]);
}
