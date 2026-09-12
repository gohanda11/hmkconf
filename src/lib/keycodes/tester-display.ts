/*
 * This program is free software: you can redistribute it and/or modify it under
 * the terms of the GNU General Public License as published by the Free Software
 * Foundation, either version 3 of the License, or (at your option) any later
 * version.
 *
 * This program is distributed in the hope that it will be useful, but WITHOUT
 * ANY WARRANTY; without even the implied warranty of MERCHANTABILITY or FITNESS
 * FOR A PARTICULAR PURPOSE. See the GNU General Public License for more
 * details.
 *
 * You should have received a copy of the GNU General Public License along with
 * this program. If not, see <https://www.gnu.org/licenses/>.
 */

import { HMK_AKType, type HMK_AdvancedKey } from "$lib/libhmk/advanced-keys"
import { Keycode } from "$lib/libhmk/keycodes"
import { getKeycodeMetadata } from "."
import type { KeycodeLayout } from "./layout.svelte"

type KeyChar = { normal: string; shift: string }

/**
 * `KeyboardEvent.code` + Shift -> printable character, per physical layout.
 * Used by the Remap tester mode so pressed-key badges reflect the US/JP
 * legend layout immediately (e.g. Shift+Digit9 is `(` on US, `)` on JP).
 */
const usTesterChars: Record<string, KeyChar> = {
  Digit1: { normal: "1", shift: "!" },
  Digit2: { normal: "2", shift: "@" },
  Digit3: { normal: "3", shift: "#" },
  Digit4: { normal: "4", shift: "$" },
  Digit5: { normal: "5", shift: "%" },
  Digit6: { normal: "6", shift: "^" },
  Digit7: { normal: "7", shift: "&" },
  Digit8: { normal: "8", shift: "*" },
  Digit9: { normal: "9", shift: "(" },
  Digit0: { normal: "0", shift: ")" },
  Minus: { normal: "-", shift: "_" },
  Equal: { normal: "=", shift: "+" },
  BracketLeft: { normal: "[", shift: "{" },
  BracketRight: { normal: "]", shift: "}" },
  Backslash: { normal: "\\", shift: "|" },
  Semicolon: { normal: ";", shift: ":" },
  Quote: { normal: "'", shift: '"' },
  Backquote: { normal: "`", shift: "~" },
  Comma: { normal: ",", shift: "<" },
  Period: { normal: ".", shift: ">" },
  Slash: { normal: "/", shift: "?" },
  IntlBackslash: { normal: "\\", shift: "|" },
  IntlYen: { normal: "¥", shift: "|" },
  IntlRo: { normal: "ろ", shift: "ろ" },
}

const jpTesterChars: Record<string, KeyChar> = {
  Digit1: { normal: "1", shift: "!" },
  Digit2: { normal: "2", shift: '"' },
  Digit3: { normal: "3", shift: "#" },
  Digit4: { normal: "4", shift: "$" },
  Digit5: { normal: "5", shift: "%" },
  Digit6: { normal: "6", shift: "&" },
  Digit7: { normal: "7", shift: "'" },
  Digit8: { normal: "8", shift: "(" },
  Digit9: { normal: "9", shift: ")" },
  Digit0: { normal: "0", shift: "0" },
  Minus: { normal: "-", shift: "=" },
  Equal: { normal: "^", shift: "~" },
  BracketLeft: { normal: "@", shift: "`" },
  BracketRight: { normal: "[", shift: "{" },
  Backslash: { normal: "]", shift: "}" },
  Semicolon: { normal: ";", shift: "+" },
  Quote: { normal: ":", shift: "*" },
  Backquote: { normal: "半/全", shift: "半/全" },
  Comma: { normal: ",", shift: "<" },
  Period: { normal: ".", shift: ">" },
  Slash: { normal: "/", shift: "?" },
  IntlBackslash: { normal: "_", shift: "?" },
  IntlYen: { normal: "¥", shift: "|" },
  IntlRo: { normal: "ろ", shift: "ろ" },
}

const friendlyNames: Record<string, string> = {
  Space: "Space",
  Enter: "Enter",
  Tab: "Tab",
  Backspace: "Backspace",
  Escape: "Esc",
  ShiftLeft: "Shift",
  ShiftRight: "Shift",
  ControlLeft: "Ctrl",
  ControlRight: "Ctrl",
  AltLeft: "Alt",
  AltRight: "Alt",
  MetaLeft: "Meta",
  MetaRight: "Meta",
  CapsLock: "Caps",
  ArrowUp: "↑",
  ArrowDown: "↓",
  ArrowLeft: "←",
  ArrowRight: "→",
  KanaMode: "かな",
  Convert: "変換",
  NonConvert: "無変換",
  Lang1: "Lang1",
  Lang2: "Lang2",
}

