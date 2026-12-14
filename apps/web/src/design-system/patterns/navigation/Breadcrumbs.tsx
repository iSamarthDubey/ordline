import type { ReactElement } from "react";
import { ChevronRight } from "lucide-react";
import styles from "./breadcrumbs.module.css";
export type BreadcrumbItem = { label: string; link?: ReactElement };
export function Breadcrumbs({ items, label = "Breadcrumb" }: { items: BreadcrumbItem[]; label?: string }) {
  return <nav aria-label={label} className={styles.root}><ol>
    {items.map((item, index) => <li key={`${index}-${item.label}`}>
      {index > 0 && <ChevronRight aria-hidden />}
      {index === items.length - 1 ? <span aria-current="page">{item.label}</span> : item.link ?? <span>{item.label}</span>}
    </li>)}
  </ol></nav>;
}
