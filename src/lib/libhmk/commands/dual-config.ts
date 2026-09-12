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

import { DataViewReader } from "$lib/data-view-reader"
import { uint8Schema } from "$lib/integer"
import type { Commander } from "$lib/keyboard/commander"
import z from "zod"
import { HMK_Command } from "."

// Dual-ball per-side config requires firmware EECONFIG_VERSION 0x010c or
// later (see HMK_DUAL_CONFIG_MIN_VERSION below).
export const HMK_DUAL_CONFIG_MIN_VERSION = 0x010c

// Split-half side ids for GET/SET_DUAL_CONFIG (firmware contract: LEFT=1,
// RIGHT=2). Same ids as GET/SET_SIDE_CONFIG.
export const HMK_DUAL_SIDE_LEFT = 1
export const HMK_DUAL_SIDE_RIGHT = 2

// Ball role per side (firmware POINTING_ROLE_* contract).
export const HMK_DUAL_BALL_ROLE_CURSOR = 0
export const HMK_DUAL_BALL_ROLE_SCROLL = 1
export const HMK_DUAL_BALL_ROLE_DISABLED = 2

// Sensitivity percent bounds (firmware POINTING_SENSITIVITY_MIN/MAX).
export const HMK_DUAL_BALL_SENS_MIN = 10
export const HMK_DUAL_BALL_SENS_MAX = 200
export const HMK_DUAL_BALL_SENS_DEFAULT = 100

// Dual-ball per-side config wire format (GET_DUAL_CONFIG=23 /
// SET_DUAL_CONFIG=24, little-endian, packed, single-byte fields):
// GET request (1 byte):
//   [0] side u8 (1=left, 2=right)
// GET response (5 bytes):
//   [0] supported u8 (that side carries a sensor)
//   [1] side u8 (echo of the requested side)
//   [2] role u8 (0=cursor / 1=scroll / 2=disabled)
//   [3] sens_pointer u8 (percent, 10..200)
//   [4] sens_scroll u8 (percent, 10..200)
// SET request (4 bytes, out ack):
//   [0] side u8 (1=left, 2=right)
//   [1] role u8 (0=cursor / 1=scroll / 2=disabled)
//   [2] sens_pointer u8 (percent, 10..200)
//   [3] sens_scroll u8 (percent, 10..200)
// Firmware rejects (echoes COMMAND_UNKNOWN) when side is not {1,2},
// role > 2, or either sens is outside 10..200.
export const hmkDualSideSchema = uint8Schema.refine(
  (v) => v === HMK_DUAL_SIDE_LEFT || v === HMK_DUAL_SIDE_RIGHT,
  { message: "side must be 1 (left) or 2 (right)" },
)

export const hmkDualBallRoleSchema = uint8Schema.refine(
  (v) => v <= HMK_DUAL_BALL_ROLE_DISABLED,
  { message: "role must be 0 (cursor), 1 (scroll), or 2 (disabled)" },
)

export const hmkDualBallSensitivitySchema = uint8Schema.refine(
  (v) => v >= HMK_DUAL_BALL_SENS_MIN && v <= HMK_DUAL_BALL_SENS_MAX,
  { message: "sensitivity must be 10..200 (percent)" },
)

export const hmkDualConfigSchema = z.object({
  role: hmkDualBallRoleSchema,
  sensPointer: hmkDualBallSensitivitySchema,
  sensScroll: hmkDualBallSensitivitySchema,
})

export type HMK_DualConfig = z.infer<typeof hmkDualConfigSchema>

// Firmware DEFAULT_POINTING_DUAL_CONFIG contract: left=scroll,
// right=cursor, all sensitivities 100 (%).
export function defaultDualConfigForSide(side: number): HMK_DualConfig {
  return {
    role:
      side === HMK_DUAL_SIDE_LEFT
        ? HMK_DUAL_BALL_ROLE_SCROLL
        : HMK_DUAL_BALL_ROLE_CURSOR,
    sensPointer: HMK_DUAL_BALL_SENS_DEFAULT,
    sensScroll: HMK_DUAL_BALL_SENS_DEFAULT,
  }
}

export type HMK_DualConfigResult = {
  supported: boolean
  side: number
  config: HMK_DualConfig
}

// Local param shapes (kept inside libhmk so this codec does not depend on
// $lib/keyboard, which gains the SetDualConfigParams wrapper in S2).
export type GetDualConfigParams = {
  side: number
}

export type SetDualConfigParams = {
  side: number
  data: HMK_DualConfig
}

export function encodeGetDualConfigRequest(side: number): number[] {
  hmkDualSideSchema.parse(side)
  return [side]
}

export function decodeGetDualConfigResponse(
  view: DataView,
): HMK_DualConfigResult {
  const reader = new DataViewReader(view)

  const supported = reader.uint8() !== 0
  const side = reader.uint8()
  const role = reader.uint8()
  const sensPointer = reader.uint8()
  const sensScroll = reader.uint8()

  return { supported, side, config: { role, sensPointer, sensScroll } }
}

export function encodeSetDualConfigRequest(
  side: number,
  data: HMK_DualConfig,
): number[] {
  hmkDualSideSchema.parse(side)
  const parsed = hmkDualConfigSchema.parse(data)
  return [side, parsed.role, parsed.sensPointer, parsed.sensScroll]
}

export async function getDualConfig(
  commander: Commander,
  side: number,
): Promise<HMK_DualConfigResult> {
  const view = await commander.sendCommand({
    command: HMK_Command.GET_DUAL_CONFIG,
    payload: encodeGetDualConfigRequest(side),
  })

  return decodeGetDualConfigResponse(view)
}

export async function setDualConfig(
  commander: Commander,
  { side, data }: SetDualConfigParams,
) {
  await commander.sendCommand({
    command: HMK_Command.SET_DUAL_CONFIG,
    payload: encodeSetDualConfigRequest(side, data),
  })
}
