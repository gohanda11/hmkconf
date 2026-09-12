<!--
This program is free software: you can redistribute it and/or modify it under
the terms of the GNU General Public License as published by the Free Software
Foundation, either version 3 of the License, or (at your option) any later
version.

This program is distributed in the hope that it will be useful, but WITHOUT
ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS
FOR A PARTICULAR PURPOSE. See the GNU General Public License for more
details.

You should have received a copy of the GNU General Public License along with
this program. If not, see <https://www.gnu.org/licenses/>.
-->

<script lang="ts">
  import FixedScrollArea from "$lib/components/fixed-scroll-area.svelte"
  import LayerSelect from "$lib/components/layer-select.svelte"
  import { Badge } from "$lib/components/ui/badge"
  import { Button } from "$lib/components/ui/button"
  import { t } from "$lib/i18n.svelte"
  import {
    getKeycodeLayout,
    setKeycodeLayout,
  } from "$lib/keycodes/layout.svelte"
  import {
    findTesterKeycodeForWebCode,
    getTesterBadge,
    resolveTesterLayerKeycodes,
    type TesterBadge,
  } from "$lib/keycodes/tester-display"
  import { keyTesterStateContext } from "../context.svelte"
  import { advancedKeysQueryContext } from "../queries/advanced-keys-query.svelte"
  import { keymapQueryContext } from "../queries/keymap-query.svelte"
  import { keyTesterHighlightContext } from "./tester-state.svelte"

  const tester = keyTesterHighlightContext.get()
  const keyTesterState = keyTesterStateContext.get()
  const { layer } = $derived(keyTesterState)
  const { current: keymap } = $derived(keymapQueryContext.get().keymap)
  const { current: advancedKeys } = $derived(
    advancedKeysQueryContext.get().advancedKeys,
  )

  type TesterEntry = TesterBadge & { webCode: string }

  const resolvedKeycodes = $derived(
    resolveTesterLayerKeycodes(
      keymap?.[layer]?.length ?? 0,
      keymap?.[layer],
      advancedKeys,
      layer,
    ),
  )

  function testerEntry(webCode: string): TesterEntry {
    const layout = getKeycodeLayout()
    const { main, actual } = getTesterBadge(
      webCode,
      findTesterKeycodeForWebCode(webCode, resolvedKeycodes, layout),
      tester.shiftAtPress.get(webCode) ?? false,
      layout,
      tester.keyAtPress.get(webCode),
    )
    return { webCode, main, actual }
  }

  const pressedDisplays = $derived([...tester.pressed].map(testerEntry))
  const latchedDisplays = $derived(
    [...tester.latched]
      .filter((webCode) => !tester.pressed.has(webCode))
      .map(testerEntry),
  )

  const toggleLayout = () => {
    setKeycodeLayout(getKeycodeLayout() === "us" ? "jp" : "us")
  }
</script>

<FixedScrollArea class="flex flex-col gap-4 p-4">
  <LayerSelect bind:layer={() => layer, (v) => keyTesterState.setLayer(v)} />
  <div class="flex items-center justify-between gap-2">
    <Button
      aria-label={t("remap.legendLayout")}
      class="text-xs font-bold"
      onclick={toggleLayout}
      size="sm"
      title={t("remap.legendLayoutTooltip")}
      variant="outline"
    >
      {getKeycodeLayout().toUpperCase()}
    </Button>
    <Button
      disabled={tester.empty}
      onclick={() => tester.reset()}
      size="sm"
      variant="outline"
    >
      {t("tester.reset")}
    </Button>
  </div>
  <div class="flex flex-col gap-2">
    <div class="text-sm font-medium">{t("tester.pressedKeys")}</div>
    <div class="flex flex-wrap gap-1.5">
      {#if pressedDisplays.length === 0}
        <span class="text-xs text-muted-foreground">—</span>
      {:else}
        {#each pressedDisplays as { webCode, main, actual } (webCode)}
          <Badge title={webCode}>
            <span>{main}</span>
            {#if actual !== undefined}
              <span
                class="text-[10px] opacity-70"
                title={t("tester.actualKey")}
              >
                {actual}
              </span>
            {/if}
          </Badge>
        {/each}
      {/if}
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <div class="text-sm font-medium">{t("tester.releasedKeys")}</div>
    <div class="flex flex-wrap gap-1.5">
      {#if latchedDisplays.length === 0}
        <span class="text-xs text-muted-foreground">—</span>
      {:else}
        {#each latchedDisplays as { webCode, main, actual } (webCode)}
          <Badge title={webCode} variant="secondary">
            <span>{main}</span>
            {#if actual !== undefined}
              <span
                class="text-[10px] opacity-70"
                title={t("tester.actualKey")}
              >
                {actual}
              </span>
            {/if}
          </Badge>
        {/each}
      {/if}
    </div>
  </div>
</FixedScrollArea>
