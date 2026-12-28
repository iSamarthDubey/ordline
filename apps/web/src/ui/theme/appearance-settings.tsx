"use client";

import { copy } from "@/config/copy";
import { workbenchCopy } from "@/config/workbench-copy";
import { RadioGroup } from "@/design-system/components/RadioGroup";
import { Stack } from "@/design-system/layout";
import { Heading, Text } from "@/design-system/typography";
import { useDesignSystemMode } from "./provider";

export function AppearanceSettings() {
  const { mode, setMode, appearance, setAppearance } = useDesignSystemMode();
  return (
    <Stack gap={5}>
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
      <RadioGroup
        label={workbenchCopy.appearanceLayoutLabel}
        value={appearance.workspace}
        onValueChange={(value) => {
          if (value === "flat" || value === "inset" || value === "floating") {
            setAppearance({ workspace: value });
          }
        }}
        options={[
          { value: "inset", label: workbenchCopy.appearanceLayoutInset },
          { value: "flat", label: workbenchCopy.appearanceLayoutFlat },
          { value: "floating", label: workbenchCopy.appearanceLayoutFloating },
        ]}
      />
      <RadioGroup
        label={workbenchCopy.appearanceDensityLabel}
        value={appearance.density}
        onValueChange={(value) => {
          if (value === "compact" || value === "spacious") {
            setAppearance({ density: value });
          }
        }}
        options={[
          { value: "compact", label: workbenchCopy.appearanceDensityCompact },
          { value: "spacious", label: workbenchCopy.appearanceDensitySpacious },
        ]}
      />
      <Text role="status" variant="bodySm" tone="muted">
        {`${mode === "dark" ? copy.commonDark : copy.commonLight}${copy.appearanceSettingsMode}`}
      </Text>
    </Stack>
  );
}
