/** Segment-aware matching; the most specific visible destination wins. */
export function activeNavigationHref(pathname: string, hrefs: readonly string[], root = "/dashboard") {
  const path = pathname.split(/[?#]/)[0].replace(/\/$/, "") || "/";
  return hrefs.filter((href) => path === href || (href !== root && path.startsWith(`${href}/`)))
    .sort((left, right) => right.length - left.length)[0] ?? null;
}
