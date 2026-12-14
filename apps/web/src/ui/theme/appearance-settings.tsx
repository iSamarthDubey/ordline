"use client";

import { copy } from "@/config/copy";
import { RadioGroup } from "@/design-system/components/RadioGroup";
import { Stack } from "@/design-system/layout";
import { Heading, Text } from "@/design-system/typography";
import { useDesignSystemMode } from "./provider";

export function AppearanceSettings() {
  const { mode, setMode } = useDesignSystemMode();
  return (
    <Stack gap={4}>
      <Stack gap={1}>
        <Heading level={2}>{copy.appearanceSettingsAppearance}</Heading>
        <Text variant="bodySm" tone="muted">
          {copy.appearanceSettingsSubtitle}
        </Text>
      </Stack>
      <RadioGroup
        label={copy.appearanceSettingsColourMode}
        value={mode}
        onValueChange={(value) => {
          if (value === "light" || value === "dark") setMode(value);
        }}
        options={[
          { value: "light", label: copy.commonLight },
          { value: "dark", label: copy.commonDark },
        ]}
      />
      <Text role="status" variant="bodySm" tone="muted">
        {`${mode === "dark" ? copy.commonDark : copy.commonLight}${copy.appearanceSettingsMode}`}
      </Text>
    </Stack>
  );
}
