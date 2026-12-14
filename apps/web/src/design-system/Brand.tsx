import Link from "next/link";
import { product } from "@/config/product";
import styles from "./branding.module.css";

/** Geometric Ordline mark paired with the product wordmark. */
export function Brand({ href = "/" }: { href?: string }) {
  return (
    <Link href={href} aria-label={product.name} className={styles.wordmark}>
      <svg viewBox="0 0 40 40" aria-hidden="true" className={styles.mark}>
        <path
          fill="currentColor"
          d="M0 0h28v8H8v24h12v8H0zm32 0h8v40H24v-8h8zM12 12h16v16H12z"
        />
      </svg>
      <span>{product.wordmark}</span>
    </Link>
  );
}