/**
 * Display label for a physical key in the tester UI. Letters resolve to
 * a/A (layout-independent); symbol keys resolve through the US/JP tables
 * above so a layout switch is reflected immediately. Unknown codes fall
 * back to the raw `code` (e.g. `F1`, `Insert`).
 */
export function getTesterDisplay(
  webCode: string,
  shift: boolean,
  layout: KeycodeLayout,
): string {
  if (webCode.length === 4 && webCode.startsWith("Key")) {
    const letter = webCode.slice(3).toLowerCase()
    return shift ? letter.toUpperCase() : letter
  }
  const table = layout === "jp" ? jpTesterChars : usTesterChars
  const entry = table[webCode]
  if (entry) {
    return shift ? entry.shift : entry.normal
  }
  return friendlyNames[webCode] ?? webCode
}

/**
 * Resolves the keycode a key position reports on a tester layer. Keys
 * configured as tap-hold (modtap) advanced keys register their tap keycode
 * when tapped, so those resolve through the advanced key table instead of
 * the keymap entry. This is the same mapping the tester highlight uses to
 * match a physical `KeyboardEvent.code` against `webCodes`.
 */
export function resolveTesterKeycode(
  key: number,
  layerKeycodes: number[] | undefined,
  advancedKeys: HMK_AdvancedKey[] | undefined,
  layer: number,
): number {
  for (const { layer: akLayer, key: akKey, action } of advancedKeys ?? []) {
    if (
      akLayer === layer &&
      akKey === key &&
      action.type === HMK_AKType.TAP_HOLD
    ) {
      return action.tapKeycode
    }
  }
  return layerKeycodes?.[key] ?? Keycode.KC_NO
}

/**
 * Resolves every key position of a tester layer up front so badges can map
 * a physical `KeyboardEvent.code` without re-resolving per key press.
 */
export function resolveTesterLayerKeycodes(
  keyCount: number,
  layerKeycodes: number[] | undefined,
  advancedKeys: HMK_AdvancedKey[] | undefined,
  layer: number,
): number[] {
  return Array.from({ length: keyCount }, (_, key) =>
    resolveTesterKeycode(key, layerKeycodes, advancedKeys, layer),
  )
}

/**
 * Finds the keycode assigned to a physical key on the tester layer by
 * matching `webCodes`, exactly like the tester highlight does. Returns
 * `undefined` when nothing on the layer claims the code (unregistered
 * `webCodes`, `KC_NO`, …) so callers can fall back to the simulated label.
 */
export function findTesterKeycodeForWebCode(
  webCode: string,
  resolvedKeycodes: number[],
  layout: KeycodeLayout,
): number | undefined {
  for (const keycode of resolvedKeycodes) {
    if (getKeycodeMetadata(keycode, layout).webCodes.includes(webCode)) {
      return keycode
    }
  }
  return undefined
}

export type TesterBadge = {
  /** Keycode name from the keymap (or the simulated label as fallback). */
  main: string
  /** Character the OS actually produced, when worth showing alongside. */
  actual?: string
}

/**
 * Tester badge for a pressed physical key. The primary label is the key
 * (`keycode`) assigned on the current tester layer; the character the OS
 * actually produced is kept as a small companion label unless it adds
 * nothing (unprintable, or identical to the primary label). Keys with no
 * keymap match fall back to the simulated `getTesterDisplay` legend.
 * Space renders as `Space` so the badge stays readable.
 */
export function getTesterBadge(
  webCode: string,
  resolvedKeycode: number | undefined,
  shift: boolean,
  layout: KeycodeLayout,
  actualKey: string | undefined,
): TesterBadge {
  const actual =
    actualKey !== undefined && actualKey.length === 1
      ? actualKey === " "
        ? "Space"
        : actualKey
      : undefined
  if (resolvedKeycode !== undefined) {
    // Multi-line legends (e.g. JP `"\n2`) collapse to one line.
    const main = getKeycodeMetadata(resolvedKeycode, layout).name.replaceAll(
      "\n",
      " ",
    )
    return actual !== undefined && actual !== main ? { main, actual } : { main }
  }
  const main = getTesterDisplay(webCode, shift, layout)
  return actual !== undefined && actual !== main ? { main, actual } : { main }
}
