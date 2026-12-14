import type { ComponentProps } from "react";
import { Card } from "./components/Card";
import { Box } from "./layout";
import type { Space } from "./layout/types";

/** Product surface keeps padding on the same typed spacing scale as layout primitives. */
export function Surface({ padding = 5, children, ...props }: ComponentProps<typeof Card> & { padding?: Space }) {
  return <Card {...props} noPadding><Box padding={padding}>{children}</Box></Card>;
}
